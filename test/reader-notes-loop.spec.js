/* global describe, it, before, after, assert, Zotero, Services, wvT */
// The notes list of a separate reader window (Zotero 9 and 10; reader.ts
// _ensureReaderWindowItemPane) looks again once a second after an item changed, until it is
// shown: Zotero's own list does (notesContext.js _updateNotesList). Weavero stops it when the
// window closes, when its pane goes (the setting off) or is built again, and in destroy()
// (reader.ts _wvReaderNotesStop): the timer outlives the window, and each look read what a
// closed window, or a previous instance, had put there (2026-12-03; after a reload and a
// disable: zz-stale-instance-calls.spec.js).
describe("Weavero — a separate reader window's notes list stops looking", function () {
    this.timeout(120000);
    let wv, paper = null;
    const made = [], prefs = {};
    const WV = ["readerItemPane", "enableTabsAndWindows"];

    before(async function () {
        if (wvT.nativeWindows()) this.skip(); // version: Zotero 11 has no separate reader windows
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_ensureReaderWindowItemPane");
        for (const k of WV) { prefs[k] = Zotero.Prefs.get("weavero." + k); Zotero.Prefs.set("weavero." + k, true); }
        paper = await wvT.createItem("journalArticle", { title: "WV-TEST reader notes loop" });
    });

    after(async function () {
        for (const k of Object.keys(prefs)) {
            if (prefs[k] === undefined) Zotero.Prefs.clear("weavero." + k);
            else Zotero.Prefs.set("weavero." + k, prefs[k]);
        }
        wvT.purgeDeadReaders();
        await wvT.erase(...made, ...(paper ? [paper] : []));
    });

    /** A reader window of a new PDF under the paper, and how often its notes list looked. */
    async function open() {
        const pdf = await wvT.createTestPDFItem("wv-notes-loop", { parentItemID: paper.id });
        made.push(pdf);
        const reader = /** @type {any} */ (await Zotero.Reader.open(pdf.id, null, { openInWindow: true, allowDuplicate: true }));
        try { await reader._initPromise; } catch (e) {}
        const w = reader._window;
        const list = await wvT.waitFor(() => w.document.getElementById("wv-reader-notes-context"), 20000, 100);
        assert.ok(list, "fixture: the window's notes list");
        assert.ok(await wvT.waitFor(() => w.document.readyState === "complete" && list.libraryID === paper.libraryID, 10000, 100), "fixture: bound to the paper's library");
        const seen = { looks: 0 };
        const orig = list._isNotesListVisible;
        list._isNotesListVisible = function () { seen.looks++; return orig.apply(this, arguments); };
        return { reader, w, list, seen };
    }
    /** The paper changes: the list starts to look, once a second. */
    async function change(seen) {
        const n = seen.looks;
        paper.setField("extra", "WV-TEST " + Math.random());
        await paper.saveTx();
        assert.ok(await wvT.waitFor(() => seen.looks >= n + 2, 8000, 50), "fixture: the list looks again and again (" + (seen.looks - n) + ")");
    }
    async function quiet(seen, what) {
        // fixed-wait: the one look already due (a second's throttle) may still land.
        await wvT.sleep(1500);
        const n = seen.looks;
        // fixed-wait: three seconds of a check every second.
        await wvT.sleep(3200);
        assert.strictEqual(seen.looks - n, 0, what + ": no look any more");
    }

    it("after the window closes", async function () {
        const { w, seen } = await open();
        await change(seen);
        w.close();
        assert.ok(await wvT.waitFor(() => w.closed, 8000), "closed");
        await quiet(seen, "closed");
    });

    it("after its pane goes (the setting off), and after it is built again for another instance", async function () {
        const { reader, w, seen, list } = await open();
        try {
            await change(seen);
            Zotero.Prefs.set("weavero.readerItemPane", false);
            wv._ensureReaderWindowItemPane(reader);
            assert.isNull(w.document.getElementById("wv-reader-pane"), "fixture: the pane is gone");
            await quiet(seen, "the pane gone");
            Zotero.Prefs.set("weavero.readerItemPane", true);
            wv._ensureReaderWindowItemPane(reader);
            const list2 = await wvT.waitFor(() => w.document.getElementById("wv-reader-notes-context"), 5000, 50);
            assert.ok(list2 && list2 !== list, "fixture: a pane again");
            assert.ok(await wvT.waitFor(() => list2.libraryID === paper.libraryID, 5000, 50), "fixture: bound");
            const seen2 = { looks: 0 };
            const orig = list2._isNotesListVisible;
            list2._isNotesListVisible = function () { seen2.looks++; return orig.apply(this, arguments); };
            await change(seen2);
            // As a reload leaves it: built by another instance.
            w.document.getElementById("wv-reader-pane").dataset.wvBuild = "another instance";
            wv._ensureReaderWindowItemPane(reader);
            const list3 = w.document.getElementById("wv-reader-notes-context");
            assert.ok(list3 && list3 !== list2, "fixture: built again");
            assert.strictEqual(w.ZoteroContextPane.context.mode, "item", "the new pane's own context");
            await quiet(seen2, "the old pane's list");
        }
        finally {
            Zotero.Prefs.set("weavero.readerItemPane", true);
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
        }
    });

    it("the list of an open window still takes a change when it is shown", async function () {
        const { w, list } = await open();
        try {
            const note = new Zotero.Item("note");
            note.libraryID = paper.libraryID;
            note.setNote("<p>WV-TEST notes loop note</p>");
            await note.saveTx();
            made.push(note);
            w.ZoteroContextPane.context.mode = "notes";
            assert.strictEqual(w.ZoteroContextPane.context.mode, "notes", "shown");
            assert.ok(await wvT.waitFor(() => Array.from(list.cachedNotes || []).some(n => n.id === note.id), 8000, 100), "the new note is listed");
        }
        finally {
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
        }
    });
});
