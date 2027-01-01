/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Notes tab of a researcher page's upper right column, beside the Overview (notetop140; MJT 2026-12-22 16:07: "Make a tab in
// the top right pane, so that I can switch compared to the currently displayed information there"), until then a tab of its
// bottom pane (notetab140; MJT 2026-12-22 13:05: "The notes are hardly visible now.
// They would fit better in a tab of the bottom pane"; 13:06: "So that the notes could get the same tools as the Zotero
// notes, including the Weavero improvements"; 13:17, where they are kept: "B for now", people.json). Zotero's own editor
// on the researcher's record (src/modules/people-notes.ts, src/lib/people-note.ts). Invented people. NO Zotero note is
// ever made: every library's items, notes and trash are counted before the first case and after each.
describe("Weavero — Researchers: the Notes tab of the upper right column", function () {
    this.timeout(120000);
    let wv, lib, win, doc, saved, counts;
    const STATE = "weavero.people.psplit.state";
    const OLD = "Met at the drops workshop\nAsked about <b>the cavity</b> data & films\n\n  R&D,  two spaces";
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const tabOf = (t) => q(".wv-pp-ptab[data-wv-pp-ptabof='" + t + "']");
    const col = () => q(".wv-pp-track-main > .wv-pp-upane");
    const shown = () => { const p = col(); return p ? p.getAttribute("data-wv-pp-utab") : null; };
    const seen = (el) => !!el && el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility === "visible";
    const pane = () => q(".wv-pp-upane > .wv-pp-notepane");
    const top = () => q(".wv-pp-main > .wv-pp-ptop");
    const icon = () => tabOf("notes").querySelector(".icon-item-type[data-item-type='note']");
    const rec = (id) => wv._wvPeopleGetRec(id);
    const open = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + id + "']") && tabOf("notes") ? true : null), 15000, 50), "the page of " + id);
    };
    /** The researchers of people.json as the file has them now. */
    const disk = async (path = wv._wvPeoplePath()) => JSON.parse(await IOUtils.readUTF8(path)).people;
    /** people.json read until `ok(record)` of researcher `id`. */
    const onDisk = async (id, ok) => {
        for (let i = 0; i < 120; i++) {
            let r = null;
            try { r = (await disk()).find((x) => x.id === id); } catch (e) {}
            if (r && ok(r)) return r;
            await wvT.sleep(50);   // fixed-wait: a poll of the file, which waitFor cannot await.
        }
        return null;
    };
    const set = (id, text) => { const r = rec(id); r.notes = text; delete r.notesHtml; };
    const reset = async (id = "p-nt-1") => {
        try { Zotero.Prefs.clear(STATE); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        set("p-nt-1", ""); set("p-nt-2", OLD); set("p-nt-3", "");
        await wv._wvPeopleSaveQuiet([]);
        await open(id);
    };

    const edIn = (w) => { const t = wv._wvPeopleTabOf(w); return t && w.document.getElementById(t.id).querySelector(":scope > .wv-pp-notehost > note-editor"); };
    const ed = () => edIn(win);
    const frame = (w = win) => { const e = edIn(w); return e && e.querySelector("iframe#editor-view"); };
    const page = (code, w = win) => wvT.pageEval(frame(w).contentWindow, "(function () { const ed = window._currentEditorInstance, v = ed._editorCore.view; " + code + " })()");
    const edLines = (w = win) => JSON.parse(String(page("const a = []; v.state.doc.forEach((n) => a.push(n.textContent.replace(/\\u00a0/g, ' '))); return JSON.stringify(a);", w)));
    const edText = (w = win) => edLines(w).join("\n");
    const edType = (text, w = win) => page("v.dispatch(v.state.tr.insertText(" + JSON.stringify(text) + ", v.state.doc.content.size - 1));", w);
    const edPaste = (html) => page("v.focus(); v.pasteHTML(" + JSON.stringify(html) + ");");
    const edReady = async (what, w = win) => {
        assert.isOk(await wvT.waitFor(() => {
            try {
                const f = frame(w);
                return f && f.contentWindow.wrappedJSObject._currentEditorInstance && f.contentDocument.querySelector(".ProseMirror") && seen(edIn(w).parentElement)
                    && f.contentDocument.documentElement.hasAttribute("data-wv-pp-note") ? true : null;
            } catch (e) { return null; }
        }, 15000, 50), what + ": Zotero's editor");
    };
    const notesOf = async (id) => { await open(id); wv._wvPeopleUtabSet(win, "notes"); await edReady(id); };
    /** Every library's items, notes and trash, and what waits for a sync's deletion. */
    const count = async () => JSON.stringify([
        (await Zotero.DB.queryAsync("SELECT libraryID, COUNT(*) AS n FROM items GROUP BY libraryID ORDER BY libraryID")).map((r) => [r.libraryID, r.n]),
        await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM itemNotes"),
        await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM deletedItems"),
        await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM syncDeleteLog"),
        await Zotero.DB.valueQueryAsync("SELECT MAX(itemID) FROM items"),
    ]);

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPpNoteStore", "_wvPpNoteFlush", "_wvPpNoteMark", "_wvPpNoteDraw", "_wvPpNotePlace", "_wvPpNoteDrop", "_wvPpNoteDestroy", "_wvPpNoteOpen", "_wvPeopleUtabSet", "_wvPeoplePsplitSet",
            "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleTableOpen", "_wvPeopleViewOf", "_wvPeopleSaveQuiet"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        for (const [id, last, first] of [["p-nt-1", "Ostrander", "Wilhelmina"], ["p-nt-2", "Lindqvist", "Saoirse"], ["p-nt-3", "Pemberton", "Ignatius"]]) {
            const r = lib.wvPpNewRecord(id, last, first);
            r.followed = true; r.check = false;
            db.people.push(r);
        }
        counts = await count();
        await reset();
    });

    afterEach(async function () { assert.strictEqual(await count(), counts, "no Zotero item, note or trash entry made, changed in number or removed"); });

    after(async function () {
        try { Zotero.Prefs.clear(STATE); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); await wv._wvPeopleSaveQuiet([]); }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    // ---- the tab --------------------------------------------------------------------------------

    it("the second tab beside the Overview, none in the bottom pane: Zotero's editor over it, its toolbar and Weavero's additions there; opening it writes nothing", async function () {
        await reset("p-nt-2");
        const names = (sel) => Array.from(root().querySelectorAll(sel + " [role='tab']")).map((b) => [b.textContent, b.getAttribute("aria-selected"), b.getAttribute("tabindex")]);
        assert.deepEqual(names(".wv-pp-upane > .wv-pp-uhead"), [["Overview", "true", "0"], ["Notes", "false", "-1"]], "the column's row");
        assert.deepEqual(names(".wv-pp-bpane").map((x) => x[0]), ["Publications", "Academic Family Tree", "Connections", "Grants"], "the bottom pane's");
        assert.isOk(q(".wv-pp-uhead > [role='tablist']").getAttribute("aria-label"), "named");
        for (const t of ["overview", "notes"]) assert.isOk(doc.getElementById(tabOf(t).getAttribute("aria-controls")), t + ": its panel");
        assert.strictEqual(tabOf("overview").getAttribute("title"), "Overview\nIn your libraries, by author name", "how it counts for a researcher never looked up");
        assert.strictEqual(shown(), "overview", "the Overview first");
        assert.isNotOk(ed(), "no editor made before its tab is shown");
        const at = (await IOUtils.stat(wv._wvPeoplePath())).lastModified, was = JSON.stringify(rec("p-nt-2"));
        // Two columns (the runner's own window has one, where the place starts under the other one's cards).
        const size = [win.outerWidth, win.outerHeight];
        try {
            win.resizeTo(1500, 800);
            tabOf("notes").click();
            await edReady("the note");
            const at2 = () => { const p = pane().getBoundingClientRect(), b = ed().parentElement.getBoundingClientRect(), tp = top().getBoundingClientRect(); return { p, b, tp, off: Math.max(...["left", "top", "right", "bottom"].map((e) => Math.abs(b[e] - p[e]))) }; };
            await wvT.waitFor(() => { const m = at2(); return win.innerWidth > 1300 && m.off <= 0.6 && Math.abs(m.tp.bottom - m.p.bottom - 14) <= 1.5 ? true : null; }, 5000, 50);
            const { p, b, tp } = at2();
            for (const e of ["left", "top", "right", "bottom"]) assert.closeTo(b[e], p[e], 0.6, "over the tab's place: " + e);
            assert.closeTo(tp.bottom - p.bottom, 14, 1.5, "down to the end of the page's upper part");
        }
        finally { win.resizeTo(...size); }
        assert.isFalse(seen(q(".wv-pp-overview")), "the Overview away");
        assert.isTrue(seen(q(".wv-pp-bpane .wv-pp-wgrid")), "the publications still there");
        assert.isTrue(seen(q(".wv-pp-bpane .wv-pp-popbtn[data-wv-pp-popof='works']")), "with their window button");
        const idoc = frame().contentDocument;
        assert.isOk(idoc.querySelector(".toolbar"), "Zotero's toolbar");
        assert.isOk(await wvT.waitFor(() => (idoc.getElementById("weavero-note-editor-styles") && idoc._wvNoteLinksWired === wv ? true : null), 10000, 100), "wired by Weavero's own path");
        assert.isOk(await wvT.waitFor(() => (Number(frame().contentWindow.wrappedJSObject.__wvNoteInjectV || 0) > 0 ? true : null), 15000, 100), "the page half of the additions");
        assert.isOk(await wvT.waitFor(() => (idoc.documentElement.getAttribute("contentViewMode") === "comfortable" ? true : null), 5000, 50), "Zotero's own limit on the line, of which the length is ours");
        assert.isTrue(ed()._id("links-container").hidden, "no tags and Related box under it");
        await wvT.sleep(1500);   // fixed-wait: Zotero's editor writes a second after a change; there was none.
        tabOf("overview").click();
        assert.isFalse(seen(ed().parentElement), "out of sight with its tab");
        await open("p-nt-3");
        await wvT.sleep(300);   // fixed-wait: a last save, were there one.
        assert.strictEqual(JSON.stringify(rec("p-nt-2")), was, "the record as it was");
        assert.strictEqual((await IOUtils.stat(wv._wvPeoplePath())).lastModified, at, "people.json not written");
    });

    it("the tab says, unopened, that there is a note: Zotero's note icon and the first line in the tooltip; none when empty; it follows the typing", async function () {
        await reset("p-nt-2");
        assert.isTrue(seen(icon()), "the icon");
        assert.include(win.getComputedStyle(icon()).backgroundImage + win.getComputedStyle(icon()).listStyleImage, "note", "Zotero's own");
        assert.strictEqual(tabOf("notes").getAttribute("title"), "Notes\nMet at the drops workshop");
        assert.strictEqual(tabOf("notes").textContent, "Notes");
        await notesOf("p-nt-1");
        assert.isNull(icon(), "nobody's note: no icon");
        assert.strictEqual(tabOf("notes").getAttribute("title"), "Notes");
        edType("First words");
        assert.isOk(await wvT.waitFor(() => icon(), 5000, 50), "with the first words");
        assert.strictEqual(tabOf("notes").getAttribute("title"), "Notes\nFirst words");
        page("v.dispatch(v.state.tr.delete(0, v.state.doc.content.size));");
        assert.isOk(await wvT.waitFor(() => (icon() ? null : true), 5000, 50), "and none once cleared");
        assert.deepEqual([rec("p-nt-1").notes, rec("p-nt-1").notesHtml], ["", undefined], "no trace of an emptied note");
    });

    it("a page redrawn while typing leaves the editor as it is: text, focus and undo history", async function () {
        await reset();
        await notesOf("p-nt-1");
        edType("WVN redraw");
        const e0 = ed(), w0 = frame().contentWindow;
        await ed().focus();
        const active = doc.activeElement;
        wv._wvPeopleTabRender(win);
        assert.strictEqual(ed(), e0, "the same editor");
        assert.strictEqual(frame().contentWindow, w0, "the same page in it");
        assert.isTrue(seen(ed().parentElement), "over its place");
        assert.strictEqual(doc.activeElement, active, "the focus stays in it");
        assert.strictEqual(edText(), "WVN redraw");
        assert.isTrue(!!page("return !!ed.canUndo();"), "its history");
        const h0 = pane().getBoundingClientRect().height;
        q(".wv-pp-pctl [data-wv-pp-pview='fold']").click();
        assert.isOk(await wvT.waitFor(() => (ed().parentElement.getBoundingClientRect().height > h0 + 100 ? true : null), 3000, 30), "the bottom pane folded: the note takes its height");
        wv._wvPeoplePsplitSet(win, "max");
        assert.isOk(await wvT.waitFor(() => (!seen(ed().parentElement) ? true : null), 3000, 30), "the page's upper part folded: out of sight");
        wv._wvPpNoteOpen(win, "p-nt-1");
        assert.isOk(await wvT.waitFor(() => (seen(ed().parentElement) ? true : null), 3000, 30), "the note asked for: unfolded");
        assert.strictEqual(wv._wvPeoplePsplitState(win), "");
        assert.strictEqual(ed(), e0, "still the same editor");
        assert.strictEqual(edText(), "WVN redraw");
    });

    it("a researcher opened from \"With notes\", or found by a word of the note, opens on Notes; the next one on the tab chosen before; a tag's name finds nobody", async function () {
        await reset();
        const v = wv._wvPeopleViewOf(win);
        const list = () => { v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; };
        const drawn = async (what) => assert.isOk(await wvT.waitFor(() => (rows() ? true : null), 8000, 50), what + ": rows drawn");
        const rows = () => [...root().querySelectorAll(".wv-pp-table .row")].map((r) => r.textContent).join("|");
        list(); v.fix = "notes";
        wv._wvPeopleTabRender(win);
        await drawn("With notes");
        wv._wvPeopleTableOpen(win, "p-nt-2", false);
        assert.strictEqual(shown(), "notes", "from With notes");
        await edReady("the note in view");
        await open("p-nt-3");
        assert.strictEqual(shown(), "overview", "another page: the Overview, as before");
        lib.wvPpNoteSetHtml(rec("p-nt-2"), "<div data-schema-version=\"9\"><p>Asked about the <strong>cavity</strong> data</p></div>");
        list(); v.q = "strong";
        wv._wvPeopleTabRender(win);
        await wvT.sleep(400);   // fixed-wait: the list drawn for the words typed.
        assert.notInclude(rows(), "Lindqvist", "the words, never the tags");
        list(); v.q = "cavity";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-tnote[data-wv-pp-tnote='note']"), 8000, 50), "the row found by its note: rows [" + rows() + "], note [" + rec("p-nt-2").notes + "], host " + !!q(".wv-pp-table"));
        assert.include(q(".wv-pp-tnote[data-wv-pp-tnote='note']").textContent, "Asked about the cavity data", "the words under the name");
        wv._wvPeopleTableOpen(win, "p-nt-2", false);
        assert.strictEqual(shown(), "notes", "from the search");
        // Several words, more of them in another field: the note is still one of the reasons.
        const r2 = rec("p-nt-2");
        r2.custom = [{ id: "cf-nt", label: "Seminar", value: "splash sheet" }];
        r2.modified = new Date().toISOString();
        try {
            list(); v.q = "splash sheet cavity";
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => q(".wv-pp-tnote[data-wv-pp-tnote='custom']"), 8000, 50), "fixture: found by the custom field first");
            wv._wvPeopleTableOpen(win, "p-nt-2", false);
            assert.strictEqual(shown(), "notes", "from a search the note answers in part");
        }
        finally { delete r2.custom; }
        list(); v.q = "Lindqvist";
        wv._wvPeopleTabRender(win);
        await drawn("by the name");
        wv._wvPeopleTableOpen(win, "p-nt-2", false);
        assert.strictEqual(shown(), "overview", "found by the name: the Overview");
        list();
    });

    // The narrowest page: 371 px (people.ts .wv-pp-side's max-width). The names are the translations' own.
    it("the names of both rows in every language, at the narrowest page: none pushed out or squeezed to nothing, the tooltip has the whole name", async function () {
        await reset("p-nt-2");
        const TABS = ["works", "tree", "overview", "notes"], IDS = TABS.map((t) => "weavero-people-sec-" + t);
        const report = [];
        try {
            for (const px of [900, 480, 371]) {
                wvT.pageWidth(win, px);
                for (const loc of ["en-US", "de", "es-ES", "fr-FR", "it-IT", "zh-CN"]) {
                    const names = new win.Localization(["weavero.ftl"], true, undefined, [loc]).formatValuesSync(IDS.map((id) => ({ id })));
                    TABS.forEach((t, i) => { tabOf(t).querySelector(".wv-pp-ptablab").textContent = names[i]; });
                    await wvT.sleep(80);   // fixed-wait: the lower row beside the paper's pane, or over it, by its names (people-ptabs.ts headRoom).
                    const mr = q(".wv-pp-main[data-wv-pp-record]").getBoundingClientRect(), y = new Set(), cr = col().getBoundingClientRect();
                    for (const t of TABS) {
                        const b = tabOf(t).getBoundingClientRect(), l = tabOf(t).querySelector(".wv-pp-ptablab"), at = loc + " " + px + " " + t;
                        y.add(Math.round(b.top));
                        assert.isAtMost(b.right, TABS.indexOf(t) < 2 ? mr.right : cr.right + 0.5, at + ": inside the page, or its column");
                        assert.isAtLeast(l.clientWidth, Math.min(28, l.scrollWidth), at + ": enough of the name to tell it: " + l.clientWidth + " of " + l.scrollWidth);
                        if (px === 900) assert.isAtMost(l.scrollWidth, l.clientWidth, at + ": whole");
                        report.push(at + " " + l.clientWidth + "/" + l.scrollWidth);
                    }
                    assert.strictEqual(y.size, 2, loc + " " + px + ": each row on one line");
                }
            }
        }
        finally {
            Zotero.debug("[wv-test] notetab names: " + report.join(", "));
            wvT.pageWidth(win, 0);
            wv._wvPeopleTabRender(win);
        }
        for (const t of TABS) assert.isOk(tabOf(t).getAttribute("title").startsWith(tabOf(t).textContent), t + ": the whole name in the tooltip");
    });

    it("an empty note: its words on one line, from the text's own left edge", async function () {
        await reset();
        await notesOf("p-nt-1");
        const p = frame().contentDocument.querySelector(".primary-editor > .empty-node");
        assert.isOk(p, "an empty first line");
        const s = frame().contentWindow.getComputedStyle(p, "::before"), px = (x) => parseFloat(x) || 0;
        assert.match(s.content, /\S{3}/, "the words");
        assert.closeTo(px(s.left) + px(s.marginLeft), 0, 0.5, "at the text's edge");
        assert.closeTo(px(s.width), p.getBoundingClientRect().width, 1, "the text's width: " + s.width);
        assert.isAtMost(px(s.height), 1.6 * px(s.fontSize), "one line: " + s.height);
    });

    // ---- the text, kept --------------------------------------------------------------------------

    it("a note from before, plain text: the same words and lines in the editor, < and & as typed; the file kept once before the first format; an older Weavero reads the words", async function () {
        await reset("p-nt-2");
        const bak = wv._wvPeoplePath() + ".bak";
        await IOUtils.remove(bak, { ignoreAbsent: true });
        wv._wvPeopleDB.noted = false;
        await notesOf("p-nt-2");
        assert.deepEqual(edLines(), OLD.split("\n"), "line for line");
        assert.isFalse(await IOUtils.exists(bak), "nothing copied by reading");
        page("v.dispatch(v.state.tr.addMark(1, 4, v.state.schema.marks.strong.create()));");
        edType(" WVN added");
        const r = await onDisk("p-nt-2", (x) => /WVN added/.test(x.notes));
        assert.isOk(r, "written");
        assert.strictEqual(r.notes, OLD + " WVN added", "every word and line, plain");
        assert.include(r.notesHtml, "<strong>Met</strong>", "and the format beside them");
        assert.include(r.notesHtml, "&lt;b&gt;the cavity&lt;/b&gt; data &amp; films", "typed signs stay signs");
        const old = (await disk(bak)).find((x) => x.id === "p-nt-2");
        assert.deepEqual([old.notes, old.notesHtml], [OLD, undefined], "people.json.bak: the file before it");
        edType(" and again");
        assert.isOk(await onDisk("p-nt-2", (x) => /and again/.test(x.notes)), "written again");
        assert.strictEqual((await disk(bak)).find((x) => x.id === "p-nt-2").notes, OLD, "the copy is of before the first format");
        // Read back as a start of Zotero reads it.
        const back = lib.wvPpNormalizeRecord((await disk()).find((x) => x.id === "p-nt-2"));
        assert.strictEqual(back.notesHtml, rec("p-nt-2").notesHtml, "the format read back");
    });

    it("typing, then at once another tab, a fold, the edit mode, another researcher, the People tab closed, or its window's end: nothing lost", async function () {
        await reset();
        await notesOf("p-nt-1");
        edType("WVN pause");
        assert.isOk(await onDisk("p-nt-1", (x) => x.notes === "WVN pause"), "written when the typing stops");
        edType(" WVN another tab");
        tabOf("overview").click();
        assert.isOk(await onDisk("p-nt-1", (x) => /another tab/.test(x.notes)), "another tab");
        tabOf("notes").click();
        edType(" WVN a fold");
        wv._wvPeoplePsplitSet(win, "max");
        assert.isOk(await onDisk("p-nt-1", (x) => /a fold/.test(x.notes)), "the upper part folded away");
        wv._wvPeoplePsplitSet(win, "");
        edType(" WVN the edit mode");
        await wv._wvPeoplePageEdit(win, true);
        assert.isFalse(seen(ed() && ed().parentElement), "no note in the edit mode");
        assert.isOk(await onDisk("p-nt-1", (x) => /the edit mode/.test(x.notes)), "the edit mode");
        await wv._wvPeoplePageEdit(win, false, "done");
        assert.strictEqual(shown(), "notes", "back on its tab");
        await edReady("after the edit mode");
        assert.include(edText(), "the edit mode");
        edType(" WVN another researcher");
        await open("p-nt-3");
        assert.strictEqual(shown(), "notes", "the tab stays for the next researcher");
        await edReady("the third's");
        assert.include(rec("p-nt-1").notes, "another researcher", "the first one's, at once");
        assert.strictEqual(edText(), "", "each their own");
        edType("WVN of the third");
        await open("p-nt-1");
        await edReady("back");
        assert.include(edText(), "another researcher");
        assert.strictEqual(rec("p-nt-3").notes, "WVN of the third");
        edType(" WVN tab closed");
        wv._wvPeopleTabClose(win);
        assert.isNull(doc.querySelector(".wv-pp-notehost"), "the editor gone with the tab");
        assert.include(rec("p-nt-1").notes, "tab closed", "as the tab closes");
        assert.isOk(await onDisk("p-nt-1", (x) => /tab closed/.test(x.notes)), "and in the file");
        await notesOf("p-nt-1");
        edType(" WVN window gone");
        ed().destroy();   // what a window's unload does to its note editors (elements/noteEditor.js)
        assert.include(rec("p-nt-1").notes, "window gone", "as the window closes");
        assert.isOk(await onDisk("p-nt-1", (x) => /window gone/.test(x.notes)), "and in the file");
        wv._wvPeopleTabClose(win);
        await open("p-nt-1");
        assert.strictEqual(shown(), "overview", "the tab opened again: the Overview");
    });

    it("the plugin's end: the last letters written, no editor left", async function () {
        await reset();
        await notesOf("p-nt-1");
        edType("WVN plugin end");
        wv._wvPpNoteDestroy();
        assert.isNull(doc.querySelector(".wv-pp-notehost"));
        assert.isOk(await onDisk("p-nt-1", (x) => x.notes === "WVN plugin end"), "written");
    });

    it("a write that fails: the text stays, a line says so, and it is written when the file can be again", async function () {
        await reset();
        await notesOf("p-nt-1");
        const line = () => doc.querySelector(".wv-pp-notehost > .wv-pp-noteerr");
        const real = wv._wvPeopleWrite;
        let tried = 0;
        wv._wvPeopleWrite = () => { tried++; return Promise.resolve({ ok: false }); };
        try {
            edType("WVN not written");
            assert.isOk(await wvT.waitFor(() => line(), 6000, 50), "the line");
            assert.isTrue(seen(line()));
            assert.strictEqual(line().getAttribute("role"), "alert");
            assert.isAbove(tried, 0);
            assert.strictEqual(rec("p-nt-1").notes, "WVN not written", "kept in memory");
            assert.strictEqual(edText(), "WVN not written", "and in the editor");
            assert.strictEqual((await disk()).find((x) => x.id === "p-nt-1").notes, "", "fixture: not in the file");
        }
        finally { delete wv._wvPeopleWrite; if (wv._wvPeopleWrite !== real) wv._wvPeopleWrite = real; }
        assert.isOk(await wvT.waitFor(() => (line() ? null : true), 9000, 50), "the line gone by itself");
        assert.isOk(await onDisk("p-nt-1", (x) => x.notes === "WVN not written"), "written");
    });

    it("pasted from a web page: cleaned by Zotero's editor; no picture, script or handler kept", async function () {
        await reset();
        await notesOf("p-nt-1");
        edPaste("<h2 onclick='x()'>WVN title</h2><p style='position:fixed'>kept <b>bold</b> <a href='https://example.org/'>link</a><script>window.wvBad = 1;<\/script><img src='https://example.org/a.png' onerror='window.wvBad = 1'><img src='data:image/png;base64,iVBORw0KGgo='></p><iframe src='https://example.org/'></iframe>");
        const r = await onDisk("p-nt-1", (x) => /WVN title/.test(x.notes));
        assert.isOk(r, "written");
        assert.match(r.notesHtml, /<strong>bold<\/strong>/);
        assert.match(r.notesHtml, /href="https:\/\/example\.org\/"/);
        assert.notMatch(r.notesHtml, /<img|<script|<iframe|onclick|onerror|position|wvBad/i);
        assert.isTrue(!!page("return window.wvBad === undefined;"), "nothing ran");
        assert.include(r.notes, "https://example.org/a.png", "a picture's address stays, a link");
        assert.match(r.notesHtml, /href="https:\/\/example\.org\/a\.png"/);
        assert.isNull(frame().contentDocument.querySelector(".ProseMirror img[src^='http'], .ProseMirror img[src^='data']"), "none in the editor either");
    });

    // ---- what a note without a Zotero item cannot do ---------------------------------------------

    it("no entry for what needs a Zotero item: no picture, no Show in Library or Open in a window, no link to a heading; the citation there", async function () {
        await reset();
        await notesOf("p-nt-1");
        edPaste("<h1>WVN heading</h1><p>text under it</p>");
        await onDisk("p-nt-1", (x) => /text under/.test(x.notes));
        const f = frame(), idoc = f.contentDocument, iwin = f.contentWindow;
        const more = idoc.querySelector(".more-dropdown");
        assert.isFalse(!!more && seen(more), "no More menu, of which nothing is left");
        const inst = ed().getCurrentInstance(), cls = Object.getPrototypeOf(inst), real = cls._openPopup;
        let got = null;
        cls._openPopup = async (...a) => { got = a[3]; };
        try {
            const h = idoc.querySelector(".ProseMirror h1"), b = h.getBoundingClientRect();
            h.dispatchEvent(new iwin.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: b.left + 5, clientY: b.top + 5 }));
            assert.isOk(await wvT.waitFor(() => got, 5000, 50), "the editor's own menu");
        }
        finally { cls._openPopup = real; }
        const flat = (g) => [].concat(...g).reduce((a, e) => a.concat([e], e.groups ? flat(e.groups) : []), []);
        const usable = flat(got).filter((e) => e.enabled !== false).map((e) => e.name);
        assert.include(usable, "insertCitation");
        assert.include(usable, "insertTable");
        assert.notInclude(usable, "insertImage");
        assert.notMatch(usable.join(), /open|show/i, "nothing opens the note elsewhere: " + usable);
        // The menu itself, as Weavero adds to it.
        const menu = ed().querySelector("#editor-menu") || ed()._id("editor-menu");
        if (menu) {
            await inst._openPopup(100, 100, 1, JSON.parse(JSON.stringify(got)));
            await wvT.sleep(300);   // fixed-wait: the menu's additions.
            assert.isNull(menu.querySelector("#wv-note-heading-link-sep"), "no link to a heading");
            menu.hidePopup();
        }
        // It cites from every library.
        let asked;
        const dlg = cls._openCitationDialog;
        cls._openCitationDialog = async (...a) => { asked = a[2]; };
        try { await inst._openCitationDialog("x", { citationItems: [], properties: {} }, [1], true); } finally { cls._openCitationDialog = dlg; }
        assert.isNull(asked, "every library");
    });

    // ---- the side pane ---------------------------------------------------------------------------

    it("the list's side pane: a plain note edited there; one with a format read there, a click opens it on its Notes tab", async function () {
        await reset();
        const v = wv._wvPeopleViewOf(win);
        const field = () => q(".wv-pp-pane [data-wv-pp-sec='pane-notes'] editable-text");
        const list = async (id) => { v.sel = null; v.view = "table"; v.fix = null; v.q = ""; v.checked = new Set(); v.paneSel = id; wv._wvPeopleTabRender(win); assert.isOk(await wvT.waitFor(() => field(), 5000, 50), "the pane"); };
        lib.wvPpNoteSetHtml(rec("p-nt-2"), "<div data-schema-version=\"9\"><p>Only a line</p></div>");
        await list("p-nt-2");
        assert.isFalse(field().hasAttribute("readonly"), "no format: a field");
        field().focus(); field().value = "Only a line, longer"; field().dispatchEvent(new win.Event("input", { bubbles: true })); field().blur();
        const r = await onDisk("p-nt-2", (x) => x.notes === "Only a line, longer");
        assert.isOk(r, "written");
        assert.isUndefined(r.notesHtml, "plain words again");
        lib.wvPpNoteSetHtml(rec("p-nt-2"), "<div data-schema-version=\"9\"><p>With <strong>format</strong></p></div>");
        const html = rec("p-nt-2").notesHtml;
        await list("p-nt-2");
        assert.strictEqual(field().value, "With format", "the words");
        assert.isTrue(field().hasAttribute("readonly"));
        assert.include(field().getAttribute("title"), "Notes tab");
        field().focus(); field().blur();
        assert.strictEqual(rec("p-nt-2").notesHtml, html, "the format untouched");
        field().dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
        assert.strictEqual(shown(), "notes");
        await edReady("its editor");
        assert.include(String(page("return v.dom.innerHTML;")), "<strong>format</strong>");
    });

    it("the same researcher in two windows: what is written in one shows in the other", async function () {
        await reset();
        await notesOf("p-nt-1");
        const w2 = await wvT.openMainWindow();
        try {
            assert.isOk(await wvT.waitFor(() => (w2.Zotero_Tabs && w2.Zotero_Tabs._tabs.length ? true : null), 15000, 100));
            wv._wvPeopleTabOpen(w2, { personID: "p-nt-1" });
            assert.isOk(await wvT.waitFor(() => { const r = wv._wvPeopleRootOf(w2); return r && r.querySelector(".wv-pp-ptab[data-wv-pp-ptabof='notes']"); }, 15000, 50));
            wv._wvPeopleUtabSet(w2, "notes");
            await edReady("the second window's", w2);
            edType("WVN from the first");
            assert.isOk(await wvT.waitFor(() => (edText(w2) === "WVN from the first" ? true : null), 6000, 50), "shown in the second: " + edText(w2));
            await wvT.sleep(300);   // fixed-wait: the second editor's text read again.
            edType(" and the second", w2);
            assert.isOk(await wvT.waitFor(() => (edText() === "WVN from the first and the second" ? true : null), 6000, 50), "and back: " + edText());
            edType(", closed", w2);
        }
        finally { w2.close(); }
        assert.isOk(await onDisk("p-nt-1", (x) => /, closed$/.test(x.notes)), "the second window's last letters, as it closes: " + rec("p-nt-1").notes);
    });

    // A window's editor answers the text it is given with an update of its own. Taken for something typed there, it went back
    // over the letters typed meanwhile in the other window (noteloss140; seen once in 20 runs). The slow page makes it every time.
    for (const closed of [true, false]) it("two windows: the letters typed while the other window takes the text before them are kept" + (closed ? ", the window closed at once" : ""), async function () {
        await reset();
        await notesOf("p-nt-1");
        const w2 = await wvT.openMainWindow(), inst = edIn(win).getCurrentInstance(), post = inst._postMessage, save = inst._save;
        try {
            assert.isOk(await wvT.waitFor(() => (w2.Zotero_Tabs && w2.Zotero_Tabs._tabs.length ? true : null), 15000, 100));
            wv._wvPeopleTabOpen(w2, { personID: "p-nt-1" });
            assert.isOk(await wvT.waitFor(() => { const r = wv._wvPeopleRootOf(w2); return r && r.querySelector(".wv-pp-ptab[data-wv-pp-ptabof='notes']"); }, 15000, 50));
            wv._wvPeopleUtabSet(w2, "notes");
            await edReady("the second window's", w2);
            await wvT.sleep(300);   // fixed-wait: the second editor's text read.
            let said = 0;
            inst._postMessage = (m) => { if (m.action === "updateIncrementally") win.setTimeout(() => post(m), 100); else post(m); };
            inst._save = (...a) => {
                if (!said++) { edType(" and more", w2); if (closed) win.setTimeout(() => w2.close(), 0); }
                return save(...a);
            };
            edType("WVN one", w2);
            assert.isOk(await wvT.waitFor(() => (said ? true : null), 8000, 20), "the first window's answer");
            assert.isOk(await onDisk("p-nt-1", (x) => x.notes === "WVN one and more"), "kept: " + rec("p-nt-1").notes);
            await wvT.sleep(1500);   // fixed-wait: every editor's own second after the last change.
            assert.strictEqual(rec("p-nt-1").notes, "WVN one and more", "and after");
            assert.strictEqual(edText(), "WVN one and more", "in the first window");
            if (!closed) assert.strictEqual(edText(w2), "WVN one and more", "in the second");
        }
        finally { inst._postMessage = post; inst._save = save; if (!w2.closed) w2.close(); }
    });

    it("two windows: one closed before its page has taken the other's text does not write the older text back", async function () {
        await reset();
        await notesOf("p-nt-1");
        const w2 = await wvT.openMainWindow();
        try {
            assert.isOk(await wvT.waitFor(() => (w2.Zotero_Tabs && w2.Zotero_Tabs._tabs.length ? true : null), 15000, 100));
            wv._wvPeopleTabOpen(w2, { personID: "p-nt-1" });
            assert.isOk(await wvT.waitFor(() => { const r = wv._wvPeopleRootOf(w2); return r && r.querySelector(".wv-pp-ptab[data-wv-pp-ptabof='notes']"); }, 15000, 50));
            wv._wvPeopleUtabSet(w2, "notes");
            await edReady("the second window's", w2);
            await wvT.sleep(300);   // fixed-wait: the second editor's text read.
            const inst = edIn(w2).getCurrentInstance(), post = inst._postMessage;
            let given = 0;
            inst._postMessage = (m) => { if (m.action === "updateIncrementally") given++; else post(m); };   // a page that never takes it
            edType("WVN newest");
            assert.isOk(await wvT.waitFor(() => (given ? true : null), 8000, 10), "given to the second");
        }
        finally { w2.close(); }
        assert.isOk(await onDisk("p-nt-1", (x) => x.notes === "WVN newest"), "written: " + rec("p-nt-1").notes);
        await wvT.sleep(800);   // fixed-wait: the closed window's last save.
        assert.strictEqual(rec("p-nt-1").notes, "WVN newest", "and kept");
        assert.strictEqual(edText(), "WVN newest", "in the first window");
    });

    // Pictures for the design review: only when WV_TEST_OUT names a folder (.claude/rules/tests.md), at twice the size, as
    // <WV_TEST_OUT>/notetab-shots/<width>-<note|plain|empty|unsaved>-<light|dark>.png.
    it("the text takes the column's width, 100 characters at most; the editor stays in view while the other column scrolls, and never over what is around the page's upper part", async function () {
        const size = [win.outerWidth, win.outerHeight];
        try {
            const r2 = rec("p-nt-2");
            for (let i = 0; i < 14; i++) r2.lines.push({ fact: "field", value: "Field number " + i, source: "me", status: "chosen" }, { fact: "homepage", value: "https://example.org/" + i, source: "me", status: "chosen" });
            win.resizeTo(1500, 800);
            await reset("p-nt-2");
            await notesOf("p-nt-2");
            const box = () => ed().parentElement.getBoundingClientRect();
            const text = () => frame().contentDocument.querySelector(".primary-editor").getBoundingClientRect().width;
            const say = [];
            // [the page's width, one column]
            for (const [w, one] of [[2200, false], [1300, false], [940, false], [760, true], [480, true]]) {
                wvT.pageWidth(win, w);
                // Beside the note its neighbour scrolls; in one column the page does.
                const sc = one ? top() : q(".wv-pp-track-profile");
                sc.scrollTop = 0;
                await wvT.sleep(250);   // fixed-wait: the page's container queries and the editor's own layout.
                const pr = q(".wv-pp-track-profile").getBoundingClientRect(), c = col().getBoundingClientRect(), t = top().getBoundingClientRect();
                assert.strictEqual(c.top >= pr.bottom - 1, one, w + ": " + (one ? "one column" : "two columns"));
                assert.closeTo(box().width, c.width, 1, w + ": the column's width");
                const ch = (() => { const d = frame().contentDocument, x = d.createElement("div"); x.style.cssText = "position:absolute;visibility:hidden;width:100ch"; d.querySelector(".editor-core").appendChild(x); const n = x.getBoundingClientRect().width; x.remove(); return n; })();
                // Zotero's limit counts 30 px at each side beside the text (note-editor _editor.scss); the box has a 1-px border.
                assert.closeTo(text(), Math.min(ch + 60, box().width - 2), 3, w + ": the text's width, of " + box().width + ", 100 characters " + ch);
                assert.isAbove(ch, 600, "fixture: 100 characters");
                const max = sc.scrollHeight - sc.clientHeight, was = box().top;
                say.push(w + ": text " + text().toFixed(0) + " in " + box().width.toFixed(0) + ", scroll " + max);
                if (!one) assert.isAtMost(c.bottom, t.bottom, w + ": all in view");
                else if (max > 60) {
                    // The wheel: the note's own first, then the page's.
                    const core = frame().contentDocument.querySelector(".editor-core"), iwin = frame().contentWindow;
                    const wheel = (dy) => core.dispatchEvent(new iwin.WheelEvent("wheel", { deltaY: dy, bubbles: true, cancelable: true }));
                    core.scrollTop = core.scrollHeight;
                    wheel(40);
                    assert.closeTo(top().scrollTop, 40, 1, w + ": at the note's end the page scrolls");
                    core.scrollTop = 0;
                    if (core.scrollHeight > core.clientHeight + 2) { wheel(40); assert.closeTo(top().scrollTop, 40, 1, w + ": not while the note can"); }
                    wheel(-40);
                    assert.closeTo(top().scrollTop, 0, 1, w + ": and back");
                }
                for (const y of [Math.round(max / 3), Math.round(max * 2 / 3), max]) {
                    if (y < 5) continue;
                    sc.scrollTop = y;
                    const place = () => { const p = pane().getBoundingClientRect(), a = Math.max(p.top, t.top), b = Math.min(p.bottom, t.bottom); return [a, b]; };
                    assert.isOk(await wvT.waitFor(() => { const [a, b] = place(), x = box(); return b - a < 121 || (Math.abs(x.top - a) < 1 && Math.abs(x.bottom - b) < 1) ? true : null; }, 2000, 20), w + ": what is in view of its place: " + place() + " / " + box().top + " " + box().bottom);
                    if (!one) assert.closeTo(box().top, was, 1, w + ": stays while the other column scrolls by " + y);
                    if (!seen(ed().parentElement)) continue;
                    const cut = (/inset\(([\d.]+)px 0(?:px)? ([\d.]+)px/.exec(ed().parentElement.style.clipPath) || [0, 0, 0]).map(Number), b = box();
                    assert.isAtLeast(b.top + cut[1], t.top - 1, w + ": not over the page's head");
                    assert.isAtMost(b.bottom - cut[2], t.bottom + 1, w + ": not over the bottom pane");
                    if (y === max) assert.isAbove(b.bottom - b.top - cut[1] - cut[2], 100, w + ": in view at the end of the scroll");
                }
            }
            Zotero.debug("[wv-test] notetop widths: " + say.join("; "));
        }
        finally {
            wvT.pageWidth(win, 0);
            rec("p-nt-2").lines.length = 0;
            win.resizeTo(size[0], size[1]);
            await wvT.sleep(300);   // fixed-wait: the window's size back.
            await reset();
        }
    });

    it("the column's tabs look as the bottom pane's; the arrows, Home and End move between them", async function () {
        await reset("p-nt-2");
        const cs = (e) => win.getComputedStyle(e), PROPS = ["height", "fontSize", "fontWeight", "color", "backgroundColor", "borderTopColor", "borderBottomColor", "borderTopLeftRadius", "paddingLeft"];
        const look = (e) => PROPS.map((p) => p + " " + (p === "fontSize" ? parseFloat(cs(e)[p]).toFixed(1) : cs(e)[p]));
        assert.deepEqual(look(tabOf("overview")), look(tabOf("works")), "the selected one");
        assert.deepEqual(look(tabOf("notes")), look(tabOf("tree")), "the other");
        assert.strictEqual(cs(q(".wv-pp-uhead")).borderBottomColor, cs(q(".wv-pp-phead")).borderBottomColor, "the line");
        for (const t of ["overview", "notes"]) {
            assert.closeTo(tabOf(t).getBoundingClientRect().bottom, q(".wv-pp-uhead").getBoundingClientRect().bottom, 0.5, t + ": stands on the line");
            const u = /url\("(.*)"\)/.exec(tabOf(t).querySelector(".wv-pp-ptabicon").style.getPropertyValue("--wv-pp-ptabicon")), im = doc.createElementNS("http://www.w3.org/1999/xhtml", "img");
            im.src = u[1];
            assert.isOk(await wvT.waitFor(() => (im.complete && im.naturalWidth === 16 ? true : null), 4000, 30), t + ": its drawing loads");
        }
        const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        tabOf("overview").focus();
        key(tabOf("overview"), "ArrowRight");
        assert.strictEqual(doc.activeElement, tabOf("notes"), "Right");
        assert.strictEqual(shown(), "overview", "nothing shown yet");
        key(tabOf("notes"), "ArrowRight");
        assert.strictEqual(doc.activeElement, tabOf("notes"), "nothing past the last");
        key(tabOf("notes"), "Home");
        assert.strictEqual(doc.activeElement, tabOf("overview"), "Home");
        key(tabOf("overview"), "End");
        tabOf("notes").click();   // Enter and Space on a button are its click.
        await edReady("the tab under the focus");
        assert.strictEqual(doc.activeElement, tabOf("notes"), "the focus stays on the tab");
    });

    it("pictures of the tab, light and dark, 1900, 1000 and 600 px wide, with a note and without (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "notetab-shots"); } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme";
        const size = [win.outerWidth, win.outerHeight];
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        const shot = async (name) => {
            await wvT.sleep(400);   // fixed-wait: the theme's repaint.
            const r = root().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), r.width, r.height), 2, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + ".png"), new Uint8Array(await blob.arrayBuffer()));
        };
        const HTML = "<div data-schema-version=\"9\"><h1>Visit of March</h1><p>Met at the drops workshop. Asked about the <strong>cavity data</strong>: they keep the high-speed films of the 2019 campaign and would share them for a comparison with the simulations, once the <a href=\"https://example.org/\">second paper</a> is out.</p>"
            + "<ul><li>films at 100 000 frames per second</li><li>pressure at the wall</li></ul><p>Write again in January.</p></div>";
        try {
            for (const what of ["note", "plain", "empty", "unsaved"]) {
                await reset("p-nt-1");
                if (what === "plain") set("p-nt-1", OLD);
                else if (what !== "empty") lib.wvPpNoteSetHtml(rec("p-nt-1"), HTML);
                wv._wvPeopleTabRender(win);
                wv._wvPeopleUtabSet(win, "notes");
                await edReady("the pictures");
                if (what === "unsaved") { wv._wvPpNoteErr = true; wv._wvPpNoteErrLine(win); }
                for (const w of what === "note" || what === "empty" ? [1900, 1000, 600] : [1000]) {
                    win.resizeTo(w, 900);
                    await wvT.sleep(500);   // fixed-wait: the layout.
                    for (const dark of [0, 1]) {
                        Services.prefs.setIntPref(DARK, dark);
                        await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50);
                        await shot(w + "-" + what + "-" + (dark ? "dark" : "light"));
                    }
                }
                wv._wvPpNoteErr = false; wv._wvPpNoteErrLine(win);
            }
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            win.resizeTo(size[0], size[1]);
            await wvT.sleep(300);   // fixed-wait: the window's size back.
        }
    });
});
