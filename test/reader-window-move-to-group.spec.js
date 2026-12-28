/* global describe, it, before, after, assert, Zotero, Services */

// Issue #91 (2026-12-17): in a reader window that has a tab group, the tab
// menu's Move Tab listed only "New Group" under the window's own row, never the
// groups the window already has (tab-groups.ts _wvBuildMoveTargetsInto listed
// existing groups for main windows only), so another tab of that window could
// not join the group from the menu. The reader tab menu builds an "Add Tab to
// Group" submenu too, but never attaches it (reader.ts byKey), so Move Tab is
// the only menu route there.
// What holds now: Move Tab lists the reader window's groups under its row;
// choosing one adds the tab where it is (same window, same tab, the active tab
// unchanged), every selected tab joins, and a main window's tab sent to that
// group from the main window's Move Tab lands in the reader window, grouped,
// its original closed -- and kept when its copy fails to open there. Several
// tabs sent together keep their order even when the first one loads slowly
// (each move waits for the one before it), and with two tabs of one document
// the tab chosen is the one that joins and moves.
// Reader windows exist only on a Zotero without its own windows (on zotero#6035
// a document opened in a window is a main window).

describe("Weavero — Move Tab in a reader window lists that window's tab groups (issue #91)", function () {
    this.timeout(180000);
    let main = null, lp = null, win = null, group = null;
    const items = {};
    const sleep = (ms) => wvT.sleep(ms);
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.enableTabGroups", "weavero.compactTitleBar", "weavero.compactTitleBarReader"];
    const GROUP = "WV-TEST i91 group";
    const saved = {};

    const readerWins = () => {
        const out = [];
        const en = Services.wm.getEnumerator("zotero:reader");
        while (en.hasMoreElements()) out.push(en.getNext());
        return out;
    };
    const tabOf = (k) => win._wvWT.tabs.find(t => t.itemID === items[k].id);
    const groupOf = (k) => { const t = tabOf(k); return t ? (t._wvGroupExcluded ? null : (t.wvGroupId || null)) : "gone"; };
    const rowsOf = (popup) => [...popup.querySelectorAll("menuitem.wv-mv-target")].map(el => ({
        label: el.getAttribute("label") || el.getAttribute("data-l10n-id") || "",
        indented: /padding-inline-start/.test(el.getAttribute("style") || ""),
        el,
    }));
    /** The entries indented under the FIRST window row (the source window, "(here)"). */
    const underHere = (rows) => {
        const out = [];
        let seenHere = false;
        for (const r of rows) {
            if (!r.indented) { if (seenHere) break; seenHere = true; continue; }
            if (seenHere) out.push(r);
        }
        return out;
    };
    /** Open the reader window's REAL tab menu for `tabKey` (the menu's own
     *  popupshowing builds Move Tab), hand its Move Tab rows to `fn`. */
    const withReaderMoveTab = async (tabKey, fn) => {
        const doc = win.document;
        win._wvWTCtxTabId = String(tabOf(tabKey).id);
        const menu = doc.getElementById("wv-window-tab-context-menu");
        assert.isOk(menu, "the reader window's tab menu exists");
        menu.dispatchEvent(new win.Event("popupshowing"));
        const movePopup = menu.querySelector("[data-wv-key='moveTab'] > menupopup");
        assert.isOk(movePopup, "Move Tab is in the menu");
        return fn(rowsOf(movePopup));
    };
    const fire = (el) => el.dispatchEvent(new el.ownerDocument.defaultView.Event("command", { bubbles: true }));

    before(async function () {
        if (wvT.nativeWindows()) this.skip();   // version: needs a Zotero with reader windows
        lp = wvT.plugin();
        if (!lp) wvT.absent("plugin");
        for (const m of ["_wvWTMountTab", "_tabGroupCreate", "_wvReaderStampTabGroup", "_wvWTRenderStrip", "_tabGroupDelete",
            "_wvBuildMoveTargetsInto", "_wvMoveTabToTarget", "_wvInjectMoveTargetsIntoNativeMoveMenu"]) wvT.method(m);
        main = Zotero.getMainWindow();
        for (const p of PREFS) saved[p] = Zotero.Prefs.get(p);
        for (const p of PREFS) Zotero.Prefs.set(p, true);
        await sleep(1500);   // fixed-wait: the prefs' observers settle the reader-window chrome
        for (const k of ["A", "B", "C", "D", "E", "F", "M", "H", "K", "L", "P", "Q"]) items[k] = await wvT.createTestPDFItem("wv-i91-" + k);
        // E, H, K, L: tabs of the MAIN window, opened before the reader window exists.
        for (const k of ["E", "H", "K", "L"]) await wvT.openReaderTab(items[k].id);
        const known = new Set(readerWins());
        await Zotero.Reader.open(items.A.id, null, { openInWindow: true });
        win = await wvT.waitFor(() => {
            const w = readerWins().find(x => !known.has(x));
            return (w && w._wvWT && w._wvWT.tabs && w._wvWT.tabs.length) ? w : null;
        }, 20000);
        assert.isOk(win, "the reader window opened");
        for (const k of ["B", "C", "D"]) await lp._wvWTMountTab(win, items[k].id, { select: false, await: true });
        await sleep(500);   // fixed-wait: the strip renders the mounted tabs
        group = lp._tabGroupCreate(GROUP, "blue");
        lp._wvReaderStampTabGroup(win, tabOf("A").id, group.id);
        lp._wvWTRenderStrip(win);
        await sleep(500);   // fixed-wait: the stamp reaches the strip and the store
        assert.equal(groupOf("A"), group.id, "fixture: A is in the group");
        assert.isOk(main.Zotero_Tabs._tabs.find(t => t.data && t.data.itemID === items.E.id), "fixture: E is a main-window tab");
    });

    after(async function () {
        try { if (win && !win.closed) win.close(); } catch (e) {}
        await sleep(800);   // fixed-wait: the reader window's teardown
        try {
            const ids = Object.values(items).map(i => i.id);
            for (const t of [...((main && main.Zotero_Tabs._tabs) || [])]) {
                if (t && t.data && ids.includes(t.data.itemID)) { try { main.Zotero_Tabs.close(t.id); } catch (e) {} }
            }
        } catch (e) {}
        if (group) { try { lp._tabGroupDelete(group.id); } catch (e) {} }
        for (const p of PREFS) {
            if (saved[p] === undefined) { try { Zotero.Prefs.clear(p); } catch (e) {} }
            else Zotero.Prefs.set(p, saved[p]);
        }
        try { wvT.purgeDeadReaders(); } catch (e) {}
        await wvT.erase(...Object.values(items));
    });

    it("Move Tab lists the reader window's group under its own row", async () => {
        await withReaderMoveTab("B", (rows) => {
            const here = underHere(rows).map(r => r.label);
            assert.include(here, GROUP, "entries under the reader window's row: " + JSON.stringify(here));
            const entry = underHere(rows).find(r => r.label === GROUP);
            assert.isOk(entry.el.getAttribute("image") || /menuitem-iconic/.test(entry.el.className), "the group's entry carries its dot");
        });
    });

    it("choosing it adds the tab where it is: same window, same tab, active tab unchanged", async () => {
        const st = win._wvWT;
        const before = { id: tabOf("B").id, n: st.tabs.length, active: st.activeId, wins: readerWins().length };
        await withReaderMoveTab("B", (rows) => {
            const entry = underHere(rows).find(r => r.label === GROUP);
            assert.isOk(entry, "the group's entry is in the menu");
            fire(entry.el);
        });
        await wvT.waitFor(() => groupOf("B") === group.id, 5000);
        const after = { id: tabOf("B") && tabOf("B").id, n: st.tabs.length, active: st.activeId, wins: readerWins().length };
        assert.equal(groupOf("B"), group.id, "B is in the group");
        assert.deepEqual(after, before, "window, tab, tab count and active tab are unchanged");
        assert.isFalse(win.closed, "the reader window stays open");
    });

    it("with two tabs selected, both join", async () => {
        const st = win._wvWT;
        const before = { c: tabOf("C").id, d: tabOf("D").id, n: st.tabs.length, active: st.activeId };
        win._wvSelWTabIDs = new Set([String(before.c), String(before.d)]);
        try {
            await withReaderMoveTab("C", (rows) => {
                const entry = underHere(rows).find(r => r.label === GROUP);
                assert.isOk(entry, "the group's entry is in the menu");
                fire(entry.el);
            });
            await wvT.waitFor(() => groupOf("C") === group.id && groupOf("D") === group.id, 8000);
        }
        finally { try { lp._wvWTMultiSelClear(win); } catch (e) {} }
        assert.equal(groupOf("C"), group.id, "C is in the group");
        assert.equal(groupOf("D"), group.id, "D is in the group");
        const after = { c: tabOf("C").id, d: tabOf("D").id, n: st.tabs.length, active: st.activeId };
        assert.deepEqual(after, before, "same tabs, tab count and active tab");
    });

    it("a main-window tab sent to the group from the main window's Move Tab lands in the reader window, grouped", async () => {
        const Z = main.Zotero_Tabs;
        const eTab = Z._tabs.find(t => t.data && t.data.itemID === items.E.id);
        assert.isOk(eTab, "E is open in the main window");
        const doc = main.document;
        const popup = doc.createXULElement("menupopup");
        doc.documentElement.appendChild(popup);
        let picked = null;
        try {
            lp._wvBuildMoveTargetsInto(doc, popup, main, (t) => { picked = t; }, null);
            const entry = rowsOf(popup).find(r => r.indented && r.label === GROUP);
            assert.isOk(entry, "the main window's Move Tab lists the reader window's group: "
                + JSON.stringify(rowsOf(popup).map(r => r.label)));
            fire(entry.el);
            // The main window's document re-dispatches a menu entry's command
            // later (customElements.js capture listener; src-ts-dom.md).
            await wvT.waitFor(() => !!picked, 3000);
        }
        finally { popup.remove(); }
        assert.isOk(picked, "the entry hands a target to the menu's pick");
        assert.strictEqual(picked.win, win, "the target is the reader window");
        await lp._wvMoveTabToTarget(main, eTab.id, picked);
        await wvT.waitFor(() => groupOf("E") === group.id && !Z._tabs.find(t => t.id === eTab.id), 10000);
        assert.equal(groupOf("E"), group.id, "E is in the group, in the reader window");
        assert.notOk(Z._tabs.find(t => t.id === eTab.id), "the main window's original is closed");
        assert.isFalse(win.closed, "the reader window stays open");
        mainPicked = picked;
    });

    // The main window's pick of the reader window's group (test 4 above).
    let mainPicked = null;
    const stubMount = (fn) => {
        assert.isFalse(Object.prototype.hasOwnProperty.call(lp, "_wvWTMountTab"), "fixture: the mount is the prototype's");
        lp._wvWTMountTab = fn;
    };
    const unstubMount = () => { delete lp._wvWTMountTab; };

    it("a main-window tab whose copy fails to open in the reader window stays where it was", async () => {
        assert.isOk(mainPicked, "fixture: test 4 picked the group from the main window");
        const Z = main.Zotero_Tabs;
        const hTab = Z._tabs.find(t => t.data && t.data.itemID === items.H.id);
        assert.isOk(hTab, "H is open in the main window");
        const n = win._wvWT.tabs.length;
        stubMount(async function () { return null; });
        try { await lp._wvMoveTabToTarget(main, hTab.id, mainPicked); }
        finally { unstubMount(); }
        await sleep(300);   // fixed-wait: a wrong close would come right after the mount
        assert.isOk(Z._tabs.find(t => t.id === hTab.id), "the original is still open");
        assert.equal(win._wvWT.tabs.length, n, "nothing landed in the reader window");
        assert.equal(groupOf("H"), "gone", "no tab of H in the reader window");
    });

    it("two main-window tabs sent to the group keep their order when the first one loads slowly", async () => {
        const Z = main.Zotero_Tabs;
        const k = Z._tabs.find(t => t.data && t.data.itemID === items.K.id);
        const l = Z._tabs.find(t => t.data && t.data.itemID === items.L.id);
        assert.isOk(k && l, "K and L are open in the main window");
        // The main window's tab menu: Move Tab's submenu, as the native menu holds it.
        const doc = main.document;
        const popup = doc.createXULElement("menupopup");
        const mv = doc.createXULElement("menu");
        mv.setAttribute("data-wv-key", "moveTab");
        const sub = doc.createXULElement("menupopup");
        const nw = doc.createXULElement("menuitem");
        nw.setAttribute("label", "WV-TEST move to new window");
        sub.appendChild(nw); mv.appendChild(sub); popup.appendChild(mv);
        doc.documentElement.appendChild(popup);
        // K's reader comes up 1.5 s after it is mounted: L, sent 0.5 s after K,
        // is ready first.
        const orig = lp._wvWTMountTab;
        let calls = 0;
        stubMount(async (...a) => {
            const nth = calls++;
            const r = await orig.apply(lp, a);
            if (nth === 0) await sleep(1500);   // fixed-wait: the slow load this test is about
            return r;
        });
        try {
            lp._wvInjectMoveTargetsIntoNativeMoveMenu(main, popup, [k.id, l.id]);
            const entry = [...sub.querySelectorAll("menuitem.wv-mv-target")]
                .find(el => el.getAttribute("label") === GROUP && /padding-inline-start/.test(el.getAttribute("style") || ""));
            assert.isOk(entry, "the main window's Move Tabs lists the reader window's group");
            fire(entry);
            await wvT.waitFor(() => groupOf("K") === group.id && groupOf("L") === group.id
                && !Z._tabs.find(t => t.id === k.id || t.id === l.id), 20000);
        }
        finally { unstubMount(); popup.remove(); }
        assert.equal(groupOf("K"), group.id, "K is in the group");
        assert.equal(groupOf("L"), group.id, "L is in the group");
        const order = win._wvWT.tabs.map(t => t.itemID);
        assert.isBelow(order.indexOf(items.K.id), order.indexOf(items.L.id),
            "K stays before L: " + JSON.stringify(order.map(id => Object.keys(items).find(x => items[x].id === id))));
    });

    it("with two tabs of one document, the chosen one joins the group and moves next to it", async () => {
        const st = win._wvWT;
        // F, a loose tab M, then F again: a placement of the wrong copy shows.
        await lp._wvWTMountTab(win, items.F.id, { select: false, await: true });
        await lp._wvWTMountTab(win, items.M.id, { select: false, await: true });
        await lp._wvWTMountTab(win, items.F.id, { allowDuplicate: true, select: false, await: true });
        await sleep(300);   // fixed-wait: the strip renders the mounted tabs
        const copies = st.tabs.filter(t => t.itemID === items.F.id);
        assert.lengthOf(copies, 2, "fixture: two tabs of F");
        const [f1, f2] = copies;
        const stampOf = (t) => (t._wvGroupExcluded ? null : (t.wvGroupId || null));
        win._wvWTCtxTabId = String(f2.id);
        const menu = win.document.getElementById("wv-window-tab-context-menu");
        menu.dispatchEvent(new win.Event("popupshowing"));
        const movePopup = menu.querySelector("[data-wv-key='moveTab'] > menupopup");
        const entry = underHere(rowsOf(movePopup)).find(r => r.label === GROUP);
        assert.isOk(entry, "the group's entry is in the menu");
        fire(entry.el);
        await wvT.waitFor(() => stampOf(f2) === group.id, 5000);
        assert.equal(stampOf(f2), group.id, "the chosen tab is in the group");
        assert.notEqual(stampOf(f1), group.id, "the other tab of F stays out");
        const ids = st.tabs.map(t => String(t.id));
        let lastOther = -1;
        st.tabs.forEach((t, i) => { if (t !== f2 && stampOf(t) === group.id) lastOther = i; });
        assert.equal(ids.indexOf(String(f2.id)), lastOther + 1,
            "the chosen tab sits right after the group's last member: " + JSON.stringify(st.tabs.map(t => [Object.keys(items).find(x => items[x].id === t.itemID), stampOf(t) === group.id])));
    });

    // What a restart restores the reader window from (reader.ts
    // _wvWindowStoreCaptureReaderWindow; the restore stamps each tab back from
    // `grp`). The restart itself is test/restart/cycle.js's.
    it("the window's session record keeps the group of every tab that joined from a menu", () => {
        wvT.method("_wvWindowStoreCaptureReaderWindow");
        const rec = lp._wvWindowStoreCaptureReaderWindow(win);
        assert.isOk(rec && Array.isArray(rec.extras), "a record of the reader window");
        const grpOf = (k) => rec.extras.filter(e => e.itemID === items[k].id).map(e => e.grp || null);
        for (const k of ["B", "C", "D", "E", "K", "L"]) assert.deepEqual(grpOf(k), [group.id], k + " keeps its group in the record");
        assert.sameMembers(grpOf("F"), [group.id, null], "of F's two tabs, only the chosen one is in the group");
    });

    // Review of 1.4.0-dev.349, G11: it stayed, listed as closed, and one of its documents opened later joined it.
    it("a group of this window alone goes with its last tab, and not before", async () => {
        const mine = lp._tabGroupCreate("WV-TEST last tab", "red"), there = () => lp._tabGroupsGet().some(g => g.id === mine.id);
        const cross = (k) => win.document.querySelector('.wv-window-tab[data-wv-tab-id="' + tabOf(k).id + '"] .wv-window-tab-close');
        try {
            for (const k of ["P", "Q"]) {
                await lp._wvWTMountTab(win, items[k].id, { select: false, await: true });
                lp._wvReaderStampTabGroup(win, tabOf(k).id, mine.id);
            }
            lp._wvWTRenderStrip(win);
            assert.deepEqual([groupOf("P"), groupOf("Q")], [mine.id, mine.id], "fixture: both in it");
            cross("P").click();
            await wvT.waitFor(() => groupOf("P") === "gone", 5000);
            lp._wvTabGroupApplyEverywhere();
            assert.isTrue(there(), "one tab is left: the group stays");
            cross("Q").click();
            await wvT.waitFor(() => groupOf("Q") === "gone", 5000);
            lp._wvTabGroupApplyEverywhere();
            await wvT.waitFor(() => !there(), 5000);
            assert.isFalse(there(), "its last tab closed: no group");
            assert.isTrue(lp._tabGroupsGet().some(g => g.id === group.id), "the other group stays");
        }
        finally { if (there()) lp._tabGroupDelete(mine.id); }
    });
});
