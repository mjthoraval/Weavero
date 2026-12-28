/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// "Also Filter the Tab Bar" and the tabs selected together (tabsel141, 2026-12-23): Shift+click took the tabs the
// funnel hides between the two ends, a first Ctrl/Cmd+click took the active tab though it was hidden, and a tab
// hidden while selected stayed selected -- Close N Tabs, Group Tabs and the moves then acted on tabs nobody sees.
// As in Zotero's items list, where a row the search leaves out leaves the selection (itemTree.jsx
// _restoreSelection), a hidden tab is never selected and does not come back by itself.
// Real presses on the real bar, the commands from the real tab menu. The rule for both surfaces, on fake windows:
// tab-multisel.spec.js. Titles are invented.

describe("Weavero — tabs selected together: never one the tab bar's filter hides", function () {
    this.timeout(60000);
    const TAG = "wvtabselhidden";
    let wv, win, doc, ZT, panel, tagged, plain, saved, tabs = [];

    const node = (id) => doc.querySelector('#tab-bar-container .tab[data-id="' + win.CSS.escape(id) + '"]');
    const shown = (id) => { const n = node(id); return !!n && n.getBoundingClientRect().width >= 1; };
    const names = (ids) => ids.map((id) => { const i = tabs.indexOf(id); return i < 0 ? String(id) : "abcde"[i]; }).join("");
    const selected = () => names(ZT._tabs.map((t) => t.id).filter((id) => win._wvSelTabIDs && win._wvSelTabIDs.has(id)));
    const marked = () => names(ZT._tabs.map((t) => t.id).filter((id) => { const n = node(id); return !!n && n.classList.contains("wv-multisel"); }));
    const open = () => names(tabs.filter((id) => ZT._tabs.some((t) => t.id === id)));

    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };
    /** The funnel's choice changed in the open List all Tabs list, the list then closed. */
    async function funnel(on) {
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.ok(await wvT.waitFor(() => panel.state === "open", 5000, 20), "the list opened");
        fresh();
        if (on) wv._tabsMenuTagFilter.include.add(TAG);
        wv._wvTabsMenuFunnelChanged(panel);
        panel.hidePopup();
        assert.ok(await wvT.waitFor(() => panel.state === "closed", 5000, 20), "the list closed");
    }
    /** The funnel's tag chosen (b and d go) or no choice. */
    async function filter(on) {
        await funnel(on);
        assert.ok(await wvT.waitFor(() => tabs.filter((id) => ZT._tabs.some((t) => t.id === id)).every((id) => shown(id) === !(on && "bd".includes(names([id])))), 5000, 20),
            "fixture: the bar shows " + names(tabs.filter(shown)) + (on ? " under the tag" : " with no choice"));
    }
    const click = (letter, mods) => {
        const el = node(tabs["abcde".indexOf(letter)]);
        assert.isAbove(el.getBoundingClientRect().width, 0, "fixture: " + letter + " is in the bar");
        wvT.realClick(win, el, mods);
    };
    /** The tab menu of `letter`, as Zotero opens it. */
    async function menu(letter) {
        const id = tabs["abcde".indexOf(letter)], r = node(id).getBoundingClientRect();
        ZT._openMenu(Math.round(win.mozInnerScreenX + r.left + 10), Math.round(win.mozInnerScreenY + r.top + 10), id);
        const pop = await wvT.waitFor(() => Array.from(doc.querySelectorAll("popupset > menupopup")).find((p) => p.state === "open" && p.querySelector(".wv-grouptabs, [data-wv-key='close']")), 5000, 30);
        assert.ok(pop, "the tab menu");
        await wvT.waitFor(() => pop.querySelector(".wv-grouptabs"), 2000, 30);
        return pop;
    }
    async function closeMenus() {
        for (const p of doc.querySelectorAll("popupset > menupopup")) if (p.state === "open") { p.hidePopup(); await wvT.waitFor(() => p.state === "closed" || !p.isConnected, 3000, 20); }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_applyTabBarFilter", "_wvTabsMenuFunnelChanged", "_wvTabMultiSelTargets", "_wvTabMultiSelClear", "_wvGroupTabsIntoNewGroup"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter, on: wv._tabsMenuFilterTabBar, groups: JSON.stringify(wv._tabGroupsGet()), sel: ZT.selectedID };
        const note = async (text, tag) => {
            const n = new Zotero.Item("note");
            n.libraryID = Zotero.Libraries.userLibraryID;
            n.setNote("<p>" + text + "</p>");
            if (tag) n.addTag(tag);
            await n.saveTx();
            return n;
        };
        tagged = await note("WV-TEST selection, kept", TAG);
        plain = await note("WV-TEST selection, hidden", "");
        wv._tabsMenuFilterTabBar = true;
        fresh();
    });
    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () {
        await closeMenus();
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter; else wv._tabsMenuTagFilter = saved.tf;
        if (saved.on === undefined) delete wv._tabsMenuFilterTabBar; else wv._tabsMenuFilterTabBar = saved.on;
        await wvT.erase(tagged, plain);
    });
    // Five tabs, a to e; the tag keeps a, c and e.
    beforeEach(async function () {
        wv._tabsMenuFilterTabBar = true;
        tabs = ["a", "b", "c", "d", "e"].map((l) => ZT.add({ type: "note-unloaded", title: "Selection " + l, data: { itemID: ("bd".includes(l) ? plain : tagged).id }, select: false }).id);
        await filter(false);
        wv._wvTabMultiSelClear(win);
    });
    afterEach(async function () {
        await closeMenus();
        wv._wvTabMultiSelClear(win);
        await funnel(false);
        if (ZT.selectedID !== saved.sel) ZT.select(saved.sel);
        const left = tabs.filter((id) => ZT._tabs.some((t) => t.id === id));
        if (left.length) ZT.close(left);
        wv._tabGroupsSet(JSON.parse(saved.groups));
        wv._applyTabGroups(win);
        tabs = [];
    });

    it("Shift+click takes the tabs one sees between the two ends, not the hidden ones", async function () {
        ZT.select(tabs[0]);
        await wvT.waitFor(() => ZT.selectedID === tabs[0], 5000, 20);
        await filter(true);
        click("e", { shift: true });
        assert.strictEqual(selected(), "ace");
        assert.strictEqual(marked(), "ace", "and the marks say so");
        assert.strictEqual(names(wv._wvTabMultiSelTargets(win, tabs[4])), "ace", "what every command acts on");
    });

    it("a first Ctrl+click does not take the active tab when it is hidden; it does when it is not", async function () {
        ZT.select(tabs[1]);
        await wvT.waitFor(() => ZT.selectedID === tabs[1], 5000, 20);
        await filter(true);
        click("c", { ctrl: true });
        assert.strictEqual(selected(), "c", "b is active and hidden");
        click("e", { ctrl: true });
        assert.strictEqual(selected(), "ce");
        wv._wvTabMultiSelClear(win);
        await filter(false);
        click("c", { ctrl: true });
        assert.strictEqual(selected(), "bc", "b in the bar: part of the selection, as before");
    });

    it("a tab hidden while selected leaves the selection, and does not come back with the filter's end", async function () {
        click("a", { ctrl: true });
        wv._wvTabMultiSelClear(win);   // the active tab, whatever it is, taken out with it
        ZT.select(tabs[0]);
        await wvT.waitFor(() => ZT.selectedID === tabs[0], 5000, 20);
        click("c", { shift: true });
        assert.strictEqual(selected(), "abc", "fixture: three selected, nothing hidden");
        await filter(true);
        assert.strictEqual(selected(), "ac", "b is hidden: out");
        assert.strictEqual(marked(), "ac");
        await filter(false);
        assert.strictEqual(selected(), "ac", "shown again: not selected again");
        assert.strictEqual(marked(), "ac");
    });

    it("Close N Tabs closes the tabs one sees, the hidden ones stay open", async function () {
        ZT.select(tabs[0]);
        await wvT.waitFor(() => ZT.selectedID === tabs[0], 5000, 20);
        await filter(true);
        click("e", { shift: true });
        const pop = await menu("e");
        const entry = await wvT.waitFor(() => pop.querySelector(":scope > menuitem[data-wv-key='close']"), 3000, 30);
        assert.ok(entry, "Close N Tabs");
        const label = entry.getAttribute("label");
        pop.activateItem(entry);
        await wvT.waitFor(() => !ZT._tabs.some((t) => t.id === tabs[4]), 5000, 20);
        assert.strictEqual(open(), "bd", "left open after \"" + label + "\"");
        assert.include(label, "3");
    });

    it("Group Tabs groups the tabs one sees, the hidden ones stay out", async function () {
        ZT.select(tabs[0]);
        await wvT.waitFor(() => ZT.selectedID === tabs[0], 5000, 20);
        await filter(true);
        click("e", { shift: true });
        const pop = await menu("e");
        const entry = pop.querySelector(":scope > .wv-grouptabs");
        assert.ok(entry, "Group Tabs");
        pop.activateItem(entry);
        const stamped = () => names(tabs.filter((id) => wv._wvTabGroupStamp(ZT._tabs.find((t) => t.id === id))));
        await wvT.waitFor(() => stamped().includes("e"), 5000, 20);
        assert.strictEqual(stamped(), "ace");
    });

    // The entry was put in place once more a tick after the menu opened, though it was there: chosen before that tick,
    // on a slow machine, its command never came (2026-12-25).
    it("Group Tabs chosen before the menu's last tick groups the tabs all the same", async function () {
        ZT.select(tabs[0]);
        await wvT.waitFor(() => ZT.selectedID === tabs[0], 5000, 20);
        click("c", { shift: true });
        const later = win.setTimeout, ticks = [];
        win.setTimeout = function (f, ms, ...a) { if (ms || typeof f !== "function") return later.call(win, f, ms, ...a); ticks.push(f); return 0; };
        let entry;
        try {
            const pop = await menu("c");
            entry = pop.querySelector(":scope > .wv-grouptabs");
            pop.activateItem(entry);
        }
        finally { win.setTimeout = later; }
        assert.isNotEmpty(ticks, "fixture: a tick was still to come");
        for (const f of ticks) f();
        const stamped = () => names(tabs.filter((id) => wv._wvTabGroupStamp(ZT._tabs.find((t) => t.id === id))));
        await wvT.waitFor(() => stamped().includes("c"), 5000, 20);
        assert.strictEqual(stamped(), "abc");
    });

    // On purpose as before: a folded group's chip stands in the bar for its tabs, so a range across it takes them.
    it("a folded group between the two ends: its tabs are taken with the range, as before; one the filter hides is not", async function () {
        wv._wvGroupTabsIntoNewGroup(win, [tabs[1], tabs[2]]);
        const gid = await wvT.waitFor(() => wv._wvTabGroupStamp(ZT._tabs.find((t) => t.id === tabs[1])), 5000, 20);
        assert.ok(gid, "fixture: b and c grouped");
        for (const p of doc.querySelectorAll("panel, menupopup")) if (p.state === "open" && p !== panel) p.hidePopup();   // the new group's editor
        wv._wvTabGroupToggleCollapse(win, gid);
        assert.ok(await wvT.waitFor(() => !shown(tabs[1]) && !shown(tabs[2]), 5000, 20), "fixture: the group is folded");
        ZT.select(tabs[0]);
        await wvT.waitFor(() => ZT.selectedID === tabs[0], 5000, 20);
        click("e", { shift: true });
        assert.strictEqual(selected(), "abcde", "no filter: the folded tabs are part of the range");
        await funnel(true);
        await wvT.waitFor(() => selected() === "ace", 3000, 20);
        assert.strictEqual(selected(), "ace", "the filter hides b and d: out; c, folded only, kept");
    });
});
