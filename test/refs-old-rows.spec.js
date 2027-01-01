/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The References section of the library's pane while the list of the paper selected is still to come: never the rows of the paper before
// (seen by reading, 31 Dec 2026: a list from Crossref of more than 100 references is matched in steps, and its section is in view
// meanwhile). Invented papers; nothing is asked online.

describe("Weavero — References: another paper's rows go while this one's are to come", function () {
    this.timeout(120000);
    let wv, L, win, user, was = null, fourBack = null, A, B, S, open = null;
    const made = [], LONG = 101, D = (x) => "10.5555/wv-or-" + x;

    async function article(title, date, first, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = user;
        it.setField("title", title);
        it.setField("date", date);
        it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: first, firstName: "X." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    const sec = () => { const d = Array.from(win.document.querySelectorAll("item-details")).find((x) => (x.tabType === "library" || x.closest("#zotero-item-pane")) && x.getBoundingClientRect().width > 0); return d && d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]'); };
    const rows = () => Array.from(sec() ? sec().querySelectorAll("[data-wv-refs-entry]") : []);
    const words = () => rows().map((r) => r.textContent).join("\n");
    const chips = () => (sec() ? sec().querySelectorAll(".wv-refs-chips [data-kind]").length : -1);
    const entry = (i, text) => ({ text: "[" + (i + 1) + "] " + text, label: "[" + (i + 1) + "]", rects: [[0, 1, 1, 2, 2]] });

    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        win = Zotero.getMainWindow();
        user = Zotero.Libraries.userLibraryID;
        A = await article("Puddles on a flat roof", "2011", "Ostrander", D("a"));
        B = await article("Frost on a garden wall", "2013", "Pellworm", D("b"));
        S = await article("Hail on a tin shed", "2015", "Tarrowby", D("s"));
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew();
        for (const it of [A, B, S]) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: it.getCreators()[0].lastName, DOI: it.getField("DOI"), pdf: false });
        was = { rix: wv._wvRefsIx };
        wv._wvRefsIx = rix;
        const proto = Object.getPrototypeOf(wv);
        const list = new Map([[A.id, [entry(0, "Quillfeather, R. 1998 Water on tar. J. Test 1, 2."), entry(1, "Ostrander, X. 2003 Gutters. J. Test 2, 3."), entry(2, "Rookwood, S. 2007 Tiles in the rain. J. Test 3, 4.")]],
            [B.id, Array.from({ length: LONG }, (_, i) => entry(i, "Silverlock, T. " + (1900 + i) + " Ice of the winter number " + i + ". J. Test 5, " + i + "."))],
            [S.id, [entry(0, "Umberslade, V. 1987 Tin in the wind. J. Test 6, 1."), entry(1, "Wexcombe, Y. 1991 Hail by night. J. Test 6, 2.")]]]);
        // Each has its list as Crossref's: known under the item's own id.
        const ctx = new Map([A, B, S].map((it) => [it.id, { wvLib: true, wvOnline: it.getField("DOI").toLowerCase(), wvWhy: "nopdf", itemID: it.id, libItemID: it.id, _window: win, tabID: null, type: "pdf" }]));
        wv._wvRefsOnlineEntries = function (doi) { const it = [A, B, S].find((x) => x.getField("DOI").toLowerCase() === doi); return it ? list.get(it.id) : proto._wvRefsOnlineEntries.call(this, doi); };
        wv._wvRefsLibCtx = function (item, w) {
            const c = item && ctx.get(item.id);
            if (!c) return proto._wvRefsLibCtx.call(this, item, w);
            (this._wvRefsEntriesNow || (this._wvRefsEntriesNow = new Map())).set(item.id, list.get(item.id));
            return c;
        };
        wv._wvRefsOnlineDraw = () => {};
        // The long list's matching, held back: as on a slow computer, or while the library's index is still to be read.
        const gate = new Promise((r) => { open = r; });
        wv._wvRefsDocRowsBuild = async function (...a) { await gate; return proto._wvRefsDocRowsBuild.apply(this, a); };
    });
    after(async function () {
        if (open) open();
        for (const k of ["_wvRefsOnlineEntries", "_wvRefsLibCtx", "_wvRefsOnlineDraw", "_wvRefsDocRowsBuild", "_wvRefsIndexEnsure"]) delete wv[k];
        for (const it of made) { if (wv._wvRefsEntriesNow) wv._wvRefsEntriesNow.delete(it.id); if (wv._wvRefsRowCache) wv._wvRefsRowCache.delete(it.id); }
        if (was) wv._wvRefsIx = was.rix;
        await wvT.erase(...made.slice().reverse());
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    async function showsA(msg) {
        await win.ZoteroPane.selectItem(A.id);
        assert.ok(await wvT.waitFor(() => sec() && !sec().hidden && rows().length === 3 && words().includes("Quillfeather"), 20000, 20), msg + ": " + rows().length + " rows, " + words().slice(0, 200));
        assert.ok(await wvT.waitFor(() => chips() > 0, 5000, 20), msg + ": its filters, " + chips());
    }

    it("a list of 101 references from Crossref, not matched yet: the rows and the filters of the paper before are gone; back on that one, they are there", async function () {
        await showsA("the first paper");
        await win.ZoteroPane.selectItem(B.id);
        assert.ok(await wvT.waitFor(() => sec() && sec().item && sec().item.id === B.id && !sec().hidden, 10000, 20), "fixture: the second paper's section is in view");
        assert.ok(await wvT.waitFor(() => !rows().length, 3000, 20), "still the first paper's rows: " + words().slice(0, 200));
        assert.isBelow(chips(), 1, "nor its filters");
        await showsA("back on the first");
    });

    it("then, once it is matched, its own rows", async function () {
        await showsA("the first paper");
        await win.ZoteroPane.selectItem(B.id);
        open();
        assert.ok(await wvT.waitFor(() => rows().length === LONG && words().includes("winter number 100"), 20000, 20), "its rows: " + rows().length);
        assert.notInclude(words(), "Quillfeather");
        assert.ok(await wvT.waitFor(() => chips() > 0, 5000, 20), "its filters");
        await showsA("back on the first");
    });

    it("the library's index not ready: the rows of the paper before go at once, not only when the line that says so comes a second later", async function () {
        await showsA("the first paper");
        const ix = wv._wvRefsIx;
        let ready = null;
        const late = new Promise((r) => { ready = r; });
        wv._wvRefsIndexEnsure = () => late;
        wv._wvRefsIx = null;
        try {
            await win.ZoteroPane.selectItem(S.id);
            const at = Date.now();
            assert.ok(await wvT.waitFor(() => sec() && sec().item && sec().item.id === S.id && !sec().hidden, 10000, 10), "fixture: the second paper's section is in view");
            assert.ok(await wvT.waitFor(() => !words().includes("Quillfeather"), 600, 10), "still the first paper's rows after " + (Date.now() - at) + " ms: " + words().slice(0, 200));
            assert.isBelow(chips(), 1, "nor its filters");
        }
        finally { wv._wvRefsIx = ix; delete wv._wvRefsIndexEnsure; ready(ix); }
        wv._wvRefsSecRefreshFor(null);
        assert.ok(await wvT.waitFor(() => rows().length === 2 && words().includes("Umberslade"), 20000, 20), "its own rows, once it is ready: " + words().slice(0, 200));
        await showsA("back on the first");
    });
});
