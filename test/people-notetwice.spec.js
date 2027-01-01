/* global describe, it, before, after, afterEach, assert, Zotero, Services, Components, wvT, PathUtils, IOUtils */

// notetwice141 (master, 2026-12-23): the note at the right of a researcher's publications while another of Zotero's
// editors has it. Zotero loses words typed in one note open in two of its editors (each saves its copy over the other's
// a second after the last key: measured with real keys, 23 Dec, 10.0.11 and 11.0), so our pane is never the second one
// that writes: read-only, with a line and the way to the other; to be typed in again when the other has gone; and the
// library pane's editor left behind another page of it is closed first, its words saved. On the real Researchers page,
// with key events of the browser's own text input. Made-up names; the items go with the file.

describe("Weavero — Researchers: a note open in another editor too", function () {
    this.timeout(180000);
    let wv, win, doc, rec, paper, other, note, unroom, saves, obs, news;
    const wins = new Set();
    const { classes: Cc, interfaces: Ci } = Components;
    const W1 = "W8817400001", START = "Reading note";
    const DARK = "ui.systemUsesDarkTheme";
    const until = (fn, what, ms = 15000) => wvT.waitFor(() => { try { return fn() ? true : null; } catch (e) { return null; } }, ms, 30).then((v) => assert.isOk(v, typeof what === "function" ? what() : what));
    const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const row = (k) => doc.getElementById("wv-pp-wtbl-row-" + (wv._wvPeopleWtProbe(win) || { lines: [] }).lines.indexOf(k));
    const hit = (el) => { for (const t of ["mousedown", "mouseup"]) el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, view: win })); };
    const box = () => q(".wv-pp-ip .wv-pp-ip-zot[data-wv-pp-ip-zot='note']");
    const ours = () => { const b = box(); return b ? b.querySelector("note-editor") : null; };
    const lib = () => doc.getElementById("zotero-note-editor");
    const line = () => { const b = box(), l = b && b.querySelector(".wv-pp-twice"); return l && !l.hidden && l.getClientRects().length ? l : null; };
    const inst = (ed) => (ed ? ed.getCurrentInstance() : null);
    const page = (ed) => ed.querySelector("iframe#editor-view").contentWindow;
    const core = (i) => { const p = i._iframeWindow.wrappedJSObject._currentEditorInstance; return p && p.instanceID === i.instanceID ? p._editorCore : null; };
    const text = (ed) => { const i = inst(ed), c = i && core(i); return c && c.view ? String(c.view.state.doc.textContent) : ""; };
    const saved = () => String(note.getNote()).replace(/<[^>]*>/g, "").trim();
    const editors = () => Zotero.Notes._editorInstances.filter((i) => i._item && i._item.id === note.id);
    const writers = () => editors().filter((i) => !i._readOnly);
    const why = (ed) => () => JSON.stringify({ ed: !!ed(), ro: inst(ed()) && inst(ed())._readOnly, text: ed() && text(ed()), line: !!line(), saved: saved(), all: editors().map((i) => [i.viewMode, i._readOnly, i.instanceID]), here: ed() && inst(ed()) && inst(ed()).instanceID, page: (() => { try { const w = page(ed()), p = w.wrappedJSObject._currentEditorInstance; return [w.document.URL, w.document.readyState, p && p.instanceID, !!(p && p._editorCore)]; } catch (e) { return String(e); } })(), pane: doc.getElementById("zotero-item-pane").mode });
    const writable = (ed, words) => until(() => inst(ed()) && !inst(ed())._readOnly && !core(inst(ed())).readOnly && words.test(text(ed())), () => "to be typed in: " + why(ed)(), 40000);
    const closedToKeys = (words = /Reading/) => until(() => line() && inst(ours()) && inst(ours())._readOnly && core(inst(ours())).readOnly && words.test(text(ours())), () => "ours read-only, with its line: " + why(ours)());

    const tips = new WeakMap();
    /** `s` typed at the end of the note in `ed`, letter by letter, through the window's text input. */
    async function keys(ed, s, gap = 25) {
        // Its page is drawn a moment after Zotero has its editor.
        await until(() => core(inst(ed)).view && page(ed).document.querySelector(".ProseMirror"), "the note's page");
        const w = page(ed), d = w.document, pm = d.querySelector(".ProseMirror"), takes = !core(inst(ed)).readOnly;
        // A tab just selected gives the focus to its own part a moment later: until the note has kept it.
        for (let kept = 0, n = 0; kept < 4 && n < 60; n++) {
            const c = w.browsingContext.topChromeWindow, there = d.activeElement === pm && !!c.document.activeElement && c.document.activeElement.closest("note-editor") === ed;
            kept = there ? kept + 1 : 0;
            if (!there) { c.focus(); ed.querySelector("iframe#editor-view").focus(); w.focus(); pm.focus(); }
            await wvT.sleep(50);   // fixed-wait: the focus is to stay for a while.
        }
        d.getSelection().selectAllChildren(pm.lastElementChild); d.getSelection().collapseToEnd();
        await wvT.sleep(40);   // fixed-wait: the editor takes the selection in at the next turn.
        let tip = tips.get(w);
        if (!tip) { tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor); tips.set(w, tip); }
        for (const ch of s) {
            assert.isOk(tip.beginInputTransactionForTests(w), "the keyboard");
            const e = new w.KeyboardEvent("", { key: ch, code: ch === " " ? "Space" : "Key" + ch.toUpperCase(), keyCode: ch.toUpperCase().charCodeAt(0) });
            tip.keydown(e); tip.keyup(e);
            await wvT.sleep(gap);
        }
        // A key nobody received proves nothing: a page behind another tab takes none.
        if (takes) await until(() => text(ed).includes(s.trim()), () => "the keys have landed: " + s + " in " + text(ed), 3000);
    }
    const libraryTab = () => win.Zotero_Tabs.select("zotero-pane");
    /** An item selected in the library, as a user does, and drawn in its item pane. */
    async function inLibrary(it) {
        libraryTab();
        await win.ZoteroPane.selectItem(it.id);
        const ip = doc.getElementById("zotero-item-pane");
        await until(() => (it.isNote() ? ip.mode === "note" && inst(lib()) && lib().item.id === it.id && text(lib()) : ip.mode === "item"), "in the library's pane");
    }
    /** The note's row on the page of its author's publications, selected. */
    async function onPage() {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => row(W1) && row(W1).querySelector(".wv-pp-wtw"), "the publication");
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending && row(W1), "at rest");
        if (!row(note.id)) { hit(row(W1).querySelector(".wv-pp-wtw")); await until(() => row(note.id), "its note"); }
        hit(row(note.id));
        await until(() => inst(ours()) && text(ours()), "Zotero's editor in the pane");
    }
    async function offPage() { try { wv._wvPeopleTabClose(win); } catch (e) {} await until(() => !ours(), "the page closed"); }
    async function newNote() {
        note = new Zotero.Item("note");
        note.libraryID = paper.libraryID; note.parentID = paper.id;
        note.setNote("<p>" + START + "</p>");
        await note.saveTx();
        await wv._wvPeopleLibIndexBuild();
        saves = [];
    }

    // A transaction that does not end holds the whole database: the case it is opened in fails, with who opened it.
    /** @type {Array<{ at: number, by: string }>} */ const open = [];
    const DB = /** @type {any} */ (Zotero.DB), transact = DB.executeTransaction;
    const watched = function (f, ...more) {
        const by = String(new Error().stack).split("\n").slice(1, 9).map((l) => l.replace(/@.*\//, "@")).join(" < ");
        return transact.call(DB, async (...a) => {
            const t = { at: Date.now(), by };
            open.push(t);
            try { return await f(...a); } finally { open.splice(open.indexOf(t), 1); }
        }, ...more);
    };
    const ended = async (ms = 25000) => {
        const late = {}, turn = transact.call(DB, async () => {}).catch(() => late);
        const r = await Promise.race([turn, wvT.sleep(ms).then(() => late)]);   // fixed-wait: the longest a transaction may last here.
        if (r === late) throw new Error("a transaction does not end: " + (open.map((t) => Math.round((Date.now() - t.at) / 1000) + " s, by " + t.by).join(" || ") || "none open, the wait itself failed"));
    };

    before(async function () {
        DB.executeTransaction = watched;
        wv = wvT.plugin();
        for (const m of ["_wvPaKidPane", "_wvPeopleWtProbe", "_wvPeopleTabOpen"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const w of Services.wm.getEnumerator(null)) wins.add(w);
        unroom = await wvT.room(win, 1500, 1100);
        const item = async (title, doi) => {
            const it = new Zotero.Item("journalArticle");
            it.setField("title", title); it.setField("DOI", doi); it.setField("date", "2028");
            it.setCreators([{ creatorType: "author", lastName: "Quillfeather", firstName: "Odalys" }]);
            await it.saveTx();
            return it;
        };
        paper = await item("WV-TEST a note twice", "10.5555/wv-nt-1");
        other = await item("WV-TEST another paper", "10.5555/wv-nt-2");
        rec = await wv._wvPeopleCreate("Quillfeather", "Odalys");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, worksCount: 1,
            works: [{ id: W1, doi: "10.5555/wv-nt-1", title: "WV-TEST a note twice", year: 2028, venue: "Journal of Examples", authors: ["Odalys Quillfeather"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }] });
        // Every save of the note, and the editor it came from.
        obs = Zotero.Notifier.registerObserver({ notify(/** @type {string} */ ev, /** @type {string} */ type, /** @type {any[]} */ ids, /** @type {any} */ extra) { if (note && type === "item" && ev === "modify" && ids.includes(note.id)) { saves.push(extra && extra[note.id] && extra[note.id].noteEditorID); news = extra && extra[note.id]; } } }, ["item"], "wv-notetwice-spec");
    });

    after(async function () {
        DB.executeTransaction = transact;
        try { Zotero.Notifier.unregisterObserver(obs); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        const open = () => JSON.stringify(Zotero.Notes._editorInstances.map((i) => [i.viewMode, i._item && i._item.id, i._readOnly, i.instanceID]));
        // A step that does not end is named.
        const step = async (what, p) => { const late = {}; if (await Promise.race([p, wvT.sleep(40000).then(() => late)]) === late) throw new Error("clean-up stopped at: " + what + "; editors " + open()); };   // fixed-wait: the longest a step may take.
        libraryTab();
        await step("select", win.ZoteroPane.selectItem(other.id));
        if (rec) await step("the researcher", wv._wvPeopleRemove(rec.id));
        await step("the papers", wvT.erase(paper, other));
        try { if (unroom) await unroom(); } catch (e) {}
    });

    afterEach(async function () {
        await ended();
        // A window a failed test left open.
        for (const e of Services.wm.getEnumerator(null)) { const w = /** @type {any} */ (e); if (w !== win && !wins.has(w) && (w.ZoteroPane || /note/.test(String(w.location)))) w.close(); }
        try { await offPage(); } catch (e) {}
        try { const T = win.Zotero_Tabs; for (const t of T._tabs.filter((x) => x.type.startsWith("note"))) T.close(t.id); } catch (e) {}
        try { await inLibrary(other); } catch (e) {}
        // The page draws the rows in view only: a note too many and the next one has none.
        await wvT.erase(...paper.getNotes().map((id) => Zotero.Items.get(id)));
    });

    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "notetwice") : ""; } catch (e) { return ""; } };
    async function png(name, el) {
        const dir = outDir();
        if (!dir) return;
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the scheme's change is drawn.
            const r = el.getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 620)), 1, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            await IOUtils.makeDirectory(dir, { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(dir, name + (dark ? "-dark" : "-light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(300);   // fixed-wait: the scheme's change is drawn.
    }

    it("shown by the library's pane: ours is read-only, takes no key, follows, writes nothing, and its button leads there", async function () {
        await newNote();
        await inLibrary(note);
        const theirs = inst(lib());
        await onPage();
        await closedToKeys();
        assert.match(line().textContent, /^This note is also open elsewhere\. Edit it there\./);
        assert.isFalse(inst(lib())._readOnly, "Zotero's own editor as it was");
        assert.strictEqual(inst(lib()), theirs, "the same one");
        await keys(ours(), "xyz");
        assert.strictEqual(text(ours()), START, "no key taken");
        await png("line", q(".wv-pp-bpane"));
        // Typed in the library's, a pause of a second between two bursts: ours follows, and saves nothing.
        libraryTab();
        await keys(lib(), " one two");
        await until(() => /one two/.test(saved()), "saved");
        await keys(lib(), " three");
        await until(() => /one two three/.test(saved()), "saved again");
        await until(() => text(ours()) === START + " one two three", why(ours));
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.strictEqual(saved(), START + " one two three");
        assert.strictEqual(text(lib()), START + " one two three");
        assert.isTrue(saves.every((x) => x === theirs.instanceID), "every save is the library editor's");
        wv._wvPeopleTabOpen(win, {});
        await until(() => line(), "the line");
        line().querySelector("button").click();
        await until(() => win.Zotero_Tabs.selectedID === "zotero-pane" && doc.getElementById("zotero-item-pane").mode === "note", "the library, at the note");
        assert.strictEqual(lib().item.id, note.id);
    });

    it("behind another page of the library's pane: that editor is closed, its words kept; ours is typed in at once; and the way back", async function () {
        await newNote();
        await inLibrary(note);
        await keys(lib(), " before");
        await win.ZoteroPane.selectItem(paper.id);   // within the second: not saved yet
        await until(() => doc.getElementById("zotero-item-pane").mode === "item", "the paper");
        assert.isOk(inst(lib()), "Zotero keeps it behind");
        await onPage();
        await writable(ours, /Reading note before$/);
        assert.isNull(line(), "no line");
        assert.strictEqual(editors().length, 1, "one editor of the note");
        await keys(ours(), " ours");
        await until(() => saved() === START + " before ours", () => saved());
        // The same note again in the library, as a user selects it: drawn anew, with the new words, to be typed in.
        await inLibrary(note);
        await writable(lib, /before ours$/);
        await keys(lib(), " theirs");
        await until(() => saved() === START + " before ours theirs", () => saved());
        await until(() => inst(ours()) && inst(ours())._readOnly && text(ours()) === START + " before ours theirs", why(ours));
        // Note, paper, note, straight after: nothing else between.
        await win.ZoteroPane.selectItem(paper.id);
        wv._wvPeopleTabOpen(win, {});
        await writable(ours, /theirs$/);
        assert.isNull(line(), "no line");
        await inLibrary(paper);
        await inLibrary(note);
        await writable(lib, /ours theirs$/);
        await keys(lib(), " end");
        await until(() => saved() === START + " before ours theirs end", () => saved());
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.strictEqual(saved(), START + " before ours theirs end");
    });

    it("that editor is left alone while it is not sure: a citation being chosen in it; then closed when it can be", async function () {
        await newNote();
        await inLibrary(note);
        await inLibrary(paper);
        const i = inst(lib());
        let open = true;
        /** @type {any} */ (i)._citationDialogWindow = { get closed() { return !open; }, close() { open = false; } };
        await onPage();
        await closedToKeys();
        assert.strictEqual(inst(lib()), i, "as it was");
        assert.isTrue(open, "its window still open");
        open = false;
        await writable(ours, /Reading/);
        await until(() => !line(), "no line");
        assert.isNotOk(inst(lib()), "closed");
    });

    it("a hidden editor whose words cannot be saved in time is left open, and ours yields", async function () {
        await newNote();
        await inLibrary(note);
        await inLibrary(paper);
        const i = inst(lib());
        await wvT.pageEval(page(lib()), "(function () { const v = window._currentEditorInstance._editorCore.view; v.dispatch(v.state.tr.insertText(' late', v.state.doc.content.size - 1)); })()");
        const real = i._save;
        let go = () => {};
        const gate = new Promise((r) => { go = () => r(undefined); });
        i._save = async function (...a) { await gate; return real.apply(this, a); };
        try {
            await onPage();
            await closedToKeys();
            assert.strictEqual(inst(lib()), i, "still open");
            assert.notMatch(saved(), /late/);
        }
        finally { go(); delete i._save; }
        await until(() => /late/.test(saved()), "its words are saved");
        await writable(ours, /Reading note late$/);
    });

    for (const [where, how] of [["a note tab", false], ["a window", true]]) {
        it("ours first, a word just typed, then " + where + " of the same note: nothing is lost, ours yields; closed in the middle of a word, ours goes on", async function () {
            await newNote();
            await onPage();
            await writable(ours, /Reading/);
            await keys(ours(), " ours");
            const had = new Set(editors());
            await win.ZoteroPane.openNote(note.id, { openInWindow: how });
            let theirs = null;
            await until(() => { theirs = editors().find((i) => !had.has(i) && i !== inst(ours()) && !i._readOnly && core(i) && core(i).view); return theirs && /ours/.test(core(theirs).view.state.doc.textContent); }, () => "the other editor, with our word: " + why(ours)(), 40000);
            await until(() => saved() === START + " ours", () => saved());
            await until(() => inst(ours()) && inst(ours())._readOnly, () => "ours yields: " + why(ours)());
            assert.deepEqual(writers(), [theirs], "one editor writes");
            const ed = theirs._iframeWindow.browsingContext.embedderElement.closest("note-editor");
            await keys(ed, " theirs");
            // Closed at once: Zotero saves what it holds as it closes.
            const w = theirs._iframeWindow.browsingContext.topChromeWindow;
            if (w === win) win.Zotero_Tabs.close(theirs.tabID); else w.close();
            wv._wvPeopleTabOpen(win, {});
            await writable(ours, /ours theirs$/);
            await until(() => !line(), "no line");
            await keys(ours(), " again");
            await until(() => saved() === START + " ours theirs again", () => saved());
            await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
            assert.strictEqual(saved(), START + " ours theirs again");
        });
    }

    it("ours first, the database held by something long: the other editor opens with our word, and the letters typed in it at once stay", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        await keys(ours(), " ours");
        let free = () => {};
        const held = new Promise((r) => { free = () => r(undefined); });
        const long = Zotero.DB.executeTransaction(async () => { await held; });
        try {
            const had = new Set(editors());
            win.ZoteroPane.openNote(note.id, { openInWindow: false });
            let theirs = null;
            await until(() => { theirs = editors().find((i) => !had.has(i) && i !== inst(ours()) && !i._readOnly && core(i) && core(i).view); return !!theirs; }, "the other editor", 40000);
            assert.match(core(theirs).view.state.doc.textContent, /Reading note ours/, "our word, not in the database yet");
            const ed = theirs._iframeWindow.browsingContext.embedderElement.closest("note-editor");
            await keys(ed, " at once");
            free(); await long;
            await until(() => inst(ours()) && inst(ours())._readOnly && !(/** @type {any} */ (note)).hasChanged(), "ours yields, its word written");
            await wvT.sleep(400);   // fixed-wait: a page drawn anew would lose them here.
            assert.match(text(ed), /ours at once$/);
            await keys(ed, " more");
            await until(() => saved() === START + " ours at once more", () => saved());
            await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
            assert.strictEqual(saved(), START + " ours at once more");
            assert.strictEqual(text(ed), START + " ours at once more");
            const db = String(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [note.id]));
            assert.match(db, /ours at once more/, "in the database");
        }
        finally { free(); }
    });

    it("ours first, a save of it half-way when the other editor starts: the words typed since are in the other one too", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        let free = () => {}, half = false;
        const held = new Promise((r) => { free = () => r(undefined); });
        const it_ = /** @type {any} */ (note), save = it_.save;
        // Written, its transaction not over yet.
        it_.save = async function (...a) { const r = await save.apply(this, a); if (!half) { half = true; await held; } return r; };
        try {
            await keys(ours(), " first");
            await until(() => half, "the first word being saved");
            await keys(ours(), " second");
            const had = new Set(editors());
            win.ZoteroPane.openNote(note.id, { openInWindow: false });
            let theirs = null;
            await until(() => { theirs = editors().find((i) => !had.has(i) && i !== inst(ours()) && !i._readOnly && core(i) && core(i).view); return !!theirs; }, "the other editor", 40000);
            free();
            await until(() => inst(ours()) && inst(ours())._readOnly && saved() === START + " first second", () => saved());
            const ed = theirs._iframeWindow.browsingContext.embedderElement.closest("note-editor");
            await until(() => text(ed) === START + " first second", () => text(ed));
            await keys(ed, " third");
            await until(() => saved() === START + " first second third", () => saved());
        }
        finally { free(); delete it_.save; }
    });

    /** The note `it` changed by nobody's editor, as a sync writes it: in a transaction of its own. */
    const outside = (it, html) => Zotero.DB.executeTransaction(async () => { it.setNote(html); await it.save({ skipDateModifiedUpdate: true, skipSelect: true }); });

    it("news of an older save that reaches ours late leaves the word just typed; a change made elsewhere is taken in", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const old = JSON.parse(JSON.stringify(page(ours()).wrappedJSObject.getDataSync(false)));
        const late = () => Zotero.Notifier.trigger("modify", "item", [note.id], { [note.id]: { noteEditorID: "closed", state: old.state } });
        await keys(ours(), " ours");
        await late();
        await wvT.sleep(300);   // fixed-wait: a page takes the news in a moment later.
        assert.strictEqual(text(ours()), START + " ours");
        await until(() => saved() === START + " ours", () => saved(), 40000);
        await keys(ours(), " on");
        await late();
        await until(() => saved() === START + " ours on", () => saved(), 40000);
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.strictEqual(saved(), START + " ours on");
        // In its own transaction, as Zotero does: a save of ours may be open still.
        await outside(note, "<p>Changed elsewhere</p>");
        await until(() => text(ours()) === "Changed elsewhere", () => text(ours()));
    });

    // Review j7-notes 2, 2026-12-24: the change took the place of what had been typed since the last save.
    it("the note changed elsewhere in the middle of a word: both are in it, and saved", async function () {
        await newNote();
        note.setNote("<p>First line</p><p>" + START + "</p>");
        await note.saveTx();
        await onPage();
        await writable(ours, /Reading/);
        // The other's transaction is open before the word is typed: on a loaded machine ours is saved a second after the last
        // key, and a change that comes after that is made over our word, not beside it.
        let h = await heldOutside("<p>First line, longer</p><p>" + START + "</p>");
        try { await keys(ours(), " ours"); } finally { h.free(); }
        await h.over;
        await until(() => /First line, longer/.test(text(ours())), why(ours));
        assert.include(text(ours()), START + " ours", "the word typed is still there");
        await until(() => /First line, longer<\/p><p>Reading note ours<\/p>/.test(body()), () => note.getNote(), 40000);
        await keys(ours(), " on");
        await until(() => /First line, longer<\/p><p>Reading note ours on<\/p>/.test(body()), () => note.getNote(), 40000);
        // The same line changed in both places: the two of them.
        h = await heldOutside("<p>First line, longer</p><p>Theirs</p>");
        try { await keys(ours(), " and on"); } finally { h.free(); }
        await h.over;
        await until(() => /<p>Theirs<\/p><p>Reading note ours on and on<\/p>/.test(body()), why(ours), 40000);
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.match(body(), /First line, longer<\/p><p>Theirs<\/p><p>Reading note ours on and on<\/p>/);
        assert.match(text(ours()), /First line, longerTheirsReading note ours on and on/);
    });

    // notesave142 (master, 2026-12-24 19:35): a save of ours that waited for a change made elsewhere wrote its older text
    // over it, and the news of that change was dropped, one of our saves being under way.
    const body = () => note.getNote().replace(/\n/g, "");
    const inDB = async () => String(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [note.id])).replace(/\n/g, "");
    const LONGER = "<p>First line, longer</p><p>" + START + "</p>";
    /** The note changed elsewhere in a transaction that stays open until `free()`: written in it, not over. */
    async function heldOutside(html) {
        let free = () => {}, wrote = false;
        const held = new Promise((r) => { free = () => r(undefined); });
        const over = Zotero.DB.executeTransaction(async () => { note.setNote(html); await note.save({ skipDateModifiedUpdate: true, skipSelect: true }); wrote = true; await held; });
        await until(() => wrote, "fixture: the change is written, its transaction open");
        return { free, over };
    }
    /** The saves our editor is asked for from now on. */
    function sends() {
        const i = /** @type {any} */ (inst(ours())), real = i._save, c = { n: 0 };
        i._save = function (...a) { if (a[0] && typeof a[0].html === "string") c.n++; return real.apply(this, a); };
        return c;
    }
    /** Two lines, ours open on them, a word typed that is not saved yet. */
    async function twoLines(word = " ours") {
        await newNote();
        await outside(note, "<p>First line</p><p>" + START + "</p>");
        await onPage();
        await writable(ours, /Reading/);
        saves = [];
        const sent = sends();
        if (word) await keys(ours(), word);
        assert.strictEqual(sent.n, 0, "fixture: not sent yet");
        return sent;
    }
    /** Both texts in the note, in the database and on our page, and nothing written after. */
    async function both(re, words) {
        await until(() => re.test(body()) && text(ours()) === words, () => "note: " + body() + " | page: " + text(ours()), 20000);
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.match(body(), re);
        assert.match(await inDB(), re, "in the database");
        assert.strictEqual(text(ours()), words, "on the page");
    }

    it("a transaction that does not end is told by its name after the case it is opened in", async function () {
        let letGo = () => {};
        const held = new Promise((r) => { letGo = () => r(undefined); });
        const over = Zotero.DB.executeTransaction(async function () { await held; });
        let said = "";
        try { await ended(300); } catch (e) { said = String(e); }
        letGo(); await over;
        assert.match(said, /does not end: \d+ s, by \S+/);
        await ended(5000);
    });

    for (const ms of [0, 1000, 3000]) {
        it("a change made elsewhere whose transaction is open when ours is sent, for " + ms + " ms more: both are kept, one write each, and the next key goes on from both", async function () {
            const sent = await twoLines();
            const h = await heldOutside(LONGER);
            try {
                await until(() => sent.n > 0, "ours is sent");
                await wvT.sleep(ms);   // fixed-wait: how long ours waits.
                assert.notInclude(body(), "ours", "fixture: it waits");
            }
            finally { h.free(); }
            await h.over;
            await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
            assert.strictEqual(saves.length, 2, "theirs, then ours once: " + JSON.stringify(saves));
            await keys(ours(), " on");
            await both(/First line, longer<\/p><p>Reading note ours on<\/p>/, "First line, longer" + START + " ours on");
        });
    }

    it("a second save of ours sent while the first waits for a change made elsewhere: every word of both", async function () {
        const sent = await twoLines();
        const h = await heldOutside(LONGER);
        try {
            await until(() => sent.n > 0, "the first is sent");
            await keys(ours(), " more");
            await until(() => sent.n > 1, "the second too");
            await keys(ours(), " end");   // not sent yet when the other's is over
        }
        finally { h.free(); }
        await h.over;
        await both(/First line, longer<\/p><p>Reading note ours more end<\/p>/, "First line, longer" + START + " ours more end");
    });

    it("the line typed in changed elsewhere while ours waits: the two of them", async function () {
        const sent = await twoLines();
        const h = await heldOutside("<p>First line</p><p>Theirs</p>");
        try { await until(() => sent.n > 0, "ours is sent"); }
        finally { h.free(); }
        await h.over;
        await both(/First line<\/p><p>Theirs<\/p><p>Reading note ours<\/p>/, "First lineTheirs" + START + " ours");
    });

    it("keys typed while ours is being written after a change made elsewhere: they stay, on the page and in the note", async function () {
        const sent = await twoLines();
        const it_ = /** @type {any} */ (note), save = it_.save;
        let free = () => {}, half = false;
        const held = new Promise((r) => { free = () => r(undefined); });
        const h = await heldOutside(LONGER);
        // Ours is the next one: written, its transaction not over.
        it_.save = async function (...a) { const r = await save.apply(this, a); if (!half) { half = true; await held; } return r; };
        try {
            await until(() => sent.n > 0, "ours is sent");
            h.free(); await h.over;
            await until(() => half, "ours is written");
            await keys(ours(), " on");
            free();
            await both(/First line, longer<\/p><p>Reading note ours on<\/p>/, "First line, longer" + START + " ours on");
        }
        finally { h.free(); free(); delete it_.save; }
    });

    it("the database held by the other change for longer than Zotero waits: ours is tried again, both are kept", async function () {
        const sent = await twoLines();
        const D = /** @type {any} */ (Zotero.DB), real = D.executeTransaction;
        let late = 0;
        const h = await heldOutside(LONGER);
        D.executeTransaction = function (f, o) {
            // Twice: Zotero gives up after the third (MAX_SAVE_ATTEMPTS), and closes the page to keys itself then (the "crash" it
            // posts to it). So that one waits for as long as a stalled disk takes: 31 s once, Zotero's own wait is 30.
            return real.call(this, f, Object.assign({}, o, { waitTimeout: late < 2 ? 400 : 600000 })).catch((e) => { if (e instanceof /** @type {any} */ (Zotero.DBConnection).TimeoutError) late++; throw e; });
        };
        try {
            await until(() => sent.n > 0 && late > 1, () => "tried again: " + late);
            h.free();
            await h.over;
            await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
        }
        finally { D.executeTransaction = real; h.free(); }
    });

    it("the database held by the other change until Zotero gives our save up: both are kept, and our page opens again", async function () {
        const sent = await twoLines();
        const D = /** @type {any} */ (Zotero.DB), Z = /** @type {any} */ (Zotero), real = D.executeTransaction, crash = Z.crash;
        let late = 0, given = 0;
        const h = await heldOutside(LONGER);
        // Short waits until Zotero has given up, not for three of them: another writer's (its lists', an index) count in `late` too.
        Z.crash = () => { given++; };   // said to the user, and stays set for the session
        D.executeTransaction = function (f, o) {
            return real.call(this, f, Object.assign({}, o, { waitTimeout: given ? 600000 : 400 })).catch((e) => { if (e instanceof /** @type {any} */ (Zotero.DBConnection).TimeoutError) late++; throw e; });
        };
        try {
            await until(() => sent.n > 0 && given > 0, () => "given up: " + late);
            await until(() => page(ours()).wrappedJSObject._currentEditorInstance._editorCore.readOnly, "fixture: Zotero has closed the page");
            h.free();
            await h.over;
            await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
            await writable(ours, /Reading note ours$/);
            await keys(ours(), " on");
            await both(/First line, longer<\/p><p>Reading note ours on<\/p>/, "First line, longer" + START + " ours on");
        }
        finally { D.executeTransaction = real; h.free(); Z.crash = crash; }
    });

    it("the note emptied elsewhere while ours waits: what is typed here stays, and is typed on", async function () {
        const sent = await twoLines();
        const h = await heldOutside("");
        try { await until(() => sent.n > 0, "ours is sent"); }
        finally { h.free(); }
        await h.over;
        await until(() => /Reading note ours/.test(body()), () => "note: " + body() + " | page: " + text(ours()), 20000);
        await writable(ours, /Reading note ours$/);
        await keys(ours(), " on");
        await until(() => /Reading note ours on<\/p>/.test(body()), () => body(), 20000);
        assert.match(await inDB(), /Reading note ours/);
    });

    it("the note erased elsewhere while ours waits: no error, and it does not come back", async function () {
        const sent = await twoLines();
        const Z = /** @type {any} */ (Zotero), crash = Z.crash, id = note.id;
        let crashed = 0, free = () => {}, gone = false;
        Z.crash = () => { crashed++; };
        const held = new Promise((r) => { free = () => r(undefined); });
        const over = Zotero.DB.executeTransaction(async () => { await note.erase(); gone = true; await held; });
        try {
            await until(() => gone, "fixture: erased, its transaction open");
            await until(() => sent.n > 0, "ours is sent");
            free(); await over;
            await wvT.sleep(1500);   // fixed-wait: ours would be written, or refused, in that time.
            assert.strictEqual(crashed, 0, "Zotero says nothing of an error");
            assert.isNotOk(Zotero.Items.get(id), "gone");
            assert.isNotOk(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [id]), "in the database too");
        }
        finally { free(); Z.crash = crash; }
    });

    it("our page drawn anew while a save of it waits for a change made elsewhere: both are kept", async function () {
        const sent = await twoLines();
        const h = await heldOutside(LONGER);
        let again = null;
        try {
            await until(() => sent.n > 0, "ours is sent");
            again = inst(ours()).reinit();   // it waits for the database too (deleteUnusedEmbeddedImages)
            await wvT.sleep(200);   // fixed-wait: it has let go of the page.
        }
        finally { h.free(); }
        await h.over;
        await again;
        await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
    });

    // noteagain142 (review, 2026-12-25): a page is closed to keys as soon as Zotero lets go of its editor, so a save that waits
    // is settled on a page that takes nothing any more.
    for (const how of ["another row", "the tab closed"]) it("ours left by " + how + " with a word not saved yet, a change made elsewhere still being written: both are kept, once each, there when it is opened again", async function () {
        await twoLines();
        const h = await heldOutside(LONGER), i = inst(ours());
        try {
            if (how === "another row") hit(row(W1)); else wv._wvPeopleTabClose(win);
            await until(() => !ours() || inst(ours()) !== i, "left");
            await wvT.sleep(400);   // fixed-wait: ours is sent, and waits.
            assert.strictEqual(saves.length, 0, "fixture: nothing is written yet");
        }
        finally { h.free(); }
        await h.over;
        const re = /First line, longer<\/p><p>Reading note ours<\/p>/;
        let there = "";
        for (const b = wvT.budget(20000); !re.test(there) && !b.over();) { there = await inDB(); await wvT.sleep(50); }
        assert.match(there, re, "in the database");
        await onPage();
        await writable(ours, /Reading note ours$/);
        await both(re, "First line, longer" + START + " ours");
        for (const k of ["longer", "ours"]) assert.strictEqual(body().split(k).length, 2, k + " once");
        await keys(ours(), " on");
        await both(/First line, longer<\/p><p>Reading note ours on<\/p>/, "First line, longer" + START + " ours on");
    });

    it("another editor opened on the note while a change made elsewhere is being written: that change and our words are in it, and saved", async function () {
        await twoLines();
        const h = await heldOutside(LONGER);
        let theirs = null;
        try {
            const had = new Set(editors());
            win.ZoteroPane.openNote(note.id, { openInWindow: false });
            await until(() => { theirs = editors().find((i) => !had.has(i) && i !== inst(ours()) && !i._readOnly && core(i) && core(i).view); return !!theirs; }, "the other editor", 40000);
        }
        finally { h.free(); }
        await h.over;
        const re = /First line, longer<\/p><p>Reading note ours<\/p>/, words = "First line, longer" + START + " ours";
        await until(() => re.test(body()), () => body(), 20000);
        const ed = theirs._iframeWindow.browsingContext.embedderElement.closest("note-editor");
        await until(() => text(ed) === words, () => "there: " + text(ed), 20000);
        // Handed over in the note at once; written after the other's transaction.
        let there = "";
        for (let n = 0; n < 200 && !re.test(there); n++) { there = await inDB(); await wvT.sleep(50); }
        assert.match(there, re, "in the database");
        await until(() => text(ed) === words, () => "there, once written: " + text(ed));
        await keys(ed, " theirs");
        await until(() => /First line, longer<\/p><p>Reading note ours theirs<\/p>/.test(body()), () => body(), 20000);
        await until(() => inst(ours()) && inst(ours())._readOnly && text(ours()) === words + " theirs", why(ours));
    });

    it("words handed over whose save is refused, the note changed elsewhere before the next try: both are written", async function () {
        await twoLines();
        const it_ = /** @type {any} */ (note), save = it_.save, N = /** @type {any} */ (Zotero.Notes);
        const fake = { instanceID: "wv-test-editor-2", _item: null, _readOnly: true };
        let tries = 0, refuse = true;
        it_.save = async function (o, ...a) {
            if (!refuse || !o || "skipDateModifiedUpdate" in o) return save.call(this, o, ...a);
            tries++;
            await this.reload(null, true);
            this._clearChanged();
            throw new Error("WV-TEST refused");
        };
        try {
            N.registerEditorInstance(fake);
            await wvT.sleep(0);   // fixed-wait: the hand-over begins at the end of this turn.
            // By the hand-over alone, as in an editor that yields. From now on, not once it is refused: with the database held
            // meanwhile, the page's own save, a second after the last key, wrote the word, and the change below took it out.
            inst(ours())._disableSaving = true;
            await until(() => tries > 0, "fixture: refused", 5000);
            assert.notInclude(await inDB(), "ours", "fixture: the word is not in the database");
            await outside(note, LONGER);
            refuse = false;
            await until(() => /First line, longer<\/p><p>Reading note ours<\/p>/.test(body()) && !note.hasChanged(), () => body(), 20000);
            assert.match(await inDB(), /First line, longer<\/p><p>Reading note ours<\/p>/, "in the database");
        }
        finally { delete it_.save; await N.unregisterEditorInstance(fake); }
    });

    // The full suite on a slow disk, 2026-12-25: a save refused is known as such only once its transaction is undone, and the
    // note has the other's text again before that. The news of it coming in between took our word for one removed there.
    for (const by of ["the hand-over's", "its own"]) {
        it("a save of ours refused, " + by + ", the news of the change made elsewhere coming before that is known: both are written", async function () {
            await twoLines();
            const it_ = /** @type {any} */ (note), save = it_.save, N = /** @type {any} */ (Zotero.Notes), Z = /** @type {any} */ (Zotero), crash = Z.crash;
            const fake = { instanceID: "wv-test-editor-3", _item: null, _readOnly: true }, i = /** @type {any} */ (inst(ours())), news = i.applyIncrementalUpdate;
            let tries = 0, told = 0, kept = 0, refuse = true;
            Z.crash = () => {};   // said of every refused save, and stays set for the session
            it_.save = async function (o, ...a) {
                if (!refuse || (o && "skipSelect" in o)) return save.call(this, o, ...a);   // `outside`
                tries++;
                await this.reload(null, true);
                this._clearChanged();
                if (/First line, longer/.test(body())) { told++; news.call(i, { html: this.note }); }
                throw new Error("WV-TEST refused");
            };
            try {
                if (by === "its own") {
                    i.applyIncrementalUpdate = () => { kept++; };
                    await outside(note, LONGER);
                    await until(() => kept > 0, "fixture: the news is on its way");
                    i.applyIncrementalUpdate = news;
                    i.saveSync();
                }
                else {
                    N.registerEditorInstance(fake);
                    await wvT.sleep(0);   // fixed-wait: the hand-over begins at the end of this turn.
                    i._disableSaving = true;   // by the hand-over alone, as in an editor that yields
                    await until(() => tries > 0, "fixture: refused");
                    await outside(note, LONGER);
                }
                await until(() => told > 0, "fixture: the news came while ours was refused");
                await until(() => /First line, longer/.test(text(ours())), "our page has the change");
                assert.match(await inDB(), /First line, longer<\/p><p>Reading note<\/p>/, "fixture: ours is not written");
                assert.strictEqual(text(ours()), "First line, longer" + START + " ours", "our page has both");
                refuse = false;
                if (by === "its own") i.saveSync();
                await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
            }
            finally { delete it_.save; i.applyIncrementalUpdate = news; Z.crash = crash; await N.unregisterEditorInstance(fake); }
        });
    }

    // Master, 2026-12-24 22:17: our page has the merged text already when the transaction fails.
    for (const [how, back] of /** @type {Array<[string, boolean]>} */ ([["the save itself refused, the note read again from the database", true], ["its transaction failed at the end, the note left with our text", false]])) {
        it("ours fails after a change made elsewhere was taken in with it, " + how + ": the next save writes both", async function () {
            const sent = await twoLines();
            const it_ = /** @type {any} */ (note), save = it_.save, Z = /** @type {any} */ (Zotero), crash = Z.crash;
            const h = await heldOutside(LONGER);
            // Refused until said otherwise: ours asks again by itself, at its page's own message once it has the merged text
            // (editor-core.js `system`) and at the news of the other's change.
            let failed = 0, written = 0, crashed = 0, refuse = true;
            Z.crash = () => { crashed++; };   // it opens a dialog, and the window waits for it
            it_.save = async function (...a) {
                if (!refuse) { written++; return save.apply(this, a); }
                failed++;
                if (back) { await this.reload(null, true); this._clearChanged(); }
                else await save.apply(this, a);
                throw new Error("WV-TEST failed");
            };
            try {
                await until(() => sent.n > 0, "ours is sent");
                h.free(); await h.over;
                await until(() => crashed > 0, "Zotero says it");
                // The tries it makes by itself are over: none more in a while. On a slow disk they wait for the database, and
                // came after the count (2026-12-25): each while ends behind a transaction of the test's own.
                const quiet = async (/** @type {number} */ ms) => { await wvT.sleep(ms); await Zotero.DB.executeTransaction(async () => {}); };
                let tries = 0;
                while (failed !== tries && failed <= 3) { tries = failed; await quiet(1500); }
                assert.isAtMost(failed, 3, "the save, and those two");
                await quiet(2500);   // longer than the page's second after a key, no try more.
                assert.strictEqual(failed, tries, "not endless");
                assert.strictEqual(crashed, failed, "each said");
                assert.match(await inDB(), /First line, longer<\/p><p>Reading note<\/p>/, "fixture: ours was not written");
                assert.strictEqual(/ours/.test(body()), !back, "fixture: the note as Zotero leaves it");
                assert.strictEqual(text(ours()), "First line, longer" + START + " ours", "our page has both");
                refuse = false;
                const said = crashed;
                inst(ours()).saveSync();
                await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
                assert.strictEqual(written, 1, "written once");
                assert.strictEqual(crashed, said, "and no error more");
            }
            finally { h.free(); delete it_.save; Z.crash = crash; }
        });
    }

    it("the note's text set by a plugin without a transaction while ours is being written: both are kept", async function () {
        const sent = await twoLines();
        const it_ = /** @type {any} */ (note), save = it_.save;
        let free = () => {}, half = false;
        const held = new Promise((r) => { free = () => r(undefined); });
        it_.save = async function (...a) { const r = await save.apply(this, a); if (!half) { half = true; await held; } return r; };
        try {
            await until(() => sent.n > 0 && half, "ours is written, its transaction open");
            note.setNote(LONGER);
            const theirs = note.saveTx();
            free();
            await theirs;
            await both(/First line, longer<\/p><p>Reading note ours<\/p>/, "First line, longer" + START + " ours");
        }
        finally { free(); delete it_.save; }
    });

    // Master, 2026-12-25: ours is not refused there, and is in their text already.
    for (const [where, theirs, more, all] of /** @type {Array<[string, string, string, string]>} */ ([
        ["another paragraph, a second word typed meanwhile", "<p>First line, longer</p><p>" + START + " ours</p>", " two", "<p>First line, longer</p><p>" + START + " ours two</p>"],
        ["the same paragraph", "<p>First line</p><p>" + START + " ours theirs</p>", "", "<p>First line</p><p>" + START + " ours theirs</p>"],
    ])) for (const told of [true, false]) {
        it("our text with a change of theirs in " + where + ", set while ours is being written, " + (told ? "said at once" : "said by nobody") + ": every word once", async function () {
            const sent = await twoLines();
            const it_ = /** @type {any} */ (note), save = it_.save;
            let free = () => {}, half = false;
            const held = new Promise((r) => { free = () => r(undefined); });
            it_.save = async function (...a) { const r = await save.apply(this, a); if (!half) { half = true; await held; } return r; };
            try {
                await until(() => sent.n > 0 && half, "ours is written, its transaction open");
                assert.match(body(), /<p>First line<\/p><p>Reading note ours<\/p>/, "fixture: ours is in the note");
                if (more) await keys(ours(), more);
                note.setNote(theirs);
                if (told) inst(ours()).applyIncrementalUpdate({ html: theirs });
                await wvT.sleep(1500);   // fixed-wait: the second word is sent a second after its key, ours not over yet.
                free();
                await both(new RegExp(all.replace(/\//g, "\\/")), all.replace(/<[^>]*>/g, ""));
                assert.strictEqual((await inDB()).split("ours").length - 1, 1, "once in the database");
            }
            finally { free(); delete it_.save; }
        });
    }

    it("a change made elsewhere, nothing typed here: taken in, and nothing written, even when our editor would write it another way", async function () {
        await twoLines("");
        await outside(note, "<p>First <b>line</b></p><p>" + START + "</p>");
        await until(() => page(ours()).document.querySelector(".ProseMirror strong"), "taken in");
        await wvT.sleep(2000);   // fixed-wait: an echo would come a second after.
        assert.strictEqual(saves.length, 1, "theirs alone: " + JSON.stringify(saves));
        assert.include(body(), "<b>line</b>", "as it was written there");
        await keys(ours(), " ours");
        await until(() => /Reading note ours<\/p>/.test(body()), () => body(), 20000);
        assert.match(saved(), /^First line\s*Reading note ours$/);
    });

    // Review of noteclosed374, 2027-01-01: each try waits half a minute for a busy database, and the notice counted the tries.
    it("ours left with a word that waits for a busy database: said after ten seconds, and the notice goes once it is written", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const toast = () => doc.getElementById("wv-note-unsaved-toast-" + note.id), h = holdDB();
        try {
            await keys(ours(), " ours");
            await leave();
            await new Promise((r) => setTimeout(r, 6000));   // fixed-wait: a save that takes less than ten seconds says nothing.
            assert.isNotOk(toast(), "nothing said yet");
            // By the clock, not `until`: a held database counts as a slow computer there, and after 90 s of it Zotero gives the save up,
            // which is said by another way.
            for (const e = Date.now() + 14000; !toast() && Date.now() < e;) await new Promise((r) => setTimeout(r, 100));   // fixed-wait: polls.
            assert.isOk(toast(), "said, the database still busy");
            assert.notInclude(await inDB(), "ours", "fixture: it waits still");
            h.free(); await h.over;
            await until(() => !toast(), "the notice is closed");
            assert.match(await inDB(), /note ours/, "in the database");
        }
        finally { h.free(); }
    });

    // The master's question, 2027-01-01: our saves refused for good, the same note saved by somebody else.
    it("a save of ours refused all along: the notice stays when somebody else saves the note without our word, and goes once they save it with it", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const it_ = /** @type {any} */ (note), save = it_.save, N = /** @type {any} */ (Zotero.Notes);
        const toast = () => doc.getElementById("wv-note-unsaved-toast-" + note.id);
        const fake = { instanceID: "wv-test-editor-5", _item: null, _readOnly: true };
        let tries = 0;
        it_.save = async function (o, ...a) {
            if (!o || "skipDateModifiedUpdate" in o) return save.call(this, o, ...a);   // `outside`
            tries++;
            await this.reload(null, true);
            this._clearChanged();
            throw new Error("WV-TEST refused");
        };
        try {
            await keys(ours(), " ours");
            N.registerEditorInstance(fake);
            await until(() => tries > 0, "fixture: refused", 5000);
            inst(ours())._disableSaving = true;
            await until(() => toast(), () => "said: " + tries, 30000);
            await outside(note, "<p>Another line</p><p>" + START + "</p>");
            const n = tries;
            await until(() => tries > n + 1, "tried again after that", 30000);
            assert.isOk(toast(), "our word is not saved: still said");
            assert.notInclude(await inDB(), "ours", "fixture: not in the database");
            await until(() => /Another line/.test(text(ours())) && /ours/.test(text(ours())), why(ours));
            await outside(note, String(page(ours()).wrappedJSObject.getDataSync(false).html));
            await until(() => !toast(), () => "the notice is closed, after " + tries + " tries; note " + body(), 30000);
            assert.match(await inDB(), /note ours/, "in the database, by the other");
            assert.strictEqual(body().split("ours").length, 2, "once: " + body());
        }
        finally { delete it_.save; await N.unregisterEditorInstance(fake); }
    });

    // Review j7-notes, "a save that fails ten times", 2026-12-24: nothing tried again after that, and Zotero had put the
    // note back as it was.
    it("a save refused for longer than ten tries: said, tried again, and the words are written once it can be", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const it_ = /** @type {any} */ (note), save = it_.save, N = /** @type {any} */ (Zotero.Notes);
        const toast = () => doc.getElementById("wv-note-unsaved-toast-" + note.id);
        const fake = { instanceID: "wv-test-editor", _item: null, _readOnly: true };
        let tries = 0, refuse = true;
        // The save of the words handed over (`keep`), not Zotero's own: that one says "restart Zotero" in a dialog. Refused as
        // Zotero does it: the note read again from the database.
        it_.save = async function (o, ...a) {
            if (!refuse || !o || "skipDateModifiedUpdate" in o) return save.call(this, o, ...a);
            tries++;
            await this.reload(null, true);
            this._clearChanged();
            throw new Error("WV-TEST refused");
        };
        try {
            await keys(ours(), " ours");
            assert.notInclude(saved(), "ours", "fixture: not saved yet");
            N.registerEditorInstance(fake);   // an editor of another note starts, then names it: the words are saved as ours
            await until(() => tries > 0, "fixture: refused", 5000);
            // What the page sends a second after the key would save them, by Zotero's own way: not taken, as in an editor that yields.
            inst(ours())._disableSaving = true;
            await until(() => tries >= 10 && toast(), () => "said: " + tries, 30000);
            assert.include(toast().textContent, "could not be saved");
            refuse = false;
            await until(() => saved() === START + " ours", () => saved(), 30000);
            await until(() => !toast(), "the notice is closed");
            const db = String(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [note.id]));
            assert.match(db, /note ours/, "in the database");
        }
        finally { delete it_.save; await N.unregisterEditorInstance(fake); }
    });

    // Review j7-notes 1, 2026-12-24: the first note stayed under the second one's row, and took what was typed.
    it("a note that waits to open: the one before is out of sight and takes no key, and opens again when it is chosen again", async function () {
        await newNote();
        const first = note, second = new Zotero.Item("note");
        second.libraryID = paper.libraryID; second.parentID = paper.id; second.setNote("<p>Second note</p>");
        await second.saveTx();
        await onPage();
        await until(() => row(second.id), "the second's row");
        await writable(ours, /Reading/);
        let free = () => {};
        const held = new Promise((r) => { free = () => r(undefined); });
        const out = () => win.getComputedStyle(ours()).visibility === "hidden" && core(inst(ours())).readOnly;
        const over = Zotero.DB.executeTransaction(async () => { await held; });
        try {
            await keys(ours(), " ours");
            hit(row(second.id));
            await until(() => inst(ours()) && !inst(ours())._readOnly && text(ours()) === "Second note", why(ours));
            hit(row(first.id));   // its words are not in the database yet: it waits
            await wvT.sleep(300);   // fixed-wait: nothing opens meanwhile.
            assert.strictEqual(text(ours()), "Second note", "fixture: the second's editor is there still");
            assert.isTrue(out(), "out of sight, closed to keys");
            hit(row(second.id));
            await until(() => win.getComputedStyle(ours()).visibility === "visible", "the second again");
            await writable(ours, /^Second note$/);
            hit(row(first.id));
            await until(out, "waiting again");
            free(); await over;
            await writable(ours, /ours$/);
            assert.strictEqual(win.getComputedStyle(ours()).visibility, "visible");
            await keys(ours(), " on");
            await until(() => saved() === START + " ours on", () => saved(), 40000);
            assert.include(second.getNote(), "Second note</p>", "nothing went into the second");
        }
        finally { free(); }
    });

    it("a save refused for as long as it takes: the next note shown there follows its other editors all the same", async function () {
        await newNote();
        const first = note, second = new Zotero.Item("note");
        second.libraryID = paper.libraryID; second.parentID = paper.id; second.setNote("<p>Second note</p>");
        await second.saveTx();
        await onPage();
        await until(() => row(second.id), "the second's row");
        await writable(ours, /Reading/);
        const it_ = /** @type {any} */ (first), save = it_.save, N = /** @type {any} */ (Zotero.Notes);
        const fake = { instanceID: "wv-test-editor-2", _item: null, _readOnly: true };
        let tries = 0, refuse = true;
        it_.save = async function (o, ...a) {
            if (!refuse || !o || "skipDateModifiedUpdate" in o) return save.call(this, o, ...a);
            tries++;
            await this.reload(null, true);
            this._clearChanged();
            throw new Error("WV-TEST refused");
        };
        try {
            await keys(ours(), " ours");
            N.registerEditorInstance(fake);
            await until(() => tries > 0, "fixture: refused", 5000);
            inst(ours())._disableSaving = true;
            hit(row(second.id));
            await writable(ours, /^Second note$/);
            hit(row(first.id));
            await until(() => win.getComputedStyle(ours()).visibility === "hidden", "fixture: the first waits for its words");
            hit(row(second.id));
            await writable(ours, /^Second note$/);
            await inLibrary(second);
            await until(() => inst(ours())._readOnly, () => "ours is read-only while the library has it: " + why(ours)());
            // In the database: each try puts the words in the note in memory for a moment, before it is refused.
            assert.notInclude(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [first.id]), "ours", "fixture: the first is still refused");
            await inLibrary(other);
            wv._wvPeopleTabOpen(win, {});
            await writable(ours, /^Second note$/);
            refuse = false;
            await until(() => saved() === START + " ours", () => saved(), 30000);
        }
        finally { delete it_.save; await N.unregisterEditorInstance(fake); }
    });

    it("news of a save of ours that reaches the library's editor late, opened on the note right after: the word just typed there stays", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        await keys(ours(), " ours");
        await until(() => saved() === START + " ours" && saves.length > 0, () => saved() + " " + saves.length, 40000);
        const id = inst(ours()).instanceID, one = { [note.id]: Object.assign({}, news) };
        assert.strictEqual(one[note.id].noteEditorID, id);
        // Two saves close to each other: the news of the first changes nothing in ours.
        await keys(ours(), " on");
        await Zotero.Notifier.trigger("modify", "item", [note.id], one);
        await until(() => saved() === START + " ours on", () => saved(), 40000);
        await wvT.sleep(400);   // fixed-wait: a page takes the news in a moment later.
        assert.strictEqual(text(ours()), START + " ours on");
        const two = { [note.id]: Object.assign({}, news) };
        await inLibrary(note);
        await writable(lib, /ours on$/);
        await keys(lib(), " theirs");
        await Zotero.Notifier.trigger("modify", "item", [note.id], two);
        await wvT.sleep(300);   // fixed-wait: the same.
        assert.strictEqual(text(lib()), START + " ours on theirs");
        await until(() => saved() === START + " ours on theirs", () => saved(), 40000);
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.strictEqual(saved(), START + " ours on theirs");
        await until(() => text(ours()) === START + " ours on theirs", why(ours));
    });

    it("the note put back from outside to a text ours had saved before: taken in, and the next key goes on from it", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        await keys(ours(), " ours");
        await until(() => saved() === START + " ours", () => saved(), 40000);
        const mine = note.getNote();
        // Typed on in a window, then ours again, the same pane, from what was written there.
        const pane = ours(), had = new Set(editors());
        await win.ZoteroPane.openNote(note.id, { openInWindow: true });
        let theirs = null;
        await until(() => { theirs = editors().find((i) => !had.has(i) && i !== inst(ours()) && !i._readOnly && core(i) && core(i).view); return !!theirs; }, "its window", 40000);
        await until(() => inst(ours()) && inst(ours())._readOnly, why(ours));
        await keys(theirs._iframeWindow.browsingContext.embedderElement.closest("note-editor"), " theirs");
        await until(() => saved() === START + " ours theirs", () => saved(), 40000);
        theirs._iframeWindow.browsingContext.topChromeWindow.close();
        await writable(ours, /ours theirs$/);
        assert.strictEqual(ours(), pane, "the same pane");
        await outside(note, mine);
        await until(() => text(ours()) === START + " ours", why(ours));
        await keys(ours(), " on");
        await until(() => saved() === START + " ours on", () => saved(), 40000);
        // The same editor all along: changed from outside, and back.
        const last = note.getNote();
        for (const html of ["<p>Changed elsewhere</p>", last, "", last]) {
            await outside(note, html);
            const words = html.replace(/<[^>]*>/g, "").trim();
            await until(() => inst(ours()) && core(inst(ours())) && text(ours()) === words, () => "'" + words + "': " + why(ours)());
            await wvT.sleep(1200);   // fixed-wait: an echo would come a second after.
            assert.strictEqual(saved(), words);
        }
        await writable(ours, /ours on$/);
        await keys(ours(), " end");
        await until(() => saved() === START + " ours on end", () => saved(), 40000);
    });

    it("another note in ours while a save of the first still waits: that text given to the second from outside is taken in; the first again at once has its last words", async function () {
        await newNote();
        const first = note, second = new Zotero.Item("note");
        second.libraryID = paper.libraryID; second.parentID = paper.id; second.setNote("<p>Second note</p>");
        await second.saveTx();
        await onPage();
        await until(() => row(second.id), "the second's row");
        await writable(ours, /Reading/);
        const holdDB = () => { let free = () => {}; const held = new Promise((r) => { free = () => r(undefined); }); return { free, over: Zotero.DB.executeTransaction(async () => { await held; }) }; };
        let h = holdDB();
        try {
            await keys(ours(), " ours");
            hit(row(second.id));
            await until(() => inst(ours()) && !inst(ours())._readOnly && text(ours()) === "Second note", why(ours));
            h.free(); await h.over;
            await until(() => saved() === START + " ours", () => saved(), 40000);
            await wvT.sleep(200);   // fixed-wait: that save's end is heard.
            await outside(second, first.getNote());
            await until(() => text(ours()) === START + " ours", () => "the second: " + why(ours)());
            // To and fro, the first's words not in the database yet.
            hit(row(first.id));
            await writable(ours, /ours$/);
            h = holdDB();
            await keys(ours(), " two");
            hit(row(second.id));
            await wvT.sleep(300);   // fixed-wait: a user's two clicks.
            hit(row(first.id));
            await wvT.sleep(700);   // fixed-wait: an editor opened too early would be drawn, with the older text.
            h.free(); await h.over;
            await writable(ours, /ours two$/);
            await keys(ours(), " three");
            await until(() => saved() === START + " ours two three", () => saved(), 40000);
        }
        finally { h.free(); }
    });

    it("the other editor's save while ours is still being drawn read-only: its words are shown", async function () {
        await newNote();
        await inLibrary(note);
        const theirs = inst(lib());
        // Its page is kept from drawing our editor until that save is over: the news comes in between.
        const proto = /** @type {any} */ (Zotero).EditorInstance.prototype, init = proto.init;
        let held = null, missed = false;
        proto.init = function (...a) {
            const r = init.apply(this, a), w = this._iframeWindow;
            if (!held && this._readOnly && this._item === note) {
                held = (async () => {
                    let data = null;
                    const stop = (e) => { if (!data && e.data && e.data.message && e.data.message.action === "init") { data = JSON.parse(JSON.stringify(e.data)); e.stopImmediatePropagation(); } };
                    w.addEventListener("message", stop, true);
                    // A word typed there just before: saved now.
                    await wvT.pageEval(page(lib()), "(function () { const v = window._currentEditorInstance._editorCore.view; v.dispatch(v.state.tr.insertText(' late', v.state.doc.content.size - 1)); })()");
                    assert.strictEqual(saved(), START, "ours was made from the text before it");
                    theirs.saveSync();
                    await until(() => data && saved() === START + " late" && saves.length, "saved, the page not drawn", 8000);
                    await wvT.sleep(100);   // fixed-wait: the news of the save reaches every editor.
                    missed = !core(this);
                    w.removeEventListener("message", stop, true);
                    w.postMessage(Components.utils.cloneInto(data, w), "*");
                })();
            }
            return r;
        };
        try { await onPage(); await held; }
        finally { proto.init = init; }
        assert.isTrue(missed, "the news came before the page was drawn");
        await until(() => text(ours()) === START + " late", why(ours), 6000);
        assert.isOk(line(), "with its line");
    });

    // noteearly142, 2026-12-25: the page takes keys a moment before Zotero has read that it is there, a longer one on a slow
    // computer. What was typed in that moment was taken for the note's own text: nothing saved it but the page's own word of
    // it, a second after the last key, and an editor closed before that lost it.
    for (const then of ["another row", "the tab closed", "its editor made again"]) it("a word typed before Zotero knows that the page is there, then at once " + then + ": it is in the note", async function () {
        await newNote();
        const proto = /** @type {any} */ (Zotero).EditorInstance.prototype, init = proto.init;
        let i = null, w = null, data = null, told = false;
        const stop = (/** @type {any} */ e) => { if (!data && e.data && e.data.message && e.data.message.action === "initialized") { data = JSON.stringify(e.data); e.stopImmediatePropagation(); } };
        proto.init = function (...a) {
            const r = init.apply(this, a);
            if (!w && this._item === note) { i = this; w = this._iframeWindow; w.addEventListener("message", stop, true); }
            return r;
        };
        try {
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await until(() => row(W1) && row(W1).querySelector(".wv-pp-wtw") && !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending, "the publication");
            if (!row(note.id)) { hit(row(W1).querySelector(".wv-pp-wtw")); await until(() => row(note.id), "its note"); }
            hit(row(note.id));
            await until(() => data && inst(ours()) === i && /Reading/.test(text(ours())), "fixture: the page is there, Zotero does not know yet");
            wvT.pageEval(w, "(function () { const v = window._currentEditorInstance._editorCore.view; v.dispatch(v.state.tr.insertText(' early', v.state.doc.content.size - 1)); })()");
            const at = Date.now();
            i._initPromise.then(() => { told = true; });
            // By the page itself: Zotero hears no other.
            w.removeEventListener("message", stop, true);
            wvT.pageEval(w, "window.postMessage(" + data + ", '*')");
            await until(() => told, "fixture: Zotero knows");
            await wvT.sleep(50);   // fixed-wait: what is done with that news is done.
            if (then === "another row") hit(row(W1)); else if (then === "the tab closed") wv._wvPeopleTabClose(win); else void i.reinit();   // its page is let go of at once
            if (then !== "its editor made again") await until(() => !ours() || inst(ours()) !== i, "closed");
            assert.isBelow(Date.now() - at, 950, "fixture: closed before the page tells the word itself");
        }
        finally { proto.init = init; if (w) try { w.removeEventListener("message", stop, true); } catch (e) {} }
        let db = "";
        for (const b = wvT.budget(20000); !/note early/.test(db) && !b.over();) { db = await inDB(); await wvT.sleep(50); }
        assert.match(db, /<p>Reading note early<\/p>/, "in the database");
        assert.match(body(), /<p>Reading note early<\/p>/);
        if (then === "its editor made again") await writable(ours, /^Reading note early$/);
    });

    // noteagain142, 2026-12-25: an editor made again has Zotero save its words, stop hearing its page, and draw the next one
    // there a moment later, a longer one on a slow computer. The old page took keys all that time: seen, then gone.
    /** A word every 40 ms on the page there is, as long as it takes them: the ones seen on it. */
    function typing(on) {
        const c = { seen: [], refused: 0, over: null };
        c.over = (async () => {
            for (let n = 1; on(); n++) {
                const k = "k" + String(n).padStart(3, "0");
                let r = null;
                try { r = wvT.pageEval(page(ours()), "(function () { const i = window._currentEditorInstance, c = i && i._editorCore; if (!c || !c.view) return null; if (c.readOnly) return false; const v = c.view; v.dispatch(v.state.tr.insertText(' " + k + "', v.state.doc.content.size - 1)); return true; })()"); } catch (e) {}
                if (r === true) c.seen.push(k);
                if (r === false) c.refused++;
                await wvT.sleep(40);   // fixed-wait: someone typing.
            }
        })();
        return c;
    }
    const allIn = async (c) => {
        const gone = async () => { const db = await inDB(); return c.seen.filter((k) => !db.includes(k)); };
        let g = await gone();
        for (const b = wvT.budget(20000); g.length && !b.over(); g = await gone()) await wvT.sleep(50);
        assert.deepEqual(g, [], "every word seen on the page is in the database, of " + c.seen.length);
        await until(() => c.seen.every((k) => text(ours()).includes(k)), () => "and on the page: " + text(ours()), 20000);
    };
    for (const how of ["asked for again", "made again by itself"]) it("ours " + how + " under the hand, on a slow computer: every word seen on its page is in the note, once", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const N = /** @type {any} */ (Zotero).Notes, m = how === "asked for again" ? "upgradeSchemaV1" : "deleteUnusedEmbeddedImages", real = N[m];
        let slow = 0, on = true;
        N[m] = async function (...a) { slow++; await wvT.sleep(500); return real.apply(this, a); };   // fixed-wait: the slow computer.
        const c = typing(() => on);
        try {
            await until(() => c.seen.length > 3, "fixture: typed before");
            const had = c.seen.length;
            await (m === "upgradeSchemaV1" ? ours().initEditor() : inst(ours()).reinit());
            await writable(ours, /Reading/);
            await until(() => c.seen.length > had + 3, "typed on after");
        }
        finally { on = false; await c.over; N[m] = real; }
        assert.isAbove(slow, 0, "fixture: slowed");
        assert.isAbove(c.refused, 0, "the old page takes no key once its words are saved");
        await allIn(c);
        for (const k of c.seen) assert.strictEqual(body().split(k).length, 2, k + " once, of " + c.seen.length + ", in " + body());
    });

    // notedouble373, 2026-12-31: the last words of the editor let go of still waited for the database when the next one was
    // drawn, from the note without them. Written then, they were taken for a change made elsewhere: the line typed in was there
    // twice, once as each editor had it. Seen when the database was held for longer than the 500 ms of the case above. Made again by
    // itself, it waits for that save in Zotero already: that case keeps it so.
    for (const how of ["asked for again", "made again by itself"]) it("ours " + how + " while its last word waits for the database: the line typed in is there once, with every word", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        await keys(ours(), " one");
        let db = "";
        for (const b = wvT.budget(20000); !/note one</.test(db) && !b.over();) { db = await inDB(); await wvT.sleep(50); }
        assert.match(db, /<p>Reading note one<\/p>/, "fixture: the first word is in the database");
        const first = inst(ours()), old = core(first);
        let free = () => {}, again = null, early = false;
        const held = new Promise((r) => { free = () => r(undefined); });
        const long = Zotero.DB.executeTransaction(async () => { await held; });
        try {
            await keys(ours(), " two");
            again = how === "asked for again" ? ours().initEditor() : first.reinit();
            // Drawn at once from the note without the word, it takes the next one; or it waits for the note to have it.
            early = !!await wvT.waitFor(() => { const i = inst(ours()), c = i && core(i); return c && c !== old && c.view && !c.readOnly ? true : null; }, 2000, 30);
            if (early) await keys(ours(), " three");
            assert.notInclude(await inDB(), "two", "fixture: the word waits still");
        }
        finally { free(); }
        await long;
        await again;
        await writable(ours, /Reading/);
        if (!early) await keys(ours(), " three");
        await both(/<p>Reading note one two three<\/p>/, START + " one two three");
    });

    // notedouble373, 2026-12-31: the same moment, the next editor being Zotero's own. It was drawn without the word, and its page
    // was put back to our text once that was written: what had been typed in it was gone.
    /** The database held until `free()`; `then`: what is done in that transaction last. */
    function holdDB(then = async () => {}) {
        let free = () => {};
        const held = new Promise((r) => { free = () => r(undefined); });
        const over = Zotero.DB.executeTransaction(async () => { await held; await then(); });
        return { free, over };
    }
    async function leave(how = "the tab closed") {
        const i = inst(ours());
        if (how === "another row") hit(row(W1)); else wv._wvPeopleTabClose(win);
        await until(() => !ours() || inst(ours()) !== i, "left");
    }
    /** The note opened in a tab of Zotero's: its editor, drawn, and the times it was given the note's text again. */
    async function openTheirs() {
        const had = new Set(editors());
        win.ZoteroPane.openNote(note.id, { openInWindow: false });
        let theirs = null;
        await until(() => { theirs = editors().find((x) => !had.has(x) && !x._readOnly && core(x) && core(x).view); return !!theirs; }, "Zotero's editor", 40000);
        const t = /** @type {any} */ ({ inst: theirs, ed: theirs._iframeWindow.browsingContext.embedderElement.closest("note-editor"), again: 0 }), real = theirs.applyIncrementalUpdate;
        theirs.applyIncrementalUpdate = function (...a) { t.again++; return real.apply(this, a); };
        return t;
    }
    /** `html` in the note, in the database and on the page of `ed`, and nothing written after. */
    async function there(ed, html) {
        const words = html.replace(/<[^>]*>/g, "");
        await until(() => body().includes(html) && text(ed) === words, () => "note: " + body() + " | page: " + text(ed), 20000);
        await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
        assert.include(body(), html);
        assert.strictEqual(text(ed), words, "on its page");
        assert.include(await inDB(), html, "in the database");
        assert.strictEqual(saved().replace(/\n/g, ""), words, "and nothing else");
    }
    for (const how of ["another row", "the tab closed"]) it("ours left by " + how + " while its last word waits for the database, then the note opened in Zotero's own editor: that word and those typed there are in it", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const h = holdDB(), N = /** @type {any} */ (Zotero.Notes), fake = { instanceID: "wv-test-editor-4", _item: null, _readOnly: true };
        try {
            await keys(ours(), " ours");
            await leave(how);
            const t = await openTheirs();
            await keys(t.ed, " theirs");
            // An editor of another note starts in between: it changes nothing here.
            N.registerEditorInstance(fake);
            await wvT.sleep(0);   // fixed-wait: its note is asked for at the end of this turn.
            h.free(); await h.over;
            await there(t.ed, "<p>" + START + " ours theirs</p>");
            assert.strictEqual(t.again, 0, "its page is not drawn anew under the caret");
            assert.deepEqual(saves, [t.inst.instanceID, t.inst.instanceID], "our word written once, then theirs");
        }
        finally { h.free(); await N.unregisterEditorInstance(fake); }
    });

    // 2026-12-31: Zotero's editor has the note's text from before our word was put in it. Any news of the note then, its text not
    // said, drew its page anew: what had just been typed there was gone, from the note too. News sent while a transaction is
    // open comes at its end.
    for (const left of [true, false]) it("our last word waits for the database, " + (left ? "ours left" : "ours still there") + ", the note opened and typed in in Zotero's own editor, then news of the note that does not say its text: every word stays", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const h = holdDB();
        try {
            await keys(ours(), " ours");
            if (left) await leave();
            const t = await openTheirs();
            await keys(t.ed, " theirs");
            await Zotero.Notifier.trigger("refresh", "item", [note.id]);
            h.free(); await h.over;
            await there(t.ed, "<p>" + START + " ours theirs</p>");
            assert.strictEqual(t.again, 0, "its page is not drawn anew under the caret");
        }
        finally { h.free(); }
    });

    for (const when of ["being written when that one opens", "put in the note by a plugin after that one has opened"]) it("ours left with a word that waits, the note opened in Zotero's own editor, a change made elsewhere " + when + ": both are in it", async function () {
        await twoLines();
        const before = when.startsWith("being"), h = before ? await heldOutside(LONGER) : holdDB();
        try {
            await leave();
            const t = await openTheirs();
            if (!before) note.setNote(LONGER);
            h.free(); await h.over;
            await there(t.ed, "<p>First line, longer</p><p>" + START + " ours</p>");
            await keys(t.ed, " on");
            await there(t.ed, "<p>First line, longer</p><p>" + START + " ours on</p>");
        }
        finally { h.free(); }
    });

    it("ours left with a word that waits, the note opened in Zotero's own editor, then erased: no error, and it does not come back", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const Z = /** @type {any} */ (Zotero), crash = Z.crash, id = note.id, h = holdDB(async () => { await note.erase(); });
        let crashed = 0;
        Z.crash = () => { crashed++; };
        try {
            await keys(ours(), " ours");
            await leave();
            await openTheirs();
            h.free(); await h.over;
            await wvT.sleep(1500);   // fixed-wait: ours would be written, or refused, in that time.
            assert.strictEqual(crashed, 0, "Zotero says nothing of an error");
            assert.isNotOk(Zotero.Items.get(id), "gone");
            assert.isNotOk(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [id]), "in the database too");
        }
        finally { h.free(); Z.crash = crash; }
    });

    /** The next `n` saves of the note refused, as Zotero does it: the note read again from the database. */
    function refuse(n) {
        const it_ = /** @type {any} */ (note), save = it_.save, Z = /** @type {any} */ (Zotero), crash = Z.crash, c = { tries: 0, most: n, end: () => { delete it_.save; Z.crash = crash; } };
        Z.crash = () => {};   // said of a refused save, and stays set for the session
        it_.save = async function (...a) {
            if (c.tries >= c.most) return save.apply(this, a);
            c.tries++;
            await this.reload(null, true);
            this._clearChanged();
            throw new Error("WV-TEST refused");
        };
        return c;
    }
    for (const typed of ["nothing typed there", "a word typed there"]) it("ours left with a word that waits, the note opened in Zotero's own editor, that save refused twice, " + typed + ": every word is written", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const h = holdDB(), no = refuse(2);
        try {
            await keys(ours(), " ours");
            await leave();
            const t = await openTheirs();
            h.free(); await h.over;
            await until(() => no.tries === 2, "fixture: refused twice");
            if (typed === "a word typed there") await keys(t.ed, " theirs");
            await there(t.ed, "<p>" + START + " ours" + (typed === "a word typed there" ? " theirs" : "") + "</p>");
        }
        finally { h.free(); no.end(); }
    });

    // 2027-01-01, a slow Mac at GitHub: the page of ours, closed, was there still when Zotero's editor started. Our word was put in
    // the note as for a page that is open, our save then found it there and took it for saved: in the note and not in the database,
    // gone with the next save refused, or with Zotero. Its page is kept here as it was, whatever the computer.
    const KEPT = /** @type {Array<[string, string[], number, string]>} */ ([["nothing typed there", [" ours"], 0, ""], ["a word typed there", [" ours"], 0, " theirs"],
        ["that save refused twice, nothing typed there", [" ours"], 2, ""], ["that save refused twice, a word typed there", [" ours"], 2, " theirs"],
        ["two saves that wait, the first of them refused, a word typed there", [" one", " two"], 1, " theirs"],
        ["a word typed there, then the editor of another note started", [" ours"], 0, " theirs"]]);
    for (const how of ["another row", "the tab closed"]) for (const [what, mine, times, more] of KEPT) it("ours left by " + how + " with a word that waits, its page there a moment longer, the note opened in Zotero's own editor, " + what + ": every word is in the database", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const i = /** @type {any} */ (inst(ours())), sent = sends(), h = holdDB(), no = refuse(times), words = mine.join("") + more;
        const N = /** @type {any} */ (Zotero.Notes), fake = { instanceID: "wv-test-editor-6", _item: null, _readOnly: true };
        let shut = false;
        const end = i.uninit;
        i.uninit = function (...a) {
            const w = i._iframeWindow, d = JSON.parse(JSON.stringify(w.wrappedJSObject.getDataSync(false))), r = end.apply(this, a);
            i._iframeWindow = { wrappedJSObject: { _currentEditorInstance: { instanceID: i.instanceID, _editorCore: { readOnly: true, view: { state: {}, updateState() {} } } }, getDataSync: (changed) => (changed ? null : d) } };
            shut = true;
            return r;
        };
        try {
            for (const k of mine) { const n = sent.n; await keys(ours(), k); if (k !== mine[mine.length - 1]) await until(() => sent.n > n, "sent: " + k); }
            await leave(how);
            await until(() => shut, "fixture: closed");
            const t = await openTheirs(), real = t.inst._save;
            // The saves refused are ours: Zotero asks once more for none of its own.
            t.inst._save = async function (...a) { await until(() => no.tries >= times, "ours refused first"); return real.apply(this, a); };
            if (more) await keys(t.ed, more);
            // Ours was then written in our own name, with our page's text: Zotero drew its page anew, and the letters typed there went.
            if (/another note/.test(what)) { N.registerEditorInstance(fake); await wvT.sleep(0); }   // fixed-wait: its note is asked for at the end of this turn.
            h.free(); await h.over;
            let db = "";
            for (const b = wvT.budget(20000); !db.includes(START + words + "</p>") && !b.over();) { db = await inDB(); await wvT.sleep(50); }
            assert.include(db, "<p>" + START + words + "</p>", "in the database, after " + no.tries + " refused; in the note: " + saved());
            await there(t.ed, "<p>" + START + words + "</p>");
            assert.strictEqual(no.tries, times, "fixture: refused");
            assert.strictEqual(t.again, 0, "its page is not drawn anew under the caret");
            assert.isTrue(saves.length > 0 && saves.every((x) => x === t.inst.instanceID), "all in its name: " + JSON.stringify(saves));
        }
        finally { h.free(); no.end(); await N.unregisterEditorInstance(fake); }
    });

    // Review of notedouble373, 2026-12-31: Zotero had put the note back, and the second one was written as a stranger's.
    it("ours left with two saves that wait, the note opened and typed in in Zotero's own editor, the first of them refused: every word is written, and that page stays", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const sent = sends(), h = holdDB(), no = refuse(1);
        try {
            await keys(ours(), " one");
            await until(() => sent.n > 0, "the first is sent");
            await keys(ours(), " two");
            await leave();
            const t = await openTheirs();
            await keys(t.ed, " theirs");
            h.free(); await h.over;
            await there(t.ed, "<p>" + START + " one two theirs</p>");
            assert.strictEqual(no.tries, 1, "fixture: refused");
            assert.strictEqual(t.again, 0, "its page is not drawn anew under the caret");
        }
        finally { h.free(); no.end(); }
    });

    it("ours left with a word whose save is refused, the note opened and typed in in Zotero's own editor before the next try: every word is written, and that page stays", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const h = holdDB(), no = refuse(Infinity);
        let go = () => {};
        try {
            await keys(ours(), " ours");
            await leave();
            h.free(); await h.over;
            await until(() => no.tries > 1, "fixture: refused, and tried again");
            const t = await openTheirs(), real = t.inst._save, allowed = new Promise((r) => { go = () => r(undefined); });
            // Its own save is not to be refused: it waits until none is.
            t.inst._save = async function (...a) { await allowed; return real.apply(this, a); };
            await keys(t.ed, " theirs");
            assert.notInclude(await inDB(), "ours", "fixture: not written yet");
            no.most = 0;
            await until(() => saves.length > 0, "ours is written");
            go();
            await there(t.ed, "<p>" + START + " ours theirs</p>");
            assert.strictEqual(t.again, 0, "its page is not drawn anew under the caret");
        }
        finally { h.free(); go(); no.end(); }
    });

    it("ours left with a word whose save is refused, the note open nowhere: it is written all the same, and there when the note is opened again", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const h = holdDB(), no = refuse(1);
        try {
            await keys(ours(), " ours");
            await leave();
            h.free(); await h.over;
            let db = "";
            for (const b = wvT.budget(20000); !/note ours/.test(db) && !b.over();) { db = await inDB(); await wvT.sleep(50); }
            assert.strictEqual(no.tries, 1, "fixture: refused");
            assert.include(db, "<p>" + START + " ours</p>", "in the database");
            await onPage();
            await writable(ours, /Reading note ours$/);
        }
        finally { h.free(); no.end(); }
    });

    it("ours asked for again while its last word waits, that save refused: every word is written", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const first = inst(ours()), old = core(first), h = holdDB(), no = refuse(1);
        try {
            await keys(ours(), " two");
            const again = ours().initEditor();
            await until(() => { const i = inst(ours()), c = i && core(i); return c && c !== old && c.view && !c.readOnly; }, "the next one is drawn");
            await keys(ours(), " three");
            h.free(); await h.over; await again;
            await until(() => no.tries === 1, "fixture: refused");
            let db = "";
            for (const b = wvT.budget(20000); !/two three/.test(db) && !b.over();) { db = await inDB(); await wvT.sleep(50); }
            await wvT.sleep(1500);   // fixed-wait: what comes after it would take a word out.
            assert.include(await inDB(), START + " two three", "in the database");
            assert.include(text(ours()), START + " two three", "on the page");
        }
        finally { h.free(); no.end(); }
    });

    // The start of the first came after ours was drawn: the page went over to it, for good once nobody looked any more.
    for (const late of [0, 400]) it("an editor Zotero has let go of starts " + late + " ms after ours is asked for: the page stays ours, every word is in the note", async function () {
        await newNote();
        const proto = /** @type {any} */ (Zotero).EditorInstance.prototype, init = proto.init;
        let w = null, first = null, data = null, sent = false, posted = false, on = true, c = null;
        const stop = (/** @type {any} */ e) => {
            const x = e.data && e.data.message;
            if (!x || x.action !== "init" || sent) return;
            if (e.data.instanceID === first.instanceID) { data = JSON.parse(JSON.stringify(e.data)); e.stopImmediatePropagation(); void ours().initEditor(); }
            else { sent = true; setTimeout(() => { w.postMessage(Components.utils.cloneInto(data, w), "*"); posted = true; }, late); }
        };
        proto.init = function (...a) {
            const r = init.apply(this, a);
            if (!w && this._item === note) { first = this; w = this._iframeWindow; w.addEventListener("message", stop, true); }
            return r;
        };
        try {
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await until(() => row(W1) && row(W1).querySelector(".wv-pp-wtw") && !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending, "the publication");
            if (!row(note.id)) { hit(row(W1).querySelector(".wv-pp-wtw")); await until(() => row(note.id), "its note"); }
            hit(row(note.id));
            await until(() => posted, "fixture: the first one's start, late");
            assert.notStrictEqual(inst(ours()), first, "fixture: Zotero holds the second");
            await wvT.sleep(300);   // fixed-wait: the page has read it.
            assert.strictEqual(page(ours()).wrappedJSObject._currentEditorInstance.instanceID, inst(ours()).instanceID, "the page is the one Zotero holds");
            c = typing(() => on);
            await until(() => c.seen.length > 3, "typed in", 30000);
        }
        finally { on = false; if (c) await c.over; proto.init = init; if (w) try { w.removeEventListener("message", stop, true); } catch (e) {} }
        await allIn(c);
    });

    it("ours with a word not saved yet, another note opened elsewhere: ours goes on, its words are written", async function () {
        await newNote();
        const second = new Zotero.Item("note");
        second.libraryID = paper.libraryID; second.parentID = paper.id; second.setNote("<p>Second note</p>");
        await second.saveTx();
        await onPage();
        await writable(ours, /Reading/);
        await keys(ours(), " ours");
        await win.ZoteroPane.openNote(second.id, { openInBackground: false });
        wv._wvPeopleTabOpen(win, {});
        const db = async () => String(await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?", [note.id]));
        let there = "";
        for (let n = 0; n < 100 && !/note ours/.test(there); n++) { there = await db(); await wvT.sleep(50); }
        assert.match(there, /note ours/, "in the database");
        // The page may have been drawn anew, its tab left and come back.
        await writable(ours, /note ours$/);
        await keys(ours(), " on");
        await until(() => saved() === START + " ours on", () => saved());
    });

    it("Weavero's own edits of a note (a heading's id, a link, a link taken off, a citation): none runs in ours while it yields, none made elsewhere is undone", async function () {
        const uri = Zotero.URI.getItemURI(other);
        const cite = '<span class="citation" data-citation="' + encodeURIComponent(JSON.stringify({ citationItems: [{ uris: [uri] }], properties: {} })) + '">(added)</span>';
        const edits = (ed) => {
            const w = page(ed), wj = w.wrappedJSObject, ctx = wv._getNoteEditorLinkPlugin(w.document);
            const link = wv._applyNoteLinkPanel(w.document, wv._noteLinkSpot(ctx.view, w.document.querySelector(".ProseMirror a")), "new words", "https://example.com/new");
            wv._unlinkNoteLink([...w.document.querySelectorAll(".ProseMirror a")].find((a) => /plain/.test(a.textContent)), w.document);
            const off = ![...w.document.querySelectorAll(".ProseMirror a")].some((a) => /plain/.test(a.textContent));
            return { id: JSON.parse(wj.__wvHeadingEnsureId(0)), link, off, cite: JSON.parse(wj.__wvZoteroCite(JSON.stringify([{ insertAt: 2, html: cite }]))) };
        };
        const has = () => { const h = note.getNote(); return { id: /<h1[^>]* id="wv-/.test(h), link: /example\.com\/new/.test(h) && /new words/.test(h), off: !/example\.com\/b/.test(h) && /be plain/.test(h), cite: (h.match(/class="citation"/g) || []).length }; };
        const wired = (ed) => until(() => typeof page(ed).wrappedJSObject.__wvZoteroCite === "function" && page(ed).document.querySelector(".ProseMirror a"), "Weavero's part of the page");
        for (const behind of [false, true]) {
            await newNote();
            note.setNote('<h1>Heading</h1><p>A <a href="https://example.com/a" rel="noopener noreferrer nofollow">link here</a>.</p><p>One <a href="https://example.com/b" rel="noopener noreferrer nofollow">to be plain</a>.</p><p>' + START + "</p>");
            await note.saveTx();
            await inLibrary(note);
            await wired(lib());
            if (behind) await win.ZoteroPane.selectItem(paper.id);
            await onPage();
            if (behind) await writable(ours, /Reading/); else await closedToKeys();
            await wired(ours());
            const was = note.getNote();
            if (!behind) {
                const no = edits(ours());
                assert.deepEqual(no, { id: { error: "read-only" }, link: false, off: false, cite: { error: "read-only" } });
                await wvT.sleep(1500);   // fixed-wait: a save would come a second after.
                assert.strictEqual(note.getNote(), was);
            }
            // The library's (its tab in front), or ours when nothing else has the note.
            const ed = behind ? ours() : lib();
            if (!behind) libraryTab();
            const yes = edits(ed);
            assert.isTrue(yes.id.written && yes.link && yes.off && yes.cite.added === 1, JSON.stringify(yes));
            await wvT.sleep(1050);   // fixed-wait: typing goes on as the edits are saved, the worst moment.
            await keys(ed, " and on");
            await until(() => /Reading note and on/.test(saved()), () => saved());
            await wvT.sleep(1500);   // fixed-wait: an echo would come a second after.
            assert.deepEqual(has(), { id: true, link: true, off: true, cite: 1 });
            assert.match(saved(), /Reading note and on/);
            if (!behind) await until(() => /new words/.test(text(ours())) && /and on/.test(text(ours())), why(ours));
            await offPage();
            await inLibrary(other);
        }
    });

    it("the button leads to a note tab; another note in ours, then this one again", async function () {
        await newNote();
        const first = note;
        const second = new Zotero.Item("note");
        second.libraryID = paper.libraryID; second.parentID = paper.id; second.setNote("<p>Second note</p>");
        await second.saveTx();
        await win.ZoteroPane.openNote(first.id, { openInWindow: false });
        await until(() => editors().some((i) => i.viewMode === "tab"), "its tab");
        const tab = win.Zotero_Tabs.selectedID;
        await onPage();
        await closedToKeys();
        hit(row(second.id));
        await until(() => inst(ours()) && !inst(ours())._readOnly && text(ours()) === "Second note" && !line(), why(ours));
        await keys(ours(), " typed");
        hit(row(first.id));   // within the second
        await closedToKeys();
        await until(() => /Second note typed/.test(second.getNote()), "the second's words");
        line().querySelector("button").click();
        await until(() => win.Zotero_Tabs.selectedID === tab, "the note's tab");
        win.Zotero_Tabs.close(tab);
        wv._wvPeopleTabOpen(win, {});
        await writable(ours, /Reading/);
    });

    it("a note in a library that cannot be written in is read-only without a line; nothing is left on Zotero's register when Weavero ends", async function () {
        await newNote();
        await onPage();
        const ed = ours(), b = box();
        wv._wvNtOpen(win, b, ed, note, false);
        await until(() => inst(ours()) && !line(), "no line");
        const N = Zotero.Notes, was = N.registerEditorInstance;
        wv._wvNtDestroy();
        try { assert.notStrictEqual(N.registerEditorInstance, was, "given back"); assert.isNotOk((/** @type {any} */ (N)._wvWraps || {}).registerEditorInstance, "no layer left"); }
        finally { wv._wvNtWire(); }
    });

    const toggle = () => q(".wv-pp-ip [data-wv-pp-ip-act='toggle-pane']");
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const press = (el) => { el.focus(); el.click(); };

    it("the pane collapsed in the middle of a word, then opened again: the word is saved, the same editor goes on; the library's in the meantime", async function () {
        await newNote();
        await onPage();
        await writable(ours, /Reading/);
        const id = inst(ours()).instanceID;
        await png("note", q(".wv-pp-bpane"));
        try {
            await keys(ours(), " ours");
            press(toggle());
            await until(() => !seen(box()) && seen(toggle()), "collapsed, its button there");
            await until(() => saved() === START + " ours", () => saved(), 40000);
            press(toggle());
            await until(() => seen(box()), "open again");
            assert.strictEqual(inst(ours()).instanceID, id, "the same editor");
            await writable(ours, /ours$/);
            await keys(ours(), " again");
            await until(() => saved() === START + " ours again", () => saved(), 40000);
            // Collapsed, and the note typed in the library's pane, which then shows something else.
            press(toggle());
            await inLibrary(note);
            await writable(lib, /ours again$/);
            await keys(lib(), " theirs");
            await until(() => saved() === START + " ours again theirs", () => saved(), 40000);
            await win.ZoteroPane.selectItem(paper.id);
            wv._wvPeopleTabOpen(win, {});
            await until(() => seen(toggle()) && inst(ours()), "the page");
            assert.isFalse(seen(box()), "still collapsed");
            press(toggle());
            await writable(ours, /theirs$/);
            await until(() => seen(box()) && !line(), "open, without the line");
            await keys(ours(), " last");
            await until(() => saved() === START + " ours again theirs last", () => saved(), 40000);
            assert.lengthOf(writers(), 1, "one editor that writes");
        }
        finally { wv._wvPpIfShut(win, false); Zotero.Prefs.clear("weavero.people.ipaneShut"); }
    });

    it("the line at the pane's narrowest, and under the list: whole, its button in the pane, the note in view under it", async function () {
        await newNote();
        await inLibrary(note);
        await onPage();
        await closedToKeys();
        const m = q(".wv-pp-main[data-wv-pp-record]"), R = (el) => el.getBoundingClientRect();
        const ways = [{ name: "least", on: q(".wv-pp-wgrid").parentElement, st: { "--wv-pp-ipw": "260px" }, wide: 260 }, { name: "under", on: m, st: { flex: "none", "min-width": "0", "max-width": "600px", width: "600px" }, wide: 0 }];
        for (const { name, on, st, wide } of ways) {
            const was = Object.keys(st).map((k) => on.style.getPropertyValue(k));
            for (const k of Object.keys(st)) on.style.setProperty(k, st[k]);
            try {
                await until(() => (wide ? Math.abs(R(q(".wv-pp-ip")).width - wide) < 2 : R(q(".wv-pp-ip")).top > R(q(".wv-pp-wtable")).bottom - 2), name);
                await wvT.sleep(300);   // fixed-wait: the container queries.
                const P = R(q(".wv-pp-ip")), l = line(), L = R(l), b = R(l.querySelector("button")), t = l.querySelector(".wv-pp-pophold-text"), E = R(ours()), nav = q(".wv-pp-ip > .wv-pp-ip-nav");
                const at = name + " " + JSON.stringify([P, L, b, R(t), E]);
                assert.isAtMost(l.scrollWidth, l.clientWidth, "nothing cut: " + at);
                assert.isAtMost(t.scrollWidth, t.clientWidth + 1, "its words whole: " + at);
                assert.isAtLeast(b.left, L.left, at);
                assert.isAtMost(b.right, (seen(nav) ? R(nav).left : P.right) + 0.5, "its button beside the icons: " + at);
                assert.isAtMost(b.bottom, L.bottom + 0.5, at);
                assert.isAtLeast(E.top, L.bottom - 0.5, "the note under it: " + at);
                assert.isAtMost(E.bottom, P.bottom + 0.5, "to the pane's end: " + at);
                assert.isAtLeast(E.height, 60, "room to read: " + at);
                await png("line-" + name, q(".wv-pp-bpane"));
            }
            finally { Object.keys(st).forEach((k, n) => on.style.setProperty(k, was[n])); }
        }
    });

    // What the user loses when the library's editor behind another page has been closed: measured for the report.
    if (outDir()) it("measured: the library editor's undo and scroll, note -> paper -> note, without and with our pane between", async function () {
        const out = [];
        for (const between of [false, true]) {
            await newNote();
            note.setNote("<p>" + Array.from({ length: 120 }, (_, i) => "line " + i).join("</p><p>") + "</p>");
            await note.saveTx();
            await inLibrary(note);
            await writable(lib, /line 119/);
            await keys(lib(), " word");
            await until(() => / word/.test(saved()), "saved");
            const sc = () => page(lib()).document.querySelector(".editor-core");
            sc().scrollTop = 700;
            await wvT.sleep(200);   // fixed-wait: scrolled.
            const m = () => ({ undo: !!page(lib()).wrappedJSObject.canUndo(), scroll: sc().scrollTop });
            const a = m();
            await inLibrary(paper);
            if (between) { await onPage(); await writable(ours, /line 119/); await inLibrary(paper); }
            await inLibrary(note);
            await writable(lib, /line 119/);
            await wvT.sleep(300);   // fixed-wait: drawn.
            out.push({ between, before: a, after: m() });
            await offPage();
        }
        await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
        await IOUtils.writeUTF8(PathUtils.join(outDir(), "undo-scroll-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify(out, null, 1));
    });
});
