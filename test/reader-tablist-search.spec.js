/* global describe, it, before, after, assert, Zotero */

// The reader window's tab list (the clone of the main tabs menu) has a
// "Search Tabs" box (survey 2026-10-06, smaller bugs). Since the list is
// built by the shared main-window code, nothing read the stored query: the
// box filtered nothing. Issue #78 (plan H6): the query now goes through the
// main window's matcher, in the shared post-pass -- the row's title and its
// item's data (titles, creators, year, tags), never the row's whole text, so
// the annotation badge's digits and a "why" label no longer match.

describe("Weavero — reader window tab list: the search box filters rows", function () {
    this.timeout(30000);
    let wv, win, doc, tagged, savedLf;
    const TAG = "wvreadertabsquux";

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWTRenderTabListPanel", "_wvApplyTabsMenuRowFilters", "_wvTmTypedText", "_wvTmPanelDrop", "_wvWTPanelState"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        tagged = await wvT.createItem("book", { title: "WV-TEST reader list plain heading" });
        tagged.addTag(TAG);
        await tagged.saveTx();
        savedLf = wv._tabsMenuLibraryFilter;
        wv._tabsMenuLibraryFilter = new Map();
    });

    after(async function () {
        wv._tabsMenuLibraryFilter = savedLf;
        await wvT.erase(tagged);
    });

    /** A stand-in for the reader window's panel and list, its rows built as
     *  the shared code builds them (a `.title` holding the title's label).
     *  @param {Array<{attrs: Record<string, string>, title: string, badge?: string, why?: string}>} rows */
    const mkPanel = (rows) => {
        const panel = doc.createElement("div");
        panel.id = "wv-window-tablist-panel";
        const list = doc.createElement("div");
        list.id = "wv-wtl-list";
        panel.appendChild(list);
        for (const r of rows) {
            const row = doc.createElement("div");
            row.className = "row";
            for (const [k, v] of Object.entries(r.attrs)) row.setAttribute(k, v);
            const name = doc.createElement("div");
            name.className = "zotero-tabs-menu-entry title";
            const lab = doc.createElement("label");
            lab.textContent = r.title;
            name.appendChild(lab);
            if (r.why) {
                const why = doc.createElement("span");
                why.className = "wv-tabs-menu-why";
                why.textContent = r.why;
                name.appendChild(why);
            }
            row.appendChild(name);
            if (r.badge) {
                const badge = doc.createElement("span");
                badge.className = "wv-tabs-menu-anncount";
                badge.textContent = r.badge;
                row.appendChild(badge);
            }
            list.appendChild(row);
        }
        return { panel, list };
    };

    /** The rows a query hides, through the render's own post-pass.
     *  @param {string} query @param {Parameters<typeof mkPanel>[0]} rows */
    const hiddenFor = (query, rows) => {
        const { panel, list } = mkPanel(rows);
        wv._wvWTPanelState = () => ({ search: query });
        try {
            wv._wvApplyTabsMenuRowFilters(panel);
            return [...list.querySelectorAll(".row")]
                .filter(r => r.classList.contains("wv-tabs-menu-row-hidden"))
                .map(r => r.querySelector(".title > label").textContent);
        }
        finally {
            delete wv._wvWTPanelState;
            wv._wvTmPanelDrop(panel);
        }
    };

    const BASE = [
        { attrs: { "data-tab-id": "zotero-pane" }, title: "My Library" },
        { attrs: { "data-tab-id": "t1" }, title: "Alpha Paper" },
        { attrs: { "data-wv-library": "1" }, title: "Beta Book" },
    ];

    it("the render runs the main window's matcher in the shared post-pass (H6)", () => {
        const src = wvT.src("_wvWTRenderTabListPanel");
        assert.isAbove(src.search(wvT.code("_wvApplyTabsMenuRowFilters(panel)")), -1, "the shared post-pass runs");
        assert.strictEqual(src.indexOf("_wvWTApplySearch"), -1, "no text-only search of its own");
        assert.isUndefined(wv._wvWTApplySearch, "the old whole-text search is gone");
        assert.include(wvT.src("_wvTmTypedText"), "_wvWTPanelState", "the matcher reads the reader box's query");
    });

    it("rows without the query are hidden, case-insensitively; an empty query hides nothing", () => {
        assert.deepEqual(hiddenFor("aLPh", BASE), ["My Library", "Beta Book"]);
        assert.deepEqual(hiddenFor("  ", BASE), []);
        assert.deepEqual(hiddenFor("", BASE), []);
    });

    it("the annotation badge and a why label do not feed the match", () => {
        const rows = [
            { attrs: { "data-tab-id": "t2" }, title: "Gamma Paper", badge: "42" },
            { attrs: { "data-wv-library": "1" }, title: "Delta Book", why: "tag “zeta”" },
        ];
        assert.deepEqual(hiddenFor("42", rows), ["Gamma Paper", "Delta Book"], "badge digits match nothing");
        assert.deepEqual(hiddenFor("zeta", rows), ["Gamma Paper", "Delta Book"], "a label's words match nothing");
        assert.deepEqual(hiddenFor("gamma", rows), ["Delta Book"], "the title still matches");
    });

    it("a tag-only match stays", () => {
        const rows = [
            { attrs: { "data-wv-library": String(tagged.libraryID), "data-wv-itemid": String(tagged.id) }, title: "Renamed tab title" },
            { attrs: { "data-tab-id": "t3" }, title: "Epsilon Paper" },
        ];
        assert.deepEqual(hiddenFor(TAG, rows), ["Epsilon Paper"], "the tagged item's row is kept by its tag");
    });
});
