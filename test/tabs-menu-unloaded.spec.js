/* global wvT */
// Issue #78 plan commit 6b (F3, F4, F8; U6's stubbed spec), pre-existing:
// Zotero.Items.get THROWS for an item whose library is not loaded yet
// (UnloadedDataException, xpcom/data/dataObjects.js `get`) and answers false
// for a deleted one. The List all Tabs read each section's records inside ONE
// try: one unloaded item dropped every row after it (saved windows: every
// section; sessions: the session's body), and the native list's itemless test
// answered "Zotero can draw it", so Zotero's own pass threw at that tab and the
// list ended there. Now: NOT LOADED -> a row from the stored title carrying the
// record's library and item id; GONE -> left out, as before (a saved window says it:
// saved-window-docs.spec.js).
//
// The "not loaded" state is stubbed (Items.get throws for one id, as Zotero
// does for an unloaded group library), never made by touching a real group.

describe("Weavero -- List all Tabs: a tab whose library is not loaded keeps its section", function () {
    this.timeout(30000);
    let wv, lib, a, b;
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

    // Items.get throws for `id`, as for an unloaded library.
    const stubUnloaded = (id) => {
        const Items = /** @type {any} */ (Zotero.Items);
        const Z = /** @type {any} */ (Zotero);
        const had = own(Items, "get");
        const prev = Items.get;
        Items.get = function (ids) {
            const list = Array.isArray(ids) ? ids : [ids];
            if (list.some((x) => Number(x) === id)) {
                throw new Z.Exception.UnloadedDataException("Item " + id + " not yet loaded");
            }
            return prev.apply(this, arguments);
        };
        return () => {
            if (had) Items.get = prev;
            else delete Items.get;
        };
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const k of ["wvTabsMenuItemOf", "wvTabsMenuUnloadedRow", "wvTabsMenuItemless"]) {
            if (!lib || typeof lib[k] !== "function") wvT.absent("lib." + k);
        }
        a = await wvT.createItem("journalArticle", { title: "WV-TEST unloaded A" });
        b = await wvT.createItem("journalArticle", { title: "WV-TEST loaded B" });
    });

    after(async function () {
        await wvT.erase(a, b);
    });

    it("the helpers tell loaded, not loaded and gone apart", () => {
        const restore = stubUnloaded(a.id);
        try {
            assert.strictEqual(lib.wvTabsMenuItemOf(a.id), "unloaded");
            assert.strictEqual(lib.wvTabsMenuItemOf(b.id), b, "a loaded item comes back as itself");
            assert.isNull(lib.wvTabsMenuItemOf(987654321), "an unknown (deleted) id is gone");
            assert.isNull(lib.wvTabsMenuItemOf(null));
            const row = lib.wvTabsMenuUnloadedRow(a.id, "Stored title");
            assert.strictEqual(row.libraryID, a.libraryID, "the record's library, known before the load");
            assert.strictEqual(row.itemID, a.id);
            assert.strictEqual(row.title, "Stored title");
            assert.isNull(row.item);
        }
        finally { restore(); }
    });

    it("Zotero's own list leaves a not-loaded tab to Weavero's itemless rows (its pass would throw there)", () => {
        const ZT = wvT.win().Zotero_Tabs;
        const restore = stubUnloaded(a.id);
        try {
            assert.isTrue(lib.wvTabsMenuItemless(ZT, { id: "wv-test-tab", type: "reader-unloaded", data: { itemID: a.id } }),
                "not loaded: drawn as an itemless row");
            assert.isFalse(lib.wvTabsMenuItemless(ZT, { id: "wv-test-tab2", type: "reader-unloaded", data: { itemID: b.id } }),
                "loaded: Zotero draws it");
        }
        finally { restore(); }
    });

    it("saved windows: a not-loaded tab is drawn from its stored title and the tabs after it stay", () => {
        wvT.method("_wvSavedWindowsSections");
        const entries = [{
            id: "wv-test-saved", kind: "reader", sessionId: null, name: "WV-TEST saved",
            tabs: [
                { itemID: a.id, title: "Stored A" },
                { itemID: b.id, title: "WV-TEST loaded B" },
                { itemID: 987654321, title: "Gone" },
            ],
        }];
        if (own(wv, "_wvSavedWindowsList")) throw new Error("an earlier stub of _wvSavedWindowsList was left on the instance");
        wv._wvSavedWindowsList = () => entries;
        const restore = stubUnloaded(a.id);
        try {
            const secs = wv._wvSavedWindowsSections(null);
            const sec = secs.find((s) => (s.tabs || []).some((t) => t.itemID === a.id || t.item === b));
            assert.isOk(sec, "the saved window's section is still there: " + JSON.stringify(secs.map((s) => s.label)));
            assert.lengthOf(sec.tabs, 3, "the not-loaded tab, the one after it, and the gone one, which says so");
            assert.isTrue(sec.tabs[2].missing === true && sec.tabs[2].item === null);
            const ua = sec.tabs[0];
            assert.isTrue(ua.unloaded === true && ua.item === null, "the first tab is the not-loaded one");
            assert.strictEqual(ua.title, "Stored A");
            assert.strictEqual(ua.libraryID, a.libraryID);
            assert.strictEqual(sec.tabs[1].item, b, "the tab after it is drawn");
        }
        finally {
            restore();
            delete wv._wvSavedWindowsList;
        }
    });

    it("sessions: a not-loaded tab is a row of its library, and the session's body is not cut there", () => {
        wvT.method("_wvTabSessionRenderTabRows");
        const win = wvT.win();
        const doc = win.document;
        const panel = doc.getElementById("zotero-tabs-menu-panel");
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.style.position = "fixed";
        box.style.left = "-2000px";
        doc.documentElement.appendChild(box);
        const sess = { id: "wv-test-sess", name: "WV-TEST", windows: [{ kind: "main", tabs: [
            { libraryID: a.libraryID, itemKey: a.key, title: "Stored A" },
            { libraryID: b.libraryID, itemKey: b.key, title: "Stored B" },
        ] }] };
        const restore = stubUnloaded(a.id);
        try {
            wv._wvTabSessionRenderTabRows(doc, box, sess, panel);
            const rows = Array.from(box.querySelectorAll(".row"));
            const ra = rows.find((r) => r.getAttribute("data-wv-itemid") === String(a.id));
            const rb = rows.find((r) => r.getAttribute("data-wv-itemid") === String(b.id));
            assert.isOk(ra, "the not-loaded tab has its row: " + rows.map((r) => r.textContent).join(" | "));
            assert.isOk(rb, "the tab after it has its row");
            assert.strictEqual(ra.getAttribute("data-wv-unloaded"), "true");
            assert.strictEqual(ra.getAttribute("data-wv-library"), String(a.libraryID), "filtered as a row of its library");
            assert.include(ra.textContent, "Stored A", "drawn from the stored title");
        }
        finally { restore(); box.remove(); }
    });
});
