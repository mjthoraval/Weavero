/* global wvT */
// Issue #78, A (DEC-49; plan work/issue-78-impl-plan.md commit 8, H4, H5, H7-H9;
// Q1, Q2, Q7, Q21 and the funnel-only rule, option 1 each): the List all Tabs
// search reaches the rows Weavero draws -- a stored session's records here, the
// same pass as other windows, saved windows and saved groups. Under ANY filter
// (typed text, or a funnel choice alone) a collapsed scope is drawn open for the
// filter only (its stored state untouched), its counts read "k of n", a scope
// with no match is hidden; a window's library row is kept by its title alone; a
// record whose item is not loaded is kept, marked pending. The sessions are
// stubbed on the instance: nothing is written to the session store.

describe("Weavero -- List all Tabs: the search in stored sessions (scopes, k of n)", function () {
    this.timeout(60000);
    let wv, win, doc, panel, parent, other, savedLf;
    const TAG = "wvscopequux";
    const S1 = { id: "wv-test-scope-s1", name: "WV-TEST scope one", created: 1, windows: [] };
    const S2 = { id: "wv-test-scope-s2", name: "WV-TEST scope two", created: 2, windows: [] };

    /** @param {string} text */
    const type = async (text) => {
        const input = panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
        input.value = text;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => panel._filterText === text.toLowerCase(), 3000), "the panel took the text");
    };
    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    /** The records pass (plan §15 measure 4) draws the sessions at idle: wait for it. */
    const settled = async () => { assert.isOk(await wvT.waitFor(() => list().querySelectorAll(".wv-sessmenu-scope[data-wv-records]").length === 0,
        5000), "the records pass drew every session"); };
    /** The session's box, found by its name. @param {{name: string}} s */
    const boxOf = (s) => Array.from(list().querySelectorAll(".wv-sessmenu-scope"))
        .find((b) => (b.querySelector(".wv-sessmenu-name") || {}).textContent === s.name) || null;
    /** @param {Element} box @param {number} id */
    const rowOf = (box, id) => box.querySelector('.row[data-wv-itemid="' + id + '"]');
    /** @param {Element} el */
    const hidden = (el) => el.classList.contains("wv-tabs-menu-row-hidden") || el.classList.contains("wv-tabs-menu-scope-hidden");
    /** en-US, the runner's pinned locale (bidi isolates stripped at the read). */
    const kOfN = (k, n) => k + " of " + n;
    /** @param {Element | null} el */
    const txt = (el) => el ? String(el.textContent).replace(/[⁨⁩]/g, "") : null;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTmScopes", "_wvTmMatchRow", "_wvTabSessionsMenuSection", "_wvTmPanelDrop"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        parent = await wvT.createItem("journalArticle", { title: "WV-TEST scope droplet" });
        parent.addTag(TAG);
        await parent.saveTx();
        other = new Zotero.Item("note");
        other.libraryID = parent.libraryID;
        other.setNote("<p>WV-TEST scope plain note</p>");
        await other.saveTx();
        const rec = (it) => ({ libraryID: it.libraryID, itemKey: it.key, title: it.getDisplayTitle(), type: it.isNote() ? "note" : "reader" });
        S1.windows = [{ kind: "main", tabs: [rec(parent), rec(other)] }];
        S2.windows = [{ kind: "main", tabs: [rec(other)] }];
        // Instance stubs, deleted after: the stored list is never touched.
        wv._wvTabSessionNamedList = () => [S1, S2];
        wv._wvTabSessionList = () => [S1, S2];
        savedLf = wv._tabsMenuLibraryFilter;
        wv._tabsMenuLibraryFilter = new Map();
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
        if (!wv._wvGetEnableTabSessions()) assert.fail("sessions are off in the test profile: the spec cannot see them");
    });

    after(async function () {
        try { if (panel.state === "open") panel.hidePopup(); } catch (e) {}
        delete wv._wvTabSessionNamedList;
        delete wv._wvTabSessionList;
        delete wv._wvTmReadFields;
        wv._tabsMenuLibraryFilter = savedLf;
        await wvT.erase(other, parent);
    });

    it("a collapsed session holding a match is drawn open for the search, its other record hidden, k of n", async function () {
        assert.isFalse((wv._wvTabSessionExpanded || new Set()).has(S1.id), "collapsed before");
        await type(TAG);
        await settled();
        const box = boxOf(S1);
        assert.isOk(box, "the session is listed");
        assert.isFalse(hidden(box), "it holds a match");
        assert.strictEqual(box.getAttribute("data-wv-filter-open"), "true", "drawn open for the filter");
        assert.isOk(box.querySelector(".wv-sess-body"), "its body drawn");
        const hit = rowOf(box, parent.id);
        const miss = rowOf(box, other.id);
        assert.isOk(hit, "the tagged record's row");
        assert.isFalse(hidden(hit), "kept");
        assert.isOk(hit.querySelector(".wv-tabs-menu-why-entry[data-kind='tag']"), "its tag labelled after the title");
        assert.isOk(miss, "the other record drawn");
        assert.isTrue(hidden(miss), "and hidden");
        const winHdr = box.querySelector(".wv-sessmenu-winscope > .wv-tabs-menu-library-header .wv-tabs-menu-library-count");
        assert.strictEqual(txt(winHdr), kOfN(1, 2), "the window's count");
        assert.strictEqual(txt(box.querySelector(":scope > .wv-sessmenu-row .wv-sessmenu-count")), kOfN(1, 2), "the session's count");
        assert.isFalse((wv._wvTabSessionExpanded || new Set()).has(S1.id), "the stored twisty state untouched");
    });

    it("the current window: Zotero's empty row is no match, so with matches in a session only the window is hidden", async function () {
        // Review 2026-12-12: the empty row (class `row`) was counted as a shown
        // match -- "1 of N", and the window never hidden.
        await type(TAG);
        await settled();
        const empty = list().querySelector("#zotero-tabs-menu-row-empty");
        assert.isOk(empty, "fixture: nothing of this window matches, Zotero draws its empty row");
        const cur = empty.closest(".wv-winscope-current");
        assert.isOk(cur, "fixture: the empty row sits in the current window's box");
        assert.isFalse(hidden(boxOf(S1)), "fixture: the session holds the match");
        assert.isTrue(cur.classList.contains("wv-tabs-menu-scope-hidden"), "the current window is hidden: its only row is Zotero's empty one");
        const count = cur.querySelector(":scope > .wv-tabs-menu-library-header .wv-tabs-menu-library-count");
        if (count) assert.match(txt(count), /^0 of /, "and it reads 0 of n");
    });

    it("a session with no match is hidden", async function () {
        await type(TAG);
        await settled();
        const box = boxOf(S2);
        assert.isOk(box, "drawn");
        assert.isTrue(hidden(box), "hidden: nothing in it matches");
    });

    it("a window's library row is kept by its title alone (Q7), and keeps its scope", async function () {
        const name = Zotero.getString("pane.collections.library");
        await type(name);
        await settled();
        const box = boxOf(S2);
        assert.isFalse(hidden(box), "kept by its library row");
        const home = box.querySelector(".row[data-wv-home]");
        assert.isOk(home, "a library row");
        assert.isFalse(hidden(home), "matched on its title");
        assert.isTrue(hidden(rowOf(box, other.id)), "the record does not match");
        assert.strictEqual(txt(box.querySelector(":scope > .wv-sessmenu-row .wv-sessmenu-count")), kOfN(0, 1), "the library row is not counted");
    });

    it("a record whose item is not loaded is kept, marked pending", async function () {
        wv._wvTmPanelDrop(panel);
        const real = Object.getPrototypeOf(wv)._wvTmReadFields;
        wv._wvTmReadFields = function (id, auto) { return id === other.id ? null : real.call(this, id, auto); };
        await type("zzqqxx-nomatch");
        // The library load the pending row asks for runs at idle and refreshes the list
        // (the stub keeps the item unknown): read a settled list with the row drawn.
        assert.isOk(await wvT.waitFor(() => {
            const b = boxOf(S2);
            return !!(b && !b.hasAttribute("data-wv-records") && rowOf(b, other.id));
        }, 5000), "the pending record drawn");
        const box = boxOf(S2);
        const row = box && rowOf(box, other.id);
        assert.isOk(row, "drawn");
        assert.strictEqual(row.getAttribute("data-wv-hay"), "pending");
        assert.isFalse(hidden(row), "kept while unknown");
        assert.isFalse(hidden(box), "its session kept");
        delete wv._wvTmReadFields;
        wv._wvTmPanelDrop(panel);
    });

    it("the text cleared: the stored state again, no body drawn", async function () {
        await type("");
        const box = boxOf(S1);
        assert.isOk(box);
        assert.isNull(box.querySelector(".wv-sess-body"), "collapsed as stored");
        assert.isFalse(box.hasAttribute("data-wv-filter-open"));
        assert.isFalse(hidden(box));
    });

    it("a funnel choice alone (no text) opens the bodies too, k of n", async function () {
        wv._tabsMenuLibraryFilter = new Map([[parent.libraryID, "include"]]);
        try {
            panel.refreshList();
            await settled();
            const box = boxOf(S1);
            assert.strictEqual(box.getAttribute("data-wv-filter-open"), "true", "open under the funnel");
            assert.isFalse(hidden(rowOf(box, parent.id)));
            assert.isFalse(hidden(rowOf(box, other.id)));
            assert.strictEqual(txt(box.querySelector(":scope > .wv-sessmenu-row .wv-sessmenu-count")), kOfN(2, 2));
        }
        finally {
            wv._tabsMenuLibraryFilter = new Map();
            panel.refreshList();
        }
    });
});
