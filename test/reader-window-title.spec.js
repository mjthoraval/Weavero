/* global describe, it, before, beforeEach, after, assert, Zotero, Services, wvT */

// A reader window with several tabs (Zotero 9/10) is named after the tab shown: the taskbar, Alt+Tab, and the
// title bar where the system draws it (macOS). Zotero names the window after its FIRST document each time that
// document's title is computed (on opening, when its item changes), whatever tab is shown; and a note's tab kept
// the note's title of when it was opened. Zotero 11 has no reader windows (wvT.NATIVE_RETIRED).

describe("Weavero — a reader window is named after the tab it shows", function () {
    this.timeout(90000);
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader", "weavero.noteOpenInDeckWindow"];
    const saved = {};
    let wv, parent, pdf, note, w = null;
    const windows = () => { const out = []; const en = Services.wm.getEnumerator("zotero:reader"); while (en.hasMoreElements()) out.push(en.getNext()); return out; };
    const title = () => String(w.document.title);
    const names = (what, re) => async () => assert.isOk(await wvT.waitFor(() => (re.test(title()) ? true : null), 8000, 50), what + ": the window's title is \"" + title() + "\"");
    const PDF = /WV-TEST title paper/, NOTE = /WV-TEST title first line/, NOTE2 = /WV-TEST title second line/;
    const tabOf = (it) => w._wvWT.tabs.find((t) => t.itemID === it.id);
    const stripTitle = (it) => { const el = w.document.querySelector('.wv-window-tab[data-wv-tab-id="' + tabOf(it).id + '"] .wv-window-tab-title'); return el ? el.textContent : null; };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOpenItemsInNewReaderWindow");
        for (const p of PREFS) { saved[p] = Zotero.Prefs.get(p); Zotero.Prefs.set(p, true); }
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST title paper" });
        pdf = await wvT.createTestPDFItem("wv-title", { parentItemID: parent.id });
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST title first line</p>");
        await note.saveTx();
        const before = new Set(windows());
        await wv._wvOpenItemsInNewReaderWindow([{ itemID: pdf.id, isNote: false }, { itemID: note.id, isNote: true }]);
        w = await wvT.waitFor(() => windows().find((x) => !before.has(x) && x._wvWT && x._wvWT.tabs.length === 2) || null, 25000, 100);
        assert.isOk(w, "fixture: a window of a PDF and a note");
        await wvT.waitFor(() => (tabOf(pdf).reader && tabOf(pdf).reader._internalReader ? true : null), 20000, 100);
        await wvT.sleep(1000);   // fixed-wait: Weavero's later passes over the window
    });

    after(async function () {
        for (const p of PREFS) { if (saved[p] === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} } else Zotero.Prefs.set(p, saved[p]); }
        try { if (w && !w.closed) w.close(); } catch (e) {}
        await wvT.waitFor(() => !w || w.closed, 5000, 100);
        try { wvT.purgeDeadReaders(); } catch (e) {}
        await wvT.erase(note, pdf, parent);
    });

    // Two note editors on one note (the library's item pane and this window's tab) save their own copy back after each
    // change: two changes close together put the older text back, and the title rightly follows (Zotero's own, noteEditor.js
    // notify / editorInstance.js _save; also with Weavero off, 2026-12-23). Only the spec writes this note.
    beforeEach(async function () {
        const editors = () => /** @type {any} */ (Zotero.Notes)._editorInstances.filter((e) => e._item && e._item.id === note.id);
        assert.isOk(await wvT.waitFor(() => (editors().some((e) => e.viewMode === "window") ? true : null), 20000, 100), "fixture: the note's editor in the window");
        for (const e of editors()) e._disableSaving = true;
    });

    it("the tab shown names it; the first document's title, computed again behind another tab, does not", async function () {
        wv._wvWTSwitch(w, tabOf(pdf).id);
        await names("the PDF shown", PDF)();
        wv._wvWTSwitch(w, tabOf(note).id);
        await names("the note shown", NOTE)();
        assert.isTrue(!!tabOf(pdf).native, "fixture: the PDF is the window's first document");
        await tabOf(pdf).reader.updateTitle();   // what Zotero does when the PDF's item changes
        assert.match(title(), NOTE, "still the note's");
        wv._wvWTSwitch(w, tabOf(pdf).id);
        await tabOf(pdf).reader.updateTitle();
        assert.match(title(), PDF, "the PDF shown again, its title computed again");
    });

    // Who asks Zotero to open a document goes on with the reader it gives back (scrolls it, marks a place): for one
    // already open here it was nothing (2026-12-28).
    it("opening its PDF again shows it here and gives its reader, as Zotero's own open does", async function () {
        wv._wvWTSwitch(w, tabOf(note).id);
        const n = windows().length, r = await Zotero.Reader.open(pdf.id);
        assert.strictEqual(windows().length, n, "no window more");
        assert.strictEqual(w._wvWT.activeId, tabOf(pdf).id, "its tab shown");
        assert.isOk(r, "a reader");
        assert.strictEqual(r, tabOf(pdf).reader);
    });

    it("a note whose first line changes: the window and its tab follow", async function () {
        wv._wvWTSwitch(w, tabOf(note).id);
        note.setNote("<p>WV-TEST title second line</p>");
        await note.saveTx();
        await names("the note shown", NOTE2)();
        assert.isOk(await wvT.waitFor(() => (NOTE2.test(String(stripTitle(note))) ? true : null), 8000, 50), "its tab: " + stripTitle(note));
        wv._wvWTSwitch(w, tabOf(pdf).id);
        await names("the PDF shown", PDF)();
        note.setNote("<p>WV-TEST title first line</p>");
        await note.saveTx();
        assert.isOk(await wvT.waitFor(() => (NOTE.test(String(stripTitle(note))) ? true : null), 8000, 50), "its tab, behind the PDF: " + stripTitle(note));
        assert.match(title(), PDF, "the window keeps the PDF's");
        wv._wvWTSwitch(w, tabOf(note).id);
        await names("the note shown again", NOTE)();
    });

    it("the same when the window's own title was read again before the note's save was announced", async function () {
        wv._wvWTSwitch(w, tabOf(note).id);
        note.setNote("<p>WV-TEST title second line</p>");
        wv._wvWTSyncTitle(w);   // what a title computed again at that moment does
        assert.match(title(), NOTE2, "fixture: the window has the new title already");
        assert.match(String(stripTitle(note)), NOTE, "fixture: its tab has the old one");
        await note.saveTx();
        assert.isOk(await wvT.waitFor(() => (NOTE2.test(String(stripTitle(note))) ? true : null), 8000, 50), "its tab: " + stripTitle(note));
    });
});
