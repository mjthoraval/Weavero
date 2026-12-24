/* global describe, it, before, after, assert, Zotero */
// A row the user picks while Zotero refreshes the items list for a change of the plugin columns stays
// picked (lib/select-keep.ts). During the refresh Zotero ignores clicks and arrow keys, and puts back the
// selection it noted at its start: on Weavero's start a click was lost in 15 of 15 restarts (2026-12-22,
// Zotero 11.0). The start itself is checked by real restarts (docs/restart-testing.md).
describe("Weavero — a row picked while the items list refreshes stays picked", function () {
    this.timeout(60000);
    let win, doc, ZP, lib, items = [], n = 0;
    const iv = () => ZP.itemsView;
    const M = () => /** @type {any} */ (Zotero).ItemTreeManager;
    const picked = () => iv().getSelectedItems(true);
    const rowOf = (item) => iv().getRowIndexByID(item.id);
    const col = () => ({ dataKey: "wvKeepTest" + (++n), label: "wv keep test " + n, pluginID: "weavero@mjthoraval", dataProvider: () => "" });

    before(async function () {
        lib = Zotero.Weavero && Zotero.Weavero.lib;
        if (!lib || typeof lib.wvPluginApiBatch !== "function") wvT.absent("wvPluginApiBatch");
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        for (let i = 0; i < 4; i++) {
            const it = new Zotero.Item("book");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", "WV-KEEP " + i);
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
        await wvT.waitFor(() => items.every((it) => rowOf(it) !== false && rowOf(it) !== undefined), 15000);
    });
    after(async function () { for (const it of items) await wvT.erase(it); });

    /** One column registered and, while the list ignores the user (its refresh runs), `act`; resolves when all is quiet. */
    async function during(register, act) {
        const v = iv(), refresh = v.refresh, busy = () => v.selection.selectEventsSuppressed;
        let began = false, key;
        // The refresh made long enough to act in: a large library's.
        /** @this {any} */
        v.refresh = async function () { began = true; await wvT.sleep(400); return refresh.apply(this, arguments); };   // fixed-wait: the length of the refresh under test
        try {
            key = register();
            assert.isOk(await wvT.waitFor(() => began && busy(), 10000, 5), "Zotero refreshes the list");
            await act(v);
        }
        finally {
            v.refresh = refresh;   // the list's own property (itemTree.js `refresh = Zotero.serial(...)`): never deleted
            assert.isOk(await wvT.waitFor(() => !busy(), 10000, 5), "the refresh ends");
            await wvT.sleep(600);   // fixed-wait: a selection put back late would show
        }
        const after = picked();
        lib.wvPluginApiBatch(() => M().unregisterColumn(key));
        await wvT.sleep(300);   // fixed-wait: the refresh for the column's end has begun
        assert.isOk(await wvT.waitFor(() => !busy(), 10000, 20), "the refresh for the column's end ends");
        return after;
    }
    const inBatch = () => lib.wvPluginApiBatch(() => M().registerColumn(col()));
    const click = (item, keys = {}) => {
        const row = doc.getElementById(iv().id + "-row-" + rowOf(item));
        assert.isOk(row, "the row is drawn");
        for (const type of ["mousedown", "mouseup"]) row.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1, ...keys }));
    };
    const byId = (a) => [...a].sort((x, y) => x - y);

    it("a click", async function () {
        await ZP.selectItem(items[0].id);
        const got = await during(inBatch, async () => { click(items[2]); });
        assert.deepEqual(got, [items[2].id], "the clicked row, after the refresh");
    });

    it("two clicks: the last one; a Ctrl+click (Cmd+click on macOS) adds its row", async function () {
        await ZP.selectItem(items[0].id);
        const got = await during(inBatch, async () => { click(items[1]); click(items[2]); click(items[3], Zotero.isMac ? { metaKey: true } : { ctrlKey: true }); });
        assert.deepEqual(byId(got), byId([items[2].id, items[3].id]));
    });

    it("two presses of an arrow key", async function () {
        // From the highest of the four rows: the list may be sorted the other way by a spec before, and the first made last.
        const first = [...items].sort((a, b) => Number(rowOf(a)) - Number(rowOf(b)))[0];
        await ZP.selectItem(first.id);
        const want = iv().getRow(rowOf(first) + 2).ref.id;
        const got = await during(inBatch, async () => {
            const el = doc.getElementById(iv().id);
            el.focus();
            for (let i = 0; i < 2; i++) {
                el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", keyCode: 40, bubbles: true, cancelable: true }));
                await wvT.sleep(50);   // fixed-wait: a person's pace, a frame for each key
            }
        });
        assert.deepEqual(got, [want], "two rows down, after the refresh");
    });

    it("a click the list took, then undone by the end of the refresh", async function () {
        await ZP.selectItem(items[0].id);
        const got = await during(inBatch, async (v) => {
            v.selection.selectEventsSuppressed = false;   // as when another update ends inside the refresh
            click(items[2]);
            assert.deepEqual(picked(), [items[2].id], "taken");
        });
        assert.deepEqual(got, [items[2].id], "still picked, after the refresh");
    });

    it("no pick: the selection is the one before", async function () {
        await ZP.selectItem(items[3].id);
        assert.deepEqual(await during(inBatch, async () => {}), [items[3].id]);
    });

    it("nothing stays behind: the window's listeners are gone after the refresh", async function () {
        const on = [], add = win.addEventListener, rem = win.removeEventListener;
        const known = ["mouseup", "contextmenu", "keydown"];
        /** @this {any} */
        win.addEventListener = function (t, f) { if (known.includes(t)) on.push([t, f]); return add.apply(this, arguments); };
        /** @this {any} */
        win.removeEventListener = function (t, f) { const i = on.findIndex((x) => x[0] === t && x[1] === f); if (i >= 0) on.splice(i, 1); return rem.apply(this, arguments); };
        let most = 0;
        try { await during(inBatch, async () => { most = on.length; }); await wvT.waitFor(() => !on.length, 5000); }
        finally { delete win.addEventListener; delete win.removeEventListener; }
        assert.isAtLeast(most, known.length, "listening while the refresh runs");
        assert.lengthOf(on, 0, "left behind");
    });

    /** The window's listeners of these types that are on, added since; `stop` gives the window its own functions back. */
    const listening = () => {
        const on = [], add = win.addEventListener, rem = win.removeEventListener, known = ["mouseup", "contextmenu", "keydown"];
        /** @this {any} */
        win.addEventListener = function (t, f) { if (known.includes(t)) on.push([t, f]); return add.apply(this, arguments); };
        /** @this {any} */
        win.removeEventListener = function (t, f) { const i = on.findIndex((x) => x[0] === t && x[1] === f); if (i >= 0) on.splice(i, 1); return rem.apply(this, arguments); };
        return { on, stop: () => { delete win.addEventListener; delete win.removeEventListener; } };
    };

    // Weavero turned off (alignment study 2026-12-23, cleanup 1): index.ts destroy; the real turn-off is in
    // zz-reload-refresh-storm.spec.js.
    it("the batch of Weavero's end listens to nothing", async function () {
        const l = listening();
        let most = 0;
        try { await during(() => lib.wvPluginApiBatch(() => M().registerColumn(col()), { keep: false }), async () => { most = l.on.length; }); await wvT.waitFor(() => !l.on.length, 5000); }
        finally { l.stop(); }
        assert.equal(most, 0, "listeners while the refresh runs");
    });

    it("ended while a refresh runs: the listeners go at once, and a pick is no longer touched", async function () {
        assert.isFunction(lib.wvEndSelectionKeeps, "wvEndSelectionKeeps");
        await ZP.selectItem(items[0].id);
        const l = listening();
        let before = -1, after = -1, got;
        try {
            got = await during(inBatch, async () => {
                click(items[2]);
                before = l.on.length;
                lib.wvEndSelectionKeeps();
                after = l.on.length;
            });
        }
        finally { l.stop(); }
        assert.isAtLeast(before, 3, "listening before");
        assert.equal(after, 0, "listeners left");
        assert.deepEqual(got, [items[0].id], "Zotero's own selection, not Weavero's");
    });

    it("without it, Zotero still loses the click (red here: retire select-keep.ts)", async function () {
        await ZP.selectItem(items[0].id);
        const got = await during(() => M().registerColumn(col()), async () => { click(items[2]); });
        assert.deepEqual(got, [items[0].id], "the selection of before the click");
    });

    it("another library tab and another window open with no refresh for the columns", async function () {
        if (!lib.wvNativeWindows()) return;   // Zotero 11 on: its own library tabs and windows
        const before = win.Zotero_Tabs.selectedID, had = new Set(win.Zotero_Tabs._tabs.map((t) => t.id)), wins = new Set(Zotero.getMainWindows());
        let seen = 0, tab, w2;
        const id = Zotero.Notifier.registerObserver({ notify(ev, type) { if (ev === "refresh" && type === "itemtree") seen++; } }, ["itemtree"], "wv-test-keep");
        const drawn = (w) => wvT.waitFor(() => { const v = w.ZoteroPane && w.ZoteroPane.itemsView; return v && v.tree && v.rowCount > 0 ? v : null; }, 20000);
        const hasColumns = (v) => v.tree._columns.getAsArray().some((c) => /weavero/i.test(c.dataKey));
        try {
            ZP.newLibraryTab();
            tab = await wvT.waitFor(() => win.Zotero_Tabs._tabs.map((t) => t.id).find((t) => !had.has(t)), 10000);
            assert.isOk(tab, "a second library tab");
            win.Zotero_Tabs.select(tab);
            const v = await drawn(win);
            assert.isOk(v && hasColumns(v), "Weavero's columns in the new tab's list");
            ZP.newWindow();
            w2 = await wvT.waitFor(() => Zotero.getMainWindows().find((w) => !wins.has(w)), 15000);
            assert.isOk(w2, "a second window");
            const v2 = await drawn(w2);
            assert.isOk(v2 && hasColumns(v2), "Weavero's columns in the new window's list");
            await wvT.sleep(1500);   // fixed-wait: a late notification would show
            assert.equal(seen, 0, "refreshes for the columns");
        }
        finally {
            Zotero.Notifier.unregisterObserver(id);
            if (w2) w2.close();
            if (tab) win.Zotero_Tabs.close(tab);
            win.Zotero_Tabs.select(before);
        }
    });
});
