/* global describe, it, before, after, assert, Zotero, Components, wvT */

// Survey §3.7 (2026-10-17): a gesture that writes several times is ONE undo
// step. These gestures each wrote N times (N adds, then N moves to the drop
// slot) and left N or 2N steps -- Ctrl+Z took one row back at a time:
// annotations / selections dropped on the Bookmarks list, a bookmark row
// copied from another document, a drop on the library-scope list, the "+"
// picker with several items, "Add These N Pages to Bookmarks" (thumbnails)
// and "Add to Bookmarks (N annotations)". Each FAILED on 0.22.2-dev.51.

describe("Weavero — a multi-write gesture is one undo step", function () {
    this.timeout(90000);
    let wv;

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
    });

    it("every multi-write gesture runs inside one undo batch (source contract)", () => {
        // The drop handlers batch their inner body; the others wrap the
        // writing loop. A batch is never held across a dialog (the depth is
        // global): the picker's batch starts after the dialog closed.
        for (const m of ["_wvReaderDropPayload", "_wvReaderDropBmRow", "_wvReaderLibAcceptDrop",
            "_wvReaderBookmarkAnnotations", "_setupThumbnailContextMenu"]) {
            assert.include(wvT.src(m), "_wvUndoBatch(", m);
        }
        const dlg = wvT.src("_wvReaderAddViaDialog");
        assert.isAbove(dlg.indexOf("_wvUndoBatch("), dlg.search(wvT.code("await io.deferred.promise")), "the picker's adds are batched after the dialog closed");
    });

    // The outline's gestures (recorded at the store's choke point since
    // §3.7): a multi-selection, or a position written then re-filed in
    // reading order, or a rename with its region -- each one step.
    it("every outline gesture that writes several times runs inside one undo batch (source contract)", () => {
        for (const m of ["_wvOutlineDeleteSelected", "_wvBmCopyTextToOutline", "_wvOutlineCleanSpacing",
            "_wvOutlineDismissSpacing", "_wvOutlineSetKind", "_wvOutlineDoResetName", "_wvOutlineEditPosition",
            "_wvOutlineBeginSelectRegion", "_wvOutlineEditPinPosition", "_wvOutlineShowEntryPin",
            "_wvOutlineShowDomEntryPin", "_wvOutlineEditRegion", "_wvOutlineChangeCase"]) {
            assert.include(wvT.src(m), "_wvUndoBatch(", m);
        }
        for (const m of ["_wvOutlineDoDelete", "_wvOutlineCreateEntry", "_wvOutlineAddFromSelection", "_wvBmCopyTextToOutline", "_wvOutlineDeleteSelected"]) {
            assert.notInclude(wvT.src(m), "_wvOutlineRecord", m + " records through the store, never by hand (a step would count twice)");
        }
    });

    describe("Add to Bookmarks (N annotations)", function () {
        let att, reader, scope;
        before(async function () {
            att = await wvT.createTestPDFItem("wv-undo-gestures");
            reader = await wvT.openReaderTab(att.id);
            if (!reader) throw new Error("reader did not open");
            scope = wv._wvBmUndoScope("rb:" + wv._bmReaderKey(att.libraryID, att.key));
            wv._wvUndoClear(scope);
        });
        after(async function () {
            try { for (const b of wv._bmReaderList(att.libraryID, att.key)) await wv._bmReaderRemove(att.libraryID, att.key, b.id); } catch (e) {}
            try { delete wv._bmReaderStore()[wv._bmReaderKey(att.libraryID, att.key)]; await wv._bmPersistSilent(); } catch (e) {}
            try { wv._wvUndoClear(scope); } catch (e) {}
            try { wvT.closeReaderTab(reader); } catch (e) {}
            try { await wvT.erase(att); } catch (e) {}
        });

        it("three annotations bookmarked at once: one step, and one undo takes all three back", async () => {
            const n0 = wv._bmReaderList(att.libraryID, att.key).length;
            await wv._wvReaderBookmarkAnnotations(reader.tabID, ["WVUNDOG1", "WVUNDOG2", "WVUNDOG3"], att.libraryID);
            assert.strictEqual(wv._bmReaderList(att.libraryID, att.key).length, n0 + 3, "three bookmarks added");
            const stack = wv._wvUndoStacks().get(scope);
            assert.strictEqual(stack.undo.length, 1, "one step, not three");
            assert.strictEqual(wv._wvUndoPeek(scope).undo, "Add 3 Bookmarks");
            assert.strictEqual(await wv._wvUndo(scope), "Add 3 Bookmarks");
            assert.strictEqual(wv._bmReaderList(att.libraryID, att.key).length, n0, "one undo, all three gone");
        });
    });

    // Review of 26 Dec 2026, G19. Zotero puts every annotation dragged, each with its document, in the drag's own data
    // (reader.js handleSetDataTransferAnnotations); Weavero's remembered key names one of them and no library.
    describe("annotations dragged from the reader's sidebar", function () {
        const KEYS = ["WVDRAGA1", "WVDRAGA2", "WVDRAGA3", "WVDRAGA4", "WVDRAGA5"];
        let att, reader, group, far;
        /** The drop of the annotations `list`, Weavero's key remembered from the drag's start. */
        const drop = (list) => {
            wv._wvDraggedAnnKey = KEYS[1];
            const data = { "zotero/annotation": list ? JSON.stringify(list) : "", "text/plain": list ? list.map((a) => a.text).join(" ") : "" };
            return wv._wvReaderReadDropPayload({ dataTransfer: { getData: (/** @type {string} */ t) => data[t] || "" } });
        };
        const doc = () => reader._iframeWindow.document;
        /** The Bookmarks tab of the reader's side pane, its list drawn. */
        const showList = async () => {
            reader._internalReader.toggleSidebar(true);
            const tab = await wvT.waitFor(() => doc().querySelector(".wv-bm-reader-tab"), 30000);
            assert.isOk(tab, "fixture: the Bookmarks tab");
            tab.click();
            assert.isOk(await wvT.waitFor(() => doc().querySelector(".wv-bm-reader-list"), 5000), "fixture: the list");
            wv._wvReaderRenderBmList(reader, doc());
        };
        const here = () => wv._bmReaderList(att.libraryID, att.key).map((b) => [b.libraryID, b.itemKey, b.label]);
        const clear = async () => { for (const b of wv._bmReaderList(att.libraryID, att.key).slice()) await wv._bmReaderRemove(att.libraryID, att.key, b.id); };
        const five = () => KEYS.map((id, i) => ({ id, text: "WV-TEST drag " + i, attachmentItemID: att.id }));

        before(async function () {
            for (const m of ["_wvReaderReadDropPayload", "_wvReaderDropPayload", "_wvReaderLibAcceptDrop"]) wvT.method(m);
            att = await wvT.createTestPDFItem("wv-drag-many");
            reader = await wvT.openReaderTab(att.id);
            if (!reader) throw new Error("reader did not open");
            // Zotero gives the focus to the page once its view is ready (test/reader-field-keep.spec.js is about that).
            await Components.utils.waiveXrays(reader._internalReader)._primaryView.initializedPromise;
            // A local group of the throwaway profile: a random id, never a real group's.
            let gid = 0;
            do gid = Zotero.Utilities.rand(100000, 1000000); while (Zotero.Groups.getLibraryIDFromGroupID(gid));
            group = /** @type {any} */ (new Zotero.Group());
            Object.assign(group, { id: gid, name: "wv-drag-group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
            await group.saveTx();
            far = new Zotero.Item("book");
            far.libraryID = group.libraryID;
            far.setField("title", "WV-TEST drag, a document of a group");
            await far.saveTx();
            await wv._bmInit();
        });
        after(async function () {
            wv._wvDraggedAnnKey = null;
            try { await clear(); delete wv._bmReaderStore()[wv._bmReaderKey(att.libraryID, att.key)]; } catch (e) {}
            try { wv._bmDoc.bookmarks = wv._bmDoc.bookmarks.filter((b) => !KEYS.includes(b.itemKey)); await wv._bmPersistSilent(); } catch (e) {}
            try { wv._wvUndoClear(wv._wvBmUndoScope("rb:" + wv._bmReaderKey(att.libraryID, att.key))); } catch (e) {}
            try { wvT.closeReaderTab(reader); } catch (e) {}
            try { await group.eraseTx(); } catch (e) {}
            try { await wvT.erase(att); } catch (e) {}
        });

        it("five selected: five bookmarks in the document's list", async () => {
            await clear();
            await wv._wvReaderDropPayload(reader, doc(), drop(five()));
            assert.sameDeepMembers(here(), KEYS.map((k, i) => [att.libraryID, k, "WV-TEST drag " + i]));
        });

        it("five selected: five bookmarks in the library's list", async () => {
            assert.isTrue(await wv._wvReaderLibAcceptDrop(reader, doc(), drop(five()), null));
            assert.sameMembers(wv._bmDoc.bookmarks.filter((b) => KEYS.includes(b.itemKey)).map((b) => b.itemKey), KEYS);
            wv._bmDoc.bookmarks = wv._bmDoc.bookmarks.filter((b) => !KEYS.includes(b.itemKey));
        });

        it("one of another library's document: stored with its own library, in both lists", async () => {
            const one = [{ id: KEYS[1], text: "WV-TEST far", attachmentItemID: far.id }];
            await clear();
            await wv._wvReaderDropPayload(reader, doc(), drop(one));
            assert.deepEqual(here(), [[group.libraryID, KEYS[1], "WV-TEST far"]]);
            await wv._wvReaderLibAcceptDrop(reader, doc(), drop(one), null);
            assert.deepEqual(wv._bmDoc.bookmarks.filter((b) => b.itemKey === KEYS[1]).map((b) => b.libraryID), [group.libraryID]);
        });

        it("a drag with no data of its own: the remembered annotation", async () => {
            await clear();
            await wv._wvReaderDropPayload(reader, doc(), drop(null));
            assert.deepEqual(here().map((b) => b.slice(0, 2)), [[att.libraryID, KEYS[1]]]);
        });

        it("a bookmark's name being typed in its row stays when the list is drawn again by itself; its end draws the list", async () => {
            await clear();
            const b = await wv._bmReaderAdd(att.libraryID, att.key, { type: "item", libraryID: far.libraryID, itemKey: far.key, label: "WV-TEST first name" });
            await showList();
            const rowOf = (id) => doc().querySelector(".wv-bm-reader-row[data-wv-bm-id='" + id + "']"), row = () => rowOf(b.id);
            const field = () => /** @type {any} */ (doc().querySelector(".wv-bm-rename-input"));
            assert.ok(await wvT.waitFor(row, 5000), "fixture: the bookmark's row");
            const start = () => { wv._wvBmStartInlineRename(reader, doc(), row(), { att: { libraryID: att.libraryID, itemKey: att.key }, entry: wv._bmReaderList(att.libraryID, att.key).find((x) => x.id === b.id) }); return field(); };
            const input = start();
            input.value = "WV-TEST half";
            wv._wvReaderRenderBmList(reader, doc());
            assert.isTrue(field() === input && input.isConnected, "the field is still there");
            input.value = "WV-TEST whole name";
            input.dispatchEvent(new (doc().defaultView.KeyboardEvent)("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.ok(await wvT.waitFor(() => !field() && row() && row().textContent.includes("WV-TEST whole name"), 5000), "saved, and drawn");
            // What comes while a name is typed is drawn at its end, whichever it is.
            const comes = async (label) => {
                const n = await wv._bmReaderAdd(att.libraryID, att.key, { type: "item", libraryID: far.libraryID, itemKey: far.key, label });
                wv._wvReaderRenderBmList(reader, doc());
                assert.isFalse(!!rowOf(n.id), "not drawn yet");
                return () => rowOf(n.id);
            };
            const name = () => wv._bmReaderList(att.libraryID, att.key).find((x) => x.id === b.id).label;
            start().value = "WV-TEST not kept";
            let other = await comes("WV-TEST second");
            field().dispatchEvent(new (doc().defaultView.KeyboardEvent)("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            assert.ok(await wvT.waitFor(() => !field() && row() && other(), 5000), "left with Escape: drawn, with what came");
            // Zotero's reader gives the keys back to its page from a timer its Escape sets (keyboard-manager.js), which ends a
            // field opened within those few milliseconds: that timer first, then the next field.
            await new Promise((done) => reader._iframeWindow.setTimeout(done, 0));
            assert.strictEqual(name(), "WV-TEST whole name", "Escape: nothing saved");
            assert.include(row().textContent, "WV-TEST whole name");
            start().value = "WV-TEST clicked away";
            other = await comes("WV-TEST third");
            doc().body.dispatchEvent(new (doc().defaultView.PointerEvent)("pointerdown", { bubbles: true, cancelable: true }));
            assert.ok(await wvT.waitFor(() => !field() && row() && row().textContent.includes("WV-TEST clicked away") && other(), 5000), "a click outside: saved, and drawn with what came");
            assert.strictEqual(name(), "WV-TEST clicked away");
        });

        it("a name left open does not hold back the list of the document the reader shows next", async () => {
            await clear();
            const b = await wv._bmReaderAdd(att.libraryID, att.key, { type: "item", libraryID: far.libraryID, itemKey: far.key, label: "WV-TEST here" });
            const there = await wv._bmReaderAdd(far.libraryID, far.key, { type: "item", libraryID: far.libraryID, itemKey: far.key, label: "WV-TEST there" });
            const rowOf = (id) => doc().querySelector(".wv-bm-reader-row[data-wv-bm-id='" + id + "']"), was = wv._wvReaderAtt;
            try {
                await showList();
                assert.ok(await wvT.waitFor(() => rowOf(b.id), 5000), "fixture: the bookmark's row");
                wv._wvBmStartInlineRename(reader, doc(), rowOf(b.id), { att: { libraryID: att.libraryID, itemKey: att.key }, entry: b });
                wv._wvReaderAtt = function (r) { return r === reader ? { libraryID: far.libraryID, itemKey: far.key, att: far } : was.call(this, r); };
                wv._wvReaderRenderBmList(reader, doc());
                assert.ok(await wvT.waitFor(() => rowOf(there.id) && !rowOf(b.id) && !doc().querySelector(".wv-bm-rename-input"), 5000), "the other document's list");
            }
            finally {
                delete wv._wvReaderAtt; if (wv._wvReaderAtt !== was) wv._wvReaderAtt = was;
                await wv._bmReaderRemove(far.libraryID, far.key, there.id);
                wv._wvReaderRenderBmList(reader, doc());
            }
        });

        it("a paper, a collection, a saved search or a library dropped from Zotero's lists: a bookmark of it, in both lists", async () => {
            const lib = Zotero.Libraries.userLibraryID;
            const c = /** @type {any} */ (new Zotero.Collection()); c.libraryID = lib; c.name = "WV-TEST drag folder"; await c.saveTx({ skipSelect: true });
            const s = /** @type {any} */ (new Zotero.Search()); s.libraryID = lib; s.name = "WV-TEST drag search"; s.addCondition("title", "contains", "drop"); await s.saveTx({ skipSelect: true });
            const payload = (data) => { wv._wvDraggedAnnKey = null; return wv._wvReaderReadDropPayload({ dataTransfer: { types: Object.keys(data), getData: (/** @type {string} */ t) => data[t] || "" } }); };
            const quick = "Thoranel, M.-J. WV-TEST drag, a document of a group.";
            const kinds = [["a paper", { "zotero/item": String(far.id), "text/plain": quick }, ["item", far.libraryID, far.key, "WV-TEST drag, a document of a group"]],
                ["a collection", { "zotero/collection": String(c.id) }, ["collection", lib, c.key, c.name]],
                ["a saved search", { "zotero/search": String(s.id) }, ["treerow", lib, "S" + s.id, s.name]],
                ["a library", { "weavero/library": String(group.libraryID) }, ["library", group.libraryID, undefined, "wv-drag-group"]]];
            const of = (b) => [b.type, b.libraryID, b.itemKey || b.collectionKey || b.rowID, b.label];
            const libList = () => wv._bmDoc.bookmarks, kept = libList().map((b) => b.id), made = () => libList().filter((b) => !kept.includes(b.id));
            try {
                for (const [what, data, want] of /** @type {Array<[string, any, any]>} */ (kinds)) {
                    assert.isTrue(wv._wvReaderDragHasBookmarkable({ types: Object.keys(data) }), what + ": taken");
                    await clear();
                    await wv._wvReaderDropPayload(reader, doc(), payload(data));
                    assert.deepEqual(wv._bmReaderList(att.libraryID, att.key).map(of), [want], what + ", the document's list");
                    assert.isTrue(await wv._wvReaderLibAcceptDrop(reader, doc(), payload(data), null));
                    assert.deepEqual(made().map(of), [want], what + ", the library's list");
                    for (const b of made()) await wv._bmRemove(b.id);
                }
                // A bookmark's row dragged from Weavero's own lists holds its id as text: no bookmark named by it.
                await clear();
                await wv._wvReaderDropPayload(reader, doc(), payload({ "text/plain": "wv-Ab3dEf9h" }));
                await wv._wvReaderLibAcceptDrop(reader, doc(), payload({ "text/plain": "wv-Ab3dEf9h" }), null);
                assert.deepEqual([wv._bmReaderList(att.libraryID, att.key).length, made().length], [0, 0], "an id is not a text");
                await wv._wvReaderDropPayload(reader, doc(), payload({ "text/plain": "WV-TEST words" }));
                assert.deepEqual(wv._bmReaderList(att.libraryID, att.key).map((b) => [b.type, b.label]), [["text", "WV-TEST words"]], "a text still is");
                assert.isFalse(wv._wvReaderDragHasBookmarkable({ types: ["zotero/tab", "zotero/item"] }), "a tab: as before");
            }
            finally {
                await clear();
                for (const b of made()) await wv._bmRemove(b.id);
                await c.eraseTx(); await s.eraseTx();
            }
        });

        it("both lists shown, a search only a library bookmark matches: it is listed, and nothing says there is no match", async () => {
            await clear();
            const query = wv._wvReaderBmQuery, node = { id: "wv-Test0G20", type: "library", libraryID: group.libraryID, label: "WV-TEST zanzibar", renamed: true, created: new Date().toISOString() };
            await showList();
            wv._bmDoc.bookmarks.push(node);
            let words = "";
            wv._wvReaderBmQuery = () => words;
            const seen = () => [!!Array.from(doc().querySelectorAll(".wv-bm-reader-list .wv-bm-reader-label")).find((x) => x.textContent.includes("zanzibar")), !!doc().querySelector(".wv-bm-reader-list > .wv-bm-reader-empty")];
            try {
                await wvT.withPref("weavero.readerBmScope", "both", async () => {
                    words = "zanzibar"; wv._wvReaderRenderBmList(reader, doc());
                    assert.deepEqual(seen(), [true, false]);
                    words = "quetzalcoatl"; wv._wvReaderRenderBmList(reader, doc());
                    assert.deepEqual(seen(), [false, true], "matched nowhere: said");
                });
            }
            finally {
                if (Object.prototype.hasOwnProperty.call(wv, "_wvReaderBmQuery")) delete wv._wvReaderBmQuery;
                if (wv._wvReaderBmQuery !== query) wv._wvReaderBmQuery = query;
                wv._bmDoc.bookmarks = wv._bmDoc.bookmarks.filter((b) => b !== node && b.id !== node.id);
                wv._wvReaderRenderBmList(reader, doc());
            }
        });
    });
});
