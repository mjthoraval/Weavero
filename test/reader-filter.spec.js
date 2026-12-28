/* global describe, it, before, after, expect, Zotero, Components */

// Reader annotation-filter regression suite — encodes the 2026-07-26 incident:
// the reader bundled with Zotero 10.0-beta.16 (reader submodule bumps of
// July 14/20) REMOVED the `hiddenIDs` field from the annotation-manager's
// setFilter — it is still stored but never applied — so every Weavero filter
// dimension routed through it (type include/exclude, colour/tag excludes,
// has-comment/related/link, added/modified-by) silently stopped hiding
// anything, while native colour/tag/author includes kept working. Reported by
// a user on the forums (thread 122030-adjacent, comment 516063).
//
// These tests assert the USER-VISIBLE contract at the reader's own visibility
// model (annotation absent OR carrying the manager's hidden flag == will not
// render in sidebar or view), NOT any particular plumbing — so they hold
// regardless of which channel the plugin uses to hide.

describe("Weavero — reader annotation filter hides annotations", function () {
    this.timeout(120000);

    let win = null;
    let p = null;
    let att = null;          // fixture PDF attachment
    let annHl1 = null;       // highlight, yellow
    let annHl2 = null;       // highlight, red
    let annNote = null;      // note
    let reader = null;


    // Same correct-xref one-page PDF as tearoff.spec.js.
    // Upstream support.js createAnnotation pattern, pinned to page 0 (the
    // fixture PDF's only page).
    async function createAnnotation(type, parent, opts) {
        opts = opts || {};
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = parent.libraryID;
        a.parentID = parent.id;
        a.annotationType = type;
        if (type === "highlight") a.annotationText = Zotero.Utilities.randomString();
        a.annotationComment = opts.comment !== undefined ? opts.comment : "";
        a.annotationColor = opts.color || "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000000|00000";
        a.annotationPosition = JSON.stringify({
            pageIndex: 0,
            rects: [[10, 10, 60, 20]],
        });
        await a.saveTx();
        return a;
    }

    // The reader's own visibility model: an annotation will render (sidebar
    // AND view) iff it is present in the manager's list and not flagged
    // hidden. Waive Xrays — the manager holds plain content-side objects.
    function visibleKeys(rd = reader) {
        const am = rd && rd._internalReader
            && rd._internalReader._annotationManager;
        if (!am) return null;
        const w = Components.utils.waiveXrays(am);
        const anns = w._annotations || [];
        return anns.filter(a => !a._hidden).map(a => String(a.id));
    }

    async function applyAndSettle(mutate) {
        const st = p._wvReaderFilterState(reader);
        mutate(st);
        await p._wvApplyReaderFilter(reader);
        await wvT.sleep(400);   // let the manager render pass settle
    }

    before(async function () {
        win = Zotero.getMainWindow();
        p = await wvT.waitFor(() => Zotero.Weavero && Zotero.Weavero.plugin, 20000);
        expect(p, "Weavero plugin not initialized").to.exist;

        const path = PathUtils.join(PathUtils.tempDir, "wv-filter-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        annHl1 = await createAnnotation("highlight", att, { color: "#ffd400" });
        annHl2 = await createAnnotation("highlight", att, { color: "#ff6666" });
        annNote = await createAnnotation("note", att, { comment: "a note" });

        await Zotero.Reader.open(att.id, null, { allowDuplicate: false });
        reader = await wvT.waitFor(() => {
            const r = (Zotero.Reader._readers || []).find(x => {
                try { return x.itemID === att.id && x._internalReader && x._iframeWindow; } catch (e) { return false; }
            });
            return r || null;
        });
        expect(reader, "reader never became ready").to.exist;
        // All three fixture annotations must be in the manager before testing.
        const loaded = await wvT.waitFor(() => {
            const k = visibleKeys();
            return k && k.length === 3 ? k : null;
        });
        expect(loaded, "3 fixture annotations never appeared in the reader").to.exist;
    });

    after(async function () {
        try { win.Zotero_Tabs.close(reader && reader.tabID); } catch (e) {}
        try { if (att) await att.eraseTx(); } catch (e) {}
    });

    it("type INCLUDE hides non-matching annotations in the reader", async function () {
        await applyAndSettle(st => { st.types = ["highlight"]; st.typesExcl = []; });
        const vis = visibleKeys();
        expect(vis, "manager unreachable").to.exist;
        expect(vis.sort()).to.eql([annHl1.key, annHl2.key].sort());
    });

    it("type EXCLUDE hides matching annotations in the reader", async function () {
        await applyAndSettle(st => { st.types = []; st.typesExcl = ["highlight"]; });
        const vis = visibleKeys();
        expect(vis).to.eql([annNote.key]);
    });

    it("colour EXCLUDE (a hiddenIDs-era dimension) hides in the reader", async function () {
        await applyAndSettle(st => {
            st.types = []; st.typesExcl = [];
            st.colorsExcl = ["#ff6666"];
        });
        const vis = visibleKeys();
        expect(vis.sort()).to.eql([annHl1.key, annNote.key].sort());
    });

    it("clearing the filter restores every annotation", async function () {
        await applyAndSettle(st => {
            st.types = []; st.typesExcl = []; st.colorsExcl = [];
        });
        const vis = visibleKeys();
        expect(vis.sort()).to.eql([annHl1.key, annHl2.key, annNote.key].sort());
    });

    it("an apply that starts while the previous one's removal is in flight still restores what it took out", async function () {
        // Two applies in a row (a chip clicked twice, the funnel switch's re-apply
        // then a chip): the second must see the first's removals, or it puts
        // nothing back and the reader stays filtered under an empty filter
        // (2026-11-24, found verifying the per-funnel Settings boxes).
        const st = p._wvReaderFilterState(reader);
        st.types = []; st.colorsExcl = [];
        st.typesExcl = ["note"];
        p._wvApplyReaderFilter(reader);   // not awaited: its removal is in flight
        st.typesExcl = [];
        await p._wvApplyReaderFilter(reader);
        const back = await wvT.waitFor(() => {
            const k = visibleKeys();
            return k && k.length === 3 ? k : null;
        }, 5000).catch(() => null);
        expect(back, "every annotation back under an empty filter, got " + JSON.stringify(visibleKeys())).to.exist;
    });

    // Zotero puts a changed annotation back in the reader; Weavero's re-apply, 400 ms later, left out the ones it had
    // taken out before (review, 2026-12-26).
    it("a hidden annotation changed elsewhere stays hidden", async function () {
        await applyAndSettle(st => { st.types = ["highlight"]; st.typesExcl = []; st.colorsExcl = []; });
        expect(visibleKeys().sort(), "fixture: the note is hidden").to.eql([annHl1.key, annHl2.key].sort());
        annNote.annotationComment = "changed elsewhere"; await annNote.saveTx();
        await wvT.sleep(1500);   // fixed-wait: Zotero's push, then the re-apply 400 ms later
        expect(visibleKeys().sort(), "the note is still hidden").to.eql([annHl1.key, annHl2.key].sort());
    });

    it("two hidden annotations changed one just after the other both stay hidden", async function () {
        await applyAndSettle(st => { st.types = ["note"]; });
        expect(visibleKeys(), "fixture: the highlights are hidden").to.eql([annNote.key]);
        annHl1.annotationComment = "one"; await annHl1.saveTx();
        await wvT.sleep(150);    // fixed-wait: within the 400 ms of the first
        annHl2.annotationComment = "two"; await annHl2.saveTx();
        await wvT.sleep(1500);   // fixed-wait: Zotero's pushes, then the re-apply
        expect(visibleKeys(), "only the note").to.eql([annNote.key]);
    });

    // The second change starts the 400 ms again: the first one's reader was forgotten.
    it("one changed in each of two readers, one just after the other: both stay hidden", async function () {
        const pdf2 = await wvT.createTestPDFItem("wv-filter-second");
        try {
            const hl = await createAnnotation("highlight", pdf2), note = await createAnnotation("note", pdf2);
            const second = await wvT.openReaderTab(pdf2.id);
            expect(await wvT.waitFor(() => ((visibleKeys(second) || []).length === 2 ? true : null), 20000), "fixture: two in the second reader").to.exist;
            await applyAndSettle(st => { st.types = ["highlight"]; st.typesExcl = []; st.colorsExcl = []; });
            p._wvReaderFilterState(second).types = ["highlight"];
            await p._wvApplyReaderFilter(second);
            await wvT.sleep(400);    // fixed-wait: the reader's own pass
            expect(visibleKeys().sort(), "fixture: the first reader's note is hidden").to.eql([annHl1.key, annHl2.key].sort());
            expect(visibleKeys(second), "fixture: the second reader's too").to.eql([hl.key]);
            annNote.annotationComment = "first"; await annNote.saveTx();
            await wvT.sleep(150);    // fixed-wait: within the 400 ms of the first
            note.annotationComment = "second"; await note.saveTx();
            await wvT.sleep(1500);   // fixed-wait: Zotero's pushes, then the re-apply
            expect(visibleKeys(second), "the second reader").to.eql([hl.key]);
            expect(visibleKeys().sort(), "the first reader").to.eql([annHl1.key, annHl2.key].sort());
            wvT.closeReaderTab(second);
            await wvT.sleep(800);    // fixed-wait: the tab's own close
        }
        finally { await wvT.erase(pdf2); }
    });

    it("a hidden annotation changed into a match shows", async function () {
        await applyAndSettle(st => { st.types = []; st.colorsExcl = ["#ff6666"]; });
        expect(visibleKeys().sort(), "fixture: the red one is hidden").to.eql([annHl1.key, annNote.key].sort());
        annHl2.annotationColor = "#ffd400"; await annHl2.saveTx();
        await wvT.sleep(1500);   // fixed-wait: Zotero's push, then the re-apply
        expect(visibleKeys().sort(), "yellow now: shown").to.eql([annHl1.key, annHl2.key, annNote.key].sort());
    });

    // The filter put back all it had taken out, and did not look in the bin (review, 2026-12-26).
    it("a hidden annotation put in the bin does not come back when the filter is cleared at once", async function () {
        const others = [annHl1.key, annHl2.key].sort();
        await applyAndSettle(st => { st.types = ["highlight"]; st.typesExcl = []; st.colorsExcl = []; });
        expect(visibleKeys().sort(), "fixture: the note is hidden").to.eql(others);
        annNote.deleted = true; await annNote.saveTx();
        try {
            await applyAndSettle(st => { st.types = []; });   // before the re-apply 400 ms after the change
            expect(visibleKeys().sort(), "filter cleared").to.eql(others);
        }
        finally { annNote.deleted = false; await annNote.saveTx(); }
        await wvT.sleep(1500);   // fixed-wait: Zotero's push, then the re-apply
        expect(visibleKeys().sort(), "back from the bin: all three").to.eql([annHl1.key, annHl2.key, annNote.key].sort());
    });

    it("a hidden annotation put in the bin does not come back, filter on or cleared", async function () {
        const others = [annHl1.key, annHl2.key].sort();
        await applyAndSettle(st => { st.types = ["highlight"]; st.typesExcl = []; st.colorsExcl = []; });
        expect(visibleKeys().sort(), "fixture: the note is hidden").to.eql(others);
        annNote.deleted = true; await annNote.saveTx();
        try {
            await wvT.sleep(1500);   // fixed-wait: Zotero's answer to the bin, then the re-apply 400 ms later
            expect(visibleKeys().sort(), "filter on").to.eql(others);
            await applyAndSettle(st => { st.types = []; });
            expect(visibleKeys().sort(), "filter cleared").to.eql(others);
            await applyAndSettle(st => { st.types = ["highlight"]; });
        }
        finally { annNote.deleted = false; await annNote.saveTx(); }
        await wvT.sleep(1500);   // fixed-wait: Zotero's push, then the re-apply
        expect(visibleKeys().sort(), "back from the bin: filtered").to.eql(others);
        await applyAndSettle(st => { st.types = []; });
        expect(visibleKeys().sort(), "no filter: all three").to.eql([annHl1.key, annHl2.key, annNote.key].sort());
    });
});
