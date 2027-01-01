/* global describe, it, before, after, assert, Zotero, wvT */

// The note of a researcher's page (people-notes.ts: no Zotero item, no key) has
// what other notes have (review of notes and links, 2026-12-23): an address the
// user unlinks stays plain text, "Keep as Plain Text" is in the menu, and a
// link to an item of any library gets its citation, that library loaded first
// when it is not. An invented person and a group made here.

describe("Weavero — a researcher's note: addresses kept plain, citations from every library", function () {
    this.timeout(90000);
    const ID = "p-ntl-1", OTHER = "p-ntl-2";
    const A = "https://example.org/wvpnl-a";
    let wv, lib, win, saved, group, item;
    const ed = () => { const t = wv._wvPeopleTabOf(win); return t && win.document.getElementById(t.id).querySelector(":scope > .wv-pp-notehost > note-editor"); };
    const frame = () => { const e = ed(); return e && e.querySelector("iframe#editor-view"); };
    const page = (code) => wvT.pageEval(frame().contentWindow, "(function () { const v = window._currentEditorInstance._editorCore.view; " + code + " })()");
    const deco = () => [...frame().contentDocument.querySelectorAll(".wv-note-linkified")].filter((s) => s.getAttribute("data-wv-href") === A).length;
    const link = (href) => frame().contentDocument.querySelector('.ProseMirror a[href="' + href + '"]');
    const paste = (html) => page("v.focus(); v.pasteHTML(" + JSON.stringify(html) + ");");
    const sel = () => "zotero://select/groups/" + group.id + "/items/" + item.key;

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleUtabSet", "_unlinkNoteLink", "_wvPaList", "_wvPaMenuAdd", "_wvNcPlan", "_wvNcRun"]) wvT.method(m);
        win = Zotero.getMainWindow();
        const gid = 990141002;
        assert.isNotOk(Zotero.Groups.getLibraryIDFromGroupID(gid), "no such group in the throwaway profile");
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id: gid, name: "wv-pnl-group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await group.saveTx();
        item = /** @type {any} */ (new Zotero.Item("journalArticle"));
        item.libraryID = group.libraryID;
        item.setField("title", "WVPNL paper");
        await item.saveTx();
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        await wv._wvPaLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        for (const id of [ID, OTHER]) { const r = lib.wvPpNewRecord(id, "Ostrander", "Wilhelmina"); r.followed = true; r.check = false; db.people.push(r); }
        await wv._wvPeopleSaveQuiet([]);
        wv._wvPeopleTabOpen(win, { personID: ID });
        assert.isOk(await wvT.waitFor(() => { const t = wv._wvPeopleTabOf(win); return t && win.document.getElementById(t.id).querySelector(".wv-pp-main[data-wv-pp-record='" + ID + "']") ? true : null; }, 15000, 50), "the page");
        wv._wvPeopleUtabSet(win, "notes");
        assert.isOk(await wvT.waitFor(() => {
            try { const w = frame().contentWindow.wrappedJSObject; return w._currentEditorInstance && w.__wvZoteroLinks && w.__wvPlainAddrsJSON ? true : null; } catch (e) { return null; }
        }, 20000, 100), "the note's editor, Weavero's additions in it");
        paste('<p>One: <a href="' + A + '">' + A + '</a></p><p>Item: <a href="' + sel() + '">the paper</a></p>');
        assert.isOk(await wvT.waitFor(() => link(A) && link(sel()), 5000, 50), "fixture: two links");
    });

    after(async function () {
        try { const doc = wv._wvPa; if (doc) { delete doc.notes["p:" + ID]; delete doc.notes["p:" + OTHER]; wv._wvPaSave(); await wv._wvPaFlush(); } } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); await wv._wvPeopleSaveQuiet([]); }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
        if (group) { try { await group.eraseTx(); } catch (e) {} }
    });

    it("an address unlinked stays plain text; Make Clickable and Keep as Plain Text are in the menu", async function () {
        const it = ed().item;
        wv._unlinkNoteLink(link(A), frame().contentDocument);
        assert.isOk(await wvT.waitFor(() => (link(A) ? null : true), 5000, 50), "fixture: unlinked");
        await wvT.sleep(300);   // fixed-wait: a wrong decoration gets the time to show
        assert.strictEqual(deco(), 0, "not clickable again");
        assert.deepEqual(wv._wvPaList(it), [A], "kept");
        assert.deepEqual(wv._wvPaList({ wvOwn: true, wvOwnID: OTHER, key: "", libraryID: it.libraryID }), [], "for this researcher only");
        const menu = ed().querySelector("#editor-menu") || ed()._id("editor-menu");
        const entries = () => {
            page("let a = -1; v.state.doc.descendants((n, p) => { if (n.isText && n.text.includes('One')) a = p; }); v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.create(v.state.doc, a, v.state.doc.resolve(a).end())));");
            const n = menu.children.length;
            wv._wvPaMenuAdd(ed(), frame(), menu, null);
            const added = [...menu.children].slice(0, menu.children.length - n);
            return { ids: added.map((m) => m.id).filter((id) => !/-sep$/.test(id)), run: () => added[0].dispatchEvent(new win.Event("command")), off: () => added.forEach((m) => m.remove()) };
        };
        let m = entries();
        try { assert.deepEqual(m.ids, ["wv-note-plain-sel-clickable"]); m.run(); } finally { m.off(); }
        assert.isOk(await wvT.waitFor(() => (deco() === 1 ? true : null), 5000, 50), "clickable again");
        m = entries();
        try { assert.deepEqual(m.ids, ["wv-note-plain-sel-keep"]); } finally { m.off(); }
        assert.deepEqual(wv._wvPaList(it), []);
    });

    it("a link to an item of a group gets its citation, the group loaded first when it is not", async function () {
        const L = /** @type {any} */ (Zotero.Libraries.get(group.libraryID));
        let loads = 0, there = false;
        L.getDataLoaded = (t) => (t === "item" ? there : true);
        L.waitForDataLoad = () => { loads++; there = true; return Promise.resolve(); };
        try {
            assert.strictEqual(wv._wvNcRun(ed(), { mode: "all" }), 0, "not at once: its items are not loaded");
            assert.isOk(await wvT.waitFor(() => frame().contentDocument.querySelector(".ProseMirror .citation"), 5000, 50), "the citation");
            assert.strictEqual(loads, 1);
        }
        finally { delete L.getDataLoaded; delete L.waitForDataLoad; }
        assert.include(decodeURIComponent(frame().contentDocument.querySelector(".ProseMirror .citation").outerHTML) + JSON.stringify(wv._wvNcPlan({ href: sel() }, null, true)), item.key, "of that item");
        assert.isOk(link(sel()), "the link stays");
        const own = wv._wvNcPlan({ href: sel() }, Zotero.Libraries.userLibraryID, true);
        assert.isFalse(own.ok, "a Zotero note still cites its own library only");
    });

    // notelink141 (2026-12-23): typing meanwhile moved the link and its request was dropped; nothing said why none came.
    it("typed before the link while its group loads: the citation still comes; asked again, the reason is said", async function () {
        const L = /** @type {any} */ (Zotero.Libraries.get(group.libraryID));
        const cites = () => frame().contentDocument.querySelectorAll(".ProseMirror .citation").length;
        const toast = () => win.document.getElementById("wv-note-cite-toast");
        const href = sel() + "?page=2";
        const n = cites();
        page("v.focus(); v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.atEnd(v.state.doc)));");
        paste('<p>Again: <a href="' + href + '">page two</a></p>');
        assert.isOk(await wvT.waitFor(() => link(href), 5000, 50), "fixture: the link");
        let there = false, open = () => {};
        L.getDataLoaded = (t) => (t === "item" ? there : true);
        const late = () => { there = false; const p = new Promise((r) => { open = () => { there = true; r(undefined); }; }); L.waitForDataLoad = () => p; };
        try {
            late();
            assert.strictEqual(wv._wvNcRun(ed(), { mode: "all" }), 0, "not at once");
            page("v.dispatch(v.state.tr.insertText('Typed. ', 1));");
            open();
            assert.isOk(await wvT.waitFor(() => (cites() > n ? true : null), 5000, 50), "the citation");
            assert.isNull(toast(), "nothing to say");
            const now = cites();
            late();
            wv._wvNcRun(ed(), { mode: "all" });
            open();
            const t = await wvT.waitFor(toast, 5000, 50);
            assert.isOk(t, "the reason");
            assert.include(t.textContent, wv._wvNcPlan({ href, cites: [Zotero.URI.getItemURI(item)] }, null, true).why);
            assert.strictEqual(cites(), now, "none added");
        }
        finally { delete L.getDataLoaded; delete L.waitForDataLoad; const t = toast(); if (t) t.remove(); }
    });

    /** One link more in the note, its library not loaded; `loads`: whether it loads when asked. The notice. */
    async function citeUnloaded(href, loads) {
        const L = /** @type {any} */ (Zotero.Libraries.get(group.libraryID));
        const toast = () => win.document.getElementById("wv-note-cite-toast");
        if (toast()) toast().click();
        page("v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.atEnd(v.state.doc)));");
        paste('<p>More: <a href="' + href + '">another one</a></p>');
        assert.isOk(await wvT.waitFor(() => link(href), 5000, 50), "fixture: the link");
        const cites = () => frame().contentDocument.querySelectorAll(".ProseMirror .citation").length, before = cites();
        let there = false;
        L.getDataLoaded = (t) => (t === "item" ? there : true);
        L.waitForDataLoad = () => { there = loads; return loads ? Promise.resolve() : Promise.reject(new Error("no (simulated)")); };
        try {
            assert.strictEqual(wv._wvNcRun(ed(), { mode: "all" }), 0);
            const t = await wvT.waitFor(toast, 5000, 50);
            assert.isOk(t, "a notice");
            const text = t.textContent;
            t.click();
            assert.strictEqual(cites(), before, "no citation");
            return text;
        }
        finally { delete L.getDataLoaded; delete L.waitForDataLoad; }
    }

    it("the group loaded and the linked item not in it: said, with the menu's reason", async function () {
        const text = await citeUnloaded("zotero://select/groups/" + group.id + "/items/WVPNL999", true);
        assert.include(text, "The citation was not added");
        assert.include(text, "The linked item is not in the library.");
        assert.notInclude(text, "Already cited", "the paper cited before is no failure");
    });

    // notecite141 (2026-12-23): a missing item is known before the load; the notice then spoke of the cited links only.
    it("missing items beside links already cited: the notice is about the missing ones", async function () {
        const all = () => wv._wvNcLinks(frame(), { mode: "all" }).links;
        const cited = () => all().filter((l) => wv._wvNcPlan(l, null, true).why === wv._wvNcPlan({ href: sel(), cites: [Zotero.URI.getItemURI(item)] }, null, true).why).length;
        if (!cited()) wv._wvNcRun(ed(), { mode: "all" });
        assert.isOk(await wvT.waitFor(() => cited(), 5000, 50), "fixture: a link already cited");
        for (const l of all()) if (/WVPNL9/.test(l.href)) page("const at = [...v.dom.querySelectorAll('a')].find((a) => a.href === " + JSON.stringify(l.href) + "); if (at) { const p = v.posAtDOM(at, 0); v.dispatch(v.state.tr.delete(p, p + at.textContent.length)); }");
        assert.isOk(await wvT.waitFor(() => (all().some((l) => /WVPNL9/.test(l.href)) ? null : true), 5000, 50), "fixture: no missing one left from another case");
        page("v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.atEnd(v.state.doc)));");
        paste('<p>First: <a href="zotero://select/groups/' + group.id + '/items/WVPNL996">gone</a></p>');
        const text = await citeUnloaded("zotero://select/groups/" + group.id + "/items/WVPNL997", true);
        assert.include(text, "2 citations were not added", "the two missing ones, not the cited: " + text);
        assert.strictEqual(text.split("The linked item is not in the library.").length, 2, "their reason, once: " + text);
        assert.notInclude(text, "Already cited", text);
    });

    it("a group that does not load: said", async function () {
        const text = await citeUnloaded("zotero://select/groups/" + group.id + "/items/WVPNL998", false);
        assert.include(text, "were not added");
        assert.include(text, "The linked library could not be loaded.");
    });

    // pplrev141b (2026-12-23): the addresses moved before the write; refused, both records were put back but not they.
    it("a merge people.json refuses leaves the other's note its plain addresses", async function () {
        const own = (id) => ({ wvOwn: true, wvOwnID: id, key: "", libraryID: ed().item.libraryID });
        const D = "https://example.org/wvpnl-d";
        const had = wv._wvPaList(own(ID));
        wv._wvPaSet(own(OTHER), [D], true, "menu");
        const hadOwn = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleWrite"), write = wv._wvPeopleWrite;
        wv._wvPeopleWrite = async () => ({ ok: false });
        try { assert.isFalse(await wv._wvPeopleMerge(ID, OTHER)); }
        finally { if (hadOwn) wv._wvPeopleWrite = write; else delete wv._wvPeopleWrite; }
        const now = [wv._wvPaList(own(ID)), wv._wvPaList(own(OTHER))];
        wv._wvPaSet(own(OTHER), [D], false, "menu");
        assert.deepEqual(now, [had, [D]]);
    });

    // joinrev141 (2026-12-23): the notes were joined, the addresses the merged one kept plain were clickable again.
    it("two researchers merged: what each note keeps plain stays plain in the joined one", async function () {
        const own = (id) => ({ wvOwn: true, wvOwnID: id, key: "", libraryID: ed().item.libraryID });
        const B = "https://example.org/wvpnl-b", C = "https://example.org/wvpnl-c";
        const had = wv._wvPaList(own(ID));
        wv._wvPaSet(own(ID), [B], true, "menu");
        wv._wvPaSet(own(OTHER), [B, C], true, "menu");
        assert.isTrue(await wv._wvPeopleMerge(ID, OTHER));
        assert.deepEqual(wv._wvPaList(own(ID)), [...had, B, C]);
        assert.deepEqual(wv._wvPaList(own(OTHER)), [], "nothing left of the merged one");
    });
});
