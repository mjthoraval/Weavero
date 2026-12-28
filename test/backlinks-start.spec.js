/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The links index at a start (review of notes and links, 2026-12-23):
//  - a group's items are not loaded until something opens the group, and
//    Zotero.Items.get THROWS for them (xpcom/data/dataObjects.js `get`): the
//    build took "not loaded" for "gone", so the group's notes had no
//    backlinks, for the whole session. The build reads the keys Zotero knows
//    from the start, and loads no library; a list that names such an item
//    waits for its library;
//  - an edit made while the index is being built was read by nobody;
//  - a query that fails once left an empty index until the next start;
//  - a note's HTML writes "&" as "&amp;": undone once, where the index reads
//    the note, so a link opens and is copied as it was written.
//
// "Not loaded" is stubbed on the runner's own library, as in
// tabs-menu-unloaded.spec.js: never made by touching a real group.

describe("Weavero -- the links index at a start", function () {
    this.timeout(60000);
    let wv, P, A, T, N, C, S, lib, unstub = null, loud = null;
    /** The sections drawn by the cases themselves. */
    const mine = new Set();
    const Items = /** @type {any} */ (Zotero.Items);
    const DB = /** @type {any} */ (Zotero.DB);
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const put = (o, k, had, prev) => { if (had) o[k] = prev; else delete o[k]; };
    const sel = (it) => "zotero://select/library/items/" + it.key;

    /** The library as before anything opened it: Items.get throws for `items` until the library is waited for. */
    function stubUnloaded(items) {
        const ids = new Set(items.map((x) => x.id));
        const keep = [[Items, "get"], [lib, "waitForDataLoad"], [lib, "getDataLoaded"]].map(([o, k]) => [o, k, own(o, k), o[k]]);
        const st = { loaded: false, waits: 0, inPopup: false, popupWaits: 0 };
        const get = Items.get, loaded = lib.getDataLoaded;
        Items.get = function (x) {
            if (!st.loaded && (Array.isArray(x) ? x : [x]).some((y) => ids.has(Number(y)))) {
                throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item not yet loaded");
            }
            return get.apply(this, arguments);
        };
        lib.getDataLoaded = function (type) { return type === "item" && !st.loaded ? null : loaded.apply(this, arguments); };
        lib.waitForDataLoad = async function () { st.waits++; if (st.inPopup) st.popupWaits++; await wvT.sleep(20); st.loaded = true; };
        unstub = () => { for (const [o, k, had, prev] of keep) put(o, k, had, prev); unstub = null; };
        return st;
    }
    async function rebuild() {
        wv._wvBlIndex = null;
        // Counts are kept by the index's number, which starts again with a new index (only a spec makes one): a row drawn
        // while the items were being created had left its count under the same number.
        wv._wvBlCountCache = wv._wvLkCountCache = wv._wvExtCountCache = null;
        await wv._wvBlEnsure();
    }
    const direct = (it) => wv._wvBlDirect(it).map((s) => s.srcID).sort();
    async function mkNote(html, parentID) {
        const n = new Zotero.Item("note");
        n.libraryID = lib.libraryID;
        if (parentID) n.parentID = parentID;
        n.setNote(html);
        await n.saveTx();
        return n;
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvBlEnsure", "_wvBlDirect", "_wvLkOut", "_wvLkSectionCounts", "_wvBlOnItems"]) wvT.method(m);
        lib = Zotero.Libraries.get(Zotero.Libraries.userLibraryID);
        // The item pane's own Backlinks and Links sections wait for the same build, then ask for the library: counted with
        // the cases' (seen 2026-12-24, Zotero 11). Held still here, those already waiting let through first.
        const hooks = ["_wvBlHookAsyncRender", "_wvLkHookAsyncRender"].map((k) => [k, own(wv, k), wv[k]]);
        for (const [k, , f] of hooks) wv[k] = async function (o) { if (mine.has(o.body)) await f.apply(this, arguments); };
        loud = () => { for (const [k, had, f] of hooks) put(wv, k, had, f); loud = null; };
        await wv._wvBlEnsure();
        P = await wvT.createItem("journalArticle", { title: "WVBS Sample paper" });
        A = await wvT.createTestPDFItem("wvbs-a", { parentItemID: P.id });
        T = await wvT.createItem("book", { title: "WVBS Other book" });
        const uri = encodeURIComponent(JSON.stringify({ citationItems: [{ uris: [Zotero.URI.getItemURI(T)] }], properties: {} }));
        // S alone; C the paper's own child note, with a link inside its paper.
        S = await mkNote('<p>To <a href="' + sel(T) + '">the book</a> and <span class="citation" data-citation="' + uri
            + '">(<span class="citation-item">Other, 2020</span>)</span>.</p>');
        C = await mkNote('<p>In <a href="zotero://open-pdf/library/items/' + A.key + '?page=2">the file</a>.</p>', P.id);
        N = await mkNote("<p>Nothing yet.</p>");
    });

    afterEach(async function () {
        if (unstub) unstub();
    });

    after(async function () {
        if (loud) loud();
        await wvT.erase(S, C, N, T, A, P);
        await rebuild();
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("a library not opened yet: its notes' links and citations are backlinks, and nothing is loaded for it", async function () {
        const st = stubUnloaded([P, A, T, S, C, N]);
        await rebuild();
        assert.equal(st.waits, 0, "the build loads no library");
        unstub();
        assert.deepEqual(direct(T), [S.id, S.id], "the link and the citation");
        assert.deepEqual(direct(A), [C.id]);
        assert.isTrue(!!wv._wvBlDirect(A)[0].internal, "a link inside its own paper is still internal");
        assert.isFalse(!!wv._wvBlDirect(T)[0].internal);
        assert.deepEqual(wv._wvLkOut(S).map((r) => r.broken), [null, null], "nothing broken");
    });

    it("links to a library not opened yet: counted, not broken; the section loads it once and lists them", async function () {
        const st = stubUnloaded([T]);
        await rebuild();
        const c = wv._wvLkSectionCounts(S);
        assert.deepEqual([c.all, c.broken], [2, 0], "the header's counts");
        assert.equal(wv._wvLkCount(S), 2, "the column's");
        assert.equal(wv._wvLkBrokenCount(S), 0);
        assert.equal(st.waits, 0, "a count loads nothing");
        const doc = wvT.win().document;
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(body);
        mine.add(body);
        try {
            await wv._wvLkHookAsyncRender({ body, item: S, doc, setL10nArgs: () => {} });
            assert.equal(st.waits, 1, "the list waits for the library, once");
            assert.equal((body.textContent.match(/WVBS Other book/g) || []).length, 2, body.textContent);
        }
        finally { body.remove(); }
    });

    it("backlinks from a library not opened yet: the section loads it once and lists them", async function () {
        const st = stubUnloaded([S]);
        await rebuild();
        assert.equal(wv._wvBlCount(T), 2, "counted");
        assert.equal(st.waits, 0);
        const doc = wvT.win().document;
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(body);
        mine.add(body);
        try {
            await wv._wvBlHookAsyncRender({ body, item: T, doc, setL10nArgs: () => {} });
            assert.equal(st.waits, 1);
            assert.isAtLeast(body.querySelectorAll(".wv-bl-row").length, 2, body.innerHTML.slice(0, 400));
        }
        finally { body.remove(); }
    });

    it("the count's popup waits for the library too", async function () {
        const st = stubUnloaded([S]);
        await rebuild();
        const win = wvT.win();
        const panel = () => { const p = win.document.getElementById("weavero-panel"); return p && p.style.display === "block" && p.querySelector(".wv-count-popup") ? p : null; };
        // The popup's own waits: the item pane's Backlinks section may ask for the library at the same moment (seen
        // 2026-12-24, Zotero 11). It asks inside this call, and would again when it opens after the wait.
        const had = own(wv, "_wvOpenCountPopup"), open = wv._wvOpenCountPopup;
        wv._wvOpenCountPopup = function () { st.inPopup = true; try { return open.apply(this, arguments); } finally { st.inPopup = false; } };
        try {
            st.loaded = false;
            wv._wvOpenCountPopup("backlinks", T.id, { scope: "own", win, anchorRect: { left: 100, top: 100, right: 120, bottom: 116, width: 20, height: 16 } });
            const p = await wvT.waitFor(panel, 5000, 50);
            assert.isOk(p, "the popup opened");
            assert.equal(st.popupWaits, 1);
            assert.isAtLeast(p.querySelectorAll(".wv-bl-row").length, 2);
        }
        finally { put(wv, "_wvOpenCountPopup", had, open); const p = panel(); if (p) p.style.display = "none"; }
    });

    it("a note edited while the index is being built is in it", async function () {
        const had = own(DB, "queryAsync"), query = DB.queryAsync;
        let edited = null;
        DB.queryAsync = async function (sql) {
            const r = await query.apply(this, arguments);
            if (!edited && /FROM itemNotes n JOIN items/.test(String(sql))) {
                // The rows are read: this edit is not in them.
                N.setNote('<p>Now to <a href="' + sel(T) + '">the book</a>.</p>');
                edited = N.saveTx();
                await edited;
            }
            return r;
        };
        try { await rebuild(); }
        finally { put(DB, "queryAsync", had, query); }
        assert.isOk(edited, "edited during the build");
        assert.include(direct(T), N.id);
    });

    it("a note erased while the index is being built is not in it", async function () {
        const X = await mkNote('<p>To <a href="' + sel(T) + '">the book</a> again.</p>');
        const had = own(DB, "queryAsync"), query = DB.queryAsync;
        let done = false;
        DB.queryAsync = async function (sql) {
            const r = await query.apply(this, arguments);
            if (!done && /FROM itemNotes n JOIN items/.test(String(sql))) { done = true; await X.eraseTx(); }
            return r;
        };
        try { await rebuild(); }
        finally { put(DB, "queryAsync", had, query); }
        assert.isTrue(done);
        assert.notInclude(direct(T), X.id);
    });

    it("a query that fails once: the index is built all the same", async function () {
        const had = own(DB, "queryAsync"), query = DB.queryAsync;
        let failed = 0;
        DB.queryAsync = async function (sql) {
            if (!failed && /FROM itemNotes n JOIN items/.test(String(sql))) { failed++; throw new Error("wv-test: database busy"); }
            return query.apply(this, arguments);
        };
        try { await rebuild(); }
        finally { put(DB, "queryAsync", had, query); }
        assert.equal(failed, 1);
        assert.include(direct(T), S.id);
    });

    it("an address with two values: opened, copied and found as it was written", async function () {
        const url = "zotero://open-pdf/library/items/" + A.key + "?page=2&annotation=WVBSAAAA";
        const Q = await mkNote('<p>Before <a href="' + url.replace("&", "&amp;") + '">the place</a> after.</p>');
        try {
            await rebuild();
            const r = wv._wvLkOut(Q)[0];
            assert.equal(r.entry.url, url);
            assert.equal(r.url, url);
            assert.equal(wv._wvLkLinkOf(r), url, "Copy Link");
            const seen = [];
            const hadH = own(wv, "handleZoteroURI"), prevH = wv.handleZoteroURI;
            wv.handleZoteroURI = async (u) => { seen.push(u); };
            try { await wv._wvLkOpen(r, { win: wvT.win() }); }
            finally { put(wv, "handleZoteroURI", hadH, prevH); }
            assert.deepEqual(seen, [url], "a click opens it");
            const doc = wvT.win().document;
            const root = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            const a = doc.createElementNS("http://www.w3.org/1999/xhtml", "a");
            a.setAttribute("href", url);
            root.appendChild(a);
            assert.isOk(wv._wvLkHoverRow(a, Q, root), "the card of the link drawn in a note");
            assert.match(wv._wvBlWideSegs(Q, r.entry).map((s) => s.t).join(""), /Before .*the place.* after/, "the card's context");
        }
        finally { await wvT.erase(Q); }
    });

    it("an address whose own text is an escape keeps it: undone once", async function () {
        // The user's address ends in "&amp;x": its HTML is "&amp;amp;x".
        const url = "zotero://open-pdf/library/items/" + A.key + "?page=2&amp;x=1";
        const Q = await mkNote('<p><a href="' + url.replace("&", "&amp;") + '">there</a></p>');
        try {
            await rebuild();
            assert.equal(wv._wvLkOut(Q)[0].entry.url, url);
        }
        finally { await wvT.erase(Q); }
    });
});
