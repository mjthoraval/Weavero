/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, IOUtils, PathUtils, Services, wvT */

// A command of the user's on items that Zotero does not save, and that nothing said (after test/saves-not-silent.spec.js,
// which is about Weavero's own files and settings): related items added, removed, or handed to the annotation a
// conversion made; the default attachment set or taken off; the comment typed in a bookmark's edit window, which went
// with the window. Zotero refuses such a save when its database does, and each time in a group the user only reads or
// on an annotation someone else made in a group. The refusal is said each time, the items stay what the database has,
// and the typed comment stays in its window. The next one that is saved closes the notice.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/saves/<name>-<light|dark>-z<major>.png.

describe("Weavero — a command on items that Zotero refuses is not passed over in silence", function () {
    this.timeout(30000);
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let A;
    /** @type {any} */ let B;
    /** @type {any} */ let ann;
    /** @type {any} */ let att;
    /** @type {Array<() => unknown>} */ const undo = [];
    /** @type {string[]} */ let logged = [];
    const STORES = ["related", "defatt", "comment"];
    const toast = (store) => win.document.getElementById("wv-" + store + "-unsaved-toast");
    const closeAll = () => {
        for (const s of STORES) { const t = toast(s); if (t) t.click(); }
        // Left open, it lay over the page of a later file (letter-ink.spec.js, 2026-12-30).
        /** @type {any} */ (win.document.querySelector(".wv-relations-popup")?.closest(".wv-popup-overlay"))?.hidePopup?.();
    };
    const put = (o, k, v) => {
        const had = Object.prototype.hasOwnProperty.call(o, k), prev = o[k];
        o[k] = v;
        const back = () => { if (had) o[k] = prev; else delete o[k]; };
        undo.push(back);
        return back;
    };
    /** Zotero's database refuses to write `item`, inside Zotero's own save. */
    const refuse = (item) => put(item, "_saveData", async () => { throw new Error("database is locked (simulated)"); });
    /** Zotero does not let the user edit `item`, as another member's annotation in a group. */
    const noRight = (item) => put(item, "isEditable", () => false);
    /** The keys related to `item` that the database has. */
    const onDisk = async (item) => (await Zotero.DB.columnQueryAsync("SELECT object FROM itemRelations WHERE itemID=?", [item.id])).map((u) => String(u).split("/").pop());
    const related = async (a, b) => [a.relatedItems.includes(b.key), b.relatedItems.includes(a.key), (await onDisk(a)).includes(b.key), (await onDisk(b)).includes(a.key)];
    const NO = [false, false, false, false], YES = [true, true, true, true];
    const REFUSED = "Zotero did not accept this change", RIGHTS = "you do not have the right to edit this item";
    const note = async (html) => { const n = /** @type {any} */ (new Zotero.Item("note")); n.setNote(html); await n.saveTx(); return n; };

    async function shot(el, name) {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const out = PathUtils.join(Services.env.get("WV_TEST_OUT"), "saves");
        await IOUtils.makeDirectory(out, { ignoreExisting: true, createAncestors: true });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                await wvT.sleep(400);   // fixed-wait: the theme's repaint has no signal
                const r = el.getBoundingClientRect();
                const bmp = await wvT.picture(win, new win.DOMRect(Math.max(0, r.left - 12), Math.max(0, r.top - 12), r.width + 24, r.height + 24), 2);
                const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((ok) => c.toBlob(ok));
                await IOUtils.write(PathUtils.join(out, name + (dark ? "-dark" : "-light") + "-z" + parseInt(Zotero.version, 10) + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); }
    }

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        for (const m of ["_wvBlAddRelated", "_addRelatedItemDialog", "_removeRelatedItem", "openRelationsPopup", "_wvAnnMoveRelated", "_wvTrAddRelation", "_wvSetDefaultChild", "_wvDefChildMenuRun", "_bmShowBookmarkEditor"]) wvT.method(m);
        A = await wvT.createItem("book", { title: "WV-TEST-SAY one" });
        B = await wvT.createItem("bookSection", { title: "WV-TEST-SAY two" });
        att = await wvT.createTestPDFItem("wv-say");
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = att.libraryID;
        ann.parentID = att.id;
        ann.annotationType = "highlight";
        ann.annotationText = "wv-say text";
        ann.annotationComment = "as it was";
        ann.annotationColor = "#ffd400";
        ann.annotationSortIndex = "00000|000400|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390, 400, 402]] });
        await ann.saveTx();
        // One relation saved first. In a library that never had one, a refusal takes "dc:relation" out of Zotero's
        // database again but not out of its cache (cachedTypes.js add), and every relation is refused until a restart.
        await wv._wvBlAddRelated(A, B, win);
        assert.deepEqual(await related(A, B), YES, "fixture: relations can be saved");
    });

    after(async () => { await wvT.erase(ann, att, A, B); });

    const unrelate = async () => { for (const [x, y] of [[A, B], [B, A], [ann, A], [A, ann]]) if (x.removeRelatedItem(y)) await x.saveTx(); };

    beforeEach(async () => {
        await unrelate();
        closeAll();
        logged = [];
        const Z = /** @type {any} */ (Zotero), log = Z.logError;
        put(Z, "logError", (e) => { logged.push(String(e)); if (!/simulated|Cannot edit item/.test(String(e))) log.call(Z, e); });
    });

    afterEach(async () => {
        while (undo.length) /** @type {() => unknown} */ (undo.pop())();
        closeAll();
        win.document.getElementById("wv-bm-editdlg-panel")?.remove();
        await unrelate();
    });

    it("Add as Related from a reference: said, nothing half related; saved the next time, the notice is gone", async () => {
        const again = refuse(B);
        await wv._wvBlAddRelated(A, B, win);
        const t = toast("related");
        assert.ok(t, "said");
        assert.include(t.textContent, REFUSED);
        assert.include(t.textContent, "Related");
        assert.deepEqual(await related(A, B), NO, "the first item, saved before the refusal, shows no relation the database gave up");
        assert.ok(logged.some((x) => x.includes("simulated")), "and in the error log, with its reason");
        await shot(t, "related");
        t.click();
        await wv._wvBlAddRelated(A, B, win);
        assert.ok(toast("related"), "asked again and refused again: said again");
        again();
        await wv._wvBlAddRelated(A, B, win);
        assert.isNull(toast("related"), "saved: the notice is gone");
        assert.deepEqual(await related(A, B), YES);
    });

    it("Add Related…: said after the choice; with no right to edit, before it", async () => {
        let asked = 0;
        put(win, "openDialog", (_url, _name, _features, io) => { asked++; io.dataOut = [B.id]; io.deferred.resolve(); });
        const again = refuse(B);
        await wv._addRelatedItemDialog([A], win);
        assert.ok(toast("related"), "said");
        assert.include(toast("related").textContent, REFUSED);
        assert.deepEqual(await related(A, B), NO);
        again();
        toast("related").click();
        const mine = noRight(A);
        await wv._addRelatedItemDialog([A], win);
        assert.equal(asked, 1, "nothing to choose for");
        assert.include(toast("related").textContent, RIGHTS);
        await shot(toast("related"), "related-rights");
        mine();
        await wv._addRelatedItemDialog([A], win);
        assert.deepEqual([asked, toast("related"), await related(A, B)], [2, null, YES]);
    });

    it("the relation taken off in the popup: said, and its row stays; taken off the next time", async () => {
        await wv._wvBlAddRelated(ann, A, win);
        assert.deepEqual(await related(ann, A), YES, "fixture");
        const rows = () => win.document.querySelectorAll(".wv-relations-popup .wv-rel-row").length;
        const minus = () => win.document.querySelector(".wv-relations-popup .wv-rel-remove").click();
        wv.openRelationsPopup(ann, { win, anchorScreen: { x: win.screenX + 60, y: win.screenY + 60 } });
        assert.equal(rows(), 1, "fixture: the popup");
        const again = noRight(A);
        minus();
        const t = await wvT.waitFor(() => toast("related"), 5000, 20);
        assert.ok(t, "said");
        assert.include(t.textContent, RIGHTS, "the other item's rights count too");
        assert.equal(rows(), 1, "its row stays");
        assert.deepEqual(await related(ann, A), YES, "both sides still name each other");
        again();
        minus();
        assert.isOk(await wvT.waitFor(() => !toast("related") && rows() === 0, 5000, 20), "taken off: no row, no notice");
        assert.deepEqual(await related(ann, A), NO);
    });

    // A second reading of 1.4.0, 2026-12-31 (02-11A n. 8): the popup came back over what the user did next.
    describe("a relation taken off in the popup, saved late", () => {
        const box = () => win.document.querySelector(".wv-relations-popup")?.closest(".wv-popup-overlay");
        const shows = () => (box() && box().style.display !== "none" ? box().querySelectorAll(".wv-rel-row").length : null);
        const open = (of) => wv.openRelationsPopup(of, { win, anchorScreen: { x: win.screenX + 60, y: win.screenY + 60 } });
        /** @type {any} */
        let other = null, go = () => {};
        before(async () => {
            other = /** @type {any} */ (new Zotero.Item("annotation"));
            for (const k of ["libraryID", "parentID"]) other[k] = ann[k];
            for (const [k, v] of Object.entries({ annotationType: "highlight", annotationText: "wv-say other", annotationColor: "#ffd400", annotationSortIndex: "00000|000500|00000", annotationPosition: JSON.stringify({ pageIndex: 0, rects: [[100, 290, 400, 302]] }) })) other[k] = v;
            await other.saveTx();
            await wv._wvBlAddRelated(other, B, win);
        });
        beforeEach(async () => {
            await wv._wvBlAddRelated(ann, A, win);
            const real = wv._removeRelatedItem, held = new Promise((r) => { go = () => r(undefined); });
            put(wv, "_removeRelatedItem", async function (...a) { await held; return real.apply(wv, a); });
            open(ann);
            assert.equal(shows(), 1, "fixture: the popup");
            box().querySelector(".wv-rel-remove").click();
        });
        const saved = async () => {
            go();
            assert.isOk(await wvT.waitFor(() => !ann.relatedItems.includes(A.key), 5000, 20), "fixture: taken off");
            await wvT.sleep(300);   // fixed-wait: the popup would be drawn by then
        };
        it("the popup closed meanwhile stays closed", async () => {
            box().hidePopup();
            assert.isNull(shows(), "fixture: closed");
            await saved();
            assert.isNull(shows());
        });
        it("another annotation's popup opened meanwhile stays", async () => {
            open(other);
            assert.equal(shows(), 1, "fixture: the other's");
            await saved();
            assert.equal(shows(), 1);
        });
        it("still open: its row goes", async () => {
            await saved();
            assert.equal(shows(), 0);
        });
    });

    it("Add Relation ▸ Part Of…: said, and the type is not kept", async () => {
        refuse(A);
        let err = null;
        try { await wv._wvTrAddRelation(win, B, [A], "partOf"); }
        catch (e) { err = e; }
        assert.match(String(err), /simulated/, "the caller still hears it");
        assert.ok(toast("related"), "said");
        assert.include(toast("related").textContent, REFUSED);
        assert.deepEqual(await related(A, B), NO);
    });

    it("a converted annotation that does not get the related items: said, with their names, until read", async () => {
        const reader = { _window: win, _instanceID: "wv-test-say", _iframeWindow: null }, said = () => toast("moved-" + ann.key);
        const again = refuse(ann);
        await wv._wvAnnMoveRelated(reader, ann.libraryID, ann.key, [A.key], []);
        const t = said();
        assert.ok(t, "said");
        undo.push(() => said()?.click());
        assert.include(t.textContent, REFUSED);
        assert.match(t.textContent, /The converted annotation was related to:\s*WV-TEST-SAY one/, "what to relate again, and what that name is");
        assert.deepEqual(await related(ann, A), NO);
        await shot(t, "related-converted");
        await wv._wvBlAddRelated(A, B, win);
        assert.ok(said(), "another relation saved does not take the names away");
        t.click();
        // Nothing the user made is lost: the way from the old key only.
        await wv._wvAnnMoveRelated(reader, ann.libraryID, ann.key, [], ["http://zotero.org/users/local/wvtest/items/WVOLDKEY"]);
        assert.isNull(said(), "no related items: the error log only");
        assert.ok(logged.some((x) => x.includes("simulated")));
        again();
        await wv._wvAnnMoveRelated(reader, ann.libraryID, ann.key, [A.key], []);
        assert.deepEqual([said(), await related(ann, A)], [null, YES]);
    });

    it("related only to one converted with it, and not saved: said too, with its name", async () => {
        const reader = { _window: win, _instanceID: "wv-test-say", _iframeWindow: null }, said = () => toast("moved-" + ann.key);
        const run = () => wv._wvAnnMoveRelated(reader, ann.libraryID, ann.key, ["WVPAIR01"], [], new Map([["WVPAIR01", A.key]]));
        const again = refuse(ann);
        await run();
        undo.push(() => said()?.click());
        assert.ok(said(), "said");
        assert.match(said().textContent, /WV-TEST-SAY one/, "what to relate again");
        said().click();
        again();
        await run();
        assert.deepEqual([said(), ann.relatedItems, A.relatedItems.includes(ann.key)], [null, [A.key], false], "saved the next time, its own side only");
    });

    it("a converted annotation the database saves late still gets the related items", async () => {
        const I = /** @type {any} */ (Zotero.Items), get = I.getByLibraryAndKey, late = Date.now() + 11000;
        put(I, "getByLibraryAndKey", function (lib, key) { return key === ann.key && Date.now() < late ? false : get.call(I, lib, key); });
        await wv._wvAnnMoveRelated({ _window: win, _instanceID: "wv-test-say", _iframeWindow: null }, ann.libraryID, ann.key, [A.key], []);
        assert.deepEqual(await related(ann, A), YES);
    });

    it("the default attachment, set and taken off: said, and it stays what it was", async () => {
        const n = await note("<p>WV-TEST-SAY note</p>");
        n.parentID = A.id;
        await n.saveTx();
        try {
            let again = refuse(n);
            await wv._wvDefChildMenuRun(n, false, win);
            assert.ok(toast("defatt"), "not set: said");
            assert.isFalse(wv._wvIsDefaultChild(n));
            again();
            await wv._wvDefChildMenuRun(n, false, win);
            assert.isNull(toast("defatt"), "set: the notice is gone");
            assert.isTrue(wv._wvIsDefaultChild(n));
            again = refuse(n);
            await wv._wvDefChildMenuRun(n, true, win);
            const t = toast("defatt");
            assert.ok(t, "not taken off: said");
            assert.include(t.textContent, REFUSED);
            assert.include(t.textContent, "Default attachments");
            assert.isTrue(wv._wvIsDefaultChild(n), "still the default");
            await shot(t, "defatt");
            again();
            await wv._wvDefChildMenuRun(n, true, win);
            assert.isNull(toast("defatt"));
            assert.isFalse(wv._wvIsDefaultChild(n));
        }
        finally { await wvT.erase(n); }
    });

    describe("the comment typed in a bookmark's edit window", () => {
        const TYPED = "WV-TEST-SAY typed\non two lines";
        const panel = () => win.document.getElementById("wv-bm-editdlg-panel");
        const field = () => panel().querySelector("textarea");
        const save = () => panel().querySelector(".wv-bm-editdlg-btn-primary").click();
        /** @type {string[]} */ let calls = [];
        const open = async () => {
            calls = [];
            put(wv, "_bmAnnotationItem", async () => ann);
            const entry = { id: "wv-say", type: "item", libraryID: ann.libraryID, itemKey: ann.key, label: "a name" };
            await wv._bmShowBookmarkEditor(win, entry, {
                rename: async (t) => { calls.push("rename " + t); entry.label = t; }, resetName: async () => {}, setUrl: async () => {}, setComment: async () => {},
                reRender: () => { calls.push("render"); },
            });
            assert.isOk(await wvT.waitFor(() => panel() && panel().state === "open", 5000, 20), "fixture: the window");
            panel().querySelector("input").value = "a new name";
            field().value = TYPED;
        };
        beforeEach(async () => { if (ann.annotationComment !== "as it was") { ann.annotationComment = "as it was"; await ann.saveTx(); } });

        it("refused: said, the window stays with the text; Save again saves it", async () => {
            await open();
            const again = refuse(ann);
            save();
            const t = await wvT.waitFor(() => toast("comment"), 5000, 20);
            assert.ok(t, "said");
            assert.include(t.textContent, REFUSED);
            assert.include(t.textContent, "Your text is still in the Edit Bookmark window");
            assert.isOk(panel(), "the window stays");
            assert.equal(field().value, TYPED, "with what was typed");
            assert.equal(ann.annotationComment, "as it was", "the annotation is what the database has");
            await shot(t, "comment");
            again();
            save();
            assert.isOk(await wvT.waitFor(() => !panel(), 5000, 20), "saved: closed");
            assert.isNull(toast("comment"), "and the notice with it");
            assert.equal(ann.annotationComment, TYPED);
            assert.equal(String(await Zotero.DB.valueQueryAsync("SELECT comment FROM itemAnnotations WHERE itemID=?", [ann.id])), TYPED);
            assert.deepEqual(calls.filter((c) => c !== "render"), ["rename a new name"], "the name was saved the first time, and once");
        });

        // The name in the box is the one saved, on the second Save too. `stored`: what the store has; `copy`: the
        // window was given a copy of it, as a list drawn before has.
        const edit = async (label, copy) => {
            put(wv, "_bmAnnotationItem", async () => ann);
            const stored = /** @type {any} */ ({ id: "wv-say", type: "item", libraryID: ann.libraryID, itemKey: ann.key, label: "" });
            const own = wv._bmReaderOriginalLabel(stored);
            assert.isOk(own, "fixture: the annotation gives a default name");
            stored.label = label || own;
            stored.renamed = !!label;
            await wv._bmShowBookmarkEditor(win, copy ? Object.assign({}, stored) : stored, {
                rename: async (t) => { stored.label = t; stored.renamed = true; }, resetName: async () => { stored.label = own; stored.renamed = false; },
                setUrl: async () => {}, setComment: async () => {}, reRender: () => {},
            });
            assert.isOk(await wvT.waitFor(() => panel() && panel().state === "open", 5000, 20), "fixture: the window");
            const name = panel().querySelector("input");
            assert.equal(name.value, stored.label, "fixture: the box shows the name");
            const refusedWith = async (t) => {
                name.value = t;
                field().value = TYPED;
                const again = refuse(ann);
                save();
                assert.ok(await wvT.waitFor(() => toast("comment"), 5000, 20), "said");
                assert.equal(stored.label, t, "the first Save saved the name");
                again();
            };
            const saved = async () => { save(); assert.isOk(await wvT.waitFor(() => !panel(), 5000, 20), "saved: closed"); };
            return { stored, own, name, refusedWith, saved };
        };

        for (const copy of [false, true]) {
            const of = copy ? " (a copy of the bookmark)" : "";
            it("refused with a new name, then the first name put back: Save again saves the first name" + of, async () => {
                const w = await edit("my name", copy);
                await w.refusedWith("another name");
                w.name.value = "my name";
                await w.saved();
                assert.deepEqual([w.stored.label, w.stored.renamed], ["my name", true]);
            });

            it("refused with the default name, then the first name put back: Save again saves the first name" + of, async () => {
                const w = await edit("my name", copy);
                await w.refusedWith(w.own);
                assert.isFalse(w.stored.renamed, "the default name");
                w.name.value = "my name";
                await w.saved();
                assert.deepEqual([w.stored.label, w.stored.renamed], ["my name", true]);
            });

            it("never renamed, refused with a new name, then the default name put back: Save again gives the default back" + of, async () => {
                const w = await edit("", copy);
                await w.refusedWith("another name");
                w.name.value = w.own;
                await w.saved();
                assert.deepEqual([w.stored.label, w.stored.renamed], [w.own, false]);
            });
        }

        it("a name not touched in the window does not go over the one the bookmark got elsewhere meanwhile", async () => {
            const w = await edit("my name", false);
            w.stored.label = "renamed elsewhere";
            field().value = TYPED;
            await w.saved();
            assert.equal(w.stored.label, "renamed elsewhere");
            assert.equal(ann.annotationComment, TYPED, "the comment is saved");
        });

        it("the default name not touched in the window does not go over the one the bookmark got elsewhere meanwhile", async () => {
            const w = await edit("", false);
            w.stored.label = "renamed elsewhere"; w.stored.renamed = true;
            field().value = TYPED;
            await w.saved();
            assert.deepEqual([w.stored.label, w.stored.renamed], ["renamed elsewhere", true]);
            assert.equal(ann.annotationComment, TYPED, "the comment is saved");
        });

        it("someone else's annotation in a group: the reason is the right to edit it", async () => {
            await open();
            noRight(ann);
            save();
            const t = await wvT.waitFor(() => toast("comment"), 5000, 20);
            assert.ok(t, "said");
            assert.include(t.textContent, RIGHTS);
            assert.notInclude(t.textContent, "Restart");
            assert.equal(field().value, TYPED);
            await shot(t, "comment-rights");
        });

        it("Save pressed twice saves once, and the window closes when it is saved", async () => {
            await open();
            let saves = 0, go = () => {};
            const held = new Promise((r) => { go = () => r(undefined); }), saveTx = ann.saveTx;
            put(ann, "saveTx", async function (o) { saves++; await held; return saveTx.call(ann, o); });
            save();
            save();
            await wvT.waitFor(() => saves > 0, 5000, 20);
            assert.isOk(panel(), "open while it is saved");
            panel().querySelector(".wv-bm-editdlg-btn:not(.wv-bm-editdlg-btn-primary)").click();
            assert.isOk(panel(), "Cancel does not take the text away before it is saved");
            go();
            assert.isOk(await wvT.waitFor(() => !panel(), 5000, 20), "then closed");
            assert.equal(saves, 1);
        });
    });
});
