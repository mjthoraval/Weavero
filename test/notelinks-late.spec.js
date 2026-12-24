/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// Links in notes, after the index is built (review of notes and links, 2026-12-23):
//  - a note Zotero's sync brings is read at once, also in a group that is not on screen (it always was: a guard);
//  - an address typed as plain text ends at a no-break space, a ">" or a quote also where the note's HTML writes them as
//    entities; an address in a link keeps what its href says;
//  - a number clicked twice while its library loads opens its popup, once; another number clicked meanwhile wins;
//  - a researcher's note: a link to an item that is gone is said so before its library is loaded.
//
// Invented data in the runner's own library; "not loaded" is stubbed, as in backlinks-start.spec.js.

describe("Weavero -- links in notes that arrive or load late", function () {
    this.timeout(60000);
    const Items = /** @type {any} */ (Zotero.Items);
    let wv, lib, T, P, unstub = null;
    const made = [];
    const sel = (it) => "zotero://select/library/items/" + it.key;
    const direct = (it) => wv._wvBlDirect(it).map((s) => s.srcID);
    async function mkNote(html) {
        const n = new Zotero.Item("note");
        n.libraryID = lib.libraryID;
        n.setNote(html);
        await n.saveTx();
        made.push(n);
        return n;
    }
    /** A note as sync brings it: Zotero's own path, without the network. */
    async function syncNote(html, more = {}, L = lib) {
        const key = (/** @type {any} */ (Zotero)).DataObjectUtilities.generateKey();
        const json = { key, version: 7, library: { type: L.libraryType, id: 1, name: "" }, links: {}, meta: {},
            data: { key, version: 7, itemType: "note", note: html, tags: [], relations: {}, collections: [], dateAdded: "2026-01-02T03:04:05Z", dateModified: "2026-01-02T03:04:05Z", ...more } };
        if (more.parentItem) delete json.data.collections;
        const res = await (/** @type {any} */ (Zotero.Sync.Data.Local)).processObjectsFromJSON("item", L.libraryID, [json], { stopOnError: true });
        assert.isTrue(!!(res[0] && res[0].processed), "fixture: synced " + JSON.stringify(res));
        const id = Items.getIDFromLibraryAndKey(L.libraryID, key) || await Zotero.DB.valueQueryAsync("SELECT itemID FROM items WHERE libraryID=? AND key=?", [L.libraryID, key]);
        assert.isAbove(id, 0, "fixture: saved");
        return { id, key };
    }
    /** Items.get throws for these ids, as for a library not opened; the library's load ends when `st.open()` is called. */
    function stubUnloaded(ids) {
        const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
        const keep = [[Items, "get"], [lib, "waitForDataLoad"], [lib, "getDataLoaded"]].map(([o, k]) => [o, k, own(o, k), o[k]]);
        const get = Items.get, loaded = lib.getDataLoaded, set = new Set(ids);
        let open;
        const opened = new Promise((r) => { open = r; });
        const st = { loaded: false, waits: 0, open: () => { st.loaded = true; open(); } };
        Items.get = function (x) {
            if (!st.loaded && (Array.isArray(x) ? x : [x]).some((y) => set.has(Number(y)))) throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item not yet loaded");
            return get.apply(this, arguments);
        };
        lib.getDataLoaded = function (type) { return type === "item" && !st.loaded ? null : loaded.apply(this, arguments); };
        lib.waitForDataLoad = async function () { st.waits++; await opened; };
        unstub = () => { for (const [o, k, had, prev] of keep) { if (had) o[k] = prev; else delete o[k]; } unstub = null; };
        return st;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlDirect", "_wvBlOnItems", "_wvExtOf", "_wvLkOut", "_wvOpenCountPopup", "_wvNcPlan"]) wvT.method(m);
        lib = Zotero.Libraries.get(Zotero.Libraries.userLibraryID);
        T = await wvT.createItem("book", { title: "WVNL Target book" });
        P = await wvT.createItem("journalArticle", { title: "WVNL Paper" });
        made.push(T, P);
        await wv._wvBlEnsure();
    });
    afterEach(function () { if (unstub) unstub(); });
    after(async function () { await wvT.erase(...made.reverse()); });

    it("a new note brought by sync: its link is a backlink at once", async function () {
        const { id } = await syncNote('<p>See <a href="' + sel(T) + '">the book</a>.</p>');
        try {
            assert.isOk(await wvT.waitFor(() => direct(T).includes(id), 5000, 50), "a backlink of the book: " + JSON.stringify(direct(T)));
            const src = wv._wvBlDirect(T).find((s) => s.srcID === id);
            assert.equal(src.kind, "standaloneNote");
        }
        finally { made.push(await Items.getAsync(id)); }
    });

    it("a new child note brought by sync: a link to its own paper is an internal one", async function () {
        const { id } = await syncNote('<p>In <a href="' + sel(P) + '">this paper</a>.</p>', { parentItem: P.key });
        try {
            assert.isOk(await wvT.waitFor(() => direct(P).includes(id), 5000, 50), "a backlink of the paper");
            const src = wv._wvBlDirect(P).find((s) => s.srcID === id);
            assert.deepEqual([src.kind, !!src.internal], ["itemNote", true]);
        }
        finally { made.push(await Items.getAsync(id)); }
    });

    it("a new note sync brings to a group that is not on screen: a backlink at once", async function () {
        const gid = 990141004;
        assert.isNotOk(Zotero.Groups.getLibraryIDFromGroupID(gid), "no such group in the throwaway profile");
        const group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id: gid, name: "wv-nl-group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await group.saveTx();
        try {
            const L = Zotero.Libraries.get(group.libraryID);
            const { id } = await syncNote('<p>See <a href="' + sel(T) + '">the book</a>.</p>', {}, L);
            assert.isOk(await wvT.waitFor(() => direct(T).includes(id), 5000, 50), "a backlink of the book");
        }
        finally { await group.eraseTx(); }
    });

    it("a plain-text web address ends where the reader sees it end", async function () {
        const U = "https://example.org/wvnl";
        for (const [html, want] of /** @type {[string, string[]][]} */ ([
            [U + "/a&nbsp;and more", [U + "/a"]],
            ["&lt;" + U + "/b&gt;", [U + "/b"]],
            ["&lt;" + U + "/c&gt; and " + U + "/d&nbsp;.", [U + "/c", U + "/d"]],
            [U + "/i&nbsp;" + U + "/j", [U + "/i", U + "/j"]],
            [U + "/e?x=1&amp;y=2&nbsp;z", [U + "/e?x=1&y=2"]],
            [U + "/f?x=1&amp;", [U + "/f?x=1&"]],
            [U + "/g?t=&amp;nbsp;x", [U + "/g?t=&nbsp;x"]],
            ['<a href="' + U + '/h?q=a&gt;c">label</a>', [U + "/h?q=a>c"]],
        ])) {
            const N = await mkNote("<p>" + html + "</p>");
            wv._wvBlOnItems("modify", [N.id]);
            assert.deepEqual(wv._wvBl().extBySource.get(N.id).map((l) => l.url), want, html);
        }
    });

    it("a plain-text zotero:// address followed by a no-break space or a > names its item", async function () {
        for (const tail of ["&nbsp;", "&nbsp;and", "&gt;", "&gt;."]) {
            const N = await mkNote("<p>&lt;" + sel(T) + tail + "</p>");
            assert.deepEqual(wv._wvLkOut(N).map((r) => [r.broken, r.key]), [[null, T.key]], tail);
            assert.include(direct(T), N.id, tail);
        }
        const two = await mkNote("<p>" + sel(T) + "&nbsp;" + sel(P) + "</p>");
        assert.deepEqual(wv._wvLkOut(two).map((r) => r.key), [T.key, P.key], "two with only that space between");
    });

    describe("a number clicked while its library loads", function () {
        let win, S, st;
        const at = () => ({ scope: "own", win, anchorRect: { left: 100, top: 100, right: 120, bottom: 116, width: 20, height: 16 } });
        const panel = () => { const p = win.document.getElementById("weavero-panel"); return p && p.style.display === "block" && p.querySelector(".wv-count-popup") ? p : null; };
        beforeEach(async function () {
            win = wvT.win();
            const p = win.document.getElementById("weavero-panel");
            if (p) p.style.display = "none";
            if (!S) S = await mkNote('<p><a href="' + sel(T) + '">the book</a> and <a href="' + sel(P) + '">the paper</a></p>');
            st = stubUnloaded([S.id]);
        });
        afterEach(function () { const p = panel(); if (p) p.style.display = "none"; });

        it("twice: its popup opens, and stays", async function () {
            wv._wvOpenCountPopup("backlinks", T.id, at());
            wv._wvOpenCountPopup("backlinks", T.id, at());
            assert.isNull(panel(), "fixture: nothing before the load");
            st.open();
            assert.isOk(await wvT.waitFor(panel, 5000, 20), "open");
            await wvT.sleep(300); // fixed-wait: the second click's own wait closed it
            assert.isOk(panel(), "still open");
        });

        it("another number after it: only the last one's popup", async function () {
            wv._wvOpenCountPopup("backlinks", T.id, at());
            wv._wvOpenCountPopup("backlinks", P.id, at());
            st.open();
            assert.isOk(await wvT.waitFor(panel, 5000, 20), "open");
            await wvT.sleep(300); // fixed-wait: the other one gets the time to come
            assert.include(String(panel()._wvCountKey), ":" + P.id + ":");
        });
    });

    it("a citation after a link to an item that is gone: said before the library is loaded", function () {
        stubUnloaded([]);
        const gone = wv._wvNcPlan({ href: "zotero://select/library/items/WVNLGNE9" }, null, true);
        assert.isFalse(gone.ok, "nothing to cite");
        assert.isOk(gone.why, "with the reason");
        assert.isTrue(wv._wvNcPlan({ href: sel(T) }, null, true).ok, "an item that is there: once loaded");
    });
});
