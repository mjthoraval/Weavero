/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// A researcher's note in a window of its own (notewin140; MJT 2026-12-22 16:10: "If needed, it should also offer the option
// to open in a separate window, with the same format as a normal Zotero note"; 16:13, its title: "Be careful that this is
// something that cannot be modified, as opposed to normal Zotero notes"). src/modules/people-notewin.ts. Invented people;
// no Zotero note is ever made: every library's items and notes are counted before the first case and after each.
describe("Weavero — Researchers: the note in a window of its own", function () {
    this.timeout(120000);
    let wv, lib, win, saved, counts;
    const GEOM = "extensions.zotero.weavero.people.noteWindow";
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const tabOf = (t) => q(".wv-pp-ptab[data-wv-pp-ptabof='" + t + "']");
    const pane = () => q(".wv-pp-upane > .wv-pp-notepane");
    const button = () => q(".wv-pp-upane > .wv-pp-uhead .wv-pp-popbtn");
    const seen = (el) => !!el && el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility === "visible";
    const rec = (id) => wv._wvPeopleGetRec(id);
    const disk = async () => JSON.parse(await IOUtils.readUTF8(wv._wvPeoplePath())).people;
    const onDisk = async (id, ok) => {
        for (let i = 0; i < 120; i++) {
            let r = null;
            try { r = (await disk()).find((x) => x.id === id); } catch (e) {}
            if (r && ok(r)) return r;
            await wvT.sleep(50);   // fixed-wait: a poll of the file, which waitFor cannot await.
        }
        return null;
    };
    const nw = (id = "p-nw-1") => wv._wvPpNotewinOf(id);
    /** The editor of the window `w` (a note's), or of the page of the main window. */
    const edOf = (w) => { if (w !== win) return w.document.querySelector("#wv-pp-notewin-root > note-editor"); const t = wv._wvPeopleTabOf(win); return t && win.document.getElementById(t.id).querySelector(":scope > .wv-pp-notehost > note-editor"); };
    const frame = (w) => { const e = edOf(w); return e && e.querySelector("iframe#editor-view"); };
    const page = (code, w) => wvT.pageEval(frame(w).contentWindow, "(function () { const ed = window._currentEditorInstance, v = ed._editorCore.view; " + code + " })()");
    const text = (w) => JSON.parse(String(page("const a = []; v.state.doc.forEach((n) => a.push(n.textContent.replace(/\\u00a0/g, ' '))); return JSON.stringify(a);", w))).join("\n");
    const type = (s, w) => page("v.dispatch(v.state.tr.insertText(" + JSON.stringify(s) + ", v.state.doc.content.size - 1));", w);
    /** The whole text replaced (Select All, then a paste). */
    const over = (html, w) => page("v.focus(); v.dispatch(v.state.tr.delete(0, v.state.doc.content.size)); v.pasteHTML(" + JSON.stringify(html) + ");", w);
    const ready = async (w, what) => {
        assert.isOk(await wvT.waitFor(() => { try { const f = frame(w); return f.contentWindow.wrappedJSObject._currentEditorInstance && f.contentDocument.querySelector(".ProseMirror") && f.contentDocument.documentElement.hasAttribute("data-wv-pp-note") ? true : null; } catch (e) { return null; } }, 20000, 50), what + ": Zotero's editor");
        await wvT.sleep(150);   // fixed-wait: the editor's text read once after it is ready.
    };
    const notesOf = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + id + "']") && tabOf("notes") ? true : null), 15000, 50), "the page of " + id);
        wv._wvPeopleUtabSet(win, "notes");
    };
    /** The note of `id` moved to its window, by the button. */
    const move = async (id = "p-nw-1") => {
        await notesOf(id);
        button().click();
        const w = await wvT.waitFor(() => (nw(id) && nw(id)._wvPpNwReady ? nw(id) : null), 15000, 50);
        assert.isOk(w, "the window");
        await ready(w, "in the window");
        return w;
    };
    const closed = async (id = "p-nw-1") => assert.isOk(await wvT.waitFor(() => (wv._wvPpNotewinHolds(id) ? null : true), 8000, 50), "closed");
    const reset = async () => {
        for (const w of wv._wvPpNotewins()) w.close();
        await wvT.waitFor(() => (wv._wvPpNotewins().length ? null : true), 5000, 50);
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const id of ["p-nw-1", "p-nw-2"]) { const r = rec(id); r.notes = ""; delete r.notesHtml; }
        Object.assign(rec("p-nw-1"), { last: "Ostrander", first: "Wilhelmina" });
        await wv._wvPeopleSaveQuiet([]);
    };
    const count = async () => JSON.stringify([
        (await Zotero.DB.queryAsync("SELECT libraryID, COUNT(*) AS n FROM items GROUP BY libraryID ORDER BY libraryID")).map((r) => [r.libraryID, r.n]),
        await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM itemNotes"), await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM syncDeleteLog")]);
    const TITLE = "Notes - Ostrander, Wilhelmina";

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPpNotewinOf", "_wvPpNotewins", "_wvPpNotewinOpen", "_wvPpNotewinClose", "_wvPpNotewinSync", "_wvPpNotewinRecord", "_wvPpNotewinRestore", "_wvPpNotewinDestroy", "_wvPpNoteKeepAll",
            "_wvPeopleRemove", "_wvPeopleMerge", "_wvPeopleSave", "_wvPeopleUtabSet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        for (const [id, last, first] of [["p-nw-1", "Ostrander", "Wilhelmina"], ["p-nw-2", "Lindqvist", "Saoirse"]]) {
            const r = lib.wvPpNewRecord(id, last, first);
            r.followed = true; r.check = false;
            db.people.push(r);
        }
        counts = await count();
        Services.prefs.clearUserPref(GEOM);
        await reset();
    });

    afterEach(async function () { assert.strictEqual(await count(), counts, "no Zotero item or note made or removed"); });

    after(async function () {
        try { for (const w of wv._wvPpNotewins()) w.close(); } catch (e) {}
        await wvT.sleep(200);   // fixed-wait: the windows' ends.
        try { Services.prefs.clearUserPref(GEOM); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); await wv._wvPeopleSaveQuiet([]); }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    // ---- the window --------------------------------------------------------------------------------

    it("the button in the Notes tab, on Notes alone; the window: a note window of Zotero's, its editor and nothing else; one editor; the tab says where the note is", async function () {
        await reset();
        await notesOf("p-nw-1");
        await ready(win, "on the page");
        assert.isTrue(seen(button()), "on Notes");
        assert.strictEqual(button().getAttribute("title"), q(".wv-pp-bpane .wv-pp-popbtn[data-wv-pp-popof='tree']").getAttribute("title"), "the bottom pane's words");
        const tb = tabOf("notes").getBoundingClientRect(), bb = button().getBoundingClientRect();
        assert.isTrue(bb.left > tb.left && bb.right <= tb.right && bb.top >= tb.top && bb.bottom <= tb.bottom, "inside its tab's shape");
        assert.isNull(button().closest("[role='tab']"), "a button of its own for the keyboard and a screen reader");
        tabOf("overview").click();
        assert.isFalse(seen(button()), "not on the Overview");
        tabOf("notes").click();
        type("WVN typed on the page", win);
        const w = await move();
        assert.strictEqual(text(w), "WVN typed on the page", "the last words, in the window");
        const d = w.document;
        assert.strictEqual(d.documentElement.getAttribute("windowtype"), "zotero:note");
        assert.strictEqual(d.title, TITLE);
        assert.strictEqual(d.querySelectorAll("note-editor").length, 1);
        assert.isNull(win.document.querySelector(".wv-pp-notehost"), "none left on the page");
        assert.isFalse(seen(button()), "no second way out");
        assert.match(pane().textContent, /in its own window/);
        for (const k of ["show", "back"]) assert.isOk(pane().querySelector("[data-wv-pp-pop='" + k + "']"), k);
        assert.isAtMost(w.outerWidth, 460); assert.isAtMost(w.outerHeight, 460);
        const e = edOf(w).getBoundingClientRect();
        assert.closeTo(e.width, w.innerWidth, 1, "the editor fills the width");
        assert.closeTo(e.bottom, w.innerHeight, 1, "and the height");
        assert.isAtMost(e.top, 80, "the menu bar or Weavero's title bar over it, nothing more: " + e.top);
        assert.isTrue(edOf(w)._id("links-container").hidden);
        assert.isOk(frame(w).contentDocument.querySelector(".toolbar"), "Zotero's toolbar");
        assert.strictEqual(frame(w).contentDocument.documentElement.getAttribute("contentViewMode"), "wide", "the width of a note window's text");
        const labels = Array.from(d.querySelectorAll("menubar > menu > menupopup > menuitem")).map((m) => m.id);
        for (const id of ["wv-pp-notewin-page", "menu_close", "menu_undo", "menu_paste", "menu_selectAll"]) assert.include(labels, id);
        for (const id of ["menu_save", "menu_print", "menu_zoomEnlarge"]) assert.notInclude(labels, id, "of the viewer");
        assert.isNull(d.querySelector("#cmd_find, #key_save, #key_print"), "their keys go to the editor");
        assert.isOk(d.getElementById("key_close"), "Ctrl+W");
        if (wv._getCompactTitleBarNote()) assert.strictEqual(d.querySelector(".wv-window-tabstrip .wv-window-tab-title").textContent, TITLE, "Weavero's title bar, as on a note window");
        assert.isOk(await wvT.waitFor(() => (frame(w).contentDocument.getElementById("weavero-note-editor-styles") ? true : null), 10000, 100), "Weavero's additions, by their own path");
        // Asked again, from anywhere: the same window.
        assert.strictEqual(wv._wvPpNotewinOpen(win, "p-nw-1"), w);
        assert.strictEqual(wv._wvPpNotewins().length, 1);
    });

    it("another researcher's page keeps its own editor, and their note a window of its own beside the first", async function () {
        await reset();
        const w = await move();
        await notesOf("p-nw-2");
        await ready(win, "the second one's page");
        type("WVN second", win);
        const w2 = await move("p-nw-2");
        assert.notStrictEqual(w2, w);
        assert.strictEqual(text(w2), "WVN second");
        assert.strictEqual(w2.document.title, "Notes - Lindqvist, Saoirse");
        assert.strictEqual(text(w), "", "each their own");
        await notesOf("p-nw-1");
        assert.strictEqual(pane().getAttribute("data-wv-pp-note"), "away");
        type("WVN first", w);
        assert.isOk(await onDisk("p-nw-1", (x) => x.notes === "WVN first"));
        assert.strictEqual(rec("p-nw-2").notes, "WVN second");
    });

    it("Bring Back, and the window closed by hand: the last words kept, the editor on the page again; Show Window", async function () {
        await reset();
        let w = await move();
        type("WVN one", w);
        pane().querySelector("[data-wv-pp-pop='show']").click();
        assert.isOk(nw());
        pane().querySelector("[data-wv-pp-pop='back']").click();
        assert.isNull(nw(), "away at once");
        assert.isTrue(w.closed);
        assert.strictEqual(rec("p-nw-1").notes, "WVN one", "kept as it closes");
        await ready(win, "back");
        assert.strictEqual(text(win), "WVN one");
        assert.isTrue(seen(button()));
        w = await move();
        type(", two", w);
        w.close();
        await closed();
        assert.strictEqual(rec("p-nw-1").notes, "WVN one, two");
        await ready(win, "back again");
        assert.strictEqual(text(win), "WVN one, two");
        assert.isOk(await onDisk("p-nw-1", (x) => x.notes === "WVN one, two"), "in the file");
    });

    // ---- the title -------------------------------------------------------------------------------

    it("the title is the record's name: the note's first line edited, made a heading, emptied, pasted over with everything selected changes neither the title nor the name", async function () {
        await reset();
        const w = await move(), name = () => [rec("p-nw-1").last, rec("p-nw-1").first].join("|"), was = name();
        const same = async (what, ok) => {
            assert.isOk(await onDisk("p-nw-1", ok), what + ": written");
            assert.strictEqual(w.document.title, TITLE, what);
            const strip = w.document.querySelector(".wv-window-tabstrip .wv-window-tab-title");
            if (strip) assert.strictEqual(strip.textContent, TITLE, what + ": the title bar");
            assert.strictEqual(name(), was, what + ": the record's name");
            assert.notInclude(text(w), "Ostrander", what + ": the name is not in the text");
        };
        type("WVN a first line", w);
        await same("typed", (x) => x.notes === "WVN a first line");
        page("v.dispatch(v.state.tr.setBlockType(1, 2, v.state.schema.nodes.heading, { level: 1 }));", w);
        await same("a heading", (x) => /<h1>/.test(x.notesHtml || ""));
        const h = frame(w).contentDocument.querySelector(".ProseMirror h1"), size = frame(w).contentWindow.getComputedStyle(h).fontSize;
        over("<p>WVN pasted</p><h1>WVN lower heading</h1>", w);
        await same("pasted over everything", (x) => /WVN pasted/.test(x.notes) && !/first line/.test(x.notes));
        assert.strictEqual(frame(w).contentWindow.getComputedStyle(frame(w).contentDocument.querySelector(".ProseMirror h1")).fontSize, size, "a heading on the first line is drawn as any other");
        page("v.dispatch(v.state.tr.delete(0, v.state.doc.content.size));", w);
        await same("emptied", (x) => x.notes === "");
    });

    // Alignment study 2026-12-23, finding 6: the page opened in whichever main window had the focus last.
    it("File > the researcher's page opens in the main window the note was last opened from; that one closed, in Zotero's own choice", async function () {
        await reset();
        wvT.method("_wvPpNotewinPage"); wvT.method("_wvPeopleTabOf");
        const B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        const Z = /** @type {any} */ (Zotero), had = Object.getOwnPropertyDescriptor(Z, "getMainWindow");
        const isReady = () => wvT.waitFor(() => (nw() && nw()._wvPpNwReady ? true : null), 15000, 50);
        /** The menu's entry, with `front` as the window Zotero names: which windows then have the researcher's page. */
        const page = async (front) => {
            for (const m of [win, B]) { try { if (!m.closed) wv._wvPeopleTabClose(m); } catch (e) {} }
            Z.getMainWindow = () => front;
            try {
                nw().document.getElementById("wv-pp-notewin-page").doCommand();
                // Zotero sends a menu's command again from a timeout: the page comes after it.
                await wvT.waitFor(() => ([win, B].some((m) => !m.closed && wv._wvPeopleTabOf(m)) ? true : null), 5000, 20);
            }
            finally { if (had) Object.defineProperty(Z, "getMainWindow", had); else delete Z.getMainWindow; }
            return [win, B].map((m) => !m.closed && !!wv._wvPeopleTabOf(m));
        };
        try {
            wv._wvPpNotewinOpen(B, "p-nw-1");
            assert.isOk(await isReady(), "the note's window");
            assert.deepEqual(await page(win), [false, true], "opened from the second window: its page there");
            wv._wvPpNotewinOpen(win, "p-nw-1");   // Show Window, from the first
            assert.deepEqual(await page(B), [true, false], "shown again from the first window: there");
            wv._wvPpNotewinOpen(B, "p-nw-1");
            B._wvSavedParkClose = true; B.close();
            assert.isOk(await wvT.waitFor(() => (Zotero.getMainWindows().length === 1 ? true : null), 8000), "the second window closed");
            assert.deepEqual(await page(win), [true, false], "that window closed: the one Zotero names");
        }
        finally {
            if (!B.closed) { B._wvSavedParkClose = true; B.close(); await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000); }
            await reset();
        }
    });

    it("the researcher renamed: the window's title follows at once", async function () {
        await reset();
        const w = await move();
        rec("p-nw-1").last = "Ostrander-Vale";
        const p = wv._wvPeopleSave([rec("p-nw-1")]);
        assert.strictEqual(w.document.title, "Notes - Ostrander-Vale, Wilhelmina");
        await p;
        const strip = w.document.querySelector(".wv-window-tabstrip .wv-window-tab-title");
        if (strip) assert.strictEqual(strip.textContent, "Notes - Ostrander-Vale, Wilhelmina");
    });

    // ---- nothing lost ----------------------------------------------------------------------------

    it("the researcher merged into another: the last words of both notes in the one kept, the window of the other gone", async function () {
        await reset();
        const w = await move(), w2 = await move("p-nw-2");
        type("WVN of the kept one", w);
        type("WVN of the other", w2);
        const other = JSON.parse(JSON.stringify(rec("p-nw-2")));
        assert.isTrue(await wv._wvPeopleMerge("p-nw-1", "p-nw-2"));
        try {
            assert.isTrue(w2.closed, "its window");
            assert.isFalse(w.closed, "the kept one's stays");
            const r = await onDisk("p-nw-1", (x) => /kept one/.test(x.notes) && /of the other/.test(x.notes));
            assert.isOk(r, "both notes: " + rec("p-nw-1").notes);
            assert.isOk(await wvT.waitFor(() => (/of the other/.test(text(w)) ? true : null), 6000, 50), "in the window: " + text(w));
            await wvT.sleep(400);   // fixed-wait: the window's text read again after the change.
            type(" WVN after", w);
            assert.isOk(await onDisk("p-nw-1", (x) => /of the other/.test(x.notes) && /WVN after/.test(x.notes)), "typed on: nothing of the merge undone");
        }
        finally {
            other.notes = ""; delete other.notesHtml;
            wv._wvPeopleDB.people.push(lib.wvPpNormalizeRecord(other));
            await wv._wvPeopleSaveQuiet([]);
        }
    });

    // safe140 (review140 2.1): the list's side pane compared its field with the note, not with what it had been given: a
    // field nobody typed in looked edited once the note had changed elsewhere, and leaving it put the old text back.
    const field = () => q(".wv-pp-pane [data-wv-pp-sec='pane-notes'] editable-text");
    /** The keyboard leaves the field `ed`: said to it, for Gecko tells it only in the active window. */
    const left = (ed) => { ed.blur(); ed.dispatchEvent(new win.FocusEvent("blur")); };
    /** The note in its window, and the list with that researcher in its side pane. */
    const beside = async (notes) => {
        await reset();
        rec("p-nw-1").notes = notes;
        await wv._wvPeopleSaveQuiet([rec("p-nw-1")]);
        const w = await move();
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.fix = null; v.q = ""; v.checked = new Set(); v.paneSel = "p-nw-1";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (field() && field().value === notes ? true : null), 8000, 50), "the side pane's field");
        return w;
    };

    it("the side pane's field only looked at while the note is written in its window: the newer words stay", async function () {
        const w = await beside("WVN plain");
        type(" and newer", w);
        assert.isOk(await onDisk("p-nw-1", (x) => x.notes === "WVN plain and newer"), "written in the window");
        const ed = field();
        ed.focus();
        left(ed);
        assert.strictEqual(rec("p-nw-1").notes, "WVN plain and newer", "nobody typed in the field");
        await wvT.sleep(300);   // fixed-wait: a write, if there were one.
        assert.strictEqual(text(w), "WVN plain and newer", "in the window");
    });

    it("the side pane's field follows the note written in its window: typed on from there, and read only once it has a format", async function () {
        const w = await beside("WVN plain");
        type(" and newer", w);
        assert.isOk(await wvT.waitFor(() => (field().value === "WVN plain and newer" ? true : null), 6000, 50), "the field: " + field().value);
        const ed = field();
        ed.focus(); ed.value += ", then here"; ed.dispatchEvent(new win.Event("input", { bubbles: true })); left(ed);
        assert.isOk(await onDisk("p-nw-1", (x) => x.notes === "WVN plain and newer, then here"), "both: " + rec("p-nw-1").notes);
        assert.isOk(await wvT.waitFor(() => (text(w) === "WVN plain and newer, then here" ? true : null), 6000, 50), "in the window: " + text(w));
        await wvT.sleep(400);   // fixed-wait: the window's text read again after the change.
        const order = Array.from(q(".wv-pp-pane").children).map((c) => c.getAttribute("data-wv-pp-sec")).filter(Boolean);
        page("v.dispatch(v.state.tr.addMark(1, 4, v.state.schema.marks.strong.create()));", w);
        assert.isOk(await onDisk("p-nw-1", (x) => /<strong>/.test(x.notesHtml || "")), "bold");
        assert.isTrue(field().hasAttribute("readonly"), "read here from now on");
        assert.strictEqual(q(".wv-pp-pane").querySelectorAll("[data-wv-pp-sec='pane-notes']").length, 1);
        assert.deepEqual(Array.from(q(".wv-pp-pane").children).map((c) => c.getAttribute("data-wv-pp-sec")).filter(Boolean), order, "at its place");
        field().focus(); left(field());
        assert.match(rec("p-nw-1").notesHtml, /<strong>/, "the format kept");
    });

    it("the researcher removed: the window closes, nothing is written for them again", async function () {
        await reset();
        const w = await move("p-nw-2"), keep = JSON.parse(JSON.stringify(rec("p-nw-2")));
        type("WVN last words", w);
        await wv._wvPeopleRemove("p-nw-2");
        try {
            assert.isTrue(w.closed);
            assert.isNull(nw("p-nw-2"));
            await wvT.sleep(1200);   // fixed-wait: Zotero's editor saves a second after the typing, were it still there.
            assert.isUndefined((await disk()).find((x) => x.id === "p-nw-2"));
        }
        finally {
            wv._wvPeopleDB.people.push(lib.wvPpNormalizeRecord(keep));
            await wv._wvPeopleSaveQuiet([]);
        }
    });

    it("Weavero's end with the window open: the last words written, the window closed; the record opens it again in the same run of Zotero, and in another one where Zotero opens its own", async function () {
        await reset();
        const w = await move();
        type("WVN before the reload", w);
        wv._wvPpNotewinDestroy();
        assert.isTrue(w.closed);
        assert.isOk(await onDisk("p-nw-1", (x) => x.notes === "WVN before the reload"), "written");
        const r = JSON.parse(JSON.stringify(wv._wvPpNotewinRecord()));
        assert.deepEqual(r.notes, ["p-nw-1"], "remembered");
        await wv._wvPpNotewinRestore(r);
        const back = await wvT.waitFor(() => (nw() && nw()._wvPpNwReady ? nw() : null), 15000, 50);
        assert.isOk(back, "open again");
        await ready(back, "open again");
        assert.strictEqual(text(back), "WVN before the reload");
        back.close();
        await closed();
        assert.isNull(wv._wvPpNotewinRecord(), "closed by hand: nothing to open");
        await wv._wvPpNotewinRestore({ notes: ["p-nw-1", "p-nobody"], run: 1 });
        const Z = /** @type {any} */ (Zotero), own = typeof Z.Prefs.setForWindow === "function" || typeof Z.Session.addClosedWindow === "function";
        assert.strictEqual(!!nw(), own, "another run");
        assert.strictEqual(wv._wvPpNotewins().length, own ? 1 : 0, "nobody's window");
    });

    // safe140 (review140 area 2, minor, 2026-12-22): the windows of the notes stayed, on a feature that was off.
    it("Researchers switched off in Settings: the note's window closes, its last words kept", async function () {
        const w = await move();
        type("the marsh warbler, last words", w);
        await wvT.waitFor(() => /last words/.test(text(w)) || null, 3000, 20);
        const pref = "weavero.enablePeople", was = Zotero.Prefs.get(pref);
        try {
            Zotero.Prefs.set(pref, false);
            await closed();
            assert.isTrue(w.closed, "closed");
            assert.isOk(await onDisk("p-nw-1", (r) => /marsh warbler, last words/.test(r.notes || "")), "its words on the disk");
        }
        finally { Zotero.Prefs.set(pref, was); }
        assert.isOk(await wvT.waitFor(() => wv._wvPeopleOn() || null, 3000, 50), "on again");
    });

    it("the size and the place are remembered", async function () {
        await reset();
        Services.prefs.clearUserPref(GEOM);
        const w = await move();
        w.resizeTo(520, 430);
        assert.isOk(await wvT.waitFor(() => (Services.prefs.getStringPref(GEOM, "") && JSON.parse(Services.prefs.getStringPref(GEOM)).w === w.outerWidth ? true : null), 5000, 50), "kept");
        const size = [w.outerWidth, w.outerHeight];
        w.close();
        await closed();
        const w2 = await move();
        await wvT.waitFor(() => (w2.outerWidth === size[0] ? true : null), 3000, 50);
        assert.deepEqual([w2.outerWidth, w2.outerHeight], size);
    });
});
