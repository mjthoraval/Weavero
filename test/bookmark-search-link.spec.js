/* global describe, it, before, after, assert, Zotero, IOUtils, wvT */

// "Add Link…" with a saved search's link, Weavero's own Copy Link (review of 1.4.0-dev.349, G13): it was stored as an item
// bookmark of the search's key, which showed the key, counted as gone and opened nothing. The rules for the ones stored that
// way are unit-tested (test/unit/bm-search.unit.ts).
describe("Weavero — a bookmark of a saved search", function () {
    this.timeout(60000);
    let wv, win, S, path, saved = null, url;
    const NAME = "wv-bmsearch drops", dialog = "_bmShowEditDialog";
    const selected = () => { const zp = win.ZoteroPane, r = zp.getCollectionTreeRows ? zp.getCollectionTreeRows()[0] : zp.getCollectionTreeRow(); return r ? (r.isSearch() ? "search " + r.ref.key : r.type || "other") : "none"; };
    async function opens(bm, what) {
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        assert.notEqual(selected(), "search " + S.key, "fixture: the library's own row");
        await wv._bmActivateBookmark(bm, {}, win);
        await wvT.waitFor(() => selected() === "search " + S.key, 10000);
        assert.equal(selected(), "search " + S.key, what);
    }
    async function add(title) {
        const own = Object.prototype.hasOwnProperty.call(wv, dialog), real = wv[dialog], had = new Set(wv._bmFlatten().map((b) => b.id));
        let dlg = null;
        wv[dialog] = (_d, _w, o) => { dlg = o; };
        try { await wv._bmAddLinkDialog(win, () => {}); await dlg.onSave(title, null, url); }
        finally { if (own) wv[dialog] = real; else delete wv[dialog]; }
        return wv._bmFlatten().find((b) => !had.has(b.id));
    }

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        win = Zotero.getMainWindow();
        await wv._bmInit();
        await (wv._bmWriteChain || Promise.resolve());
        path = wv._bmFilePath();
        saved = (await IOUtils.exists(path)) ? await IOUtils.readUTF8(path) : null;
        S = new Zotero.Search();
        S.libraryID = Zotero.Libraries.userLibraryID;
        S.name = NAME;
        S.addCondition("title", "contains", "wv-bmsearch");
        await S.saveTx();
        url = "zotero://select/library/searches/" + S.key;
    });
    after(async function () {
        if (!wv || !path) return;
        await (wv._bmWriteChain || Promise.resolve());
        if (saved != null) await IOUtils.writeUTF8(path, saved);
        else await IOUtils.remove(path, { ignoreAbsent: true });
        wv._bmInitPromise = null; wv._bmDoc = null;
        await wv._bmInit();
        // The case above ran on a store without the left bar's three pins, and its write drew the bar without them:
        // drawn again from the store put back, or the next file finds them missing (window-wiring-table).
        wv._wvTbPinRefreshAll();
        if (S) { await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); await S.eraseTx(); }
    });

    it("Add Link… with its link: under the search's name or the title typed, not gone, and a click selects the search", async () => {
        const bm = await add(""), mine = await add("To screen");
        assert.equal(wv._bmShownLabel(bm) || bm.label, NAME);
        assert.equal(wv._bmShownLabel(mine) || mine.label, "To screen");
        assert.isFalse(wv._bmTargetMissing(bm), "not gone");
        assert.deepEqual([bm.type, bm.url], ["url", url]);
        await opens(bm, "the search");
        // The reader's Add Link… takes its title from the same place.
        assert.equal(wv._wvUrlBookmarkDefaultLabel(url), NAME);
        assert.deepEqual(wv._wvLinkToBookmarkRec(url, NAME), { type: "url", url, label: NAME });
    });

    // Review of 1.4.0-trial369.8 (2026-12-31): the reader's Bookmarks tab was searched by the name of before.
    it("a collection renamed after its bookmark: the search of the reader's Bookmarks tab finds it by the name it shows", async () => {
        const c = /** @type {any} */ (new Zotero.Collection());
        c.libraryID = Zotero.Libraries.userLibraryID;
        c.name = "wv-bmsearch Old name";
        await c.saveTx();
        try {
            const bm = { id: "wv-bms-c", type: "collection", libraryID: c.libraryID, collectionKey: c.key, label: c.name, originalLabel: c.name };
            const by = (q) => [...wv._wvBmFilterCombined([bm], q, null).visible];
            assert.deepEqual([by("old name"), by("fresh")], [["wv-bms-c"], []], "before");
            c.name = "wv-bmsearch Fresh words";
            await c.saveTx();
            assert.equal(wv._bmShownLabel(bm), c.name, "fixture: the row shows the new name");
            assert.deepEqual([by("fresh"), by("old name")], [["wv-bms-c"], []], "after");
        }
        finally { await c.eraseTx(); }
    });

    it("one stored as an item before: at the next start it is the search's, in its place, and stays so in the file", async () => {
        const old = (id, more = {}) => Object.assign({ id, type: "item", libraryID: Zotero.Libraries.userLibraryID, itemKey: S.key, label: "" }, more);
        await IOUtils.writeUTF8(path, JSON.stringify({ version: 2, bookmarks: [old("wv-bms-1"), { id: "wv-bms-f", type: "folder", name: "F", children: [old("wv-bms-2", { label: "Mine", renamed: true })] }] }));
        wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false;
        await wv._bmInit();
        await (wv._bmWriteChain || Promise.resolve());
        const all = wv._bmFlatten(), one = all.find((b) => b.id === "wv-bms-1"), two = all.find((b) => b.id === "wv-bms-2");
        assert.deepEqual([one, two].map((b) => [wv._bmShownLabel(b) || b.label, wv._bmTargetMissing(b)]), [[NAME, false], ["Mine", false]]);
        await opens(one, "the first");
        await opens(two, "the one in the folder");
        const disk = await IOUtils.readUTF8(path);
        assert.include(disk, url);
        assert.notInclude(disk, '"itemKey"');
    });
});
