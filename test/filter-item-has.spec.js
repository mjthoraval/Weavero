/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// The rule of the "Item Has:" line (MJT 2026-12-29, "I want to filter the items that do not have a PDF file attachment";
// src/modules/filter-item-has.ts), on the real items list. Before it, neither button answered: the paperclip off hides a
// paper with a snapshot, and PDF Alt+clicked in the band keeps a paper by its snapshot beside its PDF, and drops one with
// no file at all. Papers and names invented.
describe("Weavero — Item Has: the items by the kinds of files they have", function () {
    this.timeout(90000);
    const PDF = "attachmentPDF", EPUB = "attachmentEPUB", SNAP = "attachmentSnapshot", IMAGE = "attachmentImage", VIDEO = "attachmentVideo", OTHER = "attachmentFile";
    // Paper -> its attachments: [link mode, content type, path].
    const SPEC = {
        "pdf": [["IMPORTED_FILE", "application/pdf", "storage:a.pdf"]],
        "pdf+snapshot": [["IMPORTED_URL", "text/html", "storage:b.html"], ["IMPORTED_FILE", "application/pdf", "storage:b.pdf"]],
        "pdf+epub": [["IMPORTED_FILE", "application/pdf", "storage:c.pdf"], ["IMPORTED_FILE", "application/epub+zip", "storage:c.epub"]],
        "linked pdf": [["LINKED_FILE", "application/pdf", "/wv-test-none/d.pdf"]],
        "snapshot": [["IMPORTED_URL", "text/html", "storage:e.html"]],
        "epub": [["IMPORTED_FILE", "application/epub+zip", "storage:f.epub"]],
        "image": [["IMPORTED_FILE", "image/png", "storage:g.png"]],
        "video": [["IMPORTED_FILE", "video/mp4", "storage:h.mp4"]],
        "other": [["IMPORTED_FILE", "text/csv", "storage:i.csv"]],
        "link to a pdf": [["LINKED_URL", "application/pdf", null]],
        "nothing": [],
    };
    const ALL = Object.keys(SPEC);
    let wv, win, rnd;
    const papers = {}, extra = {}, made = [];
    const nameOf = new Map();

    async function attach([mode, type, path], parentID) {
        const a = /** @type {any} */ (new Zotero.Item("attachment"));
        a.libraryID = Zotero.Libraries.userLibraryID;
        if (parentID) a.parentID = parentID;
        a.attachmentLinkMode = Zotero.Attachments["LINK_MODE_" + mode];
        a.attachmentContentType = type;
        if (path) a.attachmentPath = path;
        if (mode === "LINKED_URL") a.setField("url", "https://example.invalid/" + rnd + ".pdf");
        a.setField("title", "wv has file " + rnd);
        await a.saveTx({ skipSelect: true });
        return a;
    }
    const rp = () => win.ZoteroPane.itemsView.rowProvider || win.ZoteroPane.itemsView;
    const quiet = () => wvT.waitFor(() => !wv._filterApplying && !(wv._suppressTreeObserverUntil > Date.now()), 8000, 50);
    /** The fixtures the list shows at its top level, in the order they were made. */
    const shown = () => {
        const on = new Set();
        for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && nameOf.has(r.ref.id)) on.add(nameOf.get(r.ref.id)); }
        return [...nameOf.values()].filter((n) => on.has(n));
    };
    const g = (patch) => Object.assign(wv._emptyFilterGroup(), patch);
    /** The list under `groups`, twice: the second apply answers from what the first one kept. */
    async function under(...groups) {
        await quiet();
        if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();   // what was just made stays ten seconds
        wv._filterState = { groups, activeGroupIndex: 0 };
        wv._renderFilterBar();
        const seen = [];
        for (let k = 0; k < 2; k++) { await wv._applyItemsListFilter({ cascade: true, deliberate: true }); await quiet(); seen.push(shown()); }
        assert.deepEqual(seen[1], seen[0], "two applies agree");
        return seen[1];
    }
    const but = (...out) => ALL.filter((n) => !out.includes(n));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        if (!("itemFiles" in wv._emptyFilterGroup())) wvT.absent("the filter's itemFiles dimension");
        win = wvT.win();
        rnd = Zotero.Utilities.randomString(6).toLowerCase();
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await win.ZoteroPane.itemsView.waitForLoad();
        for (const [name, files] of Object.entries(SPEC)) {
            const p = await wvT.createItem("journalArticle", { title: "wv has " + name + " " + rnd });
            papers[name] = p; made.push(p); nameOf.set(p.id, name);
            for (const f of files) await attach(f, p.id);
        }
        extra.pdf = await attach(["IMPORTED_FILE", "application/pdf", "storage:alone.pdf"], null);
        extra.note = new Zotero.Item("note"); extra.note.libraryID = Zotero.Libraries.userLibraryID; extra.note.setNote("<p>wv has " + rnd + "</p>"); await extra.note.saveTx({ skipSelect: true });
        for (const k of ["pdf", "note"]) { made.push(extra[k]); nameOf.set(extra[k].id, "alone: " + k); }
        assert.isOk(await wvT.waitFor(() => shown().length === ALL.length + 2, 15000, 50), "fixture: all in the list, unfiltered");
    });
    after(async function () {
        try { wv._clearAllFilters(); } catch (e) {}
        await wvT.erase(...made);
    });

    it("each kind, clicked and Alt+clicked; a file or a note alone at the top is in neither", async function () {
        const WITH = {
            [PDF]: ["pdf", "pdf+snapshot", "pdf+epub", "linked pdf"], [EPUB]: ["pdf+epub", "epub"], [SNAP]: ["pdf+snapshot", "snapshot"],
            [IMAGE]: ["image"], [VIDEO]: ["video"], [OTHER]: ["other"],
        };
        for (const [kind, has] of Object.entries(WITH)) {
            assert.deepEqual(await under(g({ itemFiles: [kind] })), has, kind + ": has it");
            assert.deepEqual(await under(g({ itemFilesExclude: [kind] })), but(...has), kind + ": has none");
        }
    });

    it("several clicked: one is enough; several Alt+clicked: none of them; one of each: both", async function () {
        assert.deepEqual(await under(g({ itemFiles: [EPUB, SNAP] })), ["pdf+snapshot", "pdf+epub", "snapshot", "epub"]);
        assert.deepEqual(await under(g({ itemFilesExclude: [PDF, EPUB] })), ["snapshot", "image", "video", "other", "link to a pdf", "nothing"]);
        assert.deepEqual(await under(g({ itemFiles: [PDF], itemFilesExclude: [EPUB] })), ["pdf", "pdf+snapshot", "linked pdf"]);
    });

    it("adds up with the paperclip and with the band of files", async function () {
        assert.deepEqual(await under(g({ itemFilesExclude: [PDF], hasAttachment: true })), ["snapshot", "epub", "image", "video", "other"], "a file, but no PDF");
        assert.deepEqual(await under(g({ itemFilesExclude: [PDF], hasAttachment: false })), ["link to a pdf", "nothing"]);
        assert.deepEqual(await under(g({ hasAttachment: true })), but("link to a pdf", "nothing"), "the paperclip alone, as before");
        assert.deepEqual(await under(g({ itemFiles: [PDF], attachmentFileType: [SNAP] })), ["pdf+snapshot"], "its snapshot, of a paper with a PDF");
        assert.deepEqual(await under(g({ itemFilesExclude: [PDF], attachmentFileType: [SNAP] })), ["snapshot"]);
        assert.deepEqual(await under(g({ itemFilesExclude: [PDF], attachmentFileType: [PDF] })), [], "no PDF of a paper without one, nor the one alone");
        assert.deepEqual(await under(g({ itemFilesExclude: [PDF], standaloneNote: true })), [], "nor the note alone");
    });

    it("OR groups: each group its own", async function () {
        assert.deepEqual(await under(g({ itemFiles: [VIDEO] }), g({ itemFilesExclude: [PDF, EPUB, SNAP, IMAGE, VIDEO, OTHER] })), ["video", "link to a pdf", "nothing"]);
        assert.deepEqual(await under(g({ itemFiles: [VIDEO] }), g({ attachmentFileType: [PDF] })), ["pdf", "pdf+snapshot", "pdf+epub", "linked pdf", "video", "alone: pdf"], "the PDF alone, by the band's group");
    });

    it("a filter group without the two fields, or with an unknown one, is read as before", function () {
        const old = g({ hasAttachment: true, wvSomethingNewer: ["x"] });
        delete old.itemFiles; delete old.itemFilesExclude;
        assert.isTrue(wv._rowPassesFilters(papers.pdf, old, {}));
        assert.isFalse(wv._rowPassesFilters(papers.nothing, old, {}));
    });

    describe("while the filter is on", function () {
        const settle = async (want, why) => {
            const ok = await wvT.waitFor(() => JSON.stringify(shown()) === JSON.stringify(want), 8000, 50);
            assert.deepEqual(shown(), want, why); assert.isOk(ok);
        };
        const NO_PDF = but("pdf", "pdf+snapshot", "pdf+epub", "linked pdf");
        beforeEach(async function () { assert.deepEqual(await under(g({ itemFilesExclude: [PDF] })), NO_PDF, "fixture"); });

        it("a PDF added, put in the trash, taken out of it, erased", async function () {
            const a = await attach(["IMPORTED_FILE", "application/pdf", "storage:late.pdf"], papers.nothing.id);
            if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
            await settle(NO_PDF.filter((n) => n !== "nothing"), "added");
            await Zotero.Items.trashTx([a.id]);
            await settle(NO_PDF, "in the trash: it does not count");
            a.deleted = false; await a.saveTx();
            await settle(NO_PDF.filter((n) => n !== "nothing"), "back from the trash");
            await a.eraseTx();
            await settle(NO_PDF, "erased");
        });

        it("a PDF moved to another paper: both papers", async function () {
            const a = await attach(["IMPORTED_FILE", "application/pdf", "storage:moves.pdf"], papers.nothing.id);
            try {
                if (wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear();
                await settle(NO_PDF.filter((n) => n !== "nothing"), "fixture: under the first");
                a.parentID = papers.video.id; await a.saveTx();
                await settle(NO_PDF.filter((n) => n !== "video"), "under the second");
            }
            finally { await a.eraseTx(); }
            await settle(NO_PDF, "erased");
        });
    });

    it("one walk through a paper's attachments for the paperclip and the line; the paperclip alone stops at the first file", async function () {
        const p = await wvT.createItem("book", { title: "wv has walk " + rnd });
        made.push(p);
        const files = [];
        for (const n of ["1.pdf", "2.pdf", "3.pdf"]) files.push((await attach(["IMPORTED_FILE", "application/pdf", "storage:" + n], p.id)).id);
        const fake = (id) => ({ id, isAnnotation: () => false, isAttachment: () => false, isFileAttachment: () => false, isNote: () => false, isRegularItem: () => true, parentItem: null, libraryID: p.libraryID, key: "WVHASWLK",
            walks: 0, getAttachments() { this.walks++; return files; } });
        const items = /** @type {any} */ (Zotero.Items), get = items.get;
        let read = 0;
        items.get = function (id) { if (files.includes(id)) read++; return get.apply(this, arguments); };
        try {
            const a = fake(990000101), clip = g({ hasAttachment: true });
            assert.isTrue(wv._rowPassesFilters(a, clip, {}));
            assert.deepEqual([a.walks, read], [1, 1], "the paperclip alone: one file read");
            assert.isTrue(wv._rowPassesFilters(a, clip, {}));
            assert.strictEqual(a.walks, 1, "and kept");
            const b = fake(990000102), both = g({ hasAttachment: true, itemFiles: [PDF], itemFilesExclude: [EPUB] });
            assert.isTrue(wv._rowPassesFilters(b, both, {}));
            assert.strictEqual(b.walks, 1, "with the line's filter: one walk still");
            assert.isTrue(wv._rowPassesFilters(b, clip, {}));
            assert.isFalse(wv._rowPassesFilters(b, g({ itemFilesExclude: [PDF] }), {}));
            assert.strictEqual(b.walks, 1, "then none");
        }
        finally { items.get = get; }
    });
});
