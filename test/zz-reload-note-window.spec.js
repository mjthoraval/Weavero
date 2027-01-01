/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, wvT */

// noteupd147 (2026-12-26). Weavero reloaded, or updated by Zotero, while a note is open in its tab, in a window of its own or
// beside the library: tabs, split, windows and keyboard stay as they were. Cut from zz-reload-note-open.spec.js (2026-12-27):
// together they took a minute. Runs late (zz-): it reloads Weavero for real.
describe("Weavero — a note's tab and window while Weavero is reloaded", function () {
    this.timeout(120000);
    let addon, win, note, other, paper;
    const wv = () => /** @type {any} */ (wvT.plugin());
    const lib = () => win.Zotero_Tabs._tabs.find((t) => /^library/.test(t.type)).id;
    const inTab = () => { const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id); return t ? win.document.getElementById(t.id).querySelector("note-editor") : null; };
    const page = (ed) => ed.querySelector("iframe#editor-view").contentWindow;
    // The editor Zotero has now, not the one before (zz-reload-note-open.spec.js).
    const core = (ed) => { const i = ed && page(ed).wrappedJSObject._currentEditorInstance, own = i && ed._editorInstance; return own && own.instanceID === i.instanceID ? i._editorCore : null; };
    const until = async (f, what, ms = 15000) => { const v = await wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50); assert.isOk(v, what); return v; };
    async function reload() {
        const Z = /** @type {any} */ (Zotero);
        Z._weaveroReady = false;
        await addon.reload();
        assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wv() ? true : null), 90000, 50), "Weavero again");
    }

    before(async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        win = Zotero.getMainWindow();
        const make = async (html) => { const n = new Zotero.Item("note"); n.libraryID = Zotero.Libraries.userLibraryID; n.setNote('<div data-schema-version="9">' + html + "</div>"); await n.saveTx(); return n; };
        other = await make("<p>WV-TEST another</p>");
        note = await make("<p>WV-TEST a note</p>");
        paper = new Zotero.Item("journalArticle");
        paper.libraryID = Zotero.Libraries.userLibraryID;
        paper.setField("title", "WV-TEST a paper");
        await paper.saveTx();
    });

    after(async function () {
        try { const Z = win.Zotero_Tabs; for (const t of Z._tabs.slice()) if (t.data && t.data.itemID === note.id) Z.close(t.id); Z.select(lib()); } catch (e) {}
        try { await win.ZoteroPane.selectItem(other.id); } catch (e) {}
        await wvT.sleep(1200);   // fixed-wait: a closed editor's save, before its note goes (note-outline.spec.js).
        await wvT.erase(note);
        await wvT.erase(paper);
        await wvT.erase(other);
    });

    // Zotero 9 and 10: at every start Weavero put back the tabs of its own list that the main window lacked (tabs.ts
    // _wvRestoreAnchorTabs). At an update or an enable these are the ones the user has closed: the tab came back, selected.
    it("a note's tab closed while Weavero is off, or just after an update, stays closed", async function () {
        const Z = /** @type {any} */ (Zotero), tab = () => win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id);
        await win.ZoteroPane.openNote(note.id, { openInWindow: false });
        await until(() => core(inTab()), "the note in its tab", 30000);
        await addon.disable();
        try {
            await until(() => !Z.Weavero, "fixture: Weavero is off");
            win.Zotero_Tabs.close(tab().id);
        }
        finally {
            Z._weaveroReady = false;
            await addon.enable();
            assert.isOk(await wvT.waitFor(() => (Z._weaveroReady === true && wv() ? true : null), 90000, 50), "Weavero again");
        }
        if (!wvT.nativeWindows()) await until(() => wv()._wvAnchorTabsRestored, "fixture: Weavero has looked at the main window's tabs");
        await wvT.sleep(1000);   // fixed-wait: nothing may happen.
        assert.isNotOk(tab(), "the tab stays closed");
        assert.strictEqual(win.Zotero_Tabs.selectedID, lib(), "and the library is in front");
    });

    // Weavero selects the current tab of every reader and note window again 2 s after its start (index.ts, the zombie readers).
    // Zotero 10: that also gave the window the keyboard, in the middle of what was typed in another.
    it("a note open in its tab and in a window of its own: the window does not take the keyboard", async function () {
        // The defaults, off in the runner: a note's window on Zotero 10 is one of Weavero's, with tabs. It needs a PDF to start from.
        const PREFS = ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader", "weavero.noteOpenInDeckWindow"], saved = {};
        for (const p of PREFS) { saved[p] = Zotero.Prefs.get(p); Zotero.Prefs.set(p, true); }
        const pdf = await wvT.createTestPDFItem("wv-note-window", { parentItemID: paper.id });
        await win.ZoteroPane.openNoteWindow(note.id);
        const eds = (w) => Array.from(w.document.querySelectorAll("note-editor")).filter((e) => e.item && e.item.id === note.id && e.getClientRects().length);
        const its = () => { for (const w of /** @type {any} */ (Services.wm.getEnumerator(null))) if (w !== win && w.document && eds(w).some((e) => core(e))) return w; return null; };
        const w2 = await until(its, "the note in its own window", 30000);
        try {
            if (!wvT.nativeWindows()) await until(() => w2._wvWT && w2._wvWT.activeId, "fixture: the window has Weavero's tabs");
            await wvT.sleep(1500);   // fixed-wait: a new window takes the focus as it settles.
            const ed2 = eds(w2).find((e) => core(e)), asked = [], real = ed2.focus;
            win.focus();
            await win.ZoteroPane.openNote(note.id, { openInWindow: false });
            const ed = await until(() => (core(inTab()) ? inTab() : null), "the note in its tab", 30000);
            const patience = wvT.budget(15000);
            for (let still = 0; still < 10 && !patience.over(); still++) {
                if (Services.focus.activeWindow !== win || win.document.activeElement !== ed.querySelector("iframe#editor-view")) { still = 0; win.focus(); ed.focus(); }
                await wvT.sleep(50);
            }
            assert.strictEqual(Services.focus.activeWindow, win, "fixture: the main window in front");
            ed2.focus = function (...a) { asked.push("focus"); return real.apply(this, a); };
            const raised = () => { asked.push("raised"); };
            w2.addEventListener("activate", raised);
            try {
                await reload();
                await wvT.sleep(3000);   // fixed-wait: nothing may happen; the 2 s after the start are in it.
                assert.deepEqual(asked, [], "nothing gave the note's window the keyboard");
                assert.strictEqual(Services.focus.activeWindow, win, "the main window is in front");
                assert.strictEqual(win.document.activeElement, ed.querySelector("iframe#editor-view"), "the keyboard is in the note");
            }
            finally { delete ed2.focus; w2.removeEventListener("activate", raised); }
        }
        finally {
            w2.close();
            const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id);
            if (t) win.Zotero_Tabs.close(t.id);
            await wvT.sleep(1200);   // fixed-wait: the closed editors.
            for (const p of PREFS) { if (saved[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, saved[p]); }
            try { wvT.purgeDeadReaders(); } catch (e) {}
            await wvT.erase(pdf);
        }
    });

    // Zotero 11 pins its library tab: a split takes the pin off, the end of a build gives it back (the tab goes to the front).
    it("a note beside the library in a split: the split and the tabs' order", async function () {
        const Z = win.Zotero_Tabs, L = Z._tabs.find((t) => t.id === lib()), pinned = () => wvT.lib().wvLibraryTabPinned(L);
        const had = wvT.nativeWindows() ? pinned() : null, tabOf = (n) => Z._tabs.find((t) => t.data && t.data.itemID === n.id);
        const order = () => Z._tabs.map((t) => t.id).join() + "/" + Z.selectedID, sides = () => wv()._wvTabSplits(win).map((s) => s.left + "|" + s.right).join();
        try {
            if (had === false) { wv()._wvSetLibraryTabPinned(win, L.id, true); await until(pinned, "fixture: the library pinned"); }
            await win.ZoteroPane.openNote(other.id, { openInWindow: false });
            await win.ZoteroPane.openNote(note.id, { openInWindow: false });
            await until(() => core(inTab()), "the note in its tab", 30000);
            Z.move(tabOf(note).id, Z._tabs.length);
            assert.isOk(wv()._wvTabSplitCreate(win, L.id, tabOf(note).id, { select: "right" }), "a split");
            await wvT.sleep(800);   // fixed-wait: the strip's own passes; the order after them is the one to keep.
            const was = order(), pair = sides();
            assert.include(pair, tabOf(note).id, "fixture: the note is a side");
            await reload();
            await wvT.sleep(800);   // fixed-wait: the same passes, of the new build.
            assert.strictEqual(sides(), pair, "the split");
            assert.strictEqual(order(), was, "the tabs' order, and the one selected");
        }
        finally {
            for (const s of wv()._wvTabSplits(win).slice()) wv()._wvTabSplitRemove(win, s.id);
            if (tabOf(other)) Z.close(tabOf(other).id);
            if (had !== null && pinned() !== had) wv()._wvSetLibraryTabPinned(win, L.id, had);
        }
    });
});
