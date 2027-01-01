/* global describe, it, before, after, assert, Zotero, ChromeUtils, Services, wvT */

// Weavero switched off, or updated, with an items list open: a click, Shift+arrow and Ctrl+A still select there and fill the item
// pane, in each window, with nothing drawing the list again in between. The list holds the selection handler it was last drawn
// with (itemTree.jsx, `render`): Weavero's handler must not be the one held, which a Zotero that ends a switched-off plugin's code
// (zotero#6080) would call dead. Runs last (zzz-): it disables and re-enables the plugin.
describe("Weavero — selecting in the items list after a disable, and after an update", function () {
    this.timeout(240000);
    let A, B, coll, addon, unsort; const made = [], errors = [];
    const L = () => Zotero.Libraries.userLibraryID;
    const heard = { observe(m) { const s = String((m && m.message) || m); if (/dead object|weavero/i.test(s) && (!m.QueryInterface || /error/i.test(s))) errors.push(s.slice(0, 300)); } };
    const selected = (w) => w.ZoteroPane.getSelectedItems().map((x) => x.id);
    const rowOf = (w, id) => {
        const iv = w.ZoteroPane.itemsView, i = (iv.rowProvider || iv)._rowMap[id];
        return w.document.getElementById(iv.tree.props.id + "-row-" + i);
    };
    const wire = (w) => { const wv = wvT.plugin(); wv._wvWithFilterWin(w, () => {
        wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { hasAbstract: true })], activeGroupIndex: 0 };
        wv._renderFilterBar(); wv._applyItemsListFilter({ cascade: true });
    }); };
    const paneOf = (w) => { const p = w.ZoteroPane.itemPane, d = w.document.querySelector("item-details"); return { mode: p && p.mode, item: d && d.item && d.item.id }; };
    // An arrow key selects at the window's next frame (virtualized-table.js, oncePerAnimationFrame), and a window another one covers
    // whole draws next to none. Where nothing manages the windows (GitHub's Ubuntu, Xvfb), a focus() does not bring it in front.
    async function uncover(w) {
        const other = w === A ? B : A;
        if (!w.document.hidden || !other || other.closed) return;
        other.moveTo(w.screenX + 80, w.screenY + 80);
        await wvT.waitFor(() => !w.document.hidden || null, 3000, 50);
    }
    async function selects(w, what) {
        w.focus(); await uncover(w);
        const ids = made.map((x) => x.id), tree = w.document.getElementById(w.ZoteroPane.itemsView.tree.props.id);
        const press = (id) => { const r = rowOf(w, id); assert.isOk(r, "fixture: the paper's row is drawn"); const b = r.getBoundingClientRect();
            for (const t of ["mousedown", "mouseup", "click"]) r.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, clientX: b.left + 40, clientY: b.top + 5, view: w })); };
        const key = (k, more) => tree.dispatchEvent(new w.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
        for (const id of [ids[1], ids[0]]) {
            press(id);
            await wvT.waitFor(() => (paneOf(w).item === id && paneOf(w).mode === "item") || null, 4000, 30);
            assert.deepEqual([selected(w), paneOf(w)], [[id], { mode: "item", item: id }], what + ": a click");
        }
        key("ArrowDown", { shiftKey: true });
        await wvT.waitFor(() => paneOf(w).mode !== "item" || null, 4000, 30);
        assert.deepEqual([selected(w).length, paneOf(w).mode !== "item"], [2, true], what + ": Shift+arrow, the pane of several papers" + (w.document.hidden ? " (the window is covered, and draws no frames)" : ""));
        press(ids[2]);
        await wvT.waitFor(() => paneOf(w).item === ids[2] || null, 4000, 30);
        key("a", Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
        await wvT.waitFor(() => paneOf(w).mode !== "item" || null, 4000, 30);
        assert.deepEqual([selected(w).length, paneOf(w).mode !== "item"], [3, true], what + ": all of them");
    }

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        A = wvT.win();
        coll = new Zotero.Collection(); coll.name = "WV disable selection"; coll.libraryID = L(); await coll.saveTx();
        for (const t of ["wv one", "wv three", "wv two"]) {
            const it = new Zotero.Item("book"); it.libraryID = L(); it.setField("title", t); it.setField("abstractNote", "x");
            it.addToCollection(coll.id); await it.saveTx({ skipSelect: true }); made.push(it);
        }
        B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second window");
        assert.isOk(await wvT.waitFor(() => (B.ZoteroPane.itemsView && B.ZoteroPane.collectionsView && B._wvFilterTreeObserver) || null, 20000), "fixture: its filter is wired");
        for (const w of [A, B]) { await w.ZoteroPane.collectionsView.selectCollection(coll.id); await w.ZoteroPane.itemsView.waitForLoad();
            // By title, whatever a spec before left: Z to A, the first paper is the last row, with none under it for Shift+arrow (GitHub's Mac, 28 Dec 2026).
            const back = await wvT.pinTitleSort(w.ZoteroPane.itemsView); if (w === A) unsort = back;
            wire(w);
        }
        await wvT.sleep(3400);   // fixed-wait: every pass of the ladder is over
        for (const w of [A, B]) assert.isOk(w.ZoteroPane.itemsView._wvSelChangeWired, "fixture: Weavero hears the selection");
        Services.console.registerListener(heard);
    });
    after(async function () {
        try { Services.console.unregisterListener(heard); } catch (e) { /* ignored: not registered */ }
        if (addon && !addon.isActive) { /** @type {any} */ (Zotero)._weaveroReady = false; await addon.enable(); await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 100); }
        if (B && !B.closed) { B._wvSavedParkClose = true; B.close(); }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
        if (unsort) await unsort();
        await A.ZoteroPane.collectionsView.selectLibrary(L());
        for (const x of made) await x.eraseTx();
        if (coll) await coll.eraseTx();
    });

    it("updated in place", async function () {
        const old = wvT.plugin();
        /** @type {any} */ (Zotero)._weaveroReady = false;
        await addon.reload();
        assert.isOk(await wvT.waitFor(() => (/** @type {any} */ (Zotero)._weaveroReady === true && wvT.plugin() !== old ? true : null), 60000, 50), "the new instance ready");
        await wvT.sleep(12000);   // fixed-wait: a Zotero that ends the old code does it 10 s after, with no event
        errors.length = 0;
        await selects(A, "the first window"); await selects(B, "the second window");
        assert.deepEqual(errors, [], "nothing in the console");
    });

    it("switched off", async function () {
        for (const w of [A, B]) wire(w);
        await wvT.sleep(3400);   // fixed-wait: every pass of the ladder is over
        for (const w of [A, B]) assert.isOk(w.ZoteroPane.itemsView._wvSelChangeWired, "fixture: Weavero hears the selection");
        await addon.disable();
        await wvT.waitFor(() => !(/** @type {any} */ (Zotero).Weavero), 10000, 100);
        await wvT.sleep(12000);   // fixed-wait: a Zotero that ends the plugin's code does it 10 s after, with no event
        // Zotero 10 has no second main window of its own: Weavero's goes with it.
        assert.strictEqual(B.closed, !wvT.nativeWindows(), "fixture: the second window");
        errors.length = 0;
        // Weavero's handler asks for the plugin first: who still asks, is still there.
        const asked = []; let w0 = "";
        /** @type {any} */ (Zotero).Weavero = { get plugin() { asked.push(w0 + (/_handleSelectionChange|filter/i.test(String(new Error().stack)) ? ", the list" : "")); return null; } };
        try { for (const [w, what] of [[A, "the first window"], ...(B.closed ? [] : [[B, "the second window"]])]) { w0 = String(what); await selects(w, what); } }
        finally { delete (/** @type {any} */ (Zotero).Weavero); }
        assert.deepEqual(errors, [], "nothing in the console");
        assert.deepEqual([...new Set(asked)], [], "nothing of Weavero's hears the selection");
    });
});
