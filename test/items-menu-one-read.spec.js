/* global describe, it, before, after, assert, Zotero, wvT */

// A right-click on many selected items: Weavero's entries need the best file of each item and whether something has an open
// link. Until 2026-12-26 the external viewer entry, "Open ... in" and the "Open n PDFs" entries each looked for every item's
// file, and every open link was built twice, so a right-click on thousands of items waited for Weavero. Counted
// here, not timed: each item's file is looked for at most once per opening, and links are built until the answer is known.

describe("Weavero — the items menu reads a large selection once", function () {
    this.timeout(90000);
    const N = 24;
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let ZP;
    /** @type {any} */ let coll;
    /** @type {any[]} */ const papers = [];
    /** @type {any[]} */ const others = [];

    /** Opens the menu as Zotero does, with `items` selected: what was read, and the entries. */
    const open = async (/** @type {any[]} */ items) => {
        await ZP.selectItems(items.map((i) => i.id));
        assert.strictEqual(ZP.getSelectedItems().length, items.length, "fixture: all selected");
        const menu = win.document.getElementById("zotero-itemmenu");
        await ZP.buildItemContextMenu();
        const h = wv._itemMenuHandlersList.find((/** @type {any} */ x) => x.menu === menu);
        /** @type {Record<string, number>} */ const n = { files: 0, links: 0 };
        /** @type {Map<any, number>} */ const per = new Map();
        const file = wv._wvGetBestAttachmentSync, link = wv._buildOpenLink;
        wv._wvGetBestAttachmentSync = function (/** @type {any} */ it, /** @type {any[]} */ ...x) { n.files++; per.set(it, (per.get(it) || 0) + 1); return file.call(this, it, ...x); };
        wv._buildOpenLink = function (/** @type {any[]} */ ...x) { n.links++; return link.apply(this, x); };
        try { h.onShowing({ target: menu }); }
        finally { delete wv._wvGetBestAttachmentSync; delete wv._buildOpenLink; }
        const args = (/** @type {string} */ id) => { const e = win.document.getElementById(id); return e && [e.getAttribute("data-l10n-id"), JSON.parse(e.getAttribute("data-l10n-args") || "{}")]; };
        const got = { most: Math.max(0, ...per.values()), files: n.files, links: n.links, viewer: !!win.document.getElementById("wv-itemmenu-open-external"), openIn: args("wv-itemmenu-open-in"), oneWindow: args("wv-itemmenu-open-one-window"), copyOpen: args("wv-itemmenu-copy-open") };
        h.onHidden({ target: menu });
        return got;
    };

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        ZP = win.ZoteroPane;
        for (const m of ["_wvGetBestAttachmentSync", "_buildOpenLink", "_wvOpenLinkTarget"]) wvT.method(m);
        if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
        coll = new Zotero.Collection({ name: "WV-TEST-ONEREAD" });
        await coll.saveTx({ skipSelect: true });
        const add = async (/** @type {any} */ it) => { it.setCollections([coll.id]); await it.saveTx({ skipSelect: true }); return it; };
        for (let i = 0; i < N; i++) {
            const p = await add(await wvT.createItem("journalArticle", { title: "WV-TEST-ONEREAD " + i }));
            await wvT.createTestPDFItem("wv-oneread-" + i, { parentItemID: p.id });
            papers.push(p);
        }
        others.push(await add(await wvT.createItem("book", { title: "WV-TEST-ONEREAD no file" })));
        for (let i = 0; i < 2; i++) { const n = new Zotero.Item("note"); n.setNote("WV-TEST-ONEREAD note " + i); others.push(await add(n)); }
        await ZP.collectionsView.selectCollection(coll.id);
        assert.isOk(await wvT.waitFor(() => (ZP.itemsView.rowCount === N + 3 ? true : null), 15000, 50), "the collection is listed");
    });

    after(async () => {
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.erase(...papers, ...others);
        await coll.eraseTx();
    });

    it("papers: each one's file is looked for once, and the links until two are found", async () => {
        const g = await open(papers);
        assert.strictEqual(g.most, 1, "no paper's file is looked for twice: " + g.files + " times for " + N);
        assert.isAtMost(g.links, 4, "open links built");
        assert.isFalse(g.viewer, "no Open in External Viewer: Zotero itself offers no Show File above 20 items (locateMenu.js, buildContextMenu)");
        assert.deepEqual(g.openIn, ["weavero-menu-items-open-in", { type: "pdf", count: N }]);
        assert.deepEqual(g.copyOpen, ["weavero-menu-copy-as-open-links-separate", { target: "open" }]);
        if (g.oneWindow) assert.deepEqual([g.oneWindow[1].count, g.oneWindow[1].kind], [N, "pdf"]);
    });

    it("up to 20 papers, with Open in External Viewer too: still once", async () => {
        const g = await open(papers.slice(0, 12));
        assert.strictEqual(g.most, 1, "no paper's file is looked for twice: " + g.files + " times for 12");
        assert.isTrue(g.viewer, "Open in External Viewer");
        assert.deepEqual(g.openIn, ["weavero-menu-items-open-in", { type: "pdf", count: 12 }]);
    });

    it("the entries say the same as before for other selections", async () => {
        const [bare, n1, n2] = others;
        let g = await open([bare, papers[0]]);
        assert.deepEqual([g.viewer, g.openIn && g.openIn[1], g.copyOpen && g.copyOpen[1]], [true, { type: "pdf", count: 1 }, { target: "open" }], "a book without a file, a paper");
        g = await open([n1, n2]);
        assert.deepEqual([g.viewer, g.openIn && g.openIn[1], g.copyOpen && g.copyOpen[1]], [false, { type: "note", count: 2 }, { target: "note" }], "two notes");
        g = await open([n1, papers[0], n2]);
        assert.deepEqual([g.viewer, g.openIn && g.openIn[1], g.copyOpen && g.copyOpen[1]], [true, { type: "mixed", count: 3 }, { target: "open" }], "two notes and a paper");
        g = await open([bare]);
        assert.deepEqual([g.viewer, g.openIn, g.copyOpen], [false, null, null], "a book without a file");
    });
});
