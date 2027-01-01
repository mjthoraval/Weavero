/* global describe, it, before, assert, Zotero, wvT */
// The small icons of List all Tabs -- the arrow beside the funnel, the clear mark of the search field, the pin of a pinned tab, the
// anchor of the anchor window -- are picture files in the colour of the words around them, in the main window and in a reader
// window's list. No inline <svg> in either menu (src/lib/menu-pic.ts).
describe("Weavero — the small icons of List all Tabs are pictures", function () {
    this.timeout(60000);
    let wv, win, doc, panel;

    /** What `box` holds: its one picture, loaded, `px` wide and high on screen, that no press reaches. */
    const pic = async (w, box, px, what) => {
        assert.isOk(box, what + ": what holds it");
        const img = box.localName === "img" ? box : box.querySelector("img");
        assert.isOk(img, what + ": a picture");
        assert.isOk(await wvT.waitFor(() => (img.complete && img.naturalWidth ? true : null), 5000, 50), what + ": it loaded");
        const r = img.getBoundingClientRect(), cs = w.getComputedStyle(img);
        assert.deepEqual([r.width, r.height, cs.pointerEvents, img.alt], [px, px, "none", ""], what);
        assert.equal(cs.fill, w.getComputedStyle(img.parentElement).color, what + ": in the colour of what holds it");
    };
    const opened = (p) => wvT.waitFor(() => (p.state === "open" ? true : null), 5000, 50);
    const type = (w, field, text) => { field.value = text; field.dispatchEvent(new w.Event("input", { bubbles: true })); };

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_decoratePinIconOnTabsMenuRow", "_wvTabsMenuWindowHeader", "_tabPinKey"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
    });

    it("the main window: the arrow, the clear mark, a pin and an anchor", async function () {
        const note = new Zotero.Item("note"), pins = win._wvPinnedTabIDs, here = [];
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>WV-TEST small icons</p>");
        await note.saveTx();
        const tab = win.Zotero_Tabs.add({ type: "note-unloaded", title: "WV-TEST small icons", data: { itemID: note.id }, select: false }).id;
        try {
            panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
            assert.isOk(await opened(panel), "fixture: the menu open");
            const list = panel.querySelector("#zotero-tabs-menu-list");
            await pic(win, panel.querySelector(".wv-tabs-menu-filetype-chev"), 8, "the arrow");
            // A row and a header of our own in the list, made by the code that makes the real ones.
            const row = doc.createElement("div");
            row.className = "row";
            row.dataset.tabId = tab;
            // Pinned by the plugin's own question: a Set made here is not one of its world.
            win._wvPinnedTabIDs = null;
            wv._pinnedTabsHas = (_lib, key) => key === note.key;
            list.appendChild(row); here.push(row);
            wv._decoratePinIconOnTabsMenuRow(row);
            await pic(win, row.querySelector(".wv-tabs-menu-pin-icon"), 12, "the pin");
            const head = wv._wvTabsMenuWindowHeader(doc, "WV-TEST window", 1, "", "anchor");
            list.appendChild(head); here.push(head);
            const mark = head.querySelector(".wv-anchor-mark");
            assert.isOk(mark, "the anchor is there");
            assert.isOk(await wvT.waitFor(() => (mark.complete && mark.naturalWidth ? true : null), 5000, 50), "the anchor: it loaded");
            const r = mark.getBoundingClientRect(), cs = win.getComputedStyle(mark);
            assert.deepEqual([r.width, r.height, cs.fill], [15, 15, cs.color], "the anchor, in its own colour");
            assert.lengthOf(panel.querySelectorAll("svg"), 0, "no inline svg in the menu");
            type(win, panel.querySelector("#zotero-tabs-menu-filter"), "wvsmallicons");
            await pic(win, panel.querySelector("#wv-tabs-menu-clear-btn"), 14, "the clear mark");
            assert.lengthOf(panel.querySelectorAll("svg"), 0, "no inline svg in the menu with text in its field");
            assert.equal(panel.state, "open", "the menu stays open");
        }
        finally {
            delete wv._pinnedTabsHas;
            win._wvPinnedTabIDs = pins;
            for (const x of here) x.remove();
            try { panel.hidePopup(); } catch (e) {}
            await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
            try { win.Zotero_Tabs.close(tab); } catch (e) {}
            await wvT.erase(note);
        }
    });

    it("a reader window's list: the arrow and the clear mark", async function () {
        const parent = await wvT.createItem("journalArticle", { title: "WV-TEST small icons parent" });
        const pdf = await wvT.createTestPDFItem("wv-small-icons", { parentItemID: parent.id });
        const prefs0 = {};
        for (const k of ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader"]) {
            prefs0[k] = Zotero.Prefs.get(k);
            Zotero.Prefs.set(k, true);
        }
        let rw = null;
        try {
            const reader = /** @type {any} */ (await Zotero.Reader.open(pdf.id, null, { openInWindow: true }));
            rw = reader && reader._window;
            assert.isOk(rw, "fixture: a reader window");
            await reader._initPromise;
            const b = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tablist-btn"), 15000, 100);
            assert.isOk(b, "fixture: its List all Tabs button");
            b.click();
            const p = rw.document.getElementById("wv-window-tablist-panel");
            assert.isOk(p && await opened(p), "fixture: its list open");
            await pic(rw, p.querySelector(".wv-wtl-filetype-chev"), 8, "the arrow");
            type(rw, p.querySelector("#wv-wtl-filter"), "wvsmallicons");
            await pic(rw, p.querySelector("#wv-wtl-clear-btn"), 14, "the clear mark");
            assert.lengthOf(p.querySelectorAll("svg"), 0, "no inline svg in the list");
            assert.equal(p.state, "open", "the list stays open");
        }
        finally {
            for (const k of Object.keys(prefs0)) { if (prefs0[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, prefs0[k]); }
            try { if (rw) rw.close(); } catch (e) {}
            wvT.purgeDeadReaders();
            await wvT.erase(pdf, parent);
        }
    });
});
