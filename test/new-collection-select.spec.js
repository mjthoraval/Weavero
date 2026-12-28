/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A new collection is selected in ONE main window. Zotero 11 picks the window used last, whether it has the focus or not
// (collectionTree.jsx notify, c5b271dd05); Weavero's guard for the older Zoteros picks the one with the focus. With both on,
// a collection made while another program was in front was selected nowhere (2026-12-26).
describe("Weavero — a new collection is selected in the window used last", function () {
    this.timeout(90000);
    const Z = /** @type {any} */ (Zotero);
    const LIB = "L" + Zotero.Libraries.userLibraryID;
    let win, w2, coll, was;

    const cv = (w) => w.ZoteroPane.collectionsView;
    const row = (w) => { const r = cv(w).getRow(cv(w).selection.focused); return r ? r.id : null; };
    /** What `document.hasFocus()` answers in `w`: the runner's window may or may not have the focus. */
    const focus = (w, on) => Object.defineProperty(w.document, "hasFocus", { value: () => on, configurable: true });
    const make = async () => {
        coll = new Zotero.Collection();
        coll.name = "WV new collection select";
        coll.libraryID = Zotero.Libraries.userLibraryID;
        await coll.saveTx();
    };

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        was = row(win);
    });
    afterEach(async () => {
        for (const w of [win, w2]) { try { if (w && !w.closed) delete w.document.hasFocus; } catch (e) {} }
        if (coll) { await coll.eraseTx(); coll = null; }
        if (w2) { await wvT.closeMainWindowsBut([win]); w2 = null; }
    });
    after(async () => { try { if (was) await cv(win).selectByID(was); } catch (e) {} });

    it("no window has the focus: Zotero 11 selects it all the same, an older Zotero is left as it was", async () => {
        await cv(win).selectByID(LIB);
        focus(win, false);
        await make();
        const id = "C" + coll.id;
        if (wvT.nativeWindows()) assert.ok(await wvT.waitFor(() => row(win) === id, 5000), "the new collection is selected, not " + row(win));
        else {
            await wvT.sleep(600);   // fixed-wait: a selection that must NOT come has no state to wait for
            assert.strictEqual(row(win), LIB, "Weavero's guard: a window without the focus keeps its row");
        }
    });

    it("the window has the focus: it is selected", async () => {
        await cv(win).selectByID(LIB);
        focus(win, true);
        await make();
        assert.ok(await wvT.waitFor(() => row(win) === "C" + coll.id, 5000), "selected, not " + row(win));
    });

    it("two windows, neither with the focus: the one used last alone (Zotero 11)", async function () {
        if (!wvT.nativeWindows()) this.skip();
        w2 = await wvT.openMainWindow();
        assert.isOk(w2, "a second window");
        for (const w of [win, w2]) { await cv(w).selectByID(LIB); focus(w, false); }
        const last = Z.getActiveZoteroPane().document.defaultView, other = last === win ? w2 : win;
        await make();
        assert.ok(await wvT.waitFor(() => row(last) === "C" + coll.id, 5000), "the window used last, not " + row(last));
        assert.strictEqual(row(other), LIB, "the other window keeps its row");
    });
});
