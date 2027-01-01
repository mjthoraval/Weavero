/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, wvT */

// noteupd147 (2026-12-26). A paper's note typed in the item pane while Weavero is reloaded, or updated by Zotero: the note stays the
// row selected and keeps the keyboard. Cut from zz-reload-note-open.spec.js (2026-12-27): together they took a minute.
// Runs late (zz-): it reloads Weavero for real.
describe("Weavero — a child note in the item pane while Weavero is reloaded", function () {
    this.timeout(120000);
    let addon, win, paper, child;
    const wv = () => /** @type {any} */ (wvT.plugin());
    const lib = () => win.Zotero_Tabs._tabs.find((t) => /^library/.test(t.type)).id;
    const inPane = (n) => Array.from(win.document.querySelectorAll("item-pane note-editor, #zotero-note-editor")).find((e) => e.item && e.item.id === n.id && e.getClientRects().length) || null;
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
        paper = new Zotero.Item("journalArticle");
        paper.libraryID = Zotero.Libraries.userLibraryID;
        paper.setField("title", "WV-TEST a paper");
        await paper.saveTx();
        child = new Zotero.Item("note");
        child.libraryID = paper.libraryID;
        child.parentItemID = paper.id;
        child.setNote('<div data-schema-version="9"><p>WV-TEST a child note</p></div>');
        await child.saveTx();
    });

    after(async function () {
        await wvT.sleep(1200);   // fixed-wait: a closed editor's save, before its note goes (note-outline.spec.js).
        await wvT.erase(paper);
    });

    // The refresh of the items list at each change of Weavero's columns shows the parent item for a moment (lib/note-pane-keep.ts).
    // On a slow machine the new build asked for its refresh in the middle of the old build's: the parent stayed selected.
    // While something is written to the database (the note's own save, 1 s after the last key), Zotero only queues that refresh:
    // it came when the hold on the pane was over.
    for (const how of ["", "a list slow to refresh", "something being written, as its own save"]) it("a child note typed in the item pane keeps the keyboard, never out of sight" + (how && "; " + how), async function () {
        const slow = how === "a list slow to refresh", writing = how.startsWith("something being written");
        win.Zotero_Tabs.select(lib());
        await win.ZoteroPane.selectItem(child.id);
        const ed = await until(() => (core(inPane(child)) ? inPane(child) : null), "the child note", 30000);
        const pane = ed.closest("item-pane"), frame = ed.querySelector("iframe#editor-view");
        // Zotero puts the focus in its own place a moment after the library tab is chosen (tabs.js refocus): until it stays.
        const patience = wvT.budget(15000);
        for (let still = 0; still < 10 && !patience.over(); still++) {
            if (win.document.activeElement !== frame) { still = 0; core(ed).view.dom.focus(); frame.focus(); }
            await wvT.sleep(50);
        }
        const row = () => win.ZoteroPane.getSelectedItems().map((x) => x.id);
        assert.strictEqual(win.document.activeElement, frame, "fixture: the keyboard in the note");
        assert.deepEqual(row(), [child.id], "fixture: the note is the row selected");
        const seen = [], left = () => { seen.push("the keyboard left"); };
        const eye = new win.MutationObserver(() => { seen.push("the pane showed: " + pane.mode); });
        eye.observe(pane, { attributes: true, attributeFilter: ["view-type"] });
        const iv = win.ZoteroPane.itemsView, real = iv.refresh;
        let calls = 0, under = 0, most = 0;
        // `refresh` is the list's own property (a class field): put back, never deleted.
        // The first refresh has its rows, not yet its selection, until a second one is asked for, or 2.5 s.
        if (slow) iv.refresh = async function (...a) {
            const n = ++calls;
            most = Math.max(most, ++under);
            try { const r = await real.apply(this, a); if (n === 1) await wvT.waitFor(() => (calls > 1 ? true : null), 2500, 20); return r; }
            finally { under--; }
        };
        // A write begun just before the new build asks for its refresh, and over 0.3 s after Zotero has answered (it only queues it).
        const N = /** @type {any} */ (Zotero.Notifier), trigger = N.trigger;
        let queued = 0, given = 0;
        if (writing) N.trigger = async function (event, type, ...a) {
            if (event !== "refresh" || type !== "itemtree" || a[2] === true || !wv()) return trigger.call(this, event, type, ...a);
            let answered = () => {};
            const answer = new Promise((f) => { answered = () => f(null); });
            await new Promise((begun) => { Zotero.DB.executeTransaction(async () => { begun(null); await answer; await wvT.sleep(300); }); });   // fixed-wait: the write lasts.
            const before = given;
            try { return await trigger.call(this, event, type, ...a); }
            finally { if (given === before) queued++; answered(); }
        };
        // Told last, when the lists have done their refresh.
        const last = writing ? N.registerObserver({ notify: (event, type) => { if (event === "refresh" && type === "itemtree") given++; } }, ["itemtree"], "wv-test-last", 200000) : null;
        frame.contentWindow.addEventListener("blur", left);
        try {
            await reload();
            if (writing) await until(() => queued && given > queued, "fixture: the old build's refresh, and the new one's, queued during a write and given after it", 30000);
            if (slow) await until(() => calls > 1 && !under, "both refreshes done", 30000);
            await wvT.sleep(1500);   // fixed-wait: nothing may happen; the list's refresh at Weavero's start ends in it.
            assert.deepEqual(row(), [child.id], "the note is still the row selected");
            assert.deepEqual(seen.filter((x) => x !== "the pane showed: note"), [], "nothing took the note away");
            assert.strictEqual(win.document.activeElement, frame, "the keyboard is in the note");
            if (slow) assert.strictEqual(most, 1, "one refresh of the list at a time");
        }
        finally { N.trigger = trigger; if (last) N.unregisterObserver(last); iv.refresh = real; eye.disconnect(); frame.contentWindow.removeEventListener("blur", left); }
        // Nothing is held back afterwards: another row draws its own item.
        await win.ZoteroPane.selectItem(paper.id);
        await until(() => pane.mode === "item", "the item pane follows the list again");
        assert.notProperty(Object.fromEntries(Object.entries((Object.prototype.hasOwnProperty.call(pane, "_wvWraps") && pane._wvWraps) || {})), "render", "no hold left");
        assert.notProperty(/** @type {any} */ (Zotero).ItemTreeManager._columnManager, "_wvRefreshing", "nor the mark of a refresh");
    });
});
