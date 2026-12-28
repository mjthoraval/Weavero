/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// The filter panel shows the state it stands for (review of dev.349, 2026-12-26).
describe("Weavero — the filter panel follows its library and its filter", function () {
    this.timeout(90000);
    let wv, win, doc, G, mine, theirs;
    const L = () => Zotero.Libraries.userLibraryID;
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    const popup = () => doc.getElementById("wv-filter-popup");
    const inner = () => { const p = popup(); return p && p.querySelector(".wv-filter-panel-inner"); };
    const close = async () => { const p = popup(); if (p && p.state !== "closed") p.hidePopup(); await wvT.waitFor(() => { const x = popup(); return !x || x.state === "closed" || null; }, 5000, 50); };
    async function open() {
        await close();
        inWin(() => wv._openFilterPanel());
        const p = await wvT.waitFor(() => { const x = popup(); return x && x.state === "open" && x.querySelector(".wv-filter-popup-headbar") ? x : null; }, 10000, 50);
        assert.isOk(p, "the filter panel opened");
        return p;
    }
    /** The tags the Tag search lists, of the two invented ones. */
    const tags = () => {
        inner().querySelector(".wv-filter-search-input").dispatchEvent(new win.FocusEvent("focus"));
        const t = inner().querySelector(".wv-filter-tag-list").textContent;
        return ["wvpaneltag-mine", "wvpaneltag-theirs"].filter((x) => t.includes(x)).join(" ");
    };
    const go = async (id) => {
        await win.ZoteroPane.collectionsView.selectLibrary(id);
        const iv = () => win.ZoteroPane.itemsView;
        await wvT.waitFor(() => ((iv().rowProvider || iv()).collectionTreeRows || []).every((r) => r.ref.libraryID === id) || null, 10000, 50);
    };
    const clickPDF = () => inner().querySelector("button.wv-filter-opt-icon > span[data-item-type='attachmentPDF']").parentElement.click();

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); doc = win.document;
        G = new Zotero.Group();
        // A made-up id below 1,000,000: never one of the maintainer's real groups.
        G.id = Zotero.Utilities.rand(100000, 1000000); G.name = "WV invented group"; G.description = "";
        G.editable = true; G.filesEditable = true; G.version = 1; G.archived = false;
        await G.saveTx();
        const mk = async (lib, tag) => { const it = new Zotero.Item("book"); it.libraryID = lib; it.setField("title", "wv panel"); it.addTag(tag); await it.saveTx({ skipSelect: true }); return it; };
        mine = await mk(L(), "wvpaneltag-mine"); theirs = await mk(G.libraryID, "wvpaneltag-theirs");
        wv._unifiedSearchMode = "tag";
    });
    beforeEach(async function () {
        await close();
        await go(L());
        inWin(() => wv._clearAllFilters());
    });
    after(async function () {
        await close();
        inWin(() => wv._clearAllFilters());
        await go(L());
        await wvT.erase(mine, theirs);
        if (G) await G.eraseTx();
    });

    it("the tags of a library read slowly do not take the place of those of the library the panel is opened on", async function () {
        const collect = wv._collectAnnotationTags;
        let give;
        const held = new Promise((r) => { give = r; });
        wv._collectAnnotationTags = async function (lib) { const t = await collect.call(this, lib); if (lib === L()) await held; return t; };
        try {
            await open();   // My Library, whose tags do not come
            await close();
            await go(G.libraryID);
            await open();
            await wvT.waitFor(() => tags() || null, 5000, 50);
            assert.strictEqual(tags(), "wvpaneltag-theirs", "the group's");
            give();
            await wvT.sleep(300);   // fixed-wait: the late answer is in
            clickPDF();   // any filter click draws the panel again
            await wvT.sleep(400);   // fixed-wait: the list is drawn again
            assert.strictEqual(tags(), "wvpaneltag-theirs", "the group's still, once My Library's have come");
        }
        finally { give(); wv._collectAnnotationTags = collect; }
    });

    it("a type picked in the Item Type list shows the Clear buttons", async function () {
        await open();
        const clear = () => ["wv-filter-clear-btn", "wv-filter-clear-icon"].map((x) => popup().querySelector("." + x).style.visibility);
        assert.deepEqual(clear(), ["hidden", "hidden"], "no filter: hidden");
        const book = await wvT.waitFor(() => { const i = inner().querySelector(".wv-itype-overlay button.wv-filter-opt [data-item-type='book']"); return i && i.parentElement; }, 5000, 50);
        assert.isOk(book, "fixture: Book in the list");
        book.click();
        assert.deepEqual(inWin(() => wv._activeGroup().itemType), ["book"], "fixture: the filter is set");
        assert.deepEqual(clear(), ["", ""], "shown");
    });
});
