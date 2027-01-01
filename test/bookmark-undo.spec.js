/* global describe, it, before, after, assert, Zotero */

// Bookmark undo (MJT 2026-10-01, slice 2): steps are recorded at the store's
// write choke point (`_bmPersist`) by diffing each store against its last
// persisted state -- record-level changes with anchored positions, so a step
// replays on whatever the tree looks like later and can be undone alone
// when later steps touched other ids. Automatic writes (label sync, folder
// expand / collapse) record nothing. One gesture that writes several times
// (a multi-row delete, a move between the document and the library) runs in
// a batch: one step per store, linked. Throw-away keys in the runner's own
// bookmarks.json; the library tree gets one folder that is removed again.

describe("Weavero — bookmark undo steps", () => {
    let wv, scopeD, scopeL;
    const att = { libraryID: 1, itemKey: "WVUNDOBM" };
    const key = "rb:" + att.libraryID + ":" + att.itemKey;
    const tree = () => { const d = wv._bmReaderDoc(att.libraryID, att.itemKey); return JSON.parse(JSON.stringify({ local: d.local, global: d.global })); };
    const strip = (t) => JSON.stringify(t, (k, v) => (k === "expanded" ? undefined : v));
    const labels = (nodes) => nodes.map(n => (n.type === "folder" ? "[" + n.name + "]" + labels(n.children || []).join("") : n.label));

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvBmUndoCapture !== "function") wvT.absent('!wv || typeof wv._wvBmUndoCapture !== "function"');
        await wv._bmInit();
        scopeD = wv._wvBmUndoScope(key); scopeL = wv._wvBmUndoScope("lib");
        for (const id of wv._bmReaderList(att.libraryID, att.itemKey).map(b => b.id)) await wv._bmReaderRemove(att.libraryID, att.itemKey, id);
        wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
    });

    after(async () => {
        if (!wv) return;
        try { const d = wv._bmReaderDoc(att.libraryID, att.itemKey); d.local.length = 0; d.global.length = 0; delete wv._bmReaderStore()[att.libraryID + ":" + att.itemKey]; } catch (e) {}
        try { for (const n of wv._bmRootArray().filter(x => x.type === "folder" && /^WV Undo Spec/.test(x.name))) await wv._bmRemove(n.id); } catch (e) {}
        await wv._bmPersistSilent();
        wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
    });

    const add = (label, i) => wv._bmReaderAdd(att.libraryID, att.itemKey, { type: "position", label, location: { pageIndex: i }, position: { pageIndex: i, rects: [[0, 0, 1, 1]] } });

    it("every user write records a labelled step; undo and redo restore the tree record by record", async () => {
        const a = await add("A", 0);
        assert.deepEqual(wv._wvUndoPeek(scopeD), { undo: "Add Bookmark", redo: null });
        const b = await add("B", 1);
        const c = await add("C", 2);
        const snap3 = strip(tree());
        await wv._bmReaderRename(att.libraryID, att.itemKey, b.id, "B2");
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Rename Bookmark");
        const fid = await wv._bmReaderAddFolder(att.libraryID, att.itemKey, "local", "F");
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Add Folder");
        await wv._bmReaderMove(att.libraryID, att.itemKey, c.id, fid, "into");
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Move Bookmark");
        assert.deepEqual(labels(tree().local), ["A", "B2", "[F]C"]);
        await wv._bmReaderMove(att.libraryID, att.itemKey, a.id, b.id, "after");
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Move Bookmark", "a reorder among siblings is a move");
        assert.deepEqual(labels(tree().local), ["B2", "A", "[F]C"]);
        const snapAll = strip(tree());
        // Expand / collapse is view state: no step.
        const n = wv._wvUndoStacks().get(scopeD).undo.length;
        await wv._bmReaderToggleFolder(att.libraryID, att.itemKey, fid);
        assert.strictEqual(wv._wvUndoStacks().get(scopeD).undo.length, n, "nothing recorded");
        // Walk back.
        assert.strictEqual(await wv._wvUndo(scopeD), "Move Bookmark");
        assert.deepEqual(labels(tree().local), ["A", "B2", "[F]C"], "reorder undone, anchored after its old neighbour");
        assert.strictEqual(await wv._wvUndo(scopeD), "Move Bookmark");
        assert.deepEqual(labels(tree().local), ["A", "B2", "C", "[F]"], "back out of the folder, at its old place");
        assert.strictEqual(await wv._wvUndo(scopeD), "Add Folder");
        assert.strictEqual(await wv._wvUndo(scopeD), "Rename Bookmark");
        assert.strictEqual(strip(tree()), snap3, "the tree is exactly what it was after the three adds");
        assert.strictEqual(await wv._wvUndo(scopeD), "Add Bookmark");
        assert.deepEqual(labels(tree().local), ["A", "B"]);
        // And forward again.
        for (let i = 0; i < 5; i++) assert.isString(await wv._wvRedo(scopeD));
        assert.strictEqual(strip(tree()), snapAll, "redo rebuilt the final tree");
        assert.isNull(await wv._wvRedo(scopeD));
    });

    it("deleting a folder with its contents is one step that restores parent and children; a multi-row delete is one batched step", async () => {
        const before = strip(tree());
        const f = tree().local.find(x => x.type === "folder");
        await wv._bmReaderRemove(att.libraryID, att.itemKey, f.id);
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Delete Folder", "the folder, not each descendant");
        assert.deepEqual(labels(tree().local), ["B2", "A"]);
        assert.strictEqual(await wv._wvUndo(scopeD), "Delete Folder");
        assert.strictEqual(strip(tree()), before, "folder and child back in place");
        const ids = tree().local.filter(x => x.type !== "folder").map(x => x.id);
        await wv._wvUndoBatch(async () => { for (const id of ids) await wv._bmReaderRemove(att.libraryID, att.itemKey, id); });
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Delete 2 Bookmarks", "one gesture, one step");
        assert.strictEqual(await wv._wvUndo(scopeD), "Delete 2 Bookmarks");
        assert.strictEqual(strip(tree()), before);
    });

    it("selective undo: a step below the top runs alone when nothing later touched its entries", async () => {
        wv._wvUndoClear(scopeD);
        const d = await add("D", 5);
        const a = tree().local.find(x => x.label === "A");
        await wv._bmReaderRename(att.libraryID, att.itemKey, a.id, "A-renamed");
        const list = wv._wvUndoList(scopeD, "undo");
        assert.deepEqual(list.map(r => r.label + "|" + r.independent), ["Rename Bookmark|true", "Add Bookmark|true"], "the add of D is independent of the rename of A");
        assert.strictEqual(await wv._wvUndoRunStep(scopeD, "undo", list[1].id), "Add Bookmark", "ran alone");
        assert.isUndefined(tree().local.find(x => x.id === d.id), "D is gone");
        assert.strictEqual(tree().local.find(x => x.id === a.id).label, "A-renamed", "the later rename stayed");
        assert.deepEqual(wv._wvUndoPeek(scopeD), { undo: "Rename Bookmark", redo: "Add Bookmark" });
        await wv._bmReaderRename(att.libraryID, att.itemKey, a.id, "A");   // a new action clears redo, and touches A again
        const list2 = wv._wvUndoList(scopeD, "undo");
        assert.deepEqual(list2.map(r => r.independent), [true, false], "the first rename is now covered by the second (same entry)");
        assert.isNull(await wv._wvUndoRunStep(scopeD, "undo", list2[1].id), "refused");
    });

    it("a move between the document and the library is ONE linked step across both stores", async () => {
        wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
        const src = tree().local.find(x => x.type !== "folder");
        const libBefore = wv._bmRootArray().length;
        await wv._wvBmTransferDocToLib({ id: src.id, libraryID: att.libraryID, itemKey: att.itemKey }, true, null, null);
        assert.strictEqual(wv._bmRootArray().length, libBefore + 1, "copied into the library");
        assert.isUndefined(tree().local.find(x => x.id === src.id), "removed from the document");
        const sd = wv._wvUndoTop(scopeD, "undo"), sl = wv._wvUndoTop(scopeL, "undo");
        assert.ok(sd && sl && sd.groupId && sd.groupId === sl.groupId, "twins share a group");
        assert.deepEqual([sd.label, sl.label], ["Move Bookmark", "Move Bookmark"]);
        assert.strictEqual(await wv._wvUndo(scopeL), "Move Bookmark", "undo from the library side...");
        assert.strictEqual(wv._bmRootArray().length, libBefore, "...takes the library copy away");
        assert.ok(tree().local.find(x => x.id === src.id), "...and puts the document's bookmark back (the twin ran)");
        assert.deepEqual([wv._wvUndoPeek(scopeD).redo, wv._wvUndoPeek(scopeL).redo], ["Move Bookmark", "Move Bookmark"]);
        assert.strictEqual(await wv._wvRedo(scopeD), "Move Bookmark", "redo from the document side...");
        assert.strictEqual(wv._bmRootArray().length, libBefore + 1, "...re-copies into the library (the twin ran)");
        await wv._wvUndo(scopeD);
        wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
    });

    // Undone from the document, the bookmark came back there and stayed in the library too (2026-12-29).
    it("moved to the library, then renamed there: undone from the document only once the new name is undone", async () => {
        wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
        const src = await add("Moved, then renamed", 3), libBefore = wv._bmRootArray().length;
        await wv._wvBmTransferDocToLib({ id: src.id, libraryID: att.libraryID, itemKey: att.itemKey }, true, null, null);
        const there = wv._bmRootArray()[libBefore];
        assert.isOk(there, "fixture: copied into the library");
        await wv._bmRenameBookmark(there.id, "newer name");
        const here = () => !!tree().local.find((x) => x.id === src.id), inLib = () => wv._bmRootArray().find((x) => x.id === there.id);
        try {
            assert.deepEqual([wv._wvUndoPeek(scopeD).undo, wv._wvUndoPeek(scopeL).undo], ["Move Bookmark", "Rename Bookmark"], "fixture");
            assert.isNull(await wv._wvUndo(scopeD), "not done");
            assert.deepEqual([here(), inLib() && inLib().label], [false, "newer name"], "in the library only, as it was");
            assert.deepEqual([wv._wvUndoPeek(scopeD).undo, wv._wvUndoPeek(scopeL).undo], ["Move Bookmark", "Rename Bookmark"], "both steps are still there");
            assert.strictEqual(await wv._wvUndo(scopeL), "Rename Bookmark");
            assert.strictEqual(await wv._wvUndo(scopeD), "Move Bookmark", "now the move");
            assert.deepEqual([here(), !!inLib()], [true, false], "in the document only");
        }
        finally {
            if (inLib()) await wv._bmRemove(there.id);
            if (here()) await wv._bmReaderRemove(att.libraryID, att.itemKey, src.id);
            wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
        }
    });

    // The document's half said "Delete Bookmark" and the library's "Add Bookmark": the user moved, and deleted nothing (2026-12-29).
    describe("a move between the document and the library says so in both lists", () => {
        const TO_LIB = "document to library", TO_DOC = "library to document";
        const page = (label, i) => ({ type: "position", label, location: { pageIndex: i }, position: { pageIndex: i, rects: [[0, 0, 1, 1]] } });
        const ofDoc = (rec) => Object.assign(rec, { srcLibraryID: att.libraryID, srcItemKey: att.itemKey });
        const web = (label) => ({ type: "url", label, url: "https://example.org/" + label });
        const folder = (children) => ({ type: "folder", name: "WV Undo Spec moved", children });
        const peek = () => [wv._wvUndoPeek(scopeD), wv._wvUndoPeek(scopeL)];
        let made, n = 0;
        const withIds = (rec) => Object.assign(rec, { id: "wv-undospec-" + (++n) }, rec.children ? { children: rec.children.map(withIds) } : {});

        beforeEach(() => { made = wv._bmRootArray().map((x) => x.id); });
        afterEach(async () => {
            for (const x of wv._bmRootArray().filter((x) => !made.includes(x.id)).map((x) => x.id)) await wv._bmRemove(x);
            // Its folders too: _bmReaderList names what is in them, and an empty one stayed for the case after.
            for (const x of [...tree().local, ...tree().global]) await wv._bmReaderRemove(att.libraryID, att.itemKey, x.id);
            wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
        });

        /** `recs` put in the list the gesture starts from, then each moved (or copied) to the other list, as one gesture. */
        const gesture = async (way, recs, isMove) => {
            const ids = [];
            for (const rec of recs.map(withIds)) {
                ids.push(rec.id);
                if (way === TO_LIB) await wv._bmReaderAdd(att.libraryID, att.itemKey, rec);
                else { wv._bmDoc.bookmarks.push(rec); await wv._bmPersist(); }
            }
            wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvReaderAtt"), orig = wv._wvReaderAtt;
            wv._wvReaderAtt = () => att;
            try {
                await wv._wvUndoBatch(async () => {
                    for (const id of ids) {
                        if (way === TO_LIB) await wv._wvBmTransferDocToLib({ id, libraryID: att.libraryID, itemKey: att.itemKey }, isMove, null, null);
                        else await wv._wvBmTransferLibToDoc(id, isMove, null, null);
                    }
                });
            }
            finally { if (own) wv._wvReaderAtt = orig; else delete wv._wvReaderAtt; }
        };

        for (const way of [TO_LIB, TO_DOC]) {
            const rec = (i) => (way === TO_LIB ? page("P" + i, i) : ofDoc(page("P" + i, i)));
            const moves = [
                { what: "a bookmark", recs: () => [rec(1)], label: "Move Bookmark" },
                { what: "two bookmarks", recs: () => [rec(1), rec(2)], label: "Move 2 Bookmarks" },
                { what: "a folder and what is in it", recs: () => [folder([rec(1), rec(2), folder([rec(3)])])], label: "Move Folder" },
            ];
            for (const { what, recs, label } of moves) {
                it(way + ", " + what + ": \"" + label + "\" in both, undone and redone too", async () => {
                    await gesture(way, recs(), true);
                    assert.deepEqual(peek(), [{ undo: label, redo: null }, { undo: label, redo: null }]);
                    assert.strictEqual(await wv._wvUndo(scopeD), label);
                    assert.deepEqual(peek(), [{ undo: null, redo: label }, { undo: null, redo: label }]);
                    assert.strictEqual(await wv._wvRedo(scopeL), label);
                    assert.deepEqual(peek(), [{ undo: label, redo: null }, { undo: label, redo: null }]);
                });
            }

            it(way + ", copied: one step, where the copy is, and it stays an add", async () => {
                const to = way === TO_LIB ? scopeL : scopeD, from = way === TO_LIB ? scopeD : scopeL;
                for (const { recs, label } of [{ recs: [rec(1)], label: "Add Bookmark" }, { recs: [rec(1), rec(2)], label: "Add 2 Bookmarks" }, { recs: [folder([rec(1), rec(2)])], label: "Add Folder" }]) {
                    await gesture(way, recs, false);
                    assert.deepEqual([wv._wvUndoPeek(to).undo, wv._wvUndoPeek(from).undo], [label, null]);
                }
            });
        }

        // Its page of this document and its web page go to two sections: two folders arrive, one was moved.
        it("library to document, a folder that becomes two there: \"Move Folder\" in both", async () => {
            await gesture(TO_DOC, [folder([ofDoc(page("P1", 1)), web("w1")])], true);
            assert.deepEqual([tree().local.length, tree().global.length], [1, 1], "fixture: one in each section");
            assert.deepEqual(peek().map((x) => x.undo), ["Move Folder", "Move Folder"]);
        });

        // The row is on screen until the first drop has written: the second one added another copy (2026-12-29).
        for (const way of [TO_LIB, TO_DOC]) it(way + ", the same row dropped twice at once: moved once, one copy, \"Move Bookmark\" in both; moved again later all the same", async () => {
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvReaderAtt"), orig = wv._wvReaderAtt;
            const there = () => [wv._bmRootArray().filter((x) => !made.includes(x.id)).length, tree().local.length + tree().global.length];
            const [, had] = there(), rec = withIds(way === TO_LIB ? page("P1", 1) : ofDoc(page("P1", 1)));
            if (way === TO_LIB) await wv._bmReaderAdd(att.libraryID, att.itemKey, rec);
            else { wv._bmDoc.bookmarks.push(rec); await wv._bmPersist(); }
            wv._wvUndoClear(scopeD); wv._wvUndoClear(scopeL);
            const drop = () => (way === TO_LIB ? wv._wvBmTransferDocToLib({ id: rec.id, libraryID: att.libraryID, itemKey: att.itemKey }, true, null, null) : wv._wvBmTransferLibToDoc(rec.id, true, null, null));
            const moved = way === TO_LIB ? [1, had] : [0, had + 1];
            wv._wvReaderAtt = () => att;
            try {
                await Promise.all([drop(), drop()]);
                assert.deepEqual(there(), moved, "in the library, in the document");
                assert.deepEqual(peek().map((x) => x.undo), ["Move Bookmark", "Move Bookmark"]);
                await wv._wvUndo(scopeD);
                await drop();
                assert.deepEqual(there(), moved, "the same row, once the first move is over");
            }
            finally { if (own) wv._wvReaderAtt = orig; else delete wv._wvReaderAtt; }
        });

        it("a bookmark deleted right after a move is a delete", async () => {
            await gesture(TO_LIB, [page("P1", 1)], true);
            await wv._bmRemove(wv._bmRootArray().find((x) => !made.includes(x.id)).id);
            assert.deepEqual(peek().map((x) => x.undo), ["Move Bookmark", "Delete Bookmark"]);
        });
    });

    it("the automatic label sync writes silently: labels may change, no step is recorded", async () => {
        wv._wvUndoClear(scopeD);
        const n = (wv._wvUndoStacks().get(scopeD) || { undo: [] }).undo.length;
        wv._bmReaderSyncLabels(att.libraryID, att.itemKey);   // position bookmarks take their page label
        await wv._bmPersistSilent();
        assert.strictEqual((wv._wvUndoStacks().get(scopeD) || { undo: [] }).undo.length, n, "nothing recorded");
        // ...and the next user write diffs against the synced state, not the stale one.
        const x = await add("X", 7);
        assert.strictEqual(wv._wvUndoPeek(scopeD).undo, "Add Bookmark", "one step, for the add alone");
        assert.deepEqual(wv._wvUndoTop(scopeD, "undo").data.changes.map(c => c.id), [x.id], "the synced labels are not part of it");
        await wv._wvUndo(scopeD);
        wv._wvUndoClear(scopeD);
    });

    // Survey §3.7 (2026-10-17): a silent write DURING a gesture was deferred
    // with the gesture's capture and recorded as part of the user's step --
    // the sync runs on every list render, i.e. in the middle of drops and
    // multi-adds. FAILED on 0.22.2-dev.51.
    it("an automatic label sync DURING a gesture never becomes part of the user's step", async () => {
        // A library bookmark derives its name from the live library, so the
        // sync always has something to correct: a stale default name.
        const s = await wv._bmReaderAdd(att.libraryID, att.itemKey, { type: "library", libraryID: Zotero.Libraries.userLibraryID, label: "S" });
        const entryOf = (id) => { const d = wv._bmReaderDoc(att.libraryID, att.itemKey); return (wv._bmLocate(id, d.local) || wv._bmLocate(id, d.global)).entry; };
        Object.assign(entryOf(s.id), { label: "stale", originalLabel: "stale", renamed: false });
        await wv._bmPersistSilent();
        wv._wvUndoClear(scopeD);
        let w;
        await wv._wvUndoBatch(async () => {
            w = await add("W", 12);
            wv._bmReaderSyncLabels(att.libraryID, att.itemKey);
        });
        assert.notStrictEqual(entryOf(s.id).label, "stale", "the sync corrected the name (the case this guards)");
        const top = wv._wvUndoTop(scopeD, "undo");
        assert.deepEqual(top.data.changes.map(c => c.id), [w.id], "the step holds the add alone");
        assert.strictEqual(top.label, "Add Bookmark");
        assert.strictEqual(await wv._wvUndo(scopeD), "Add Bookmark");
        assert.notStrictEqual(entryOf(s.id).label, "stale", "and its undo leaves the synced name alone");
        await wv._bmReaderRemove(att.libraryID, att.itemKey, s.id);
        wv._wvUndoClear(scopeD);
    });

    it("derived fields (the reading-order key) are never a step, and an undo keeps them", async () => {
        // MJT 2026-10-05: "Add selected text to bookmarks adds 2 entries:
        // Add and Edit" -- the second was the background sortIndex save.
        wv._wvUndoClear(scopeD);
        const y = await add("Y", 9);
        const n = wv._wvUndoStacks().get(scopeD).undo.length;
        const loc = wv._bmLocate(y.id, wv._bmReaderDoc(att.libraryID, att.itemKey).local);
        Object.assign(loc.entry, { sortIndex: "00009|000100|00050", sortIndexPos: [9, 1, 2], sortIndexAlgo: 8, _sortIndexTried: true });
        await wv._bmPersist();   // even a non-silent save of derived fields only
        assert.strictEqual(wv._wvUndoStacks().get(scopeD).undo.length, n, "no 'Edit Bookmark' step");
        await wv._bmReaderRename(att.libraryID, att.itemKey, y.id, "Y2");
        assert.strictEqual(await wv._wvUndo(scopeD), "Rename Bookmark");
        const e = wv._bmLocate(y.id, wv._bmReaderDoc(att.libraryID, att.itemKey).local).entry;
        assert.deepEqual([e.label, e.sortIndex], ["Y", "00009|000100|00050"], "the rename is undone, the derived key kept");
        await wv._wvUndo(scopeD);   // the add
        wv._wvUndoClear(scopeD);
    });

    it("the library tree records its own steps", async () => {
        const n0 = wv._bmRootArray().length;
        const fid = await wv._bmAddFolder("WV Undo Spec Folder");
        assert.strictEqual(wv._wvUndoPeek(scopeL).undo, "Add Folder");
        assert.strictEqual(await wv._wvUndo(scopeL), "Add Folder");
        assert.strictEqual(wv._bmRootArray().length, n0);
        assert.strictEqual(await wv._wvRedo(scopeL), "Add Folder");
        assert.ok(wv._bmLocate(fid), "back, with its id");
        await wv._bmRemove(fid);
        wv._wvUndoClear(scopeL);
    });
});
