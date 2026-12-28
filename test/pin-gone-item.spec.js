/* global describe, it, before, after, afterEach, assert, Zotero, wvT */
// The pin pass (_applyPinnedTabs, and _wvApplyZoteroPins where Zotero pins tabs
// itself) loads the item of a tab when its key is not known yet, then runs again.
// It ran again whatever the load brought: for a tab whose item was deleted (a
// restored tab, a deletion by the sync), the pass asked, got nothing, ran, asked
// again... without end, as long as one pin was kept (code review 2026-12-27).
describe("Weavero -- the pin pass and a tab whose item is gone", function () {
    this.timeout(60000);
    let wv, win, ZT, pinned, open, gone, goneID, tabIDs, savedPins;
    const undo = [];

    /** Count the lookups of `id` and the passes until the returned function is called. */
    const watch = (id, answer) => {
        const seen = { asked: 0, passes: 0 };
        const getAsync = Zotero.Items.getAsync, had = Object.prototype.hasOwnProperty.call(wv, "_applyPinnedTabs"), pass = wv._applyPinnedTabs;
        Zotero.Items.getAsync = function (ids) {
            if (ids !== id) return getAsync.apply(this, /** @type {any} */ (arguments));
            seen.asked++;
            return answer ? answer(seen) : getAsync.apply(this, /** @type {any} */ (arguments));
        };
        wv._applyPinnedTabs = function (w) { seen.passes++; return pass.call(this, w); };
        undo.push(() => {
            Zotero.Items.getAsync = getAsync;
            if (had) wv._applyPinnedTabs = pass;
            else delete wv._applyPinnedTabs;
        });
        return seen;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_applyPinnedTabs");
        win = wvT.win();
        ZT = win.Zotero_Tabs;
        savedPins = wv._pinnedTabsGet();
        // A pin that stays in Weavero's store, whatever the Zotero: one with its
        // item open in no tab (Zotero 11, which takes over an open one's), and one
        // open in a tab (Zotero 10, whose pass drops the other from the store).
        pinned = await wvT.createItem("journalArticle", { title: "WV-TEST pin gone, the pin" });
        wv._pinnedTabsAdd(pinned.libraryID, pinned.key);
        open = new Zotero.Item("note");
        open.libraryID = pinned.libraryID;
        open.setNote("<p>WV-TEST pin gone, the open pin</p>");
        await open.saveTx();
        tabIDs = [ZT.add({ type: "note-unloaded", title: "WV-TEST pin open", data: { itemID: open.id }, select: false }).id];
        wv._pinnedTabsAdd(open.libraryID, open.key);
        gone = new Zotero.Item("note");
        gone.libraryID = pinned.libraryID;
        gone.setNote("<p>WV-TEST pin gone, the tab</p>");
        await gone.saveTx();
        goneID = gone.id;
        await wvT.erase(gone);
        assert.isFalse(!!(await Zotero.Items.getAsync(goneID)), "fixture: the item is gone");
        // The tab after the deletion: Zotero closes an open one with its item.
        tabIDs.push(ZT.add({ type: "note-unloaded", title: "WV-TEST pin gone", data: { itemID: goneID }, select: false }).id);
        assert.isAbove(wv._pinnedTabsGet().length, 0, "fixture: a pin is kept in the store");
    });
    afterEach(() => { while (undo.length) undo.pop()(); });
    after(async function () {
        try { ZT.close(tabIDs); } catch (e) {}
        if (savedPins) wv._pinnedTabsSet(savedPins);
        await wvT.erase(pinned, open);
    });

    it("asks for it once at most, and does not run again for it", async function () {
        // The passes of the tab bar's own changes are over.
        await wvT.sleep(400); // fixed-wait: the tab just added is drawn and passed
        const seen = watch(goneID);
        for (let i = 0; i < 3; i++) {
            wv._applyPinnedTabs(win);
            await wvT.sleep(120); // fixed-wait: nothing is to come, time for an answer and a pass
        }
        assert.isAtMost(seen.asked, 1, "lookups of the deleted item");
        assert.isAtMost(seen.passes, 8, "passes: the three asked for, and the tab bar's own");
    });

    it("runs again once the item it asked for is there", async function () {
        const other = 2000000000 + Zotero.Utilities.rand(1, 100000);
        let answer;
        const seen = watch(other, () => new Promise((r) => { answer = r; }));
        const id = ZT.add({ type: "note-unloaded", title: "WV-TEST pin late", data: { itemID: other }, select: false }).id;
        try {
            wv._applyPinnedTabs(win);
            assert.isOk(await wvT.waitFor(() => seen.asked === 1, 3000), "asked");
            await wvT.sleep(200); // fixed-wait: the tab bar's own passes are over
            const had = seen.passes;
            // From here the tab has its item, as when the load brings it.
            ZT._tabs.find((t) => t.id === id).data.itemID = pinned.id;
            answer(pinned);
            assert.isOk(await wvT.waitFor(() => seen.passes > had, 3000), "the pass ran again");
        }
        finally { ZT.close([id]); }
    });
});
