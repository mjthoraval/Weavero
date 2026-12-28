/* global describe, it, before, after, afterEach, assert, Zotero */

// Three ways a bookmark lost something without a word (review of 2026-12-23,
// r3-bookmarks 2, 3 and 4):
//  - a FOLDER of document bookmarks moved to the library: only the folder got
//    the source reference, so its pages, pins and selections no longer knew
//    their document and opened nothing;
//  - a library folder moved to a document was filed under This Document
//    whatever it held, and the section repair of the next start took every
//    item, collection and link out of it;
//  - the bookmark editor compared its comment field with the comment as it is
//    at Save, not as it was shown: an untouched field put an old comment back
//    over a newer one (a sync, an edit in the reader).
// And one of 2026-12-27: a move is one undo step in each list, linked. When one half
// left the history (a new action in its list, the limit), the other could still be
// redone or undone alone, and the bookmark was then in no list.
// Throw-away records in the runner's own store, removed again.

describe("Weavero — bookmark folders keep their references and places in a move; the editor writes only what was edited", () => {
    let wv, book, other, att;
    const made = [];
    const ownStubs = [];

    const stubPlugin = (name, fn) => {
        const own = Object.prototype.hasOwnProperty.call(wv, name);
        ownStubs.push({ name, own, orig: wv[name] });
        wv[name] = fn;
    };
    const unstubPlugin = () => {
        for (const s of ownStubs.splice(0).reverse()) { if (s.own) wv[s.name] = s.orig; else delete wv[s.name]; }
    };
    const storeKey = () => att.libraryID + ":" + att.itemKey;
    const shape = (nodes) => nodes.map(n => (n.type === "folder" ? { [n.name]: shape(n.children || []) } : n.label));
    const root = () => wv._bmRootArray();
    const url = (label) => ({ id: "wv-tr" + label, type: "url", url: "https://example.org/" + label, label });
    const page = (label, extra) => Object.assign({ id: "wv-tr" + label, type: "page", label, pageLabel: "3",
        location: { pageIndex: 2 }, position: { pageIndex: 2 } }, extra);
    const putInLibrary = async (rec) => { root().push(rec); made.push(rec.id); await wv._bmPersistSilent(); return rec.id; };
    const libToDoc = async (id) => {
        stubPlugin("_wvReaderAtt", () => att);
        await wv._wvBmTransferLibToDoc(id, true, null, null);
    };

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        for (const m of ["_bmInit", "_wvBmTransferDocToLib", "_wvBmTransferLibToDoc", "_bmMigrateSectionPlacement", "_bmShowBookmarkEditor"]) wvT.method(m);
        await wv._bmInit();
        // A plain item stands for the document: the store only needs its key to resolve.
        book = await wvT.createItem("book", { title: "WV transfer document" });
        other = await wvT.createItem("book", { title: "WV transfer target" });
        att = { libraryID: book.libraryID, itemKey: book.key };
    });

    afterEach(async () => {
        unstubPlugin();
        if (!att) return;
        delete wv._bmReaderStore()[storeKey()];
        for (const n of root().filter(x => made.includes(x.id) || /^WV Transfer/.test(x.name || ""))) await wv._bmRemove(n.id);
        await wv._bmPersistSilent();
    });

    after(async () => {
        if (book) await wvT.erase(book);
        if (other) await wvT.erase(other);
    });

    it("a folder moved from the document to the library: every page, pin and selection in it still names its document", async () => {
        wv._bmReaderStore()[storeKey()] = { local: [
            { id: "wv-trF", type: "folder", name: "WV Transfer F", _section: "local", children: [
                page("p1"),
                { id: "wv-trG", type: "folder", name: "G", _section: "local", children: [
                    Object.assign(page("s1"), { type: "text", text: "s1" }),
                    Object.assign(page("t1"), { type: "position" }),
                ] },
                // A selection that came from another document keeps ITS source.
                page("x1", { srcLibraryID: 1, srcItemKey: "WVOTHERD" }),
                url("u1"),
            ] },
        ], global: [] };
        await wv._wvBmTransferDocToLib({ id: "wv-trF", libraryID: att.libraryID, itemKey: att.itemKey }, true, null, null);
        const f = root().find(n => n.name === "WV Transfer F");
        assert.ok(f, "the folder is in the library");
        assert.deepEqual(shape([f]), [{ "WV Transfer F": ["p1", { G: ["s1", "t1"] }, "x1", "u1"] }], "whole");
        const g = f.children[1];
        for (const n of [f.children[0], ...g.children]) {
            assert.deepEqual([n.srcLibraryID, n.srcItemKey], [att.libraryID, att.itemKey], n.label + " names its document");
        }
        assert.strictEqual(f.children[2].srcItemKey, "WVOTHERD", "a source already there is kept");
        assert.isUndefined(f.children[3].srcItemKey, "a link needs none");
        assert.isUndefined(f._section);
        assert.isUndefined(g._section, "no section mark in the library, nested folders included");
        assert.isFalse(!!(wv._bmReaderStore()[storeKey()] || { local: [] }).local.length, "moved, not copied");
    });

    it("a library folder of items and links moved to a document stays whole through the next start", async () => {
        const id = await putInLibrary({ id: "wv-trL", type: "folder", name: "WV Transfer L", children: [
            { id: "wv-tri1", type: "item", libraryID: other.libraryID, itemKey: other.key, label: "i1" },
            { id: "wv-trN", type: "folder", name: "N", children: [url("u2")] },
            url("u3"),
        ] });
        await libToDoc(id);
        const whole = [{ "WV Transfer L": ["i1", { N: ["u2"] }, "u3"] }];
        const d = wv._bmReaderStore()[storeKey()];
        assert.deepEqual([shape(d.local), shape(d.global)], [[], whole], "filed under Elsewhere at once");
        stubPlugin("_bmPersistSilent", () => {});
        wv._bmMigrateSectionPlacement();   // what every start runs
        assert.deepEqual([shape(d.local), shape(d.global)], [[], whole], "and the repair of the next start leaves it alone");
        assert.isUndefined(root().find(n => n.id === id), "moved, not copied");
    });

    it("a folder that holds both kinds becomes one folder per section, and one undo step takes the move back", async () => {
        const src = { srcLibraryID: att.libraryID, srcItemKey: att.itemKey };
        const id = await putInLibrary({ id: "wv-trM", type: "folder", name: "WV Transfer M", children: [
            page("p2", src), url("u4"),
            { id: "wv-trO", type: "folder", name: "O", children: [page("p3", src)] },
        ] });
        const scope = wv._wvBmUndoScope("rb:" + storeKey());
        wv._wvUndoClear(scope); wv._wvUndoClear(wv._wvBmUndoScope("lib"));
        await libToDoc(id);
        const want = [[{ "WV Transfer M": ["p2", { O: ["p3"] }] }], [{ "WV Transfer M": ["u4"] }]];
        const d = wv._bmReaderStore()[storeKey()];
        assert.deepEqual([shape(d.local), shape(d.global)], want);
        assert.isUndefined(d.local[0].children[0].srcItemKey, "a page of this document is a plain local bookmark again");
        stubPlugin("_bmPersistSilent", () => {});
        wv._bmMigrateSectionPlacement();
        assert.deepEqual([shape(d.local), shape(d.global)], want, "unchanged at the next start");
        unstubPlugin();
        assert.isString(await wv._wvUndo(scope));
        const after = wv._bmReaderStore()[storeKey()] || { local: [], global: [] };
        assert.deepEqual([after.local.length, after.global.length], [0, 0], "both folders gone");
        assert.deepEqual(shape(root().filter(n => n.id === id)), [{ "WV Transfer M": ["p2", "u4", { O: ["p3"] }] }], "the library folder is back");
    });

    it("when the second folder cannot be written, nothing is moved: no half in the document, the library folder whole", async () => {
        const id = await putInLibrary({ id: "wv-trH", type: "folder", name: "WV Transfer H", children: [
            page("p4", { srcLibraryID: att.libraryID, srcItemKey: att.itemKey }), url("u5"),
        ] });
        const orig = wv._bmReaderAdd;
        let n = 0;
        stubPlugin("_bmReaderAdd", (...args) => {
            if (++n === 2) throw new Error("test: the second write fails");
            return orig.apply(wv, args);
        });
        await libToDoc(id);
        assert.strictEqual(n, 2, "both were tried");
        const d = wv._bmReaderStore()[storeKey()] || { local: [], global: [] };
        assert.deepEqual([shape(d.local), shape(d.global)], [[], []]);
        assert.deepEqual(shape(root().filter(x => x.id === id)), [{ "WV Transfer H": ["p4", "u5"] }]);
    });

    it("an empty library folder still goes to This Document", async () => {
        await libToDoc(await putInLibrary({ id: "wv-trE", type: "folder", name: "WV Transfer E", children: [] }));
        const d = wv._bmReaderStore()[storeKey()];
        assert.deepEqual([shape(d.local), shape(d.global)], [[{ "WV Transfer E": [] }], []]);
    });

    describe("one half of a move left the history: the other list does not run its half alone", () => {
        const NAME = "WV Transfer U";
        const docScope = () => wv._wvBmUndoScope("rb:" + storeKey()), libScope = () => wv._wvBmUndoScope("lib");
        /** How many folders of that name each list holds: [library, document]. */
        const where = () => {
            const d = wv._bmReaderStore()[storeKey()] || { local: [], global: [] };
            return [root(), [...d.local, ...d.global]].map(l => l.filter(n => n.name === NAME).length);
        };
        const actInLibrary = async (label) => { const r = url(label); root().push(r); made.push(r.id); await wv._bmPersist(); };
        const actInDocument = (label) => wv._bmReaderAdd(att.libraryID, att.itemKey, url(label), { allowDuplicate: false });
        const clear = () => { wv._wvUndoClear(docScope()); wv._wvUndoClear(libScope()); };
        const ways = [
            ["library to document", [1, 0], [0, 1], async () => {
                await libToDoc(await putInLibrary({ id: "wv-trU", type: "folder", name: NAME, children: [url("u6")] }));
            }],
            ["document to library", [0, 1], [1, 0], async () => {
                wv._bmReaderStore()[storeKey()] = { local: [{ id: "wv-trV", type: "folder", name: NAME, _section: "local", children: [page("p6")] }], global: [] };
                await wv._bmPersistSilent();
                await wv._wvBmTransferDocToLib({ id: "wv-trV", libraryID: att.libraryID, itemKey: att.itemKey }, true, null, null);
            }],
        ];
        const lists = [["library", actInLibrary, libScope, docScope], ["document", actInDocument, docScope, libScope]];

        afterEach(clear);

        for (const [way, before, after, move] of /** @type {any[]} */ (ways)) {
            for (const [list, act, own, other] of /** @type {any[]} */ (lists)) {
                it(way + ", undone, then a new action in the " + list + ": the other list has nothing to redo", async () => {
                    clear();
                    await move();
                    assert.deepEqual(where(), after, "moved");
                    assert.isString(await wv._wvUndo(own()));
                    assert.deepEqual(where(), before, "undone in both lists");
                    await act("n1");
                    assert.isNull(wv._wvUndoPeek(other()).redo, "no half on offer");
                    await wv._wvRedo(other());
                    assert.deepEqual(where(), before, "the folder is still in one list");
                });

                it(way + ", then the limit of the history reached in the " + list + ": the other list does not undo its half", async () => {
                    const steps = Zotero.Prefs.get("undoHistory.steps");
                    try {
                        Zotero.Prefs.set("undoHistory.steps", 2);
                        clear();
                        await move();
                        await act("n1");
                        assert.isString(wv._wvUndoPeek(other()).undo, "whole at the limit");
                        await act("n2");
                        assert.isNull(wv._wvUndoPeek(other()).undo, "no half on offer");
                        await wv._wvUndo(other());
                        assert.deepEqual(where(), after, "the folder is still in one list");
                    }
                    finally { Zotero.Prefs.set("undoHistory.steps", Number.isInteger(steps) ? steps : 100); }
                });
            }
        }
    });

    describe("the bookmark editor", () => {
        /** Open the editor with its dialog replaced: gives what it showed and its Save. */
        const open = async (entry, calls) => {
            /** @type {any} */
            let opts = null;
            stubPlugin("_bmShowEditDialog", (_doc, _win, o) => { opts = o; });
            await wv._bmShowBookmarkEditor(Zotero.getMainWindow(), entry, {
                rename: (t) => { calls.push("rename " + t); }, resetName: () => {}, setUrl: () => {},
                setComment: (c) => { calls.push("comment " + c); }, reRender: () => {},
            });
            assert.ok(opts, "the editor opened");
            return opts;
        };
        const fakeAnnotation = (comment) => {
            const ann = { annotationComment: comment, saves: 0, saveTx: async () => { ann.saves++; } };
            stubPlugin("_bmAnnotationItem", async () => ann);
            return ann;
        };
        const entry = () => ({ id: "wv-trA", type: "item", libraryID: 1, itemKey: "WVTRANNO", label: "old name" });

        it("an untouched comment field never puts an old annotation comment back", async () => {
            const calls = [], ann = fakeAnnotation("old");
            const o = await open(entry(), calls);
            ann.annotationComment = "newer, from a sync";
            await o.onSave("new name", o.commentValue, null);
            assert.deepEqual(calls, ["rename new name"], "the title is saved");
            assert.deepEqual([ann.annotationComment, ann.saves], ["newer, from a sync", 0], "the comment is not written");
        });

        it("an edited comment is saved", async () => {
            const ann = fakeAnnotation("old");
            const o = await open(entry(), []);
            await o.onSave("old name", "mine", null);
            assert.deepEqual([ann.annotationComment, ann.saves], ["mine", 1]);
        });

        it("the same for a bookmark's own comment", async () => {
            const calls = [], e = { id: "wv-trB", type: "url", url: "https://example.org/", label: "L", comment: "old" };
            const o = await open(e, calls);
            e.comment = "newer";
            await o.onSave("L", o.commentValue, null);
            assert.deepEqual(calls, []);
            await o.onSave("L", "mine", null);
            assert.deepEqual(calls, ["comment mine"]);
        });
    });
});
