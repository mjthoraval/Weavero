/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// The Notes view beside a reader window with several tabs (Zotero 10; on Zotero 11 such a window is a main window): it is of
// the paper shown, as in the main window, where Zotero looks again at each change of tab (contextPane.js,
// updateNotesListFromCache and switchToTab). A second reading of 1.4.0, 2026-12-31: 02-11A n. 1. Invented items only.
describe("Weavero — the Notes view of a reader window follows the tab shown", function () {
    this.timeout(120000);
    /** @type {any} */
    let wv, had;
    /** @type {Record<string, any>} */
    const paper = {}, pdf = {}, note = {};
    const readerWins = () => [...Services.wm.getEnumerator("zotero:reader")].filter((w) => !w.closed);
    const tabOf = (w, item) => ((w._wvWT && w._wvWT.tabs) || []).find((t) => t.itemID === item.id);

    before(async function () {
        if (wvT.nativeWindows()) this.skip();   // version: needs a Zotero with reader windows
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWTMountTab", "_wvWTSwitch", "_wvReaderPaneSync"]) wvT.method(m);
        had = Zotero.Prefs.get("weavero.readerItemPane");
        Zotero.Prefs.set("weavero.readerItemPane", true);
        for (const k of ["A", "B", "C"]) {
            paper[k] = await wvT.createItem("journalArticle", { title: "WV-TEST pane notes " + k });
            pdf[k] = await wvT.createTestPDFItem("wv-panenotes-" + k, { parentItemID: paper[k].id });
        }
        for (const k of ["A", "B", "loose"]) {
            const n = note[k] = new Zotero.Item("note");
            n.libraryID = paper.A.libraryID;
            if (paper[k]) n.parentID = paper[k].id;
            n.setNote("<p>WV-TEST pane note " + k + "</p>");
            await n.saveTx();
        }
    });
    afterEach(async function () {
        if (wvT.nativeWindows()) return;
        for (const w of readerWins()) w.close();
        await wvT.waitFor(() => !readerWins().length, 10000);
    });
    after(async () => {
        if (had === undefined) Zotero.Prefs.clear("weavero.readerItemPane"); else if (wv) Zotero.Prefs.set("weavero.readerItemPane", had);
        await wvT.sleep(500);   // fixed-wait: the readers' own teardown
        await wvT.erase(...[...Object.values(note), ...Object.values(pdf), ...Object.values(paper)].filter(Boolean));
    });

    /** A reader window with A shown and B behind, its Notes view shown and filled. */
    async function open() {
        await Zotero.Reader.open(pdf.A.id, null, { openInWindow: true, allowDuplicate: true });
        const w = await wvT.waitFor(() => readerWins().find((x) => tabOf(x, pdf.A)), 30000);
        assert.isOk(w, "fixture: the window opened");
        assert.isOk(await wv._wvWTMountTab(w, pdf.B.id, { allowDuplicate: true, select: false, await: true }), "fixture: a second tab");
        const nc = await wvT.waitFor(() => w.document.getElementById("wv-reader-notes-context"), 20000);
        assert.isOk(nc, "fixture: the Notes view is there");
        w.ZoteroContextPane.context.mode = "notes";
        // Without the one a case below makes: it is A's too, and stays until the end.
        const own = () => nc.notesList.notes.filter((n) => n.isCurrentChild).map((n) => Object.keys(note).find((k) => note[k].id === n.id)).filter((k) => k !== "made").join();
        assert.isOk(await wvT.waitFor(() => own() === "A", 10000), "fixture: A's note under A's (" + own() + ")");
        /** What the view shows: the list, or a note. */
        const shown = () => nc.mode === "notesList" ? "list" : Object.keys(note).find((k) => note[k].id === nc.standaloneEditor?.item?.id) || "?";
        const pick = async (k) => {
            nc.notesList.dispatchEvent(new w.CustomEvent("note-click", { detail: { id: note[k].id } }));
            assert.isOk(await wvT.waitFor(() => shown() === k, 10000), "fixture: the note " + k + " opened");
        };
        return { w, nc, own, shown, pick, go: (k) => wv._wvWTSwitch(w, tabOf(w, pdf[k]).id) };
    }

    it("the paper's own notes are those of the tab shown", async () => {
        const { own, go } = await open();
        go("B");
        await wvT.waitFor(() => own() === "B", 4000);
        assert.strictEqual(own(), "B", "B shown: B's note as the paper's");
        go("A");
        await wvT.waitFor(() => own() === "A", 4000);
        assert.strictEqual(own(), "A", "A again");
    });

    it("a note of the paper left is not there to be written in under another paper; it is back with its own", async () => {
        const { go, pick, shown } = await open();
        await pick("A");
        go("B");
        await wvT.waitFor(() => shown() === "list", 4000);
        assert.strictEqual(shown(), "list", "B shown: not A's note");
        go("A");
        assert.strictEqual(shown(), "A", "A again: its note, as it was left");
    });

    it("a note the user closed stays closed when its paper is shown again", async () => {
        const { nc, go, pick, shown, own } = await open();
        await pick("A");
        nc._handleNoteEditorReturn();   // the note's own way back to the list
        assert.strictEqual(shown(), "list", "fixture: closed");
        go("B");
        assert.isOk(await wvT.waitFor(() => own() === "B", 4000), "fixture: B shown");
        go("A");
        assert.isOk(await wvT.waitFor(() => own() === "A", 4000), "fixture: A again");
        assert.deepEqual([shown(), !!nc.standaloneEditor], ["list", false]);
    });

    it("words typed just before a change of tab are kept in the note they were typed in", async () => {
        const { nc, go, pick, shown } = await open();
        await pick("A");
        const page = () => nc.standaloneEditor.querySelector("iframe#editor-view").contentWindow, V = "window._currentEditorInstance._editorCore.view";
        assert.isOk(await wvT.waitFor(() => { try { return wvT.pageEval(page(), V + ".state.doc.textContent.includes('pane note A')"); } catch (e) { return false; } }, 20000), "fixture: its text is there");
        const stored = (k) => Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [note[k].id]).then(String);
        wvT.pageEval(page(), "(function () { const v = " + V + "; v.dispatch(v.state.tr.insertText(' WVTYPED', v.state.doc.content.size - 1)); })()");
        assert.notInclude(await stored("A"), "WVTYPED", "fixture: not saved yet");
        go("B");
        await wvT.waitFor(() => shown() === "list", 4000);
        const b = wvT.budget(8000);
        while (!(await stored("A")).includes("WVTYPED") && !b.over()) await wvT.sleep(50);
        assert.include(await stored("A"), "WVTYPED", "in A's note");
        assert.notInclude(await stored("B"), "WVTYPED", "not in B's");
        assert.strictEqual(shown(), "list", "and it is not back in sight");
    });

    it("the keyboard does not stay in a note that went from sight, a document still loading in the other tab", async () => {
        const { w, nc, go, pick, shown } = await open();
        await pick("A");
        const there = () => nc.contains(w.document.activeElement), frame = nc.standaloneEditor.querySelector("iframe#editor-view");
        assert.isOk(await wvT.waitFor(() => { frame.focus(); return there(); }, 5000), "fixture: the keyboard in A's note");
        const t = tabOf(w, pdf.B), had = t.reader;
        // As a document that takes its time: its `focus` comes only once it is loaded.
        if (had) t.reader = { __proto__: had, focus: () => new Promise(() => {}) };
        try {
            go("B");
            assert.strictEqual(shown(), "list", "fixture: A's note went from sight");
            assert.isFalse(there(), "what is typed now is not typed in it");
        }
        finally { if (had) t.reader = had; }
    });

    it("a note made from the annotations of a paper left meanwhile does not open under the other one; it is there with its own", async () => {
        const { w, nc, go, shown } = await open();
        const a = new Zotero.Item("annotation");
        a.libraryID = pdf.A.libraryID;
        a.parentID = pdf.A.id;
        a.annotationType = "highlight";
        a.annotationText = "words";
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        const E = /** @type {any} */ (Zotero).EditorInstance, was = E.createNoteFromAnnotations;
        let made = null, letGo = null;
        E.createNoteFromAnnotations = async function (...args) { made = await was.apply(this, args); note.made = made; await new Promise((r) => { letGo = r; }); return made; };
        let done;
        try {
            done = nc._createNoteFromAnnotations(true);
            assert.isOk(await wvT.waitFor(() => letGo, 20000), "fixture: the note is being made");
        }
        finally { E.createNoteFromAnnotations = was; }
        assert.strictEqual(made.parentID, paper.A.id, "fixture: A's note");
        go("B");
        letGo();
        await done;
        assert.strictEqual(shown(), "list", "B shown: not A's new note");
        await wvT.sleep(1500);   // fixed-wait: an editor takes the keyboard once it is loaded
        assert.isFalse(nc.contains(w.document.activeElement) && nc.standaloneEditor.contains(w.document.activeElement), "nor the keyboard in it");
        go("A");
        assert.strictEqual(shown(), "made", "A again: its new note");
    });

    it("a note of another paper the user picks in the list stays until its own paper is left", async () => {
        const { w, go, pick, shown } = await open();
        assert.isOk(await wv._wvWTMountTab(w, pdf.C.id, { allowDuplicate: true, select: false, await: true }), "fixture: a third tab");
        await pick("B");
        const seen = [];
        for (const k of ["C", "A", "B", "C", "B"]) { go(k); seen.push(k + " " + shown()); }
        assert.deepEqual(seen, ["C B", "A B", "B B", "C list", "B B"]);
    });

    it("a tab whose document is gone does not show the note of the paper left", async () => {
        const { w, go, pick, shown } = await open();
        await pick("A");
        const t = tabOf(w, pdf.B);
        t.itemID = 2000000000;
        try {
            assert.isNotOk(Zotero.Items.get(t.itemID), "fixture: no such item");
            wv._wvWTSwitch(w, t.id);
            assert.strictEqual(shown(), "list");
        }
        finally { t.itemID = pdf.B.id; }
        go("A");
        assert.strictEqual(shown(), "A", "back with its own");
    });

    it("with a note's tab in front, or one whose document is gone, no paper of another tab is taken for the one shown", async () => {
        const { w, nc, own, go } = await open();
        assert.strictEqual(nc._getCurrentAttachment().id, pdf.A.id, "fixture: A's document");
        assert.isOk(await wv._wvWTMountTab(w, note.loose.id, { allowDuplicate: true, select: true, await: true }), "fixture: a note tab");
        assert.isNull(nc._getCurrentAttachment(), "the note's tab");
        nc.updateNotesListFromCache();
        assert.deepEqual([own(), nc.notesList.hasParent], ["", false], "no paper's own notes, and no button to add one");
        const t = tabOf(w, pdf.B);
        t.itemID = 2000000000;
        try { wv._wvWTSwitch(w, t.id); assert.isNull(nc._getCurrentAttachment(), "the document gone"); }
        finally { t.itemID = pdf.B.id; }
        go("A");
        assert.strictEqual(nc._getCurrentAttachment().id, pdf.A.id, "A again");
    });

    it("the keyboard does not stay in a note tab left, a document still loading in the other tab", async () => {
        const { w } = await open();
        assert.isOk(await wv._wvWTMountTab(w, note.loose.id, { allowDuplicate: true, select: true, await: true }), "fixture: a note tab");
        const n = tabOf(w, note.loose), t = tabOf(w, pdf.B), had = t.reader, frame = await wvT.waitFor(() => n.noteEditor.querySelector("iframe#editor-view"), 10000);
        assert.isOk(await wvT.waitFor(() => { frame.focus(); return n.noteEditor.contains(w.document.activeElement); }, 10000), "fixture: the keyboard in the note");
        t.reader = { __proto__: had, focus: () => new Promise(() => {}) };
        try {
            wv._wvWTSwitch(w, t.id);
            assert.isTrue(n.noteEditor.collapsed, "fixture: the note's tab is left");
            assert.isFalse(n.noteEditor.contains(w.document.activeElement));
        }
        finally { t.reader = had; }
    });

    for (const where of ["beside the document", "in a tab"]) {
        it("a note left before its editor is loaded does not take the keyboard later (" + where + ")", async () => {
            const { w, nc } = await open(), t = tabOf(w, pdf.B), had = t.reader;
            let ed;
            t.reader = { __proto__: had, focus: () => new Promise(() => {}) };   // nothing else takes it either
            try {
                if (where === "in a tab") {
                    assert.isOk(await wv._wvWTMountTab(w, note.loose.id, { allowDuplicate: true, select: true }), "fixture: a note tab");
                    ed = tabOf(w, note.loose).noteEditor;
                }
                else {
                    nc.notesList.dispatchEvent(new w.CustomEvent("note-click", { detail: { id: note.A.id } }));
                    ed = nc.standaloneEditor;
                }
                const early = !ed._editorInstance;
                wv._wvWTSwitch(w, t.id);
                assert.isOk(await wvT.waitFor(() => ed._editorInstance && ed._editorInstance._iframeWindow, 20000), "fixture: its editor came");
                await ed._editorInstance._initPromise;
                await wvT.sleep(800);   // fixed-wait: its own focus() comes after its editor
                assert.isFalse(ed.contains(w.document.activeElement), "left " + (early ? "before" : "after") + " its editor came");
            }
            finally { t.reader = had; }
        });
    }

    it("a note of no paper stays through a change of tab, as in Zotero", async () => {
        const { go, pick, shown, own } = await open();
        await pick("loose");
        go("B");
        await wvT.waitFor(() => own() === "B", 4000);
        assert.deepEqual([shown(), own()], ["loose", "B"]);
    });
});
