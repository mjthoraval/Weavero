/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */
// Weavero's restore of a window's tabs waits 1.5 s and tries once more for a tab that did not come (its item may not be
// loaded yet). Not for an item that is no longer in the library: every start with such a tab waited for nothing.
describe("Weavero — restoring tabs waits for an item not loaded yet, not for one that is gone", function () {
    this.timeout(60000);
    const Z = /** @type {any} */ (Zotero), pdfs = [], undo = [];
    let win, ZT, first, goneID, before0, waits;
    const rec = (id) => ({ type: "reader", title: "wv-gone", data: { itemID: id } });
    /** The saved list: Zotero 10's always starts with its library tab. */
    const saved = (...ids) => (wvT.nativeWindows() ? [] : [JSON.parse(JSON.stringify(ZT.getState()[0]))]).concat(ids.map(rec));
    const came = () => ZT._tabs.filter((t) => !before0.has(t.id)).map((t) => "AB"[pdfs.findIndex((p) => p.id === t.data.itemID)]).join(" ");
    const swap = (o, k, f) => {
        const own = Object.prototype.hasOwnProperty.call(o, k), was = o[k];
        o[k] = f(was);
        undo.push(() => { if (own) o[k] = was; else delete o[k]; });
    };

    before(async () => {
        win = Zotero.getMainWindow(); ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const n of "AB") pdfs.push(await wvT.createTestPDFItem("wv-gone-" + n));
        const x = await wvT.createTestPDFItem("wv-gone-X");
        goneID = x.id;
        await wvT.erase(x);
    });
    beforeEach(() => {
        before0 = new Set(ZT._tabs.map((t) => t.id)); waits = 0;
        swap(win, "setTimeout", (was) => (fn, ms, ...rest) => { if (ms === 1500) waits++; return was.call(win, fn, ms, ...rest); });
    });
    afterEach(async () => {
        while (undo.length) undo.pop()();
        for (const t of ZT._tabs.filter((x) => !before0.has(x.id))) ZT.close(t.id);
        await wvT.waitFor(() => !came(), 5000);
    });
    after(async () => { try { ZT.select(first); } catch (e) {} await wvT.erase(...pdfs); });
    /** `id` is not loaded yet: Zotero says it does not exist until someone loads it. */
    const notLoaded = (id) => {
        let loaded = false;
        swap(Z.Items, "exists", (was) => (x, ...rest) => (x === id && !loaded ? false : was.call(Z.Items, x, ...rest)));
        swap(Z.Items, "getAsync", (was) => (x, ...rest) => { if (x === id) loaded = true; return was.call(Z.Items, x, ...rest); });
    };

    it("an item gone from the library: no wait, the other tabs come in their order", async () => {
        await ZT.restoreState(saved(pdfs[0].id, goneID, pdfs[1].id));
        assert.equal(waits, 0, "no wait");
        assert.equal(came(), "A B");
    });

    it("an item not loaded yet: waited for, and its tab comes at its place", async () => {
        notLoaded(pdfs[0].id);
        await ZT.restoreState(saved(pdfs[0].id, pdfs[1].id));
        assert.equal(waits, 1, "one wait");
        assert.equal(came(), "A B");
    });

    it("both in one window: the wait stays for the one not loaded", async () => {
        notLoaded(pdfs[1].id);
        await ZT.restoreState(saved(goneID, pdfs[0].id, pdfs[1].id));
        assert.equal(waits, 1, "one wait");
        assert.equal(came(), "A B");
    });

    it("the database gives no answer: waited for, as before", async () => {
        swap(Z.DB, "valueQueryAsync", (was) => (sql, ...rest) => {
            if (/FROM items WHERE itemID=\?/.test(String(sql))) return Promise.reject(new Error("test: no answer"));
            return was.call(Z.DB, sql, ...rest);
        });
        await ZT.restoreState(saved(goneID, pdfs[0].id));
        assert.equal(waits, 1, "one wait");
        assert.equal(came(), "A");
    });
});
