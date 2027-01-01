/* global describe, it, before, after, assert, Zotero, ChromeUtils, PathUtils, IOUtils, wvT */

// safe140 (review140 1.2, read in the code 2026-12-22): Weavero updated, reloaded or disabled within a second of the
// last key in a researcher's note. destroy() marked the instance ended first, and what keeps the note asks for the live
// instance: nothing was kept, the page and its editor gone. The words are kept before that mark. The same second for a
// Zotero note typed in the Publications' right pane, whose editor goes with the page. Made-up names; reloads for real.

describe("Weavero — a note being typed when Weavero ends", function () {
    this.timeout(180000);
    let addon, win, rec, paper, note;
    const W1 = "W8816100001";
    const wv = () => /** @type {any} */ (wvT.plugin());
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const until = (fn, what) => wvT.waitFor(() => { try { return fn() ? true : null; } catch (e) { return null; } }, 15000, 50).then((v) => assert.isOk(v, what));
    const q = (s) => { const r = wv()._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const pageOf = (ed) => ed.querySelector("iframe#editor-view").contentWindow;
    const typeIn = (ed, text) => wvT.pageEval(pageOf(ed), "(function () { const v = window._currentEditorInstance._editorCore.view; v.dispatch(v.state.tr.insertText(" + JSON.stringify(text) + ", v.state.doc.content.size - 1)); })()");
    const ready = (ed) => !!ed && !!pageOf(ed).wrappedJSObject._currentEditorInstance && !!pageOf(ed).document.querySelector(".ProseMirror");
    /** The note's editor on the page, read once (what is typed before is not its user's). */
    const own = (d = win.document) => { const e = d.querySelector(".wv-pp-notehost > note-editor, #wv-pp-notewin-root > note-editor"); return ready(e) && pageOf(e).document.documentElement.hasAttribute("data-wv-pp-note") ? e : null; };
    const open = async () => {
        wv()._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']") && q(".wv-pp-ptab[data-wv-pp-ptabof='notes']"), "the page");
    };
    /** Weavero restarted. How long it took is said: in the case's failure, and above 5 s in the run's log (GitHub shows
     *  "[wv-test] retry" as a warning) -- on 25 Dec this wait ended at 15 s with nothing but "expected null". */
    async function reload() {
        const Z = /** @type {any} */ (Zotero), t0 = Date.now();
        Z._weaveroReady = false;
        await addon.reload();
        const ok = await wvT.waitFor(() => (Z._weaveroReady === true && wv() ? true : null), 90000, 50), ms = Date.now() - t0;
        const said = "Weavero's restart took " + (ms / 1000).toFixed(1) + " s" + (ok ? "" : " and is not over")
            + ", its steps " + JSON.stringify(((wv() && wv()._wvInitTimes) || []).filter((x) => x[1] > 300))
            + ", open readers " + JSON.stringify((Z.Reader._readers || []).map((r) => (r._iframeWindow ? "page" : "no page")));
        // @ts-ignore -- the scaffold runner's global
        if (ms > 5000) { wvT.trace("[wv-test] retry: " + said); try { globalThis.debug("[wv-test] retry: " + said); } catch (e) {} }
        assert.isOk(ok, said);
        await wv()._wvPeopleLoad();
    }
    const words = () => String((wv()._wvPeopleGetRec(rec.id) || {}).notes);

    before(async function () {
        for (const m of ["_wvPeopleCreate", "_wvPeopleSave", "_wvPeopleTabOpen", "_wvPeopleUtabSet", "_wvPpNotewinOpen", "_wvPeopleWtProbe"]) wvT.method(m);
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        win = Zotero.getMainWindow();
        paper = new Zotero.Item("journalArticle");
        paper.setField("title", "WV-TEST reload note"); paper.setField("DOI", "10.5555/wv-rn-1"); paper.setField("date", "2027");
        paper.setCreators([{ creatorType: "author", lastName: "Quillfeather", firstName: "Odalys" }]);
        await paper.saveTx();
        note = new Zotero.Item("note");
        note.libraryID = paper.libraryID; note.parentID = paper.id;
        note.setNote("<p>Reading note</p>");
        await note.saveTx();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv()._wvPeopleDB = null;
        await wv()._wvPeopleLoad();
        rec = await wv()._wvPeopleCreate("Quillfeather", "Odalys");
        rec.followed = true; rec.check = false;
        await wv()._wvPeopleSave([rec]);
        await wv()._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, worksCount: 1,
            works: [{ id: W1, doi: "10.5555/wv-rn-1", title: "WV-TEST reload note", year: 2027, venue: "Journal of Examples", authors: ["Odalys Quillfeather"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }] });
    });

    after(async function () {
        const p = wv();
        try { p._wvPpNotewinDestroy(); } catch (e) {}
        try { p._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of p._wvPeopleAllSync().slice()) await p._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { p._wvPeopleDB = null; } catch (e) {}
        await wvT.erase(paper);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a researcher's note on the page: the last words are kept", async function () {
        await open();
        wv()._wvPeopleUtabSet(win, "notes");
        await until(() => own(), "the note's editor");
        typeIn(own(), "WVN before the end");
        await reload();
        assert.strictEqual(words(), "WVN before the end");
    });

    // noteupd147 (2026-12-26): the page came back on its Overview, the note being typed out of sight.
    it("a researcher's note on the page: its Notes tab is back, the caret and the scroll where they were, the keys in the note", async function () {
        const view = () => pageOf(own()).wrappedJSObject._currentEditorInstance._editorCore.view, box = () => pageOf(own()).document.querySelector(".editor-core");
        await open();
        wv()._wvPeopleUtabSet(win, "notes");
        await until(() => own(), "the note's editor");
        wvT.pageEval(pageOf(own()), "(function () { const v = window._currentEditorInstance._editorCore.view, s = v.state.schema, ps = []; for (let i = 0; i < 60; i++) ps.push(s.nodes.paragraph.create(null, s.text('WVN line ' + i)));"
            + " v.dispatch(v.state.tr.insert(v.state.doc.content.size, ps)); let at = 0; v.state.doc.descendants((n, p) => { if (n.isText && n.text === 'WVN line 40') at = p + 6; });"
            + " const C = Object.getPrototypeOf(v.state.selection.constructor); v.dispatch(v.state.tr.setSelection(C.fromJSON(v.state.doc, { type: 'text', anchor: at, head: at })).scrollIntoView()); })()");
        // The page can be behind another window here: its own focus, then its frame's.
        view().dom.focus();
        own().querySelector("iframe#editor-view").focus();
        await until(() => view().hasFocus(), "the keys in the note");
        // Run alone, the editor did not scroll to the caret by itself (27 Dec): the place is what counts here, not how it came.
        // In company of other files it does, a moment later (900, then 1579): the place is read once it stays for half a second.
        let y = 0, still = 0;
        await until(() => { if (!box().scrollTop) box().scrollTop = 900; const at = box().scrollTop; still = at > 0 && at === y ? still + 1 : 0; y = at; return still >= 10; }, "scrolled: " + box().scrollHeight + " in " + box().clientHeight);
        const sel = JSON.stringify(view().state.selection.toJSON()), top = box().scrollTop, gone = own();
        await reload();
        await until(() => own() && own() !== gone && /WVN line 59/.test(pageOf(own()).document.body.textContent), "the note's editor again, on the page");
        assert.strictEqual(q(".wv-pp-upane").getAttribute("data-wv-pp-utab"), "notes", "the tab");
        await until(() => JSON.stringify(view().state.selection.toJSON()) === sel, "the caret");
        await until(() => Math.abs(box().scrollTop - top) <= 2, "the scroll");
        await until(() => view().hasFocus(), "the keys in the note");
        // Once: the next page opens as its user last chose, and nothing of this is left for another start.
        assert.notProperty(wv()._wvPpNoteSpotsBack || {}, rec.id);
        rec = wv()._wvPeopleGetRec(rec.id);
        wvT.pageEval(pageOf(own()), "(function () { const v = window._currentEditorInstance._editorCore.view, d = v.state.doc; v.dispatch(v.state.tr.delete(d.child(0).nodeSize, d.content.size)); })()");
        await until(() => words() === "WVN before the end", "the first words alone, for the next case");
    });

    // noteupd147 (2026-12-27): the space just typed is not in the page made anew: the caret came back after the line, between two, and
    // the next words started a line of their own. The space is put back.
    it("a researcher's note on the page, a space typed last: the next words go on in the same line", async function () {
        const view = () => pageOf(own()).wrappedJSObject._currentEditorInstance._editorCore.view;
        const lines = () => { const d = view().state.doc; return Array.from({ length: d.childCount }, (_, i) => String(d.child(i).textContent)); };
        await open();
        wv()._wvPeopleUtabSet(win, "notes");
        await until(() => own(), "the note's editor");
        wvT.pageEval(pageOf(own()), "(function () { const v = window._currentEditorInstance._editorCore.view, s = v.state.schema; v.dispatch(v.state.tr.insert(v.state.doc.content.size, s.nodes.paragraph.create(null, s.text('WVN after'))));"
            + " const at = v.state.doc.child(0).nodeSize - 1; v.dispatch(v.state.tr.insertText(' ', at));"
            + " const C = Object.getPrototypeOf(v.state.selection.constructor); v.dispatch(v.state.tr.setSelection(C.fromJSON(v.state.doc, { type: 'text', anchor: at + 1, head: at + 1 }))); })()");
        const gone = own();
        assert.deepEqual(lines(), ["WVN before the end ", "WVN after"], "fixture: the space is the last thing typed");
        await reload();
        await until(() => own() && own() !== gone && lines().length === 2, "the note's editor again, on the page");
        await until(() => !(wv()._wvPpNoteSpotsBack || {})[rec.id], "the caret was put back");
        wvT.pageEval(pageOf(own()), "(function () { const v = window._currentEditorInstance._editorCore.view; v.dispatch(v.state.tr.insertText('and on')); })()");
        const now = lines();
        rec = wv()._wvPeopleGetRec(rec.id);
        wvT.pageEval(pageOf(own()), "(function () { const v = window._currentEditorInstance._editorCore.view; v.dispatch(v.state.tr.delete(0, v.state.doc.content.size).insertText('WVN before the end')); })()");
        await until(() => words() === "WVN before the end", "the first words alone, for the next case");
        assert.lengthOf(now, 2, "no line of its own: " + JSON.stringify(now));
        assert.strictEqual(now[0], "WVN before the end and on", "in the line, the space kept");
        assert.strictEqual(now[1], "WVN after", "the next line as it was");
    });

    it("a researcher's note in its own window: the last words are kept", async function () {
        await open();
        wv()._wvPpNotewinOpen(win, rec.id);
        const w = () => wv()._wvPpNotewinOf(rec.id);
        await until(() => w() && w()._wvPpNwReady && own(w().document), "its window");
        const was = words();
        typeIn(own(w().document), " WVN in the window");
        await reload();
        assert.strictEqual(words(), was + " WVN in the window");
        wv()._wvPpNotewinClose(rec.id);
    });

    it("a Zotero note in the Publications' right pane: the last words are kept", async function () {
        await wv()._wvPeopleLibIndexBuild();
        await open();
        const row = (k) => win.document.getElementById("wv-pp-wtbl-row-" + (wv()._wvPeopleWtProbe(win) || { lines: [] }).lines.indexOf(k));
        const hit = (el) => { for (const t of ["mousedown", "mouseup"]) el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, view: win })); };
        await until(() => row(W1) && row(W1).querySelector(".wv-pp-wtw"), "the publication");
        await until(() => !wv()._wvPpLibT && !wv()._wvPpLibBuilding && !wv()._wvPpRenderPending && row(W1), "at rest");
        hit(row(W1).querySelector(".wv-pp-wtw"));
        await until(() => row(note.id), "its note");
        hit(row(note.id));
        const ed = () => q(".wv-pp-ip .wv-pp-ip-zot note-editor");
        await until(() => ready(ed()) && /Reading note/.test(pageOf(ed()).document.body.textContent), "Zotero's editor");
        typeIn(ed(), " WVN a last word");
        await reload();
        await wvT.waitFor(() => (/a last word/.test(note.getNote()) ? true : null), 3000, 50);
        assert.include(note.getNote(), "Reading note WVN a last word");
    });
});
