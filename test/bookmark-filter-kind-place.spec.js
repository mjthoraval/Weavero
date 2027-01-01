/* global describe, it, before, after, assert, Zotero */

// The bookmark filter's Kind and Place rows (MJT 2026-11-29, bmkind): the library Bookmarks funnel said "No
// filters available for the current bookmark list." for a list of library and collection bookmarks only (live:
// 5 library + 1 collection bookmark), because its chips came only from bookmarked items. Now its first row is
// the bookmarks' Kind (Library, Collection, Saved search, Special rows, ... Item, Annotation), shown whenever
// the list holds a bookmark, and a Place row (My Library and each group the bookmarks point into) comes next
// when two or more places are present. Both apply to every bookmark; the item rows (colour, type, tag, author)
// are as before. The reader's bookmark popup draws the same two rows with the same helper.
//
// The runner's own bookmarks.json holds this spec's entries while it runs (put back after); the group (a
// made-up id below 1,000,000, as coll-funnel.spec.js makes one), the collection and the item it makes are
// erased at the end.

describe("Weavero — bookmark filter: the Kind and Place rows", function () {
    this.timeout(60000);
    let wv, lib, win, doc, L, G, col, item;
    let savedTree = null;
    const P = "WVBMK ";
    const made = [];
    const now = () => new Date().toISOString();
    const fixture = () => [
        { id: "wvbmk-l1", type: "library", libraryID: L, label: P + "Mine 1", created: now() },
        { id: "wvbmk-l2", type: "library", libraryID: L, label: P + "Mine 2", created: now() },
        { id: "wvbmk-f", type: "folder", name: P + "Folder", expanded: false, created: now(), children: [
            { id: "wvbmk-c", type: "collection", libraryID: L, collectionKey: col.key, label: P + "Coll", created: now() },
        ] },
    ];
    const groupBm = () => ({ id: "wvbmk-g", type: "library", libraryID: G.libraryID, label: P + "Group", created: now() });
    const setStore = (nodes) => { wv._bmDoc.bookmarks.splice(0, wv._bmDoc.bookmarks.length, ...nodes); wv._bmAttBmSet = null; };
    const clearChips = () => { wv._bmLibChipStateBag = null; };
    const fs = () => wv._bmPopupFs();
    const sf = () => wv._bmPopupSurface(win);
    const listIDs = () => {
        const v = wv._bmListView(fs());
        return v.nodes.map((n) => n.id).sort();
    };
    const render = () => {
        const bar = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        wv._bmRenderLibChipBar(doc, win, bar, sf());
        return bar;
    };
    const click = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
    const kinds = (bar) => Array.from(bar.querySelectorAll('[data-wv-bm-row="kind"] [data-wv-kind]')).map((c) => c.getAttribute("data-wv-kind"));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_bmInit", "_bmPersistSilent", "_bmLibChipFacets", "_bmRenderLibChipBar", "_bmListView", "_bmPopupFs",
            "_bmPopupSurface", "_bmChipsOnOf", "_wvBmRenderKindPlaceRows", "_wvBmPlaceOf", "_wvBmNodeTypeCategory",
            "_wvBmNodeMatchesChips", "_wvReaderBmChipFacets"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        L = Zotero.Libraries.userLibraryID;
        const g = /** @type {any} */ (new Zotero.Group());
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        g.id = Zotero.Utilities.rand(100000, 1000000); g.name = P + "Group"; g.description = "";
        g.editable = true; g.filesEditable = true; g.version = Zotero.Utilities.rand(1000, 10000); g.archived = false;
        await g.saveTx();
        G = g; made.push(g);
        col = new Zotero.Collection({ libraryID: L, name: P + "Coll" }); await col.saveTx(); made.unshift(col);
        item = await wvT.createItem("book", { title: P + "Book" }); made.unshift(item);
        item.addTag(P + "tag"); await item.saveTx();
        await wv._bmInit();
        savedTree = JSON.parse(JSON.stringify(wv._bmDoc.bookmarks));
        setStore(fixture());
        await wv._bmPersistSilent();
        clearChips();
    });

    after(async function () {
        clearChips();
        try { if (savedTree) { setStore(savedTree); await wv._bmPersistSilent(); } } catch (e) {}
        try { wv._wvUndoClear(wv._wvBmUndoScope("lib")); } catch (e) {}
        for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
    });

    it("a list of only library and collection bookmarks shows the Kind row, not the empty message", () => {
        setStore(fixture());
        const f = wv._bmLibChipFacets();
        assert.equal(f.bmTypes.get("library"), 2, "two library bookmarks");
        assert.equal(f.bmTypes.get("collection"), 1, "the collection inside its folder counts");
        assert.isFalse(f.bmTypes.has("folder"), "a folder is no kind");
        const bar = render();
        assert.isNull(bar.querySelector(".wv-bm-chip-bar-lib-empty"), "no empty message: " + bar.textContent);
        assert.deepEqual(kinds(bar), ["library", "collection"], "the kinds present, in the row's order");
        const chip = bar.querySelector('[data-wv-kind="library"]');
        assert.isTrue(chip.classList.contains("wv-filter-opt") && chip.classList.contains("wv-filter-opt-icon"), "the colour and type rows' icon chip");
        assert.equal(chip.getAttribute("title"), lib.wvStr("weavero-bm-filter-kind-tip", { kind: "library", count: 2 }));
        assert.ok(chip.querySelector("svg path"), "Zotero's library icon drawn (DOMParser path in the chrome window)");
        assert.isNull(bar.querySelector('[data-wv-bm-row="place"]'), "one place only (My Library): no Place row, as the authors row");
    });

    it("an empty list keeps the empty message", () => {
        setStore([{ id: "wvbmk-ef", type: "folder", name: P + "Empty", expanded: false, created: now(), children: [] }]);
        const bar = render();
        assert.ok(bar.querySelector(".wv-bm-chip-bar-lib-empty"), "the message");
        assert.equal(bar.querySelector(".wv-bm-chip-bar-lib-empty").textContent, lib.wvStr("weavero-bm-filter-none"));
        setStore(fixture());
    });

    it("a Kind chip filters: click shows only that kind, Alt+click hides it; folders are not kinds", () => {
        setStore(fixture());
        clearChips();
        let bar = render();
        click(bar.querySelector('[data-wv-kind="collection"]'));
        assert.isTrue(wv._bmChipsOnOf(fs()), "a chip on");
        assert.deepEqual(listIDs(), ["wvbmk-c"], "only the collection bookmark (out of its folder, the filtered list is flat)");
        assert.equal(bar.querySelector('[data-wv-kind="collection"]').getAttribute("data-selected"), "true", "re-rendered selected");
        click(bar.querySelector('[data-wv-kind="collection"]'));
        assert.isFalse(wv._bmChipsOnOf(fs()), "a second click takes it off");
        click(bar.querySelector('[data-wv-kind="collection"]'), true);
        assert.deepEqual(listIDs(), ["wvbmk-l1", "wvbmk-l2"], "Alt+click: everything but the collection");
        assert.equal(bar.querySelector('[data-wv-kind="collection"]').getAttribute("data-excluded"), "true");
        click(bar.querySelector('[data-wv-kind="collection"]'));
        assert.isFalse(wv._bmChipsOnOf(fs()), "a plain click on the excluded kind takes it off");
        clearChips();
        bar = render();
        assert.isNull(bar.querySelector("[data-selected], [data-excluded]"), "cleared");
    });

    it("the Place row appears with two places, My Library first, and its chips filter every kind", () => {
        setStore(fixture().concat([groupBm()]));
        clearChips();
        const bar = render();
        const row = bar.querySelector('[data-wv-bm-row="place"]');
        assert.ok(row, "a Place row");
        const chips = Array.from(row.querySelectorAll("[data-wv-place]"));
        assert.deepEqual(chips.map((c) => c.getAttribute("data-wv-place")), [String(L), String(G.libraryID)], "My Library first");
        assert.equal(chips[0].textContent, String(/** @type {any} */ (Zotero.Libraries.get(L)).name), "the library's name");
        assert.equal(chips[1].textContent, P + "Group");
        assert.isTrue(chips[0].classList.contains("wv-bm-chip"), "the tags and authors rows' text chip");
        assert.equal(chips[0].getAttribute("title"), lib.wvStr("weavero-bm-filter-place-tip", { name: chips[0].textContent, count: 3 }));
        const order = Array.from(bar.children).map((r) => r.getAttribute("data-wv-bm-row"));
        assert.deepEqual(order.slice(0, 2), ["kind", "place"], "Kind first, Place second");
        click(chips[1]);
        assert.deepEqual(listIDs(), ["wvbmk-g"], "the group only");
        click(bar.querySelector('[data-wv-place="' + G.libraryID + '"]'), true);
        assert.deepEqual(listIDs(), ["wvbmk-c", "wvbmk-l1", "wvbmk-l2"], "Alt+click: all but the group's");
        click(bar.querySelector('[data-wv-place="' + G.libraryID + '"]'));
        assert.isFalse(wv._bmChipsOnOf(fs()), "a plain click on the excluded place takes it off");
        clearChips();
    });

    it("item rows unchanged: a tag chip still shows only bookmarked items; Kind adds Item; Kind and tag combine", () => {
        setStore(fixture().concat(/** @type {any[]} */ ([{ id: "wvbmk-i", type: "item", libraryID: L, itemKey: item.key, label: P + "Book", created: now() }])));
        clearChips();
        const f = wv._bmLibChipFacets();
        assert.equal(f.tags.get(P + "tag").count, 1, "the tag counted as before");
        assert.equal(f.colors.size + f.types.size, 0, "no annotation: no colour or type row");
        let bar = render();
        assert.deepEqual(kinds(bar), ["library", "collection", "item"]);
        const tagChip = () => Array.from(bar.querySelectorAll(".wv-bm-tags-row .wv-bm-chip")).find((c) => c.textContent === P + "tag");
        assert.ok(tagChip(), "the tag row, as before");
        click(tagChip());
        assert.deepEqual(listIDs(), ["wvbmk-i"], "a tag include hides the library and collection bookmarks, as before");
        click(tagChip());
        click(tagChip(), true);
        assert.deepEqual(listIDs(), ["wvbmk-c", "wvbmk-l1", "wvbmk-l2"], "a tag exclude keeps them, as before");
        clearChips();
        bar = render();
        click(bar.querySelector('[data-wv-kind="library"]'));
        click(tagChip());
        assert.deepEqual(listIDs(), [], "Kind AND tag: a library bookmark carries no tag");
        clearChips();
    });

    it("the categories and places of every node kind the store holds", () => {
        const cat = (n) => wv._wvBmNodeTypeCategory(n);
        assert.equal(cat({ type: "library", libraryID: L }), "library");
        assert.equal(cat({ type: "collection", libraryID: L, collectionKey: "X" }), "collection");
        assert.equal(cat({ type: "treerow", rowID: "S12", libraryID: L }), "search", "a saved search");
        for (const r of ["U1", "D1", "T1", "P1", "Y1", "F"]) assert.equal(cat({ type: "treerow", rowID: r }), "special", r);
        assert.equal(cat({ type: "url", url: "https://example.org" }), "link");
        assert.equal(cat({ type: "position" }), "pin");
        assert.isNull(cat({ type: "folder", children: [] }), "a folder is no kind");
        assert.equal(wv._wvBmPlaceOf({ type: "collection", libraryID: 7 }), 7);
        assert.isNull(wv._wvBmPlaceOf({ type: "url", url: "x" }), "a link is nowhere");
        assert.isNull(wv._wvBmPlaceOf({ type: "treerow", rowID: "F", libraryID: null }), "the Feeds row");
        assert.equal(wv._wvBmPlaceOf({ type: "text", srcLibraryID: 9, srcItemKey: "K" }, 1), 9, "another document's text: its source");
        assert.equal(wv._wvBmPlaceOf({ type: "page" }, 3), 3, "a This Document page: the reader's attachment");
    });

    it("an older chip state without Kind or Place sets still matches (the reader's, the orphan spec's)", () => {
        const st = { colors: new Set(), types: new Set(), authors: new Set(), tags: new Set() };
        assert.isTrue(wv._wvBmNodeMatchesChips({ type: "library", libraryID: L }, st));
        const st2 = Object.assign({}, st, { places: new Set([String(L)]) });
        assert.isTrue(wv._wvBmNodeMatchesChips({ type: "position" }, st2, L), "a This Document pin in the reader's library");
        assert.isFalse(wv._wvBmNodeMatchesChips({ type: "position" }, st2, L + 1000), "in another");
        assert.isFalse(wv._wvBmNodeMatchesChips({ type: "url", url: "x" }, st2), "a link has no place: fails a Place include");
    });

    it("the reader's popup counts the same Kind and Place facets and draws the same rows (HTML document: innerHTML path)", async () => {
        setStore(fixture().concat([groupBm()]));
        await wvT.withPref("weavero.readerBmScope", "library", async () => {
            const f = wv._wvReaderBmChipFacets({ itemID: 0 });
            assert.equal(f.bmTypes.get("library"), 3, "the library bookmarks, as the library popup");
            assert.equal(f.bmTypes.get("collection"), 1);
            assert.equal(f.places.size, 2, "two places");
            const hdoc = doc.implementation.createHTMLDocument("");
            const bar = hdoc.createElement("div");
            hdoc.body.appendChild(bar);
            const st = wv._wvReaderBmChipBag({}).library;
            wv._wvBmRenderKindPlaceRows(hdoc, bar, f, st, () => hdoc.createElement("div"), () => {});
            assert.deepEqual(kinds(bar), ["library", "collection"]);
            assert.ok(bar.querySelector('[data-wv-kind="collection"] svg path'), "the icon drawn");
            assert.equal(bar.querySelectorAll('[data-wv-bm-row="place"] [data-wv-place]').length, 2);
        });
        setStore(fixture());
    });
});
