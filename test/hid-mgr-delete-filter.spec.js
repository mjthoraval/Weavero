/* global describe, it, before, after, assert, Zotero */

// The Collections and Libraries Manager deletes exactly the collections its
// confirmation counts (review r3 of 2026-12-23): with a filter typed, Zotero keeps
// the focused row that stopped matching in the tree, out of sight, and its own
// deleteSelection() trashes the tree's whole selection. Test collections only.

describe("Weavero — the collection manager deletes only what its confirmation names", () => {
    let wv, win;
    const LIB = () => Zotero.Libraries.userLibraryID;
    const made = [];
    const mk = async (name) => { const c = new Zotero.Collection(); c.name = name; await c.saveTx(); made.push(c.id); return c; };
    const gone = (id) => { const c = /** @type {any} */ (Zotero.Collections.get(id)); return !c || !!c.deleted; };
    const idx = (t, c) => t.getRowIndexByID("C" + c.id);

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvHidOpenManager !== "function") wvT.absent("no collection manager");
        win = Zotero.getMainWindow();
    });
    after(async function () {
        this.timeout(90000);   // one write a collection: a disk that stands still made 20 s too short (25 Dec 2026)
        for (const id of made) { const c = Zotero.Collections.get(id); if (c) await c.eraseTx(); }
    });

    const open = async () => {
        const mw = wv._wvHidOpenManager(win);
        assert.isTrue(await wvT.waitFor(() => !mw.closed && !!mw._wvHidMgrReady, 15000), "the manager started");
        await mw._wvHidMgrReady;
        return mw;
    };
    const close = async (mw) => {
        try { if (!mw.closed) mw.close(); } catch (_) {}
        await wvT.waitFor(() => mw.closed && !win._wvHidMgrWin, 5000);
    };
    const rowEl = (mw, i) => mw.document.querySelector(".wv-hid-mgr-left #collection-tree-row-" + i);
    const click = (mw, i, mods) => {
        for (const type of ["mousedown", "mouseup"]) {
            rowEl(mw, i).dispatchEvent(new mw.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, detail: 1 }, mods)));
        }
    };
    const state = (t) => JSON.stringify({
        selected: [...t.selection.selected].map(i => { const r = t.getRow(i); return i + ":" + (r ? r.getName() : "none"); }),
        focused: t.selection.focused, rows: t.rowCount, hidden: t._hiddenFocusedRow ? t._hiddenFocusedRow.getName() : null,
    });
    const filterTo = async (mw, t, text, X, Y) => {
        const s = mw.document.getElementById("wv-hid-mgr-search");
        s.value = text; s.doCommand();
        assert.isTrue(await wvT.waitFor(() => !!t._hiddenFocusedRow && t._hiddenFocusedRow.id === "C" + X.id && idx(t, Y) !== false && !!rowEl(mw, idx(t, Y)), 8000),
            "fixture: the filter hides X, Y stays: " + state(t));
    };

    /** Select X, filter X away, add Y by `gesture`, delete by the Delete key. */
    const run = async (tag, gesture, extra) => {
        const X = await mk("wvdf-" + tag + "-zz-out"), Y = await mk("wvdf-" + tag + "-keep-y"), Y2 = await mk("wvdf-" + tag + "-keep-y2");
        const mw = await open();
        try {
            const L = mw._wvHidMgrTrees.left;
            assert.isTrue(await wvT.waitFor(() => idx(L, X) !== false && idx(L, Y2) !== false, 8000), "fixture: the rows are there");
            click(mw, idx(L, X), {});
            assert.isTrue(await wvT.waitFor(() => L.selection.isSelected(idx(L, X)), 3000), "fixture: X selected");
            await filterTo(mw, L, "wvdf-" + tag + "-keep", X, Y);
            const s0 = state(L);
            await gesture(mw, L, Y, Y2);
            const s1 = state(L);
            const asked = [];
            mw._wvHidMgrConfirm = async (title) => { asked.push(title); if (extra) await extra({ mw, L, X, Y, Y2 }); return true; };
            mw.document.querySelector(".wv-hid-mgr-left .virtualized-table").dispatchEvent(new mw.KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
            await wvT.waitFor(() => gone(Y.id), 6000);
            return { X, Y, Y2, asked, said: "filtered " + s0 + " | added " + s1 + " | asked " + JSON.stringify(asked) + " | gone X " + gone(X.id) + " Y " + gone(Y.id) + " Y2 " + gone(Y2.id) };
        } finally { await close(mw); }
    };
    const ctrl = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };

    it("X selected, a filter hides X, Ctrl+click on Y, Delete: Y goes, X stays", async function () {
        this.timeout(60000);
        const r = await run("ctrl", async (mw, L, Y) => { click(mw, idx(L, Y), ctrl); await wvT.waitFor(() => L.selection.isSelected(idx(L, Y)), 3000); });
        assert.isTrue(gone(r.Y.id), "Y deleted: " + r.said);
        assert.isFalse(gone(r.X.id), "X, out of sight and not counted, stays: " + r.said);
    });

    it("the same at once: Delete pressed right after the Ctrl+click", async function () {
        this.timeout(60000);
        const r = await run("fast", async (mw, L, Y) => { click(mw, idx(L, Y), ctrl); });
        assert.isTrue(gone(r.Y.id), "Y deleted: " + r.said);
        assert.isFalse(gone(r.X.id), "X stays: " + r.said);
    });

    it("the same with a Shift+click on Y: only rows in sight go", async function () {
        this.timeout(60000);
        const r = await run("shift", async (mw, L, Y) => { click(mw, idx(L, Y), { shiftKey: true }); await wvT.waitFor(() => L.selection.isSelected(idx(L, Y)), 3000); });
        assert.isTrue(gone(r.Y.id), "Y deleted: " + r.said);
        assert.isFalse(gone(r.X.id), "X stays: " + r.said);
    });

    it("the selection changes while the confirmation is open (Y hidden from the main window): the row that took its place stays", async function () {
        this.timeout(60000);
        const r = await run("late", async (mw, L, Y) => { click(mw, idx(L, Y), {}); await wvT.waitFor(() => L.selection.isSelected(idx(L, Y)), 3000); },
            async ({ mw, Y }) => { await wv._wvHidHide([Zotero.Collections.get(Y.id)], win); await mw._wvHidMgrRender(); });
        await wv._wvHidShow(win, LIB(), null, []);
        assert.isFalse(gone(r.Y2.id), "Y2, never named, stays: " + r.said);
        assert.isFalse(gone(r.X.id), "X stays: " + r.said);
        assert.isTrue(gone(r.Y.id), "Y, the one named, is deleted: " + r.said);
    });

    // The sync case: a named collection erased while the confirmation is open.
    for (const both of [false, true]) {
        it("a named collection erased while the confirmation is open (a sync): " + (both ? "the other named one goes, nothing else" : "none left, nothing goes"), async function () {
            this.timeout(60000);
            const tag = both ? "sync2" : "sync1";
            const N = [];
            for (const n of ["a", "b", "c", "d"]) N.push(await mk("wvdf-" + tag + "-" + n));
            const [A, B, C, D] = N;
            const mw = await open();
            try {
                const L = mw._wvHidMgrTrees.left;
                assert.isTrue(await wvT.waitFor(() => N.every((c) => idx(L, c) !== false && !!rowEl(mw, idx(L, c))), 8000), "fixture: the rows are there");
                click(mw, idx(L, B), {});
                if (both) click(mw, idx(L, D), ctrl);
                assert.isTrue(await wvT.waitFor(() => L.selection.count === (both ? 2 : 1), 3000), "fixture: selected " + state(L));
                let answered = "";
                mw._wvHidMgrConfirm = async () => {
                    await B.eraseTx();
                    await wvT.waitFor(() => idx(L, B) === false, 5000);
                    // fixed-wait: the tree's own selection settles on the neighbour; no event says so
                    await wvT.sleep(300);
                    answered = state(L);
                    return true;
                };
                mw.document.querySelector(".wv-hid-mgr-left .virtualized-table").dispatchEvent(new mw.KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
                assert.isTrue(await wvT.waitFor(() => !!answered, 10000), "the confirmation was asked");
                if (both) assert.isTrue(await wvT.waitFor(() => gone(D.id), 6000), "D, named, goes: at OK " + answered);
                // fixed-wait: nothing more must happen; a wrong deletion lands within this time
                else await wvT.sleep(1500);
                assert.isFalse(gone(A.id), "A, never named, stays: at OK " + answered);
                assert.isFalse(gone(C.id), "C, never named, stays: at OK " + answered);
                if (!both) assert.isFalse(gone(D.id), "D, never named, stays: at OK " + answered);
            } finally { await close(mw); }
        });
    }

    it("a drag of Y after the Ctrl+click carries Y alone", async function () {
        this.timeout(60000);
        const X = await mk("wvdf-drag-zz-out"), Y = await mk("wvdf-drag-keep-y");
        const mw = await open();
        try {
            const L = mw._wvHidMgrTrees.left;
            assert.isTrue(await wvT.waitFor(() => idx(L, X) !== false && idx(L, Y) !== false, 8000), "fixture: the rows are there");
            click(mw, idx(L, X), {});
            await filterTo(mw, L, "wvdf-drag-keep", X, Y);
            click(mw, idx(L, Y), ctrl);
            const dt = new mw.DataTransfer();
            const src = rowEl(mw, idx(L, Y));
            src.dispatchEvent(new mw.DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
            const got = dt.getData("zotero/collection");
            src.dispatchEvent(new mw.DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));   // as a real drag ends
            assert.equal(got, String(Y.id), "the dragged collections: " + state(L));
        } finally { await close(mw); }
    });
});
