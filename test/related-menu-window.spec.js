/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// The right-click menu of a Related row opens in the window that was clicked (annotation.ts
// _openRelatedItemContextMenu). It opened in the main window used last: a right-click in a second
// main window or in a reader window could put it in another window, and its entries acted there.

describe("Weavero — a Related row's menu opens in the window clicked", function () {
    this.timeout(120000);
    /** @type {any} */ let wv = null;
    /** @type {any} */ let win = null;
    /** @type {any} */ let w2 = null;
    /** @type {any} */ let A = null, B = null, att = null, ann = null;
    const ID = "wv-related-item-menu";
    const stamp = "WVRMW " + Date.now().toString(36);

    const allWindows = () => { const out = []; const en = Services.wm.getEnumerator(null); while (en.hasMoreElements()) { const w = /** @type {any} */ (en.getNext()); if (w && !w.closed) out.push(w); } return out; };
    const holders = () => allWindows().filter((w) => w.document && w.document.getElementById(ID));
    const relate = async (a, b) => {
        a.addRelatedItem(b); await a.saveTx({ skipSelect: true });
        b.addRelatedItem(a); await b.saveTx({ skipSelect: true });
    };

    /** `w` is the active window and stays it, at the same place, for 300 ms. A menu asked for while a window that has just
     *  opened is still being activated (or moved) by the system is closed by Gecko as it opens, any menu, and its state
     *  stays "closed": red at the first try in 3 of 4 of GitHub's Ubuntu runs on Zotero 10 (Xvfb, 2026-12-25/26), and on
     *  a private X display on 10 and 11 when the focus is moved then. Nobody right-clicks in a window before it is there.
     *  Never fails by itself: where the system keeps the window behind, the menu's own assertion says so. */
    async function inFront(w) {
        const end = Date.now() + 8000;
        let since = Date.now(), at = "";
        while (Date.now() < end && Date.now() - since < 300) {
            const now = w.screenX + "," + w.screenY;
            if (Services.focus.activeWindow !== w) { try { w.focus(); } catch (e) {} since = Date.now(); }
            else if (now !== at) { at = now; since = Date.now(); }
            await wvT.sleep(25);
        }
    }

    /** Right-click `row` while `latest` is the main window used last; the menu shown. macOS opens no menu from a
     *  script (relations-pane.spec.js rowMenu): there it is taken as it is asked to open. */
    async function rightClick(row, w, latest) {
        const ev = new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: w.screenX + 40, screenY: w.screenY + 40 });
        /** @type {any} */ let asked = null;
        const protos = Zotero.isMac ? [...new Set([w, latest])].map((x) => x.XULPopupElement.prototype) : [];
        const origs = protos.map((p) => p.openPopupAtScreen);
        for (const p of protos) p.openPopupAtScreen = function () { asked = this; };
        try { await wv._wvWithMainWindow(latest, () => { row.dispatchEvent(ev); }); }
        finally { protos.forEach((p, i) => { p.openPopupAtScreen = origs[i]; }); }
        const menu = asked || await wvT.waitFor(() => { const h = holders()[0]; return h ? h.document.getElementById(ID) : null; }, 5000, 30);
        assert.isOk(menu, "Weavero's menu");
        assert.deepEqual(holders().map((x) => x === w), [true], "in the window clicked, and in no other");
        assert.equal(menu.parentNode.localName, "popupset", "in a popup set: elsewhere it is drawn as text in the window");
        if (!Zotero.isMac) assert.isOk(await wvT.waitFor(() => menu.state === "open" || null, 5000, 30), "open: " + menu.state);
        for (const mi of menu.querySelectorAll(":scope > menuitem")) assert.isOk(mi.getAttribute("label"), "an entry has its text: " + mi.outerHTML.slice(0, 120));
        return menu;
    }

    /** Presses the menu's Show in Library; the main window whose list it selected the item in. */
    async function showInLibrary(menu, mains) {
        const label = Zotero.getString("general-show-in-library");
        const mi = [...menu.querySelectorAll(":scope > menuitem")].find((x) => x.getAttribute("label") === label);
        assert.isOk(mi, "Show in Library: " + label);
        /** @type {Array<[number, number]>} */ const went = [];
        const own = mains.map((m) => Object.getOwnPropertyDescriptor(m.ZoteroPane, "selectItem"));
        mains.forEach((m, i) => { m.ZoteroPane.selectItem = (id) => { went.push([i, id]); return Promise.resolve(true); }; });
        // An open menu's entry acts once the menu has closed, not on the next line (.claude/rules/tests.md, Menu entries).
        try { mi.doCommand(); await wvT.waitFor(() => went.length || null, 5000, 20); }
        finally { mains.forEach((m, i) => { if (own[i]) Object.defineProperty(m.ZoteroPane, "selectItem", own[i]); else delete m.ZoteroPane.selectItem; }); }
        return went;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_openRelatedItemContextMenu", "openRelationsPopup", "_wvWithMainWindow"]) wvT.method(m);
        win = Zotero.getMainWindow();
        A = await wvT.createItem("book", { title: stamp + " one" });
        B = await wvT.createItem("book", { title: stamp + " two" });
        await relate(A, B);
        att = await wvT.createTestPDFItem("wv-related-menu");
        ann = /** @type {any} */ (new Zotero.Item("annotation"));
        ann.libraryID = att.libraryID;
        ann.parentID = att.id;
        ann.annotationType = "highlight";
        ann.annotationText = "words";
        ann.annotationComment = "";
        ann.annotationColor = "#ffd400";
        ann.annotationPageLabel = "1";
        ann.annotationSortIndex = "00000|000001|00000";
        ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await ann.saveTx();
        await relate(ann, B);
    });

    afterEach(function () {
        for (const w of holders()) { const m = w.document.getElementById(ID); try { m.hidePopup(); } catch (e) {} try { m.remove(); } catch (e) {} }
    });

    after(async function () {
        try { if (w2 && !w2.closed) await wvT.closeMainWindowsBut([win]); } catch (e) {}
        await wvT.erase(ann, att, A, B);
    });

    it("a second main window: its menu is there, and Show in Library acts there", async function () {
        w2 = await wvT.openMainWindow();
        assert.isOk(w2, "the second main window");
        const doc2 = w2.document;
        await w2.ZoteroPane.selectItem(A.id);
        const rows = () => { const r = doc2.querySelector('#zotero-item-pane item-details related-box[data-pane="related"]'); return r && r.item && r.item.id === A.id ? r.querySelectorAll(".body .row") : []; };
        const box = await wvT.waitFor(() => doc2.querySelector('#zotero-item-pane item-details related-box[data-pane="related"] > collapsible-section'), 15000);
        assert.isOk(box, "the second window's Related section");
        box.open = true;
        const row = await wvT.waitFor(() => { const r = rows()[0]; return r && r.dataset.wvCtxWired ? r : null; }, 15000);
        assert.isOk(row, "its row, with Weavero's menu");
        await inFront(w2);
        const menu = await rightClick(row, w2, win);
        assert.deepEqual(await showInLibrary(menu, [win, w2]), [[1, B.id]], "in the second window's list");
        await wvT.closeMainWindowsBut([win]);
        w2 = null;
    });

    // Review of 26 Dec 2026, J1.
    it("a note: Open in New Tab opens a tab, also while Zotero's setting opens notes in windows", async function () {
        const zp = win.ZoteroPane, own = Object.getOwnPropertyDescriptor(zp, "openNote"), pref = "openNoteInNewWindow", had = Zotero.Prefs.get(pref);
        const note = /** @type {any} */ (new Zotero.Item("note")), calls = [];
        note.libraryID = A.libraryID; note.setNote("<p>" + stamp + " note</p>");
        await note.saveTx({ skipSelect: true });
        try {
            Zotero.Prefs.set(pref, true);
            zp.openNote = (id, o) => { calls.push([id, o ? o.openInWindow : "as the setting says"]); return Promise.resolve(null); };
            wv._openRelatedItemContextMenu(note, win.screenX + 40, win.screenY + 40, {});
            const menu = win.document.getElementById(ID);
            assert.isOk(menu, "the menu");
            const mi = await wvT.waitFor(() => [...menu.querySelectorAll("menuitem")].find((x) => /New Tab$/.test(x.getAttribute("label") || "")) || null, 5000, 20);
            assert.isOk(mi, "its Open Note in New Tab");
            mi.doCommand();
            await wvT.waitFor(() => calls.length || null, 5000, 20);
            assert.deepEqual(calls, [[note.id, false]]);
        }
        finally {
            if (own) Object.defineProperty(zp, "openNote", own); else delete zp.openNote;
            if (had === undefined) Zotero.Prefs.clear(pref); else Zotero.Prefs.set(pref, had);
            await wvT.erase(note);
        }
    });

    it("a reader window: the menu is there; Show in Library goes to a main window", async function () {
        const before = allWindows();
        /** @type {any} */ let w = null;
        try {
            await Zotero.Reader.open(att.id, null, /** @type {any} */ ({ openInWindow: true }));
            w = await wvT.waitFor(() => allWindows().find((x) => !before.includes(x) && x.document.readyState === "complete"
                && (x.document.documentElement.getAttribute("windowtype") === "zotero:reader" || (x.ZoteroPane && x.Zotero_Tabs))) || null, 30000);
            assert.isOk(w, "the reader's own window");
            // Zotero 11's is a main window: its panes first (a window is never closed before it has loaded).
            if (w.Zotero_Tabs) assert.isOk(await wvT.waitFor(() => wvT.paneViewsReady(w) || w.Zotero_Tabs.selectedID !== "zotero-pane" || null, 25000), "its tabs");
            const row = await wvT.waitFor(() => {
                if (!w.document.querySelector(".wv-relations-popup .wv-rel-row")) wv.openRelationsPopup(ann, { win: w, anchorScreen: { x: w.screenX + 40, y: w.screenY + 40 } });
                return w.document.querySelector(".wv-relations-popup .wv-rel-row");
            }, 10000);
            assert.isOk(row, "the relations popup's row");
            await inFront(w);
            const menu = await rightClick(row, w, win);
            const mains = w.ZoteroPane ? [win, w] : [win];
            assert.deepEqual(await showInLibrary(menu, mains), [[mains.length - 1, B.id]], "a reader window of Zotero 10 has no library: the main window's list");
        }
        finally {
            for (const x of holders()) { const m = x.document.getElementById(ID); try { m.hidePopup(); } catch (e) {} try { m.remove(); } catch (e) {} }
            if (w && !w.closed) { try { w.close(); } catch (e) {} }
            await wvT.waitFor(() => !w || w.closed || null, 10000);
            wvT.purgeDeadReaders();
        }
        assert.isTrue(w.closed, "the reader window closed");
    });
});
