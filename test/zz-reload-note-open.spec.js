/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, wvT */

// noteupd147 (2026-12-26). Weavero reloaded, or updated by Zotero, right after a key in an open note: the page of the note
// stays, so nothing typed may be missing or twice, the caret, the scroll and Undo stay, and what Weavero adds to the page
// comes back once. The web addresses did not: the links switched off by the instance that ended were painted again at the
// next edit only. Measured with real keys on Zotero 10.0.11 and 11.0 (mjt, 26 Dec); here a short guard of the same.
// Runs late (zz-): it reloads Weavero for real. A child note in the item pane: zz-reload-note-child.spec.js; the note's tab,
// its own window and a split: zz-reload-note-window.spec.js.
describe("Weavero — a note open while Weavero is reloaded", function () {
    this.timeout(120000);
    let addon, win, note, other;
    const wv = () => /** @type {any} */ (wvT.plugin());
    const lib = () => win.Zotero_Tabs._tabs.find((t) => /^library/.test(t.type)).id;
    const inTab = () => { const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id); return t ? win.document.getElementById(t.id).querySelector("note-editor") : null; };
    const inPane = (n = note) => Array.from(win.document.querySelectorAll("item-pane note-editor, #zotero-note-editor")).find((e) => e.item && e.item.id === n.id && e.getClientRects().length) || null;
    const page = (ed) => ed.querySelector("iframe#editor-view").contentWindow;
    // The page of the editor Zotero has now: the item pane shows the page of the one before for a moment, its text the same when it
    // is the same note's, and what goes in there is lost with it (Zotero 10.0.11, 0.14 s on a busy machine; 27 Dec).
    const core = (ed) => { const i = ed && page(ed).wrappedJSObject._currentEditorInstance, own = i && ed._editorInstance; return own && own.instanceID === i.instanceID ? i._editorCore : null; };
    const until = async (f, what, ms = 15000) => { const v = await wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50); assert.isOk(v, what); return v; };
    const count = (ed, sel) => page(ed).document.querySelectorAll(sel).length;
    const text = (ed) => String(core(ed).view.state.doc.textContent);
    const scroller = (ed) => page(ed).document.querySelector(".editor-core");
    /** What Weavero adds to the note: its style, the outline's button and panel, the folds, the addresses made links. */
    const added = (ed) => ({ style: count(ed, "#weavero-note-editor-styles"), button: count(ed, ".wv-nn-outline-toggle"), folds: count(ed, ".wv-fold-toggle"),
        links: count(ed, ".wv-note-linkified"), panels: ed.querySelectorAll(".wv-note-outline").length });
    const ALL = { style: 1, button: 1, folds: 2, links: 1, panels: 1 };
    /** The editors Zotero has for the note, seen or not. */
    const editors = () => /** @type {any} */ (Zotero.Notes)._editorInstances.filter((i) => i._item && i._item.id === note.id).length;
    const isAll = (ed) => JSON.stringify(added(ed)) === JSON.stringify(ALL);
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
        const lines = (a, b) => Array.from({ length: b - a }, (_, i) => "<p>WV-TEST line " + (a + i) + "</p>").join("");
        const make = async (html) => { const n = new Zotero.Item("note"); n.libraryID = Zotero.Libraries.userLibraryID; n.setNote('<div data-schema-version="9">' + html + "</div>"); await n.saveTx(); return n; };
        other = await make("<p>WV-TEST another</p>");
        note = await make("<h2>WV-TEST drops</h2><p>See https://example.org/drops now</p>" + lines(0, 30) + "<h2>WV-TEST films</h2>" + lines(30, 60));
    });

    after(async function () {
        try { const Z = win.Zotero_Tabs; for (const t of Z._tabs.slice()) if (t.data && t.data.itemID === note.id) Z.close(t.id); Z.select(lib()); } catch (e) {}
        try { await win.ZoteroPane.selectItem(other.id); } catch (e) {}
        await wvT.sleep(1200);   // fixed-wait: a closed editor's save, before its note goes (note-outline.spec.js).
        await wvT.erase(note);
        await wvT.erase(other);
    });

    for (const [where, find, open] of /** @type {Array<[string, () => any, () => Promise<unknown>]>} */ ([
        // The new item is the row selected: the item pane has the note too, until another is.
        ["in its tab", () => inTab(), async () => { win.Zotero_Tabs.select(lib()); await win.ZoteroPane.selectItem(other.id); await until(() => !editors(), "fixture: no editor for the note yet"); await win.ZoteroPane.openNote(note.id, { openInWindow: false }); }],
        ["in the item pane", () => inPane(), async () => { win.Zotero_Tabs.select(lib()); await win.ZoteroPane.selectItem(note.id); }],
    ])) {
        it("a note " + where + ": the words just typed, the caret, the scroll, Undo, and Weavero's additions once", async function () {
            const step = wvT.steps(this);
            step("opened");
            await open();
            step("Weavero's additions");
            const ed = await until(() => (core(find()) && isAll(find()) ? find() : null), "the note with Weavero's additions", 30000);
            // One place at a time: Zotero gives a save of one editor to the note's other editors when it reaches the disk, whatever
            // was typed there meanwhile (note-editor's applyExternalChanges), and that editor saves it once more. With a second
            // editor and a slow disk, a word taken back came again (mjt, 26 and 27 Dec, both Zoteros).
            assert.strictEqual(editors(), 1, "fixture: one editor for the note");
            assert.notInclude(text(ed), "WVN", "fixture: the note as it was made");
            const before = text(ed), word = where === "in its tab" ? " WVN one" : " WVN two", pg = page(ed);
            // Typed in the middle of the note, scrolled to.
            wvT.pageEval(pg, "(function () { const v = window._currentEditorInstance._editorCore.view, d = v.state.doc; let at = 0; d.descendants((n, p) => { if (n.isText && /line 40/.test(n.text)) at = p + n.nodeSize; });"
                + " const C = Object.getPrototypeOf(v.state.selection.constructor); v.dispatch(v.state.tr.setSelection(C.fromJSON(v.state.doc, { type: 'text', anchor: at, head: at })).scrollIntoView());"
                + " v.dispatch(v.state.tr.insertText(" + JSON.stringify(word) + ")); window.wvTestStays = true; })()");
            const typed = text(ed), sel = JSON.stringify(core(ed).view.state.selection.toJSON()), top = scroller(ed).scrollTop;
            assert.strictEqual(typed.length, before.length + word.length, "typed");
            const tabs = () => win.Zotero_Tabs._tabs.map((t) => t.id).join() + "/" + win.Zotero_Tabs.selectedID, was = tabs();
            step("reloaded");
            await reload();
            step("the additions again");
            assert.strictEqual(find(), ed, "the same editor");
            assert.isTrue(!!page(ed).wrappedJSObject.wvTestStays, "the same page in it");
            assert.strictEqual(text(ed), typed, "the text");
            assert.strictEqual(JSON.stringify(core(ed).view.state.selection.toJSON()), sel, "the caret");
            assert.approximately(scroller(ed).scrollTop, top, 2, "the scroll");
            assert.strictEqual(tabs(), was, "the tabs");
            await wvT.waitFor(() => (isAll(ed) ? true : null), 8000, 50);
            assert.deepEqual(added(ed), ALL, "Weavero's additions, once each, without an edit");
            step("the words saved");
            await until(() => note.getNote().includes("line 40" + word + "</p>"), "the words are saved", 60000);
            assert.lengthOf(note.getNote().split(word), 2, "and once");
            wvT.pageEval(pg, "document.querySelector('.ProseMirror').dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', keyCode: 90, ctrlKey: " + !Zotero.isMac + ", metaKey: " + !!Zotero.isMac + ", bubbles: true, cancelable: true }))");
            assert.strictEqual(text(ed), before, "Undo takes the words back");
            step("saved without them");
            await until(() => !note.getNote().includes(word), "saved without them", 60000);
            // Again with nothing to save (once is enough): news of a save paints the addresses too, an update of a quiet note had none.
            if (where === "in its tab") {
                step("reloaded, a quiet note");
                await wvT.sleep(1200);   // fixed-wait: that news.
                await reload();
                await wvT.waitFor(() => (isAll(ed) ? true : null), 8000, 50);
                assert.deepEqual(added(ed), ALL, "Weavero's additions, a quiet note");
            }
            step("closed");
            const t = win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === note.id);
            if (t) win.Zotero_Tabs.close(t.id);
            // Its turn at the database: Zotero gives up after 30 s by default, and a busy disk has held it for 39 s (mjt, 27 Dec).
            await Zotero.DB.executeTransaction(async () => {}, /** @type {any} */ ({ waitTimeout: 80000 }));
            await wvT.sleep(1200);   // fixed-wait: the news of the last save.
        });
    }
});
