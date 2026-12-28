/* global describe, it, before, after, afterEach, assert, Zotero, IOUtils, wvT */

// Move Tab > Move to Session (MJT 2026-12-06: "Can I add a bookmark to another
// tabs session" -> "Yes: Move Tab to > session"; plan work/move-tab-to-session-
// plan-2026-12-06.md). A tab, or the selected tabs, LEAVES this session and lands
// as the last, unselected tabs of the target session's first window; the target
// is never the active session; Q1 "No second copy"; Q3 every session menu lists
// the sessions in the List All Tabs sort.
//
// The menu is built through the real builder (`_wvInjectMoveTargetsIntoNativeMoveMenu`,
// the main window's Move Tab pass) into a stand-in tab menu, and the move is called
// as the menu's entry calls it (a synthetic `command` never reaches a chrome
// listener). Alerts go to `wv._wvPromptOverride`, never to a real prompt.
// Every test leaves one main window and the session store as it found them.

describe("Weavero — Move to Session", function () {
    this.timeout(90000);
    const AUTO = "__wv_autosave__";
    let wv, win, doc, items = [], doc0, prompts, pins0, sortBefore, revBefore;
    const native = () => !!wvT.nativeWindows();
    const zpins = () => !!(wvT.lib().wvZoteroPinsTabs && wvT.lib().wvZoteroPinsTabs());
    const tabOf = (w, id) => (w && !w.closed && w.Zotero_Tabs) ? w.Zotero_Tabs._tabs.find(t => t.data && t.data.itemID === id) : null;
    const tabsOf = (w, id) => (w && !w.closed && w.Zotero_Tabs) ? w.Zotero_Tabs._tabs.filter(t => t.data && t.data.itemID === id) : [];
    const openAnywhere = id => Zotero.getMainWindows().some(w => !!tabOf(w, id));
    const sess = id => wv._wvTabSessionList().find(s => s.id === id);
    const keysOf = s => (s.windows || []).flatMap(w => (w.tabs || []).map(t => t.itemKey));
    const onDisk = async () => /** @type {any} */ (await IOUtils.readJSON(wv._wvTabSessionPath()));

    /** A session record in the store's shape. */
    const S = (id, name, extra) => Object.assign({ id, name, created: 1, modified: 1, lastUsed: 1, tabGroups: [],
        windows: [{ kind: "main", tabs: [] }] }, extra || {});

    /** Put sessions in the store (in memory and on disk); `active` becomes the active id. */
    async function store(sessions, active) {
        wv._wvTabSessionDoc = { version: 1, activeSessionId: active || null, zpin: 1, sessions };
        await wv._wvTabSessionPersist();
    }

    async function openDoc(item, w) {
        const target = w || win;
        await Zotero.Reader.open(item.id, null, /** @type {any} */ (native() ? { window: target, allowDuplicate: true } : { openInBackground: false, allowDuplicate: true }));
        await wvT.waitFor(() => tabOf(target, item.id), 15000);
        return tabOf(target, item.id);
    }

    /** A stand-in for Zotero's tab menu: Move Tab > Move to Start / End / New Window,
     *  then Weavero's own pass, as the tab menu's onShowing runs it. */
    function buildMenu(tabIds, w) {
        const d = (w || win).document;
        const pop = d.createXULElement("menupopup");
        pop.id = "wv-test-mvs-tabmenu";
        const mv = d.createXULElement("menu");
        mv.setAttribute("data-wv-key", "moveTab");
        const sub = d.createXULElement("menupopup");
        for (const k of ["tabs.moveToStart", "tabs.moveToEnd", "tabs.moveToWindow"]) {
            const mi = d.createXULElement("menuitem");
            mi.setAttribute("label", Zotero.getString(k));
            sub.appendChild(mi);
        }
        mv.appendChild(sub);
        pop.appendChild(mv);
        (d.querySelector("popupset") || d.documentElement).appendChild(pop);
        wv._wvInjectMoveTargetsIntoNativeMoveMenu(w || win, pop, tabIds);
        return { pop, sub, menu: d.getElementById("wv-mv-session") };
    }
    const dropMenus = () => { for (const w of Zotero.getMainWindows()) { const p = w.document.getElementById("wv-test-mvs-tabmenu"); if (p) p.remove(); } };
    const entries = (menu) => [...menu.querySelectorAll("menupopup > menuitem")].map(mi => mi.getAttribute("data-wv-session-id"));

    before(async function () {
        items.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvMoveTabsToSession", "_wvBuildMoveToSessionMenu", "_wvTabSessionMenuTargets", "_wvInjectMoveTargetsIntoNativeMoveMenu"]) {
            if (!wv || typeof wv[m] !== "function") wvT.absent("plugin." + m);
        }
        win = Zotero.getMainWindows()[0];
        doc = win.document;
        await wv._wvTabSessionInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        pins0 = JSON.stringify(wv._pinnedTabsGet ? wv._pinnedTabsGet() : []);
        sortBefore = Zotero.Prefs.get("weavero.sessionSort");
        revBefore = Zotero.Prefs.get("weavero.sessionSortReverse") === true;
        for (const n of ["a", "b", "c"]) items.push(await wvT.createTestPDFItem("wv-mvsess-" + n));
    });

    afterEach(async function () {
        this.timeout(30000);
        dropMenus();
        delete wv._wvPromptOverride;
        delete wv._wvTabSessionPersistReport;
        wv._wvTabSessionReadOnly = false;
        for (const w of Zotero.getMainWindows().slice(1)) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 10000);
        win = Zotero.getMainWindows()[0]; doc = win.document;
        const T = win.Zotero_Tabs;
        if (zpins()) { for (const it of items) for (const t of tabsOf(win, it.id)) { try { T.setPinned(t.id, false); } catch (e) {} } }
        if (wv._pinnedTabsSet) wv._pinnedTabsSet(JSON.parse(pins0));
        for (const it of items) for (const t of tabsOf(win, it.id)) { try { T.close(t.id); } catch (e) {} }
        wv._tabGroupsSet(wv._tabGroupsGet().filter(g => !/^wv-mvsess/.test(g.name || "")));
        Zotero.Prefs.set("weavero.sessionSort", sortBefore || "created");
        Zotero.Prefs.set("weavero.sessionSortReverse", revBefore);
        wv._wvTabSessionDoc = JSON.parse(doc0);
        await wv._wvTabSessionPersist();
        await wvT.sleep(300);   // fixed-wait: the closes above finish their tab-notifier work before the next test opens tabs
    });

    after(async function () {
        this.timeout(30000);
        for (const it of items) { try { await wvT.erase(it); } catch (e) {} }
    });

    const alerts = () => { prompts = []; wv._wvPromptOverride = { alert(_w, _title, text) { prompts.push(text); } }; };
    const str = id => wvT.lib().wvStr(id);

    it("Move Tab lists the other sessions last, in the session order, without the current one or the auto slot", async () => {
        await store([S("here", "Here"), S("zed", "Zed", { lastUsed: 300 }), S("alpha", "Alpha", { lastUsed: 100 }),
            S("noname", "", { lastUsed: 200 }), S(AUTO, "Last workspace (auto)", { lastUsed: 999 })], "here");
        const t = await openDoc(items[0]);
        Zotero.Prefs.set("weavero.sessionSort", "lastUsed");
        Zotero.Prefs.set("weavero.sessionSortReverse", false);
        let { sub, menu } = buildMenu([t.id]);
        assert.isOk(menu, "the entry is there");
        assert.strictEqual(sub.lastElementChild, menu, "last in Move Tab");
        assert.strictEqual(menu.previousElementSibling && menu.previousElementSibling.localName, "menuseparator", "after a separator");
        assert.strictEqual(menu.localName, "menu", "a submenu, never a menuitem (the rebuild's anchor stays Zotero's)");
        assert.isTrue(menu.classList.contains("wv-mv-extra"), "removed by the rebuild pass");
        assert.strictEqual(menu.getAttribute("data-l10n-id"), "weavero-menu-tab-move-to-session");
        await doc.l10n.translateElements([menu]);
        assert.strictEqual(menu.getAttribute("label"), "Move to Session", "Zotero's casing, as Move to New Window");
        assert.deepEqual(entries(menu), ["zed", "noname", "alpha"], "most recently used first; no current session, no auto slot");
        const unnamed = menu.querySelector("menuitem[data-wv-session-id='noname']");
        assert.strictEqual(unnamed.getAttribute("data-l10n-id"), "weavero-menu-session-unnamed", "an unnamed session reads \"Session\"");
        assert.deepEqual(entries(menu), wv._wvTabSessionMenuTargets().map(s => s.id), "the one list every session menu uses");
        // The same list follows the sort and its direction (MJT Q3).
        Zotero.Prefs.set("weavero.sessionSort", "name");
        dropMenus();
        ({ menu } = buildMenu([t.id]));
        assert.deepEqual(entries(menu), wv._wvTabSessionSorted([sess("zed"), sess("alpha"), sess("noname")], "name").map(s => s.id));
        Zotero.Prefs.set("weavero.sessionSortReverse", true);
        dropMenus();
        ({ menu } = buildMenu([t.id]));
        assert.deepEqual(entries(menu), wv._wvTabSessionSorted([sess("zed"), sess("alpha"), sess("noname")], "name", true).map(s => s.id));
        // A rebuild replaces the entry, never adds a second one.
        wv._wvInjectMoveTargetsIntoNativeMoveMenu(win, doc.getElementById("wv-test-mvs-tabmenu"), [t.id]);
        assert.lengthOf(doc.querySelectorAll("#wv-mv-session"), 1);
    });

    it("from an unnamed workspace (no active session) every named session is offered", async () => {
        await store([S("one", "One", { created: 1 }), S("two", "Two", { created: 2 }), S(AUTO, "auto")], null);
        const t = await openDoc(items[0]);
        Zotero.Prefs.set("weavero.sessionSort", "created");
        Zotero.Prefs.set("weavero.sessionSortReverse", false);
        const { menu } = buildMenu([t.id]);
        assert.deepEqual(entries(menu), ["two", "one"], "newest first, the auto slot left out");
    });

    it("Move to Session is hidden with no other session, with sessions off, and for a pinned tab", async () => {
        await store([S("here", "Here"), S(AUTO, "auto")], "here");
        const t = await openDoc(items[0]);
        assert.isNull(buildMenu([t.id]).menu, "no other session");
        dropMenus();
        await store([S("here", "Here"), S("other", "Other")], "here");
        await wvT.withPref("weavero.enableTabSessions", false, async () => {
            assert.isNull(buildMenu([t.id]).menu, "sessions off");
        });
        dropMenus();
        assert.isOk(buildMenu([t.id]).menu, "on again");
        dropMenus();
        // As the Pin Tab command does (tabs.ts, its onCommand): the pin, then the apply,
        // which hands it to Zotero where Zotero pins tabs (11). Without the apply only a
        // tab move woke the strip's observer, and a tab already in the pinned slot stayed
        // unpinned (setg5k, Zotero 11, 9 Dec: "pinned: expected null").
        wv._pinTabByCommand(win, items[0]);
        wv._applyPinnedTabs(win);
        assert.isOk(await wvT.waitFor(() => wv._wvTabIsPinned(win, tabOf(win, items[0].id)), 5000), "pinned");
        assert.isNull(buildMenu([tabOf(win, items[0].id).id]).menu, "a pinned tab never leaves its window");
    });

    it("a Weavero-pinned tab stays on Zotero 9/10 (the global pin list, not t.pinned)", async function () {
        if (zpins()) this.skip();   // version: Zotero pins the tab itself there (t.pinned), covered by the test above
        await store([S("here", "Here"), S("other", "Other")], "here");
        const a = await openDoc(items[0]), b = await openDoc(items[1]);
        wv._pinTabByCommand(win, items[0]);
        assert.isOk(await wvT.waitFor(() => wv._wvTabIsPinned(win, tabOf(win, items[0].id)), 5000), "pinned in Weavero's list");
        assert.notOk(tabOf(win, items[0].id).pinned, "Zotero's own flag says nothing here");
        const r = await wv._wvMoveTabsToSession(win, [a.id, b.id], "other");
        assert.strictEqual(r.moved, 1, JSON.stringify(r));
        assert.isOk(tabOf(win, items[0].id), "the pinned tab stayed");
        assert.deepEqual(keysOf(sess("other")), [items[1].key]);
    });

    it("a tab moved to a session leaves this window and is the last, unselected tab of the session's first window", async () => {
        const old = { type: "reader", title: "kept", libraryID: items[2].libraryID, itemKey: items[2].key, location: null, selected: true };
        await store([S("here", "Here"), S("target", "Target", { windows: [{ kind: "main", tabs: [old] }, { kind: "reader", tabs: [] }] })], "here");
        const t = await openDoc(items[0]);
        win.Zotero_Tabs.select(t.id);
        const r = await wv._wvMoveTabsToSession(win, [t.id], "target");
        assert.deepEqual(r, { moved: 1, skipped: 0, refused: "" });
        assert.isOk(await wvT.waitFor(() => !openAnywhere(items[0].id), 5000), "the tab left");
        const disk = (await onDisk()).sessions.find(s => s.id === "target");
        const tabs = disk.windows[0].tabs;
        assert.deepEqual(tabs.map(x => x.itemKey), [items[2].key, items[0].key], "last in the first window, on disk");
        assert.isFalse(tabs[1].selected, "unselected");
        assert.isTrue(tabs[0].selected, "the target keeps its own selection");
        assert.deepEqual(disk.windows[1].tabs, [], "the other windows untouched");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "here", "never a switch");
    });

    it("no second copy: a document the target holds stays one record; the tab still leaves (MJT Q1)", async () => {
        const rec = { type: "reader", title: "A", libraryID: items[0].libraryID, itemKey: items[0].key, location: null, selected: false };
        await store([S("here", "Here"), S("target", "Target", { windows: [{ kind: "main", tabs: [rec] }] })], "here");
        const t = await openDoc(items[0]);
        const r = await wv._wvMoveTabsToSession(win, [t.id], "target");
        assert.strictEqual(r.skipped, 1);
        assert.isOk(await wvT.waitFor(() => !openAnywhere(items[0].id), 5000), "the tab left");
        assert.deepEqual(keysOf((await onDisk()).sessions.find(s => s.id === "target")), [items[0].key]);
    });

    it("the selected tabs move together in tab-bar order; pinned and People tabs stay", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        const a = await openDoc(items[0]); await openDoc(items[1]); const c = await openDoc(items[2]);
        wv._pinTabByCommand(win, items[1]);
        await wvT.waitFor(() => wv._wvTabIsPinned(win, tabOf(win, items[1].id)), 5000);
        const people = win.Zotero_Tabs._tabs.find(t => /^wvpeople(-|$)/.test(String(t.type || "")));
        const ids = [c.id, tabOf(win, items[1].id).id, a.id].concat(people ? [people.id] : []);
        const r = await wv._wvMoveTabsToSession(win, ids, "target");
        assert.strictEqual(r.moved, 2, JSON.stringify(r));
        assert.deepEqual(keysOf(sess("target")), [items[0].key, items[2].key], "tab-bar order, whatever the order asked");
        assert.isOk(tabOf(win, items[1].id), "the pinned tab stayed");
        if (people) assert.isOk(win.Zotero_Tabs._tabs.some(t => t.id === people.id), "the People tab stayed");
        assert.isOk(await wvT.waitFor(() => !tabOf(win, items[0].id) && !tabOf(win, items[2].id), 5000), "the moved tabs closed here");
    });

    it("a grouped tab leaves its group and lands loose", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        const a = await openDoc(items[0]), b = await openDoc(items[1]);
        const g = wv._tabGroupCreate("wv-mvsess-group", wv._wvTabGroupNextColor());
        wv._wvTabGroupAddTab(win, a.id, g.id);
        wv._wvTabGroupAddTab(win, b.id, g.id);
        assert.strictEqual(wv._wvTabGroupStamp(tabOf(win, items[0].id)), g.id);
        await wv._wvMoveTabsToSession(win, [tabOf(win, items[0].id).id], "target");
        await wvT.waitFor(() => !tabOf(win, items[0].id), 5000);
        const recs = sess("target").windows[0].tabs;
        assert.notProperty(recs[0], "groupId", "loose in the target: the group is this session's");
        assert.strictEqual(wv._wvTabGroupStamp(tabOf(win, items[1].id)), g.id, "the other member keeps the group");
        const grp = wv._tabGroupsGet().find(x => x.id === g.id);
        assert.isOk(grp, "the group stays");
        assert.notOk((grp.members || []).some(m => m.itemKey === items[0].key), "without the moved document");
        assert.notOk(grp.saved, "and is not parked");
    });

    it("a twin of the moved document keeps its group", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        await openDoc(items[0]);
        await Zotero.Reader.open(items[0].id, null, /** @type {any} */ (native() ? { window: win, allowDuplicate: true } : { openInBackground: false, allowDuplicate: true }));
        assert.isOk(await wvT.waitFor(() => tabsOf(win, items[0].id).length === 2, 15000), "two tabs of one document");
        const [t1, t2] = tabsOf(win, items[0].id);
        const g = wv._tabGroupCreate("wv-mvsess-twin", wv._wvTabGroupNextColor());
        wv._wvTabGroupAddTab(win, t1.id, g.id);
        wv._wvTabGroupAddTab(win, t2.id, g.id);
        await wv._wvMoveTabsToSession(win, [t1.id], "target");
        await wvT.waitFor(() => tabsOf(win, items[0].id).length === 1, 5000);
        assert.strictEqual(tabsOf(win, items[0].id)[0].id, t2.id, "the twin stayed");
        assert.strictEqual(wv._wvTabGroupStamp(tabsOf(win, items[0].id)[0]), g.id, "in its group");
        const grp = wv._tabGroupsGet().find(x => x.id === g.id);
        assert.isOk(grp && (grp.members || []).some(m => m.itemKey === items[0].key), "the group still names the document");
    });

    it("the active session is still the same after a move, and no longer lists the tab", async () => {
        await store([S("target", "Target")], null);
        const t = await openDoc(items[0]);
        await openDoc(items[1]);
        const here = await wv._wvTabSessionSaveAs("wv-mvsess-here");
        const hereId = (here && here.id) || wv._wvTabSessionList().find(s => s.name === "wv-mvsess-here").id;
        assert.strictEqual(wv._wvTabSessionGetActiveId(), hereId);
        assert.include(keysOf(sess(hereId)), items[0].key);
        await wv._wvMoveTabsToSession(win, [t.id], "target");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), hereId, "the move never switches (sessions UI invariant)");
        await wvT.waitFor(() => !openAnywhere(items[0].id), 5000);
        await wv._wvTabSessionTrackingFlush({ force: true });
        assert.notInclude(keysOf(sess(hereId)), items[0].key, "tracking dropped it from this session");
        assert.include(keysOf(sess(hereId)), items[1].key);
        assert.include(keysOf(sess("target")), items[0].key);
    });

    it("switching to the target session opens the moved tab; switching back does not", async function () {
        this.timeout(120000);
        await store([S("target", "Target")], null);
        const t = await openDoc(items[0]);
        await openDoc(items[1]);
        const here = await wv._wvTabSessionSaveAs("wv-mvsess-back");
        const hereId = (here && here.id) || wv._wvTabSessionList().find(s => s.name === "wv-mvsess-back").id;
        await wv._wvMoveTabsToSession(win, [t.id], "target");
        await wvT.waitFor(() => !openAnywhere(items[0].id), 5000);
        await wv._wvTabSessionSwitch("target");
        assert.isOk(await wvT.waitFor(() => openAnywhere(items[0].id), 15000), "the moved document opens with its session");
        assert.isFalse(openAnywhere(items[1].id), "the other stays behind");
        await wv._wvTabSessionSwitch(hereId);
        assert.isOk(await wvT.waitFor(() => openAnywhere(items[1].id), 15000), "back: the document left behind is there");
        assert.isFalse(openAnywhere(items[0].id), "and the moved one is not");
    });

    it("a read-only store closes nothing", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        const t = await openDoc(items[0]);
        alerts();
        wv._wvTabSessionReadOnly = true;
        const r = await wv._wvMoveTabsToSession(win, [t.id], "target");
        assert.strictEqual(r.refused, "read-only");
        assert.deepEqual(prompts, [str("weavero-tab-move-session-read-only")], "said so");
        assert.isOk(tabOf(win, items[0].id), "the tab is still here");
        assert.deepEqual(keysOf(sess("target")), []);
    });

    it("a refused write closes nothing and leaves no record in the target", async () => {
        await store([S("target", "Target")], null);
        const t = await openDoc(items[0]);
        const here = await wv._wvTabSessionSaveAs("wv-mvsess-refused");
        const hereId = (here && here.id) || wv._wvTabSessionList().find(s => s.name === "wv-mvsess-refused").id;
        alerts();
        wv._wvTabSessionPersistReport = async () => false;   // the store refused the write after its retries
        const r = await wv._wvMoveTabsToSession(win, [t.id], "target");
        delete wv._wvTabSessionPersistReport;
        assert.strictEqual(r.refused, "write");
        assert.deepEqual(prompts, [str("weavero-tab-move-session-read-only")]);
        await wvT.sleep(800);   // fixed-wait: past the tracking debounce (700 ms), so a late write would show
        assert.isOk(tabOf(win, items[0].id), "the tab is still here");
        assert.deepEqual(keysOf(sess("target")), [], "no record left in memory");
        await wv._wvTabSessionTrackingFlush({ force: true });
        const disk = await onDisk();
        assert.deepEqual(keysOf(disk.sessions.find(s => s.id === "target")), [], "nor on disk after a tracking flush");
        assert.include(keysOf(disk.sessions.find(s => s.id === hereId)), items[0].key, "the document is in this session only");
    });

    // Review 2026-12-06: the move's write is awaited, and a switch or a delete asked
    // meanwhile acted on a half-done move. A gate holds the write open, as a write
    // the OS refuses for a moment does (lib/store.ts retries for ~1.4 s).
    function holdWrite() {
        /** @type {(v?: any) => void} */
        let open = () => {};
        const gate = new Promise(r => { open = r; });
        const real = wv._wvTabSessionPersistReport;
        wv._wvTabSessionPersistReport = async function () { await gate; return real.call(this); };
        return () => open();
    }

    it("a switch asked while the move's write runs waits for the move: the document is never in two sessions", async function () {
        this.timeout(120000);
        await store([S("target", "Target"), S("other", "Other")], null);
        const t = await openDoc(items[0]);
        await openDoc(items[1]);
        const here = await wv._wvTabSessionSaveAs("wv-mvsess-race");
        const hereId = (here && here.id) || wv._wvTabSessionList().find(s => s.name === "wv-mvsess-race").id;
        const release = holdWrite();
        const mv = wv._wvMoveTabsToSession(win, [t.id], "target");
        const sw = wv._wvTabSessionSwitch("other");
        await wvT.sleep(500);   // fixed-wait: room for a switch that does not wait to flush the session the tab leaves
        assert.isFalse(!!wv._wvTabSessionSwitching, "the switch has not started its flush and teardown");
        release();
        const r = await mv;
        await sw;
        delete wv._wvTabSessionPersistReport;
        assert.strictEqual(r.moved, 1, JSON.stringify(r));
        assert.include(keysOf(sess("target")), items[0].key, "in the target");
        assert.notInclude(keysOf(sess(hereId)), items[0].key, "not in the session it left: that session was flushed after the tab went");
        assert.include(keysOf(sess(hereId)), items[1].key, "the tab left behind is still recorded there");
        assert.strictEqual(wv._wvTabSessionGetActiveId(), "other", "the switch then ran");
    });

    it("a target deleted while the move's write runs: the tab stays here", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        const t = await openDoc(items[0]);
        const release = holdWrite();
        const mv = wv._wvMoveTabsToSession(win, [t.id], "target");
        await wvT.sleep(50);   // fixed-wait: the move reaches its write
        await wv._wvTabSessionDelete("target");
        release();
        const r = await mv;
        delete wv._wvTabSessionPersistReport;
        assert.strictEqual(r.refused, "target", JSON.stringify(r));
        await wvT.sleep(300);   // fixed-wait: a close would have run by now
        assert.isOk(tabOf(win, items[0].id), "the tab is still here: the session it was going to is gone");
    });

    it("Move Window to lists the sessions in the session order too (MJT Q3)", async () => {
        await store([S("here", "Here"), S("zed", "Zed"), S("alpha", "Alpha"), S("mid", "Mid"), S(AUTO, "auto")], "here");
        Zotero.Prefs.set("weavero.sessionSort", "name");
        Zotero.Prefs.set("weavero.sessionSortReverse", false);
        const real = Zotero.getMainWindows;
        Zotero.getMainWindows = () => [win, /** @type {any} */ ({})];   // another main window is open: Move Window to is offered
        try { wv._wvWindowHeaderContext(win, null, { screenX: 0, screenY: 0 }); }
        finally { Zotero.getMainWindows = real; }
        const pop = doc.getElementById("wv-winhdr-context");
        try {
            assert.isOk(pop, "the window menu of List All Tabs");
            const mv = [...pop.children].find(c => c.getAttribute("data-l10n-id") === "weavero-menu-window-move-to");
            assert.isOk(mv, "Move Window to");
            assert.deepEqual([...mv.querySelectorAll("menuitem")].map(mi => mi.getAttribute("label")), ["Alpha", "Mid", "Zed"],
                "by name, as List All Tabs; no current session, no auto slot");
        }
        finally {
            try { if (pop) pop.hidePopup(); } catch (e) {}
            try { if (pop) pop.remove(); } catch (e) {}
        }
    });

    it("a saved window's Move Window to too, in List All Tabs (8488aeefe)", async () => {
        await store([S("here", "Here"), S("zed", "Zed"), S("alpha", "Alpha"), S("mid", "Mid"), S(AUTO, "auto")], "here");
        Zotero.Prefs.set("weavero.sessionSort", "name");
        Zotero.Prefs.set("weavero.sessionSortReverse", false);
        const box = doc.createElement("div");
        doc.documentElement.append(box);
        // One saved window of the current session, its box drawn as List All Tabs' renderer draws one.
        wv._wvSavedWindowsSections = () => [{ label: "WV-TEST saved", savedId: "wv-test-saved" }];
        wv._wvTabsMenuRenderSections = (d, into) => {
            const scope = d.createElement("div"), head = d.createElement("div");
            scope.className = "wv-savedwin-scope"; head.className = "wv-savedwin-winhdr";
            scope.append(head); into.append(scope);
        };
        try {
            wv._wvSavedWindowsRenderInto(doc, box, {}, "here", "wv-test");
            box.querySelector(".wv-savedwin-winhdr").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
            const pop = doc.getElementById("wv-savedwin-context");
            assert.isOk(pop, "the saved window's menu");
            const mv = [...pop.children].find(c => c.getAttribute("data-l10n-id") === "weavero-menu-window-move-to");
            assert.isOk(mv, "Move Window to");
            assert.deepEqual([...mv.querySelectorAll("menuitem")].map(mi => mi.getAttribute("label")), ["Alpha", "Mid", "Zed"], "by name, as every session list");
        }
        finally {
            delete wv._wvSavedWindowsSections; delete wv._wvTabsMenuRenderSections;
            const pop = doc.getElementById("wv-savedwin-context");
            if (pop) { try { pop.hidePopup(); } catch (e) {} pop.remove(); }
            box.remove();
        }
    });

    it("a target session with no window gets one", async () => {
        await store([S("here", "Here"), S("empty", "Empty", { windows: [] })], "here");
        const t = await openDoc(items[0]);
        await wv._wvMoveTabsToSession(win, [t.id], "empty");
        const w0 = sess("empty").windows[0];
        assert.strictEqual(w0.kind, "main");
        assert.deepEqual(w0.tabs.map(x => x.itemKey), [items[0].key]);
    });

    it("a move runs no tab-close automation (Actions & Tags blinded)", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        const t = await openDoc(items[0]);
        const Z = /** @type {any} */ (Zotero);
        const had = Object.prototype.hasOwnProperty.call(Z, "ActionsTags"), real = Z.ActionsTags;
        const status = new Map([[t.id, "open"]]);
        let seen = null;
        if (!had) Z.ActionsTags = { data: { tabStatus: status } };
        const map = had ? real.data.tabStatus : status;
        if (had) map.set(t.id, "open");
        const close = win.Zotero_Tabs.close;
        win.Zotero_Tabs.close = function (ids, ...rest) { seen = map.has(t.id); return close.call(this, ids, ...rest); };
        try { await wv._wvMoveTabsToSession(win, [t.id], "target"); }
        finally {
            delete win.Zotero_Tabs.close;
            if (win.Zotero_Tabs.close !== close) win.Zotero_Tabs.close = close;
            if (!had) delete Z.ActionsTags;
        }
        assert.strictEqual(seen, false, "the tab's status was gone before the close: the automation sees no close");
    });

    it("a locked tab moved away ends its window's lock", async () => {
        if (typeof wv._wvTabDockSet !== "function") wvT.absent("plugin._wvTabDockSet");
        await store([S("here", "Here"), S("target", "Target")], "here");
        const a = await openDoc(items[0]);
        await openDoc(items[1]);
        assert.isTrue(!!wv._wvTabDockSet(win, a.id), "locked");
        assert.strictEqual(wv._wvTabDockLib(win), a.id);
        await wv._wvMoveTabsToSession(win, [a.id], "target");
        assert.isOk(await wvT.waitFor(() => !wv._wvTabDockLib(win), 8000), "the lock ended with the tab: " + wv._wvTabDockLib(win));
        assert.include(keysOf(sess("target")), items[0].key);
    });

    it("Reopen Closed Tab does not bring a moved tab back", async () => {
        await store([S("here", "Here"), S("target", "Target")], "here");
        const t = await openDoc(items[0]);
        await openDoc(items[1]);
        const Z = /** @type {any} */ (Zotero);
        const before = native() ? Z.Session.getLastClosed() : null;
        const hist = Array.isArray(win.Zotero_Tabs._history) ? win.Zotero_Tabs._history.length : -1;
        await wv._wvMoveTabsToSession(win, [t.id], "target");
        assert.isOk(await wvT.waitFor(() => !tabOf(win, items[0].id), 5000), "the moved tab closed here");
        if (native()) assert.strictEqual(Z.Session.getLastClosed(), before, "nothing in Zotero's reopen list");
        else {
            // Zotero 9/10: Zotero_Tabs keeps its own history (Weavero trims what the close pushed).
            assert.isAtLeast(hist, 0, "Zotero 10 keeps Zotero_Tabs._history (the plan's assumption, checked here)");
            assert.strictEqual(win.Zotero_Tabs._history.length, hist, "Reopen Closed Tab in the main window does not bring it back");
        }
    });

    describe("on a Zotero with its own windows", () => {
        it("the last tab of the only window is refused; of another window, the window closes and stays out of Reopen Closed Window", async function () {
            if (!native()) this.skip();   // version: a Zotero 9/10 main window always keeps its library tab
            await store([S("here", "Here"), S("target", "Target")], "here");
            const w2 = await wvT.openMainWindow();
            await openDoc(items[0], w2);
            const lib = w2.Zotero_Tabs._tabs.find(t => String(t.type).startsWith("library"));
            if (lib) w2.Zotero_Tabs.close(lib.id);
            await wvT.waitFor(() => w2.Zotero_Tabs._tabs.length === 1, 5000);
            const t = tabOf(w2, items[0].id);
            alerts();
            const real = Zotero.getMainWindows;
            Zotero.getMainWindows = () => [w2];   // w2 as the only window
            let r;
            try { r = await wv._wvMoveTabsToSession(w2, [t.id], "target"); }
            finally { Zotero.getMainWindows = real; }
            assert.strictEqual(r.refused, "last-window");
            assert.deepEqual(prompts, [str("weavero-tab-move-session-last-window")]);
            assert.isOk(tabOf(w2, items[0].id), "nothing moved");
            assert.deepEqual(keysOf(sess("target")), []);
            // With the first window open, the same move closes w2 as a put-away.
            const Z = /** @type {any} */ (Zotero);
            const before = Z.Session.getLastClosed();
            r = await wv._wvMoveTabsToSession(w2, [t.id], "target");
            assert.strictEqual(r.moved, 1, JSON.stringify(r));
            assert.isOk(await wvT.waitFor(() => w2.closed, 8000), "the emptied window closed");
            assert.strictEqual(Z.Session.getLastClosed(), before, "not in Reopen Closed Window");
            assert.include(keysOf(sess("target")), items[0].key);
        });
    });

    describe("from a reader window (Zotero 9/10)", () => {
        let rw;
        const strip = w => (w && !w.closed && w._wvWT && w._wvWT.tabs) || [];
        const stripTab = (w, it) => strip(w).find(t => t.itemID === it.id) || null;

        async function readerWindow(item) {
            const reader = /** @type {any} */ (await Zotero.Reader.open(item.id, null, /** @type {any} */ ({ openInWindow: true, allowDuplicate: true })));
            const w = reader && reader._window;
            assert.isOk(w, "a reader window");
            try { await reader._initPromise; } catch (e) {}
            await wvT.waitFor(() => w._wvWT && w._wvWT.tabs && w._wvWT.tabs.length, 15000);
            if (!(w._wvWT && w._wvWT.tabs.length)) wv._wvWTEnsureNativeTab(w);
            return w;
        }

        afterEach(async () => {
            try { if (rw && !rw.closed) rw.close(); } catch (e) {}
            rw = null;
            await wvT.sleep(500);   // fixed-wait: the reader window's unload work runs after close()
            wvT.purgeDeadReaders();
            delete wv._wvClosedPush;
            delete wv._wvWindowStoreNoteClosingWindow;
        });

        it("a reader-window tab moves from its own menu", async function () {
            if (native()) this.skip();   // version: on a Zotero with its own windows a reader window is a main window
            await store([S("here", "Here"), S("target", "Target")], "here");
            rw = await readerWindow(items[0]);
            await wv._wvWTMountTab(rw, items[1].id, { select: true });
            await wvT.waitFor(() => stripTab(rw, items[1]), 15000);
            const a = stripTab(rw, items[0]);
            // The window's tab menu, opened on tab a (its own popupshowing pass).
            const tabEl = rw.document.querySelector(".wv-window-tabs > .wv-window-tab[data-wv-tab-id=\"" + a.id + "\"]");
            assert.isOk(tabEl, "tab a in the strip");
            wv._ensureReaderWindowTabContextMenu(null, tabEl);
            const menu = rw.document.getElementById("wv-window-tab-context-menu");
            assert.isOk(menu, "the reader window's tab menu");
            rw._wvWTCtxTabId = String(a.id);
            const ev = rw.document.createEvent("Event");
            ev.initEvent("popupshowing", true, true);
            menu.dispatchEvent(ev);
            const entry = rw.document.getElementById("wv-mv-session");
            assert.isOk(entry, "Move to Session in the reader window's Move Tab");
            assert.strictEqual(entry.parentNode.lastElementChild, entry, "last there too");
            assert.deepEqual([...entry.querySelectorAll("menuitem")].map(m => m.getAttribute("data-wv-session-id")), ["target"]);
            const closed0 = (rw._wvWTClosed || []).length;
            const r = await wv._wvMoveTabsToSession(rw, [String(a.id)], "target", { isReader: true });
            assert.strictEqual(r.moved, 1, JSON.stringify(r));
            assert.isOk(await wvT.waitFor(() => !stripTab(rw, items[0]), 8000), "the tab left the strip");
            assert.isOk(stripTab(rw, items[1]), "the other stayed");
            assert.strictEqual((rw._wvWTClosed || []).length, closed0, "not on the window's Reopen Closed Tab stack");
            assert.deepEqual(keysOf(sess("target")), [items[0].key]);
        });

        it("the last tab of a reader window moves without entering Reopen Closed Window or the closed-in-series buffer", async function () {
            if (native()) this.skip();   // version: on a Zotero with its own windows a reader window is a main window
            await store([S("here", "Here"), S("target", "Target")], "here");
            rw = await readerWindow(items[2]);
            const pushes = [], series = [];
            wv._wvClosedPush = (e) => { pushes.push(e); };
            wv._wvWindowStoreNoteClosingWindow = (e) => { series.push(e); };
            const t = stripTab(rw, items[2]);
            const r = await wv._wvMoveTabsToSession(rw, [String(t.id)], "target", { isReader: true });
            assert.strictEqual(r.moved, 1, JSON.stringify(r));
            assert.isOk(await wvT.waitFor(() => rw.closed, 8000), "the reader window closed with its last tab");
            await wvT.sleep(300);   // fixed-wait: the unload handler's push would land after the close
            assert.deepEqual(pushes, [], "not in Reopen Closed Window");
            assert.deepEqual(series, [], "not in the closed-in-series buffer (a quit would bring it back)");
            assert.deepEqual(keysOf(sess("target")), [items[2].key]);
        });

        // safe140 (review140 4.2, 2026-12-22): the switch closed them as a user does, and the list of 25 filled with them.
        it("switching session: the windows of the session left are not in Recently Closed, nor in what a quit brings back", async function () {
            this.timeout(120000);
            if (native()) this.skip();   // version: there the switch has Zotero's own quiet close
            await store([S("target", "Target")], null);
            const w2 = await wvT.openMainWindow();
            assert.isOk(w2, "a second main window");
            rw = await readerWindow(items[1]);
            const pushes = [], kept = [], series = [];
            wv._wvClosedPush = (e) => { pushes.push(e.kind); };
            wv._wvRcAdd = (kind) => { kept.push(kind); return null; };
            wv._wvWindowStoreNoteClosingWindow = (e) => { series.push(e && e.kind); };
            try {
                await wv._wvTabSessionSwitch("target");
                assert.isOk(await wvT.waitFor(() => (rw.closed && w2.closed) || null, 15000), "both windows closed by the switch");
                await wvT.sleep(300);   // fixed-wait: the unload handlers' pushes would land after the close
                assert.deepEqual({ pushes, kept, series }, { pushes: [], kept: [], series: [] });
            }
            finally { delete wv._wvRcAdd; }
        });

        // safe140 (review140 area 5, minor, 2026-12-22): only its class went at a disable; after an update a second one came.
        it("Weavero disabled: the Move to Tab button leaves the reader window's toolbar", async function () {
            if (native()) this.skip();   // version: a reader window has no such button there
            rw = await readerWindow(items[0]);
            const r = /** @type {any} */ (Zotero.Reader)._readers.find((x) => x._window === rw);
            const d = r._iframeWindow.document;
            wv._getCompactTitleBarReader = () => false;
            try {
                const btn = await wvT.waitFor(() => { wv._wvSyncReaderMoveButton(r); return d.querySelector(".wv-reader-to-tab"); }, 10000, 100);
                assert.isOk(btn, "fixture: the button, with no strip");
                wv._wvReaderTeardownPanels(r, d);
                assert.isFalse(btn.isConnected, "gone");
            }
            finally { delete wv._getCompactTitleBarReader; }
        });
    });
});
