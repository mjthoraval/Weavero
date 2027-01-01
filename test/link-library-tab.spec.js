/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// A link to a collection, a saved search or an item, clicked in a note, a comment or a tooltip: Zotero 11 has several
// library tabs, and its own handler of such links (ZoteroProtocolHandler.mjs) goes to the tab that already shows the
// link's library. Weavero's took the library tab used last: My Library's tab then showed the group's collection, and the
// group was in two tabs. The Library Overview's Show beside the retracted papers took the first tab, whatever it showed.
describe("Weavero — a link goes to the library tab that already shows its library", function () {
    this.timeout(90000);
    const U = Zotero.Libraries.userLibraryID;
    let wv, win, T, zp, G, coll, item, search, first, second = null;
    const view = (id) => (typeof zp.getLibraryView === "function" ? zp.getLibraryView(id) : zp);
    const row = (id) => { const cv = view(id).collectionsView, r = cv && cv.getRow(cv.selection.focused); return r ? r.id : null; };
    const until = async (fn, what, ms) => { const v = await wvT.waitFor(() => { try { return fn() || null; } catch (e) { return null; } }, ms || 15000, 30); assert.isOk(v, what); };
    const show = async (tab, id) => { await view(tab).collectionsView.selectByID(id); await until(() => row(tab) === id, "fixture: " + tab + " on " + id); };
    const to = (rest) => "zotero://select/groups/" + G.id + "/" + rest;

    before(async () => {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); T = win.Zotero_Tabs; zp = win.ZoteroPane; first = T._tabs[0].id;
        // A made-up group in the throwaway profile (app-link-once.spec.js).
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        G = /** @type {any} */ (new Zotero.Group());
        Object.assign(G, { id, name: "WV-TEST links", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await G.saveTx();
        coll = new Zotero.Collection({ name: "WV-TEST links coll", libraryID: G.libraryID });
        await coll.saveTx({ skipSelect: true });
        item = new Zotero.Item("journalArticle");
        item.libraryID = G.libraryID;
        item.setField("title", "WV-TEST links item");
        item.setCollections([coll.key]);
        await item.saveTx({ skipSelect: true });
        search = new Zotero.Search({ name: "WV-TEST links search", libraryID: G.libraryID });
        search.addCondition("title", "contains", "WV-TEST links");
        await search.saveTx({ skipSelect: true });
        if (T.selectedID !== first) T.select(first);
        await until(() => view(first).collectionsView.getRowIndexByID("L" + G.libraryID) !== false, "fixture: the group's row");
        if (!wvT.nativeWindows()) return;
        const had = new Set(T._tabs.map((t) => t.id));
        zp.newLibraryTab();
        await until(() => { const t = T._tabs.find((x) => !had.has(x.id)); second = t && t.id; return second && view(second) && view(second).loaded; }, "fixture: a second library tab");
        await zp.waitForLibraryView(second);
    });
    // The group in the second tab, My Library in the first, which is used last.
    beforeEach(async () => {
        if (second) { T.select(second); await show(second, "L" + G.libraryID); }
        T.select(first);
        await until(() => T.selectedID === first, "in the first tab");
        await show(first, "L" + U);
    });
    afterEach(() => { if (T.selectedID !== first) T.select(first); });
    after(async () => {
        if (second) { T.close(second); await until(() => !T._tabs.some((t) => t.id === second), "the second tab closed"); }
        try { await zp.collectionsView.selectByID("L" + U); } catch (e) {}
        if (G) await G.eraseTx();
    });
    const it11 = (/** @type {string} */ title, /** @type {() => Promise<void>} */ body) => it(title, async function () { if (!wvT.nativeWindows()) { assert.isNull(second, "one library tab before Zotero 11"); return; } await body(); });

    for (const [what, url, there] of /** @type {[string, () => string, () => string][]} */ ([
        ["a collection", () => to("collections/" + coll.key), () => "C" + coll.id],
        ["a saved search", () => to("searches/" + search.key), () => "S" + search.id],
        ["an item in a collection", () => to("collections/" + coll.key + "/items/" + item.key), () => "C" + coll.id],
    ])) it11(what + ": the group's tab comes forward and shows it, My Library's keeps its place", async () => {
        await wv.handleZoteroURI(url());
        await until(() => T.selectedID === second && row(second) === there(), "the group's tab on it: " + T.selectedID + " " + row(second));
        assert.strictEqual(row(first), "L" + U, "My Library's tab, untouched");
        if (what.startsWith("an item")) await until(() => view(second).itemsView.getSelectedItems(true).join() === String(item.id), "the item selected there: " + view(second).itemsView.getSelectedItems(true));
    });

    it11("in the background: the group's tab shows it, the tab on screen stays", async () => {
        await wv.handleZoteroURI(to("collections/" + coll.key), { where: "background", win });
        await until(() => row(second) === "C" + coll.id, "the group's tab on it: " + row(second));
        assert.deepEqual([T.selectedID, row(first)], [first, "L" + U]);
    });

    // A control: right before the repair too.
    it("no tab shows that library: the tab used last goes there", async () => {
        if (second) { T.select(second); await show(second, "L" + U); T.select(first); await until(() => T.selectedID === first, "in the first tab"); }
        await wv.handleZoteroURI(to("collections/" + coll.key));
        await until(() => row(first) === "C" + coll.id, "there: " + row(first));
        assert.strictEqual(T.selectedID, first);
        if (second) assert.strictEqual(row(second), "L" + U, "the other tab, untouched");
    });

    it11("the Library Overview's Show beside the retracted papers: the tab that shows their library, not the first one", async () => {
        T.select(second);
        await show(second, "L" + U);
        T.select(first);
        await show(first, "L" + G.libraryID);
        T.select(second);
        await until(() => T.selectedID === second, "My Library used last");
        wv._wvLoOpen(win, { scope: { lib: U } });
        try {
            await until(() => wv._wvLoViewOf(win), "fixture: the overview");
            const v = wv._wvLoViewOf(win), asked = [];
            for (const id of [first, second]) view(id).collectionsView.selectByID = async (r) => { asked.push([id, r, T.selectedID]); return true; };
            const known = v.known;
            v.known = { r: { goneLib: U } };   // as with one retracted paper in My Library
            v.factGo("retracted");
            v.known = known;
            await until(() => asked.length, "Show asked for a row");
            assert.deepEqual(asked, [[second, "R" + U, second]]);
        }
        finally {
            for (const id of [first, second]) delete view(id).collectionsView.selectByID;
            wv._wvLoClose(win);
        }
    });
});
