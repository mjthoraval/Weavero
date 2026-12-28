/* global describe, it, before, after, beforeEach, afterEach, expect, Zotero */

// Regression suite for the tab-GROUP chip renderer's resilience to a leaked
// "drag in flight" flag. Drives the REAL app in the scaffold's temp-profile
// Zotero (same approach as tearoff.spec.js); helpers are self-contained
// because the scaffold loads spec files in unspecified order.
//
// Incident (2026-07-23): a LIVE tab group's chip silently STOPPED rendering.
// The group data was fully intact (pref + on-disk backup + live store, all
// members open) -- only the visual chip was gone. Root cause: a cancelled
// drag-gesture on the library ("zotero-pane") tab set win._wvTabGroupDragTabID
// and never cleared it (dragend never fired), so _applyTabGroups kept hitting
// its "a native drag is in flight -- hands off" guard and never redrew the
// chip. No test covered it. These do, from both ends of the bug:
//
//   * DRAGSTART on the zotero-pane tab must NOT arm the drag flag (root cause,
//     fix in _wvTabGroupDnDDragStart).
//   * _applyTabGroups must still render a live group's chip when a STALE drag
//     flag is present (renderer self-heal), WHILE still honouring a genuinely
//     FRESH drag (hands-off preserved) -- fix in _applyTabGroups.
//
// See docs/resilience-testing.md and src/modules/tab-groups.ts.

describe("Weavero — tab-group chip resilience", function () {
    this.timeout(60000);

    let win = null;        // main window
    let p = null;          // live plugin
    let noteA = null;      // group member items (real note tabs)
    let noteB = null;
    let group = null;      // the live test group
    let prevEnableGroups;  // saved prefs to restore
    let prevEnableTW;

    // ---- helpers ---------------------------------------------------------


    async function waitFor(cb, timeout = 15000, interval = 100) {
        const start = Date.now();
        for (;;) {
            let v = null;
            try { v = cb(); } catch (e) {}
            if (v) return v;
            if (Date.now() - start > timeout) return null;
            await wvT.sleep(interval);
        }
    }

    const tabForItem = id =>
        win.Zotero_Tabs._tabs.find(t => t.data && t.data.itemID === id) || null;
    const chipEl = gid => win.document.getElementById("wv-tgchip-" + gid);
    const keyFor = item => ({ libraryID: item.libraryID, itemKey: item.key });

    // Open an item as a note tab (the ONLY supported path -- a bare
    // Zotero_Tabs.add({type:"note"}) makes an editor-less shell) and wait
    // until the tab is present.
    async function openNoteTab(noteID) {
        await win.ZoteroPane.openNote(noteID, { openInWindow: false });
        return await waitFor(() => tabForItem(noteID));
    }

    // ---- fixtures --------------------------------------------------------

    before(async function () {
        win = Zotero.getMainWindow();
        p = await waitFor(() => Zotero.Weavero && Zotero.Weavero.plugin, 20000);
        if (!p
            || typeof p._tabGroupCreate !== "function"
            || typeof p._applyTabGroups !== "function"
            || typeof p._wvTabGroupSetStamp !== "function") {
            this.skip();
            return;
        }
        // Force both feature toggles ON for the run (they default ON, but a
        // prior spec / profile could have flipped them); restore in after().
        prevEnableGroups = Zotero.Prefs.get("weavero.enableTabGroups");
        prevEnableTW = Zotero.Prefs.get("weavero.enableTabsAndWindows");
        Zotero.Prefs.set("weavero.enableTabGroups", true);
        Zotero.Prefs.set("weavero.enableTabsAndWindows", true);

        // Two real note tabs, stamped into one LIVE group.
        noteA = new Zotero.Item("note"); noteA.setNote("<p>wv group test A</p>"); await noteA.saveTx();
        noteB = new Zotero.Item("note"); noteB.setNote("<p>wv group test B</p>"); await noteB.saveTx();
        const tA = await openNoteTab(noteA.id);
        const tB = await openNoteTab(noteB.id);
        expect(tA, "note tab A did not open").to.exist;
        expect(tB, "note tab B did not open").to.exist;

        group = p._tabGroupCreate("WV Test Grp", "red");
        p._tabGroupAddKey(group.id, keyFor(noteA));
        p._tabGroupAddKey(group.id, keyFor(noteB));
        p._wvTabGroupSetStamp(tA, group.id);
        p._wvTabGroupSetStamp(tB, group.id);
    });

    // Every test starts from a clean, un-dragging baseline with the chip drawn.
    beforeEach(function () {
        if (!group) return;
        win._wvTabGroupDragTabID = null;
        win._wvMultiDragIDs = null;
        win._wvGroupCreateTarget = null;
        delete win._wvTabGroupDragStartAt;
        p._applyTabGroups(win);
    });

    // Sweep any drag artifacts a test left behind.
    afterEach(function () {
        if (!win) return;
        win._wvTabGroupDragTabID = null;
        win._wvMultiDragIDs = null;
        win._wvGroupCreateTarget = null;
        try { p._wvClearGap(win); } catch (e) {}
        const gh = win.document.getElementById("wv-tg-drop-ghost");
        if (gh) gh.remove();
    });

    after(async function () {
        try {
            if (group) {
                for (const it of [noteA, noteB]) {
                    const t = it && tabForItem(it.id);
                    if (t) { try { p._wvTabGroupSetStamp(t, null); } catch (e) {} }
                }
                p._tabGroupsSet(p._tabGroupsGet().filter(g => g.id !== group.id));
            }
        } catch (e) {}
        for (const it of [noteA, noteB]) {
            const t = it && tabForItem(it.id);
            if (t) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} }
        }
        await wvT.sleep(200);
        for (const it of [noteA, noteB]) {
            if (it) { try { await it.eraseTx(); } catch (e) {} }
        }
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        try {
            if (prevEnableGroups === undefined) Zotero.Prefs.clear("weavero.enableTabGroups");
            else Zotero.Prefs.set("weavero.enableTabGroups", prevEnableGroups);
            if (prevEnableTW === undefined) Zotero.Prefs.clear("weavero.enableTabsAndWindows");
            else Zotero.Prefs.set("weavero.enableTabsAndWindows", prevEnableTW);
        } catch (e) {}
    });

    // ---- tests -----------------------------------------------------------

    it("renders a chip for a live group whose members are open", function () {
        if (!group) this.skip();
        expect(chipEl(group.id), "baseline group chip missing").to.exist;
    });

    // THE incident, reproduced exactly: a stuck flag with no start timestamp
    // (pre-fix leaks carried none) must NOT keep the renderer frozen.
    it("still renders the chip when a leaked 'drag in flight' flag is stuck (self-heal)", function () {
        if (!group) this.skip();
        const c0 = chipEl(group.id);
        if (c0) c0.remove();
        win._wvTabGroupDragTabID = "zotero-pane";   // the exact value that leaked
        delete win._wvTabGroupDragStartAt;          // a leaked flag had no timestamp
        p._applyTabGroups(win);
        expect(chipEl(group.id), "renderer stayed frozen by a stale drag flag").to.exist;
        expect(win._wvTabGroupDragTabID, "stale drag flag was not cleared").to.equal(null);
    });

    // The self-heal must not be over-eager: a genuine in-progress drag (fresh
    // timestamp) still suppresses re-chipping, and the chip returns once it ends.
    it("honours a genuine in-progress drag, then restores the chip when it ends", function () {
        if (!group) this.skip();
        const c0 = chipEl(group.id);
        if (c0) c0.remove();
        const tA = tabForItem(noteA.id);
        win._wvTabGroupDragTabID = tA.id;
        win._wvTabGroupDragStartAt = Date.now();     // just started -> hands off
        p._applyTabGroups(win);
        expect(chipEl(group.id), "renderer re-chipped during a live drag").to.not.exist;
        // Drag ends -> next apply redraws.
        win._wvTabGroupDragTabID = null;
        p._applyTabGroups(win);
        expect(chipEl(group.id), "chip not restored after the drag ended").to.exist;
    });

    // windows.json not read at the start (tabs.ts _wvWindowStoreRead): the group's windows are not open. A document of
    // it opened meanwhile joined it, the group was cut down to that tab, and deleted when it closed.
    it("a group whose windows could not be opened waits for them: a document of it opened meanwhile does not join it; one made in this run is as any other", async function () {
        if (!group) this.skip();
        const keep = ["_wvWindowStoreUnread", "_wvWindowStoreUnreadGroups", "_wvGroupSeenOpen"].map((k) => [k, p[k]]);
        const tabs = [noteA, noteB].map((n) => tabForItem(n.id));
        const now = () => p._tabGroupsGet().find((g) => g.id === group.id);
        let noteC = null, mine = null;
        expect(!!p._wvTabGroupRestoreGuard, "fixture: the start is over").to.equal(false);
        try {
            for (const t of tabs) p._wvTabGroupSetStamp(t, null);
            Object.assign(p, { _wvWindowStoreUnread: true, _wvWindowStoreUnreadGroups: null, _wvGroupSeenOpen: new Set() });
            p._applyTabGroups(win);
            expect(tabs.map((t) => p._wvTabGroupStamp(t)), "neither document joins it").to.deep.equal([null, null]);
            expect(now() && now().members.length, "and the group keeps its two members").to.equal(2);
            noteC = new Zotero.Item("note"); noteC.setNote("<p>wv group test C</p>"); await noteC.saveTx();
            const tC = await openNoteTab(noteC.id);
            mine = p._tabGroupCreate("WV Test new", "blue");
            p._tabGroupAddKey(mine.id, keyFor(noteC));
            p._applyTabGroups(win);
            expect(p._wvTabGroupStamp(tC), "a group made now takes its document").to.equal(mine.id);
            // The next start has read the file.
            p._wvWindowStoreUnread = false;
            p._applyTabGroups(win);
            expect(tabs.map((t) => p._wvTabGroupStamp(t)), "as ever").to.deep.equal([group.id, group.id]);
        }
        finally {
            for (const [k, v] of keep) p[k] = v;
            if (mine) p._tabGroupsSet(p._tabGroupsGet().filter((g) => g.id !== mine.id));
            const t = noteC && tabForItem(noteC.id);
            if (t) { p._wvTabGroupSetStamp(t, null); win.Zotero_Tabs.close(t.id); }
            for (const x of tabs) p._wvTabGroupSetStamp(x, group.id);
            if (!now()) p._tabGroupsSet(p._tabGroupsGet().concat([group]));
            for (const n of [noteA, noteB]) p._tabGroupAddKey(group.id, keyFor(n));
            await wvT.sleep(200);   // fixed-wait: the closed note's editor goes
            if (noteC) await noteC.eraseTx();
        }
    });

    // Root-cause fix: an older Zotero's library tab is not groupable, and a
    // cancelled gesture on it can skip dragend -- so dragstart must never arm the
    // drag flag for it. On a Zotero with its own windows a library tab Zotero
    // lets move drags like any tab, through the same gap drag (MJT 2026-11-10).
    it("arms drag-state for the library ('zotero-pane') tab only on a Zotero with its own windows", async function () {
        if (!group || typeof p._wvTabGroupDnDDragStart !== "function") this.skip();
        // The library tab as the user grabs it, pinned or not. A pinned tab where Zotero pins
        // tabs (11.0-beta.5 starts the first window with My Library pinned, zotero 0883f08887)
        // is drawn by its MIRROR in the pinned row, its own node hidden (tabs.ts
        // _wvApplyZoteroPins / _wvSyncPinnedMirrors), and the mirror is the drag source
        // _wvTabGroupDnDDragStart resolves. Until 2026-12-02 the test looked for the node
        // alone and passed only when an earlier spec had left My Library unpinned: the second
        // trial1202 gate's part 3 on Zotero 11 left it pinned, and the node was not found.
        // Both states are checked where Zotero pins tabs, and the pin is put back.
        const grab = () => Array.from(win.document.querySelectorAll('#tab-bar-container .tab[data-id="zotero-pane"], #tab-bar-container .wv-pinned-mirror[data-tab-id="zotero-pane"]'))
            .find(n => n.getBoundingClientRect().width > 0) || null;
        const libTab = () => win.Zotero_Tabs._tabs.find(x => x.id === "zotero-pane");
        const pinnedNow = () => !!wvT.lib().wvLibraryTabPinned(libTab());
        // What the window held when the node was missing (the second trial gate's Zotero 11
        // run, 2026-12-02, after other specs; it passed in the gates before).
        const diag = () => {
            const o = {};
            const at = (k, f) => { try { o[k] = f(); } catch (e) { o[k] = "err " + e; } };
            at("nodes", () => Array.from(win.document.querySelectorAll('.tab[data-id="zotero-pane"]')).map(n => {
                const r = n.getBoundingClientRect();
                return (n.parentNode && (n.parentNode.id || n.parentNode.className)) + " " + Math.round(r.width) + "x" + Math.round(r.height) + (n.hidden ? " hidden" : "") + " " + win.getComputedStyle(n).display + " cls=" + n.className;
            }));
            at("tabs", () => win.Zotero_Tabs._tabs.map(x => x.id + ":" + x.type + (x.pinned ? ":pinned" : "")).join(" "));
            at("sel", () => win.Zotero_Tabs.selectedID);
            at("wins", () => Zotero.getMainWindows().length + (Zotero.getMainWindows()[0] === win ? " first" : " not first"));
            at("bar", () => { const b = win.document.getElementById("tab-bar-container"); return b ? Math.round(b.getBoundingClientRect().width) + (b.hidden ? " hidden" : "") : "none"; });
            return JSON.stringify(o);
        };
        const check = (state) => {
            win._wvTabGroupDragTabID = null;
            const zp = grab();
            expect(zp, "zotero-pane tab not on screen (" + state + "); " + (zp ? "" : diag())).to.exist;
            const t = libTab();
            const want = (wvT.lib().wvNativeWindows() && t && t.movable !== false) ? "zotero-pane" : null;
            const ev = { target: zp, clientX: 0, dataTransfer: { setData() {}, setDragImage() {} } };
            try {
                p._wvTabGroupDnDDragStart(win, ev);
                expect(win._wvTabGroupDragTabID, "the group drag flag for a library-tab drag (" + state + ")").to.equal(want);
            }
            finally {
                // No dragend follows this synthetic start: put the lifted tab down.
                try { p._wvClearGap(win); } catch (e) {}
                win._wvTabGroupDragTabID = null;
            }
        };
        const was = pinnedNow();
        check(was ? "pinned" : "unpinned");
        if (!wvT.lib().wvNativeWindows() || typeof p._wvSetLibraryTabPinned !== "function") return;   // an older Zotero's library tab is fixed, never pinned
        try {
            p._wvSetLibraryTabPinned(win, "zotero-pane", !was);
            const ok = await wvT.waitFor(() => pinnedNow() !== was && grab() ? true : null, 8000);
            expect(ok, "fixture: My Library " + (was ? "unpinned" : "pinned") + " and on screen; " + diag()).to.equal(true);
            check(was ? "unpinned" : "pinned");
        }
        finally {
            try { if (pinnedNow() !== was) p._wvSetLibraryTabPinned(win, "zotero-pane", was); } catch (e) {}
            try { p._applyPinnedTabs(win); } catch (e) {}
            await wvT.waitFor(() => pinnedNow() === was || null, 5000);
        }
    });

    // Vacuity guard for the test above: a real member tab MUST arm the flag
    // (and record a start timestamp for the self-heal), else the previous test
    // would pass trivially even if arming were broken for everything.
    it("does arm drag-state (with a timestamp) for a real member tab", function () {
        if (!group || typeof p._wvTabGroupDnDDragStart !== "function") this.skip();
        win._wvTabGroupDragTabID = null;
        const tA = tabForItem(noteA.id);
        const node = win.document.querySelector('#tab-bar-container .tab[data-id="' + tA.id + '"]');
        expect(node, "member tab node not found").to.exist;
        const ev = { target: node, clientX: 5, dataTransfer: { setData() {}, setDragImage() {} } };
        p._wvTabGroupDnDDragStart(win, ev);
        expect(win._wvTabGroupDragTabID, "member-tab drag failed to arm the flag").to.equal(tA.id);
        expect(win._wvTabGroupDragStartAt, "drag start timestamp not recorded").to.be.a("number");
    });
});
