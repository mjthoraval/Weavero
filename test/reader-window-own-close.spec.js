/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// A window closed the way the user closes it (the title bar's close button, Ctrl+W) runs Zotero's
// reader.close(), and that reader's _onClose takes it off Zotero.Reader._readers at indexOf(reader).
// "Open Note in New Window" (Zotero 9/10) closes the document the window was opened on, so its reader has
// left the list already: indexOf gave -1 and the LAST reader went instead, an open PDF's -- its tab stayed,
// Zotero no longer knew it. Zotero 11 opens such windows as main windows; the same must hold there.

describe("Weavero — closing a window the user's way forgets no other document's reader", function () {
    this.timeout(90000);
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.noteOpenInDeckWindow"];
    const saved = {};
    let win, parent, anchor, note, pdf, tab, reader;
    const windows = () => { const out = []; for (const t of ["zotero:reader", "zotero:note", "navigator:browser"]) { const en = Services.wm.getEnumerator(t); while (en.hasMoreElements()) out.push(en.getNext()); } return out.filter((w) => !w.closed); };
    let mine = new Set();

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        for (const p of PREFS) { saved[p] = Zotero.Prefs.get(p); Zotero.Prefs.set(p, true); }
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST own close" });
        anchor = await wvT.createTestPDFItem("wv-own-close-anchor", { parentItemID: parent.id });
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.parentID = parent.id;
        note.setNote("<p>WV-TEST own close note</p>");
        await note.saveTx();
        pdf = await wvT.createTestPDFItem("wv-own-close-open");
        mine = new Set(windows());
        await Zotero.Reader.open(pdf.id, null, { openInWindow: false });
        tab = await wvT.waitFor(() => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === pdf.id) || null, 20000, 100);
        assert.isOk(tab, "fixture: the PDF's tab");
        reader = await wvT.waitFor(() => { const r = Zotero.Reader.getByTabID(tab.id); return (r && r._internalReader) ? r : null; }, 20000, 100);
        assert.isOk(reader, "fixture: its reader");
    });

    afterEach(async function () {
        for (const w of windows().filter((x) => !mine.has(x))) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => windows().every((x) => mine.has(x)), 10000, 100);
        // A red case took the PDF's reader off the list: back, for the next case and for the tab's close.
        const rs = Zotero.Reader._readers;
        if (reader && !rs.includes(reader)) rs.push(reader);
    });

    after(async function () {
        for (const p of PREFS) { if (saved[p] === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} } else Zotero.Prefs.set(p, saved[p]); }
        try { if (tab) win.Zotero_Tabs.close(tab.id); } catch (e) {}
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        try { wvT.purgeDeadReaders(); } catch (e) {}
        await wvT.erase(note, anchor, parent, pdf);
    });

    /** The window `open` makes, with `item` in it and nothing else, settled. */
    async function opened(item, open) {
        const before = new Set(windows());
        await open();
        const holds = (w) => {
            const list = w._wvWT ? w._wvWT.tabs.map((t) => t.itemID)
                : w.Zotero_Tabs ? w.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID).map((t) => t.data.itemID) : [];
            return list.length === 1 && list[0] === item.id;
        };
        const w = await wvT.waitFor(() => windows().find((x) => !before.has(x) && x.document.readyState === "complete" && holds(x)) || null, 25000, 100);
        assert.isOk(w, "fixture: the window, with one document");
        await wvT.sleep(800);   // fixed-wait: Weavero's later passes over the window
        return w;
    }
    // The title bar's close button: Gecko sends the window a cancelable "close" event, whose handler is the
    // window's own onclose, and closes the window unless it was cancelled.
    const closeButton = (w) => {
        const e = new w.Event("close", { bubbles: false, cancelable: true });
        if (w.dispatchEvent(e) && !w.closed) w.close();
    };
    const ctrlW = (w) => w.document.getElementById("cmd_close").doCommand();
    async function closedBy(w, way, what) {
        assert.isTrue(Zotero.Reader._readers.includes(reader), what + ", fixture: Zotero knows the open PDF");
        way(w);
        assert.isOk(await wvT.waitFor(() => (w.closed ? true : null), 10000, 50), what + ": the window closed");
        await wvT.sleep(300);   // fixed-wait: the window's unload
        assert.isOk(win.Zotero_Tabs._tabs.find((t) => t.id === tab.id), what + ": the PDF's tab is there");
        assert.isTrue(Zotero.Reader._readers.includes(reader), what + ": Zotero still knows the open PDF");
        assert.strictEqual(Zotero.Reader.getByTabID(tab.id), reader, what + ": and finds it by its tab");
        assert.isFalse(Zotero.Reader._readers.some((r) => { try { return r._window === w; } catch (e) { return true; } }), what + ": nothing left of the closed window");
    }
    const openNote = () => win.ZoteroPane.openNote(note.id, { openInWindow: true });
    const openPDF = () => Zotero.Reader.open(anchor.id, null, { openInWindow: true, allowDuplicate: true });

    it("a note opened in a new window, closed with the title bar's button", async function () {
        await closedBy(await opened(note, openNote), closeButton, "a note's window");
    });

    it("a PDF opened in a new window, closed with the title bar's button", async function () {
        await closedBy(await opened(anchor, openPDF), closeButton, "a PDF's window");
    });

    it("the Close command (Ctrl+W): the same for both", async function () {
        // Zotero 11's windows are main windows: Close there closes the tab, not the window.
        const way = wvT.nativeWindows() ? closeButton : ctrlW;
        await closedBy(await opened(note, openNote), way, "a note's window");
        await closedBy(await opened(anchor, openPDF), way, "a PDF's window");
    });
});
