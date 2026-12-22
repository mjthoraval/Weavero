/* global describe, it, before, after, assert, Zotero, Services, wvT */

// A reader window without the tab strip ("Hide Title Bar" off for reader windows, Zotero 9/10) has a
// Move to Tab button in its toolbar. After a reload or an update of Weavero with the window open, the
// button went on calling the instance that had built it: the next one now puts its own in its place.
// Zotero 11 has no reader windows (wvT.NATIVE_RETIRED).

describe("Weavero — a reader window's Move to Tab button follows a reload", function () {
    this.timeout(90000);
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader"];
    let wv, win, pdf, w = null;
    const saved = {};
    const windows = () => { const out = []; const en = Services.wm.getEnumerator("zotero:reader"); while (en.hasMoreElements()) out.push(en.getNext()); return out; };
    const tabOf = () => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === pdf.id) || null;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvSyncReaderMoveButton");
        win = Zotero.getMainWindow();
        for (const p of PREFS) saved[p] = Zotero.Prefs.get(p);
        Zotero.Prefs.set("weavero.enableTabsAndWindows", true);
        Zotero.Prefs.set("weavero.compactTitleBar", true);
        Zotero.Prefs.set("weavero.compactTitleBarReader", false);
        pdf = await wvT.createTestPDFItem("wv-move-button");
    });

    after(async function () {
        for (const p of PREFS) { if (saved[p] === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} } else Zotero.Prefs.set(p, saved[p]); }
        try { if (w && !w.closed) w.close(); } catch (e) {}
        await wvT.waitFor(() => !w || w.closed, 5000, 100);
        for (let t = tabOf(), i = 0; t && i < 5; t = tabOf(), i++) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} }
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        try { wvT.purgeDeadReaders(); } catch (e) {}
        await wvT.erase(pdf);
    });

    it("the running instance's button takes the place of the previous one's, and moves the document to a tab", async function () {
        const before = new Set(windows());
        await Zotero.Reader.open(pdf.id, null, { openInWindow: true, allowDuplicate: true });
        w = await wvT.waitFor(() => windows().find((x) => !before.has(x)) || null, 20000, 100);
        assert.isOk(w, "fixture: the reader window");
        const r = await wvT.waitFor(() => (Zotero.Reader._readers || []).find((x) => x._window === w && x._internalReader) || null, 20000, 100);
        assert.isOk(r, "fixture: its reader");
        const buttons = () => r._iframeWindow.document.querySelectorAll(".wv-reader-to-tab");
        assert.isOk(await wvT.waitFor(() => buttons().length || null, 15000, 100), "fixture: the button");
        // As a previous instance leaves it: no listener of this one's, one of its own.
        const old = buttons()[0];
        let previous = 0;
        wvT.lib().wvUnlisten(old, "readerToTab:click");
        old.addEventListener("click", () => { previous++; });
        wv._wvSyncReaderMoveButton(r);   // what a new instance's init does (window-wiring.ts move-to-tab-button)
        assert.lengthOf(buttons(), 1);
        /** @type {any} */ (buttons()[0]).click();
        assert.strictEqual(previous, 0, "the previous instance is not called");
        assert.isOk(await wvT.waitFor(tabOf, 15000, 100), "the document is a tab of the main window");
    });
});
