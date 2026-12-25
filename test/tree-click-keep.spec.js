/* global describe, it, before, after, afterEach, assert, Zotero, wvT */
// A click in the collections tree whose press and release both fall inside a rebuild of WEAVERO's (the group fold
// and the folders of saved searches, the collections funnel and the hidden collections, the Feeds tab) selects the
// row clicked once the rebuild is over (lib/tree-click-keep.ts). Before, Zotero's list ignored it -- it ignores the
// mouse while the select events are held -- and the rebuild put the row selected before back. A rebuild of
// Zotero's own is left as Zotero has it.
describe("Weavero — a click during Weavero's rebuild of the collections tree is kept", function () {
    this.timeout(90000);
    let wv, win, cv, L;
    /** @type {any[]} */
    const made = [];
    /** @type {any} */
    let A, B, C;
    const P = "WVTCK ";
    const id = (c) => "C" + c.id;
    const focusedID = () => { const r = cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const selectedIDs = () => Array.from(cv.selection.selected).map((i) => { const r = cv.getRow(i); return r && r.id; }).sort();
    const at = (rowID) => cv._rowMap[rowID];
    const rowEl = (i) => cv.domEl.querySelector(".row[id$='-row-" + i + "']");
    const settle = async (pred, what, ms = 10000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 30);
        assert.isOk(ok, what + " (focused " + focusedID() + ", held " + cv.selection.selectEventsSuppressed + ")");
    };
    const coll = async (name, opts) => {
        const c = new Zotero.Collection(/** @type {any} */ ({ name: P + name, libraryID: L }));
        await c.saveTx(opts);
        made.push(c);
        return c;
    };
    /** The press and the release of the left button on the row drawn at `i`, as a hand's. */
    const click = (i, keys = {}) => {
        const el = rowEl(i);
        assert.isOk(el, "the row is drawn: " + i);
        for (const type of ["mousedown", "mouseup"]) el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1, ...keys }));
    };
    const start = async (c) => {
        // From one row that is none of these: Zotero's selectWait leaves a row already in the selection as it is.
        cv.selection.select(at("L" + L));
        await cv.selectByID(id(c), false);
        await settle(() => focusedID() === id(c) && !cv.selection.selectEventsSuppressed, "fixture: " + c.name + " selected");
        for (const x of [A, B, C]) await settle(() => !!rowEl(at(id(x))), "fixture: the row of " + x.name + " is drawn");
    };
    /** `reload` run with `early` at the start of its refresh and `late` once the new rows are in; resolves at its end. */
    const during = async (reload, early, late) => {
        const own = Object.prototype.hasOwnProperty.call(cv, "refresh"), R = cv.refresh;
        let held = null;
        /** @this {any} */
        cv.refresh = async function () {
            held = cv.selection.selectEventsSuppressed;
            if (early) await early();
            const r = await R.apply(this, arguments);
            if (late) await late();
            return r;
        };
        try { await reload(); }
        finally { if (own) cv.refresh = R; else delete cv.refresh; }
        assert.isTrue(held, "fixture: the tree ignored the mouse meanwhile");
        await settle(() => !cv.selection.selectEventsSuppressed, "the select events are live again");
    };
    /** Weavero's three rebuilds. @type {Record<string, () => Promise<void>>} */
    const OURS = {
        "the fold's (saved searches' folders too)": () => wv._wvGfReloadKeep(cv),
        "the funnel's (hidden collections too)": () => wv._wvCfReloadKeep(cv),
        "the Feeds tab's": () => wv._wvFtReload(cv, win, "coll"),
    };
    /** The row is the tree's selection, and the items list shows it. */
    const shows = async (c, what) => {
        await settle(() => focusedID() === id(c), what + ": the tree has " + c.name);
        assert.deepEqual(selectedIDs(), [id(c)], what + ": the row selected");
        await settle(() => { const s = win.ZoteroPane.getSelectedCollection(); return s && s.id === c.id; }, what + ": Zotero has " + c.name);
        await settle(() => { const r = win.ZoteroPane.itemsView.collectionTreeRows; return r.length === 1 && r[0].id === id(c); }, what + ": the items list shows " + c.name);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvGfReloadKeep", "_wvCfReloadKeep", "_wvFtReload", "_wvFtSync"]) wvT.method(m);
        win = Zotero.getMainWindow();
        cv = win.ZoteroPane.collectionsView;
        L = Zotero.Libraries.userLibraryID;
        await cv.selectLibrary(L);
        A = await coll("a"); B = await coll("b"); C = await coll("c");
        for (const c of [A, B, C]) await settle(() => at(id(c)) !== undefined, "fixture: " + c.name + " is in the tree");
    });
    after(async function () {
        try { await wv._wvFtSync(win); } catch (e) {}
        for (const c of made.reverse()) { try { await c.eraseTx(); } catch (e) {} }
        try { await cv.selectLibrary(L); } catch (e) {}
    });
    afterEach(function () { if (cv.selection.selectEventsSuppressed) cv.selection.selectEventsSuppressed = false; });

    for (const [name, reload] of Object.entries(OURS)) {
        it(name + " rebuild: a click at its start, and one on the new rows", async function () {
            await start(A);
            await during(reload, () => click(at(id(C))), null);
            await shows(C, "clicked at the start");
            await start(A);
            await during(reload, null, async () => { cv.tree.invalidate(); click(at(id(B))); });
            await shows(B, "clicked on the new rows");
            // Two clicks: the last one counts.
            await start(A);
            await during(reload, () => click(at(id(B))), async () => { cv.tree.invalidate(); click(at(id(C))); });
            await shows(C, "two clicks");
        });
    }

    it("the rows move during the rebuild: the row clicked is the one selected, not the one at its place", async function () {
        await start(A);
        const was = at(id(C));
        let up = null;
        await during(() => wv._wvGfReloadKeep(cv), async () => {
            click(was);
            // Above the others, and nobody told: only the refresh brings it.
            up = await coll("0 above", { skipNotifier: true });
        }, null);
        await settle(() => at(id(up)) !== undefined, "fixture: the new row came with the rebuild");
        assert.strictEqual(at(id(C)), was + 1, "fixture: the row clicked moved down by one");
        await shows(C, "the row that moved");
    });

    it("the row clicked left with the rebuild: the rebuild's own choice stays", async function () {
        const X = await coll("x");
        await settle(() => at(id(X)) !== undefined, "fixture: the row is in the tree");
        await start(A);
        await settle(() => !!rowEl(at(id(X))), "fixture: the row is drawn");
        await during(() => wv._wvGfReloadKeep(cv), async () => { click(at(id(X))); await X.eraseTx(/** @type {any} */ ({ skipNotifier: true })); }, null);
        made.splice(made.indexOf(X), 1);
        assert.isUndefined(at(id(X)), "fixture: the row left");
        await shows(A, "the row selected before");
    });

    it("overlapping rebuilds: kept to the end of the last one", async function () {
        await start(A);
        // The second one's refresh comes through the same hook, before its promise is here: a flag, not the promise.
        let begun = false, second = null;
        await during(() => wv._wvGfReloadKeep(cv), async () => {
            if (begun) return;
            begun = true;
            click(at(id(C)));
            second = wv._wvCfReloadKeep(cv);
        }, null);
        assert.isOk(second, "fixture: the second rebuild started");
        await second;
        await settle(() => !cv.selection.selectEventsSuppressed, "the select events are live again");
        await shows(C, "clicked under two rebuilds");
    });

    it("Ctrl+click adds the row where the tree takes several, and does nothing where it takes one", async function () {
        await start(A);
        await during(() => wv._wvGfReloadKeep(cv), () => click(at(id(C)), { ctrlKey: true }), null);
        const several = !!cv.props.multiSelect;
        assert.deepEqual(selectedIDs(), several ? [id(A), id(C)].sort() : [id(A)], "several rows: " + several);
    });

    it("no click, no change; a click after the rebuild is Zotero's; nothing listens any more", async function () {
        await start(A);
        await during(() => wv._wvGfReloadKeep(cv), null, null);
        await shows(A, "no click");
        click(at(id(B)));
        await shows(B, "a click after it");
        const keys = Object.keys(cv.domEl._wvListen || {}).filter((k) => k.startsWith("treeclick:"));
        assert.deepEqual(keys, [], "the listeners are gone");
    });

    it("a rebuild of Zotero's own stays as Zotero has it", async function () {
        await start(A);
        cv.selection.selectEventsSuppressed = true;
        await cv.refresh();
        cv.tree.invalidate();
        click(at(id(C)));
        await cv.selectByID(id(A), false);
        cv.selection.selectEventsSuppressed = false;
        await shows(A, "Zotero's rebuild");
    });
});
