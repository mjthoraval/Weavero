/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// A change made in a PDF's own window that does not reach its file: the notice stands over THAT window (lib/unsaved.ts). It stood over
// the library's, behind it or on another screen (31 December 2026). Zotero 10: on Zotero 11 a reader is a tab of a main window, which
// is the window used last there. The rule itself, on every Zotero: test/unit/unsaved-window.unit.ts.
describe("Weavero — a change made in a PDF's own window and not saved is said over that window", function () {
    this.timeout(90000);
    /** @type {any} */ let wv;
    /** @type {any} */ let own;
    let att, tmp = "", main;
    const ID = "wv-bm-unsaved-toast", over = () => [own, main].map((w) => !!w.document.getElementById(ID));
    const add = () => wv._bmReaderAdd(att.libraryID, att.key, { type: "url", url: "https://example.org/", label: "WV-TEST" }, { allowDuplicate: true });

    before(async () => {
        wv = wvT.plugin(); main = wvT.win();
        for (const m of ["_bmReaderAdd", "_bmFilePath", "_bmPersist"]) wvT.method(m);
        await wv._bmInit();
        att = await wvT.createTestPDFItem("wv-unsaved-own");
        const reader = await Zotero.Reader.open(att.id, null, { openInWindow: true, allowDuplicate: true });
        own = await wvT.waitFor(() => { const r = /** @type {any} */ (reader || Zotero.Reader._readers.find((x) => x.itemID === att.id)); return r && r._window && r._window !== main && r._window.document.readyState === "complete" ? r._window : null; }, 30000, 50);
        assert.isOk(own, "fixture: the PDF's own window");
        tmp = wv._bmFilePath() + ".tmp";
        wv._wvUnsavedTold = null;
        for (const w of [own, main]) { const t = w.document.getElementById(ID); if (t) t.click(); }
    });
    after(async () => {
        if (tmp) await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
        if (own) for (const w of [own, main]) { const t = w.document.getElementById(ID); if (t) t.click(); }
        wv._wvUnsavedTold = null;
        const doc = wv._bmDoc && wv._bmDoc.readerBookmarks;
        if (att && doc) { delete doc[att.libraryID + ":" + att.key]; await wv._bmPersistSilent(); }
        if (own && !own.closed) { own.close(); await wvT.waitFor(() => own.closed, 5000, 50); }
        if (att) await wvT.erase(att);
    });

    it("a bookmark added there, its file held: over that window, not the library's; saved again: gone", async () => {
        await wvT.waitFor(() => { own.focus(); return Services.wm.getMostRecentWindow(null) === own; }, 5000, 50);
        assert.strictEqual(Services.wm.getMostRecentWindow(null), own, "fixture: the window used last");
        await IOUtils.makeDirectory(tmp); await IOUtils.writeUTF8(PathUtils.join(tmp, "x"), "x");   // nothing can be written under that name
        await add();
        await wvT.waitFor(() => over().includes(true), 15000, 50);
        assert.deepEqual(over(), [true, false], "over the PDF's own window, over the library's");
        await IOUtils.remove(tmp, { recursive: true });
        await add();
        await wvT.waitFor(() => !over().includes(true), 15000, 50);
        assert.deepEqual(over(), [false, false], "saved again");
    });
    // The switch itself, and New Session: test/session-switch-overlap.spec.js. Both close every reader window a moment after.
    it("another session asked for there, the sessions' file not read at the start: over the window that stays", async () => {
        const box = (w) => w.document.getElementById("wv-sessions-unsaved-toast"), was = wv._wvTabSessionReadOnly;
        const none = () => { for (const w of [own, main]) if (box(w)) box(w).remove(); if (wv._wvUnsavedTold) wv._wvUnsavedTold.delete("sessions"); };
        wvT.method("_wvTabSessionUnsavedSay");
        await wvT.waitFor(() => { own.focus(); return Services.wm.getMostRecentWindow(null) === own; }, 5000, 50);
        assert.strictEqual(Services.wm.getMostRecentWindow(null), own, "fixture: the window used last");
        none();
        wv._wvTabSessionReadOnly = true;
        try {
            wv._wvTabSessionUnsavedSay();
            assert.deepEqual([own, main].map((w) => !!box(w)), [false, true], "over the PDF's own window, over the library's");
        }
        finally { wv._wvTabSessionReadOnly = was; none(); }
    });
});
