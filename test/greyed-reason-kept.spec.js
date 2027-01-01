/* global describe, it, before, after, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// A greyed menu entry's tooltip, which says why it is greyed, is still there when the user can read it. Fluent translates a
// menu's entries a moment after they are built and removes a tooltip their message does not have, so an entry with a Fluent
// id and a tooltip of its own lost it at once: read right away, as the older specs did, it was always there. The places:
// Set Type and Remove Type of a related item's menu, Add Relation of the items list's (modules/relations.ts); the three Add
// Citation entries of a note's (modules/note-cite.ts); Look Up Online Again of a researcher's page (modules/people.ts), greyed
// or not. The cure: lib/menu.ts wvMenuTip. The entries greyed by Zotero's isEditable: test/items-locked-greyed.spec.js.
// The group is a local one of the runner's throwaway profile (a random id, never a real group's); the runner never syncs.

describe("Weavero — a greyed menu entry keeps the tooltip that says why", function () {
    this.timeout(120000);
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let doc;
    /** @type {any} */ let g;
    /** @type {any} */ let book;
    /** @type {any} */ let chap;
    /** @type {any} */ let note;
    const T = "WV-TEST-GREYWHY";
    const RO = "Types cannot be changed in this library.", NOTE_RO = "This note is read-only.";

    /** After Fluent: its own pass, then one more, awaited. */
    const translated = async (menu) => { await wvT.sleep(100); await doc.l10n.translateFragment(menu); };   // fixed-wait: Fluent's pass has no event.
    /** An entry as the user meets it: its words, greyed or not, and why. */
    const state = (mi) => {
        assert.isOk(mi, "the entry is there");
        assert.isFalse(mi.hidden, "and never hidden");
        return [mi.getAttribute("label"), wvT.lib().wvBoolAttrOn(mi, "disabled"), mi.getAttribute("tooltiptext") || ""];
    };
    const lock = async (on) => { g.editable = !on; await g.saveTx(); };

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        doc = win.document;
        for (const m of ["_openRelatedItemContextMenu", "_wvTrRowCommand", "_wvTrRowType", "_wvTrStoreGet", "_wvNnOnContext", "_wvPeopleTabOpen", "_wvPeopleTabClose"]) wvT.method(m);
        await wv._wvTrStoreGet();
        g = /** @type {any} */ (new Zotero.Group());
        g.id = Zotero.Utilities.rand(100000, 900000);
        g.name = T + " " + Zotero.Utilities.randomString(4);
        g.description = "";
        g.editable = true;
        g.filesEditable = true;
        g.version = Zotero.Utilities.rand(1000, 10000);
        await g.saveTx();
        const make = async (type, fields) => {
            const it = /** @type {any} */ (new Zotero.Item(type));
            it.libraryID = g.libraryID;
            for (const k of Object.keys(fields)) it.setField(k, fields[k]);
            await it.saveTx({ skipSelect: true });
            return it;
        };
        book = await make("book", { title: T + " book" });
        chap = await make("bookSection", { title: T + " chapter", bookTitle: T + " book" });
        await wv._wvBlAddRelated(chap, book, win);
        const sel = (key) => "zotero://select/groups/" + g.id + "/items/" + key;
        note = /** @type {any} */ (new Zotero.Item("note"));
        note.libraryID = g.libraryID;
        note.setNote('<div data-schema-version="9"><h1>' + T + '</h1><p>First <a href="' + sel(book.key) + '">the book</a>, then <a href="' + sel(chap.key) + '">the chapter</a>.</p></div>');
        await note.saveTx({ skipSelect: true });
    });

    after(async () => {
        try { await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) { Zotero.debug("[wv-test] " + e); }
        if (chap) await wv._wvTrRowCommand(chap, book, "remove", win);
        if (g) { await lock(false); await g.eraseTx(); }
    });
    afterEach(() => { for (const id of ["zotero-itemmenu", "wv-related-item-menu", "wv-pp-pagemenu"]) { const m = doc.getElementById(id); if (m) m.hidePopup(); } });

    describe("typed relations, in a group the user only reads", () => {
        const row = async () => {
            wv._openRelatedItemContextMenu(book, 200, 200, { sourceItem: chap, trOwn: chap });
            const m = doc.getElementById("wv-related-item-menu");
            await translated(m);
            const got = [state(m.querySelector("#wv-tr-menu-set-type")), state(m.querySelector("#wv-tr-menu-remove-type"))];
            m.hidePopup();
            return got;
        };
        it("Set Type and Remove Type of a related item's menu", async () => {
            assert.isTrue(await wv._wvTrRowCommand(chap, book, "confirm", win), "fixture: a stored type");
            assert.deepEqual(await row(), [["Set Type", false, ""], ["Remove Type", false, ""]], "free where the user edits");
            await lock(true);
            try {
                assert.deepEqual(await row(), [["Set Type", true, RO], ["Remove Type", true, RO]], "greyed, and why");
            }
            finally { await lock(false); }
        });

        it("Add Relation of the items list's menu", async () => {
            const ZP = win.ZoteroPane, menu = () => doc.getElementById("zotero-itemmenu");
            const on = async () => {
                if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
                if ((ZP.getSelectedLibraryIDs ? ZP.getSelectedLibraryIDs()[0] : ZP.getSelectedLibraryID()) !== g.libraryID) await ZP.collectionsView.selectLibrary(g.libraryID);
                await ZP.selectItems([book.id]);
                assert.isOk(await wvT.waitFor(() => (ZP.getSelectedItems(true).join() === String(book.id) ? true : null), 10000, 30), "fixture: selected");
                assert.isOk(await wvT.menuOpen(win, menu, () => menu().openPopupAtScreen(200, 200, true)), "the menu: " + wvT.menuSaid);
                await translated(menu());
                const got = state(doc.getElementById("wv-itemmenu-tr-add"));
                menu().hidePopup();
                return got;
            };
            assert.deepEqual(await on(), ["Add Relation", false, ""], "free where the user edits");
            await lock(true);
            try {
                assert.deepEqual(await on(), ["Add Relation", true, RO], "greyed, and why");
            }
            finally { await lock(false); }
        });
    });

    describe("a note's Add Citation entries, in a group the user only reads", () => {
        /** @type {any} */ let ed;
        const open = () => wvT.waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) { Zotero.debug("[wv-test] " + e); }
            for (const ne of doc.querySelectorAll("note-editor")) {
                const f = ne.querySelector("iframe#editor-view"), d = f && f.contentDocument, wj = f && f.contentWindow && f.contentWindow.wrappedJSObject;
                if (d && ne.item && ne.item.id === note.id && ne.mode === "view" && d.querySelector(".ProseMirror a") && d.body.textContent.includes(T) && wj && typeof wj.__wvZoteroLinks === "function") return { ne, f, d };
            }
            return null;
        }, 45000, 200);
        const at = async (id) => {
            const menu = ed.ne.querySelector("#editor-menu"), a = ed.d.querySelector(".ProseMirror a"), r = a.getBoundingClientRect();
            wv._wvNnOnContext({ target: a, clientX: r.left + 4, clientY: r.top + r.height / 2 }, ed.ne, ed.f);
            menu.dispatchEvent(new win.Event("popupshowing"));
            try { await translated(menu); return state(menu.querySelector("#" + id)); }
            finally { menu.dispatchEvent(new win.Event("popuphidden")); }
        };
        before(async () => {
            await lock(true);
            const ZP = win.ZoteroPane;
            if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
            await ZP.collectionsView.selectLibrary(g.libraryID);
            await ZP.selectItem(note.id);
            ed = await open();
            assert.isOk(ed, "fixture: the note, open to read only");
        });
        after(async () => { await lock(false); });

        it("the link right-clicked", async () => { assert.deepEqual(await at("wv-note-cite-link"), ["Add Citation After Link", true, NOTE_RO]); });
        it("the links of the selection", async () => {
            const n = wvT.pageEval(ed.f.contentWindow, "(function () { const v = window._currentEditorInstance._editorCore.view; let a = -1, b = -1;"
                + " v.state.doc.descendants((nd, p) => { if (nd.isText && nd.text.startsWith('First')) a = p; if (nd.isText && nd.text === 'the chapter') b = p + nd.nodeSize; });"
                + " v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.create(v.state.doc, a, b))); return a > 0 && b > a; })()");
            assert.isTrue(n, "fixture: both links selected");
            const got = await at("wv-note-cite-sel");
            assert.match(got[0], /^Add Citations? After Links? in Selection/);
            assert.deepEqual(got.slice(1), [true, NOTE_RO]);
        });
        it("every link of the note", async () => {
            const got = await at("wv-note-cite-all");
            assert.match(got[0], /^Add Citations? After All Links/);
            assert.deepEqual(got.slice(1), [true, NOTE_RO]);
        });
    });

    describe("Look Up Online Again of a researcher's page: what it sends, and when it was done last", () => {
        const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
        /** @type {any} */ let rec;
        const on = async (busy) => {
            wv._wvPeopleBusy = new Set(busy ? [rec.id] : []);
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            const more = await wvT.waitFor(() => { const r = wv._wvPeopleRootOf(win); return r && r.querySelector("[data-wv-pp-act='more']"); }, 8000, 40);
            assert.isOk(more, "fixture: the page");
            more.click();
            const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-pagemenu"), 3000, 30);
            assert.isOk(pop, "the menu");
            await translated(pop);
            const got = state(pop.querySelector("[data-wv-pp-rmenu='refresh']"));
            pop.hidePopup();
            wv._wvPeopleTabClose(win);
            return got;
        };
        before(async () => {
            await IOUtils.remove(storePath(), { ignoreAbsent: true });
            wv._wvPeopleDB = null;
            await wv._wvPeopleLoad();
            rec = await wv._wvPeopleCreate("Thoranel", "Mette-Jane");
            await wv._wvPeopleSave([rec]);
        });
        after(async () => {
            wv._wvPeopleBusy = new Set();
            if (rec) await wv._wvPeopleRemove(rec.id);
            await IOUtils.remove(storePath(), { ignoreAbsent: true });
            wv._wvPeopleDB = null;
            win.Zotero_Tabs.select("zotero-pane");
        });
        for (const busy of [false, true]) {
            it(busy ? "greyed while a lookup runs" : "free", async () => {
                const got = await on(busy);
                assert.deepEqual(got.slice(0, 2), ["Look Up Online Again", busy]);
                assert.match(got[2], /^Looks this researcher up in OpenAlex.*\n(Looked up on|Not looked up online yet)/, "the tooltip");
            });
        }
    });
});
