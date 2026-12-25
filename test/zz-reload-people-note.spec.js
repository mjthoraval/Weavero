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
    const pageOf = (ed) => ed.querySelector("iframe").contentWindow;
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

    it("a researcher's note in its own window: the last words are kept", async function () {
        await open();
        wv()._wvPpNotewinOpen(win, rec.id);
        const w = () => wv()._wvPpNotewinOf(rec.id);
        await until(() => w() && w()._wvPpNwReady && own(w().document), "its window");
        typeIn(own(w().document), " WVN in the window");
        await reload();
        assert.strictEqual(words(), "WVN before the end WVN in the window");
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
