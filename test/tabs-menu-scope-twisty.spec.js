/* global wvT */
// Issue #78, review 2026-12-12 (should-fix tabs.ts:1411, :1452, sessions.ts:1986):
// under a filter the List all Tabs draws a collapsed scope open for the filter
// only (data-wv-filter-open). Its twisty folds it ON SCREEN and writes nothing
// (it used to write the other state and move nothing); a session's twisty never
// re-renders the session (that drew it unfiltered); a Sessions-only re-render
// runs the filter pass again; and a live group's header reads "k of n" with n
// the group's open tabs, not only the matching ones Zotero drew. Two note tabs
// in one live group, one tagged; a stored session stubbed on the instance
// (nothing is written to the session store).

describe("Weavero -- List all Tabs: twisties and counts of the scopes a filter opened", function () {
    this.timeout(60000);
    let wv, win, doc, panel, noteA, noteB, group, prevGroups, prevTW, savedLf;
    const TAG = "wvtwistyquux";
    const S1 = { id: "wv-test-twisty-s1", name: "WV-TEST twisty one", created: 1, windows: [] };
    const CUR = "live|current";

    const tabFor = (id) => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === id) || null;
    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    /** @param {string} text */
    const type = async (text) => {
        const input = panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
        input.value = text;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => panel._filterText === text.toLowerCase(), 3000), "the panel took the text");
    };
    /** A fresh list under the tag: cleared first, so every case starts from a rebuild. */
    const search = async () => {
        await type("");
        await type(TAG);
        assert.isOk(await wvT.waitFor(() => list().querySelectorAll(".wv-sessmenu-scope[data-wv-records]").length === 0,
            5000), "the records pass drew every session");
    };
    const txt = (el) => el ? String(el.textContent).replace(/[⁨⁩]/g, "") : null;
    const hidden = (el) => el.classList.contains("wv-tabs-menu-row-hidden") || el.classList.contains("wv-tabs-menu-scope-hidden");
    const groupHdr = () => [...list().querySelectorAll(".wv-tgrow-header")].find((h) => h._wvGroupId === group.id) || null;
    const sessBox = () => [...list().querySelectorAll(".wv-sessmenu-scope")]
        .find((b) => (b.querySelector(".wv-sessmenu-name") || {}).textContent === S1.name) || null;
    const curScope = () => list().querySelector(".wv-winscope-current");
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTmScopes", "_tabGroupCreate", "_tabGroupAddKey", "_wvTabGroupSetStamp", "_tabGroupsGet", "_tabGroupsSet",
            "_wvTabsMenuToggleWindowCollapse", "_wvTabsMenuIsWindowCollapsed", "_wvTabSessionsMenuRerender"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        prevGroups = Zotero.Prefs.get("weavero.enableTabGroups");
        prevTW = Zotero.Prefs.get("weavero.enableTabsAndWindows");
        Zotero.Prefs.set("weavero.enableTabGroups", true);
        Zotero.Prefs.set("weavero.enableTabsAndWindows", true);
        noteA = new Zotero.Item("note");
        noteA.setNote("<p>WV-TEST twisty A</p>");
        noteA.addTag(TAG);
        await noteA.saveTx();
        noteB = new Zotero.Item("note");
        noteB.setNote("<p>WV-TEST twisty B</p>");
        await noteB.saveTx();
        for (const n of [noteA, noteB]) await win.ZoteroPane.openNote(n.id, { openInWindow: false });
        assert.isOk(await wvT.waitFor(() => tabFor(noteA.id) && tabFor(noteB.id), 15000), "both note tabs open");
        group = wv._tabGroupCreate("WV-TEST twisty group", "blue");
        for (const n of [noteA, noteB]) {
            wv._tabGroupAddKey(group.id, { libraryID: n.libraryID, itemKey: n.key });
            wv._wvTabGroupSetStamp(tabFor(n.id), group.id);
        }
        const rec = (it) => ({ libraryID: it.libraryID, itemKey: it.key, title: it.getDisplayTitle(), type: "note" });
        S1.windows = [{ kind: "main", tabs: [rec(noteA), rec(noteB)] }];
        wv._wvTabSessionNamedList = () => [S1];
        wv._wvTabSessionList = () => [S1];
        savedLf = wv._tabsMenuLibraryFilter;
        wv._tabsMenuLibraryFilter = new Map();
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
        if (!wv._wvGetEnableTabSessions()) assert.fail("sessions are off in the test profile: the spec cannot see them");
    });

    after(async function () {
        // The list as tabs-menu-scope-search.spec.js leaves it: no filter, the
        // session collapsed (no record rows of this instance left in the panel
        // for zz-reload-listeners' audit; tgab14 2026-12-12).
        if (wv._wvTabSessionExpanded) wv._wvTabSessionExpanded.delete(S1.id);
        try {
            if (panel.state === "open") {
                await type("");
                panel.refreshList();
                panel.hidePopup();
            }
        }
        catch (e) {}
        delete wv._wvTabSessionNamedList;
        delete wv._wvTabSessionList;
        wv._tabsMenuLibraryFilter = savedLf;
        if (wv._wvTabSessionExpanded) wv._wvTabSessionExpanded.delete(S1.id);
        if (wv._wvTabsMenuIsWindowCollapsed(CUR)) wv._wvTabsMenuToggleWindowCollapse(CUR);
        if (win._wvTGListCollapsed && group) win._wvTGListCollapsed.delete(group.id);
        try {
            for (const n of [noteA, noteB]) { const t = n && tabFor(n.id); if (t) wv._wvTabGroupSetStamp(t, null); }
            if (group) wv._tabGroupsSet(wv._tabGroupsGet().filter((g) => g.id !== group.id));
        }
        catch (e) {}
        for (const n of [noteA, noteB]) { const t = n && tabFor(n.id); if (t) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} } }
        await wvT.sleep(200); // fixed-wait: the note editors settle before their items go
        Zotero.Prefs.set("weavero.enableTabGroups", prevGroups);
        Zotero.Prefs.set("weavero.enableTabsAndWindows", prevTW);
        await wvT.erase(noteB, noteA);
    });

    it("a live group's header under the search: k of n, n its open tabs (not k of k)", async function () {
        await search();
        const hdr = groupHdr();
        assert.isOk(hdr, "the group is drawn");
        assert.strictEqual(txt(hdr.querySelector(":scope > .wv-tgrow-count")), "1 of 2");
    });

    it("the current window, collapsed and opened by the filter: its twisty folds it on screen, the stored state untouched", async function () {
        if (!wv._wvTabsMenuIsWindowCollapsed(CUR)) wv._wvTabsMenuToggleWindowCollapse(CUR);
        await search();
        const scope = curScope();
        assert.strictEqual(scope.getAttribute("data-wv-filter-open"), "true", "fixture: opened by the filter");
        assert.isFalse(scope.classList.contains("wv-win-collapsed"));
        const hdr = scope.querySelector(":scope > .wv-curwin-header");
        click(hdr);
        assert.isTrue(scope.classList.contains("wv-win-collapsed"), "folded on screen");
        assert.isTrue(wv._wvTabsMenuIsWindowCollapsed(CUR), "still stored collapsed");
        click(hdr);
        assert.isFalse(scope.classList.contains("wv-win-collapsed"), "open again");
        assert.isTrue(wv._wvTabsMenuIsWindowCollapsed(CUR), "still stored collapsed");
        wv._wvTabsMenuToggleWindowCollapse(CUR);
    });

    it("a live group, collapsed and opened by the filter: its twisty folds it on screen, the stored state untouched", async function () {
        win._wvTGListCollapsed = win._wvTGListCollapsed || new Map();
        win._wvTGListCollapsed.set(group.id, true);
        try {
            await search();
            const hdr = groupHdr();
            assert.strictEqual(hdr.getAttribute("data-wv-filter-open"), "true", "fixture: opened by the filter");
            const memberA = list().querySelector('.row[data-tab-id="' + tabFor(noteA.id).id + '"]');
            assert.isFalse(memberA.classList.contains("wv-tgrow-hidden"));
            click(hdr);
            assert.isTrue(memberA.classList.contains("wv-tgrow-hidden"), "folded on screen");
            assert.isTrue(win._wvTGListCollapsed.get(group.id), "still stored collapsed");
        }
        finally {
            win._wvTGListCollapsed.delete(group.id);
        }
    });

    it("a session the filter opened: its twisty folds the body on screen, no unfiltered redraw, nothing stored", async function () {
        await search();
        const box = sessBox();
        assert.strictEqual(box.getAttribute("data-wv-filter-open"), "true", "fixture: opened by the filter");
        const body = box.querySelector(":scope > .wv-sess-body");
        const miss = body.querySelector('.row[data-wv-itemid="' + noteB.id + '"]');
        assert.isTrue(hidden(miss), "fixture: the untagged record is hidden");
        const hit = body.querySelector('.row[data-wv-itemid="' + noteA.id + '"]');
        const kbd = typeof wv._wvWTKbdRows === "function" ? wv._wvWTKbdRows : null;
        if (!kbd) wvT.absent("_wvWTKbdRows");
        assert.include(kbd.call(wv, list()), hit, "fixture: the keys reach the tagged record while it is drawn");
        click(box.querySelector(":scope > .wv-sessmenu-row .wv-sessmenu-twisty"));
        assert.strictEqual(sessBox(), box, "the same box: no re-render");
        assert.strictEqual(body.style.display, "none", "folded on screen");
        assert.isTrue(hidden(miss), "the untagged record still hidden");
        assert.isFalse((wv._wvTabSessionExpanded || new Set()).has(S1.id), "nothing stored");
        // The reader list's keys (the same rows there) skip a folded body (re-review 2026-12-12).
        assert.notInclude(kbd.call(wv, list()), hit, "the keys skip the folded record");
        click(box.querySelector(":scope > .wv-sessmenu-row .wv-sessmenu-twisty"));
        assert.include(kbd.call(wv, list()), hit, "unfolded: reached again");
    });

    it("a session the user opened, re-rendered by the sort under a filter: still filtered", async function () {
        wv._wvTabSessionExpanded = wv._wvTabSessionExpanded || new Set();
        wv._wvTabSessionExpanded.add(S1.id);
        try {
            await search();
            wv._wvTabSessionsMenuRerender(panel);
            const box = sessBox();
            assert.isFalse(box.hasAttribute("data-wv-filter-open"), "fixture: drawn open as stored");
            const miss = box.querySelector('.row[data-wv-itemid="' + noteB.id + '"]');
            assert.isOk(miss, "the untagged record drawn");
            assert.isTrue(hidden(miss), "and hidden by the filter pass");
        }
        finally {
            wv._wvTabSessionExpanded.delete(S1.id);
        }
    });
});
