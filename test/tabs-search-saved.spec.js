/* global describe, it, before, after, assert, Zotero */

// "Search Saved Windows and Groups" (issue #78, MJT 2026-12-12 03:14 "Add an
// option to include or exclude the saved saved tabs", 03:15 "One box for
// both"): ONE checkbox in both tab lists' gear, right after "Search All
// Sessions", pref `weavero.tabsMenuSearchSaved`, ticked by default. Unticked,
// under a filter (a typed search or a funnel choice) the saved windows and the
// saved tab groups are neither drawn nor matched: their boxes, their rows and
// their two section headers go. With no filter the list is unchanged. It is
// independent of "Search All Sessions" (decision (a), 03:12). Driven on a
// scratch list; the plugin-global state is saved and restored.

describe("Weavero — tab lists: Search Saved Windows and Groups", function () {
    this.timeout(30000);
    const PREF = "weavero.tabsMenuSearchSaved";
    const LABEL = "Search Saved Windows and Groups";
    let wv, lib, win, doc, saved;
    const X = "http://www.w3.org/1999/xhtml";

    before(function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvTabsSearchSavedOn", "_wvTmScopes", "_toggleTabsMenuSettingsPopup", "_wvWTToggleSettingsPopup"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        saved = {
            on: wv._tabsMenuSearchSaved, pref: Zotero.Prefs.get(PREF),
            all: wv._tabsMenuSearchAllSessions,
        };
    });

    after(function () {
        if (saved.on === undefined) delete wv._tabsMenuSearchSaved;
        else wv._tabsMenuSearchSaved = saved.on;
        if (saved.all === undefined) delete wv._tabsMenuSearchAllSessions;
        else wv._tabsMenuSearchAllSessions = saved.all;
        if (saved.pref === undefined) { try { Zotero.Prefs.clear(PREF); } catch (_) {} }
        else Zotero.Prefs.set(PREF, saved.pref);
    });

    const el = (tag, cls) => { const e = /** @type {any} */ (doc.createElementNS(X, tag)); if (cls) e.className = cls; return e; };

    /** A list as the shared render draws it: the current window (one shown
     *  row), the "Saved Windows" header and a saved window, the "Saved Tab
     *  Groups" header and a saved group (each one shown row; both scopes carry
     *  .wv-savedwin-scope, tabs.ts / tab-groups.ts). */
    function scratchList() {
        const list = el("div");
        const cur = el("div", "wv-winscope wv-winscope-current");
        const crow = el("div", "row");
        cur.appendChild(crow);
        const winHdr = el("div", "wv-savedwin-sechdr");
        const savedWin = el("div", "wv-winscope wv-savedwin-scope");
        savedWin.appendChild(el("div", "wv-savedwin-winhdr"));
        const wrow = el("div", "row wv-savedwin-tabrow");
        savedWin.appendChild(wrow);
        const grpHdr = el("div", "wv-tgmenu-header");
        const savedGrp = el("div", "wv-winscope wv-tgmenu-scope wv-savedwin-scope");
        savedGrp.appendChild(el("div", "wv-tgmenu-winhdr"));
        const grow = el("div", "row wv-tgmenu-tabrow");
        savedGrp.appendChild(grow);
        for (const n of [cur, winHdr, savedWin, grpHdr, savedGrp]) list.appendChild(n);
        return { list, cur, crow, winHdr, savedWin, wrow, grpHdr, savedGrp, grow };
    }
    const H = "wv-tabs-menu-scope-hidden";
    const RH = "wv-tabs-menu-row-hidden";

    it("ticked by default: the pref is read once, true when unset", () => {
        delete wv._tabsMenuSearchSaved;
        try { Zotero.Prefs.clear(PREF); } catch (_) {}
        assert.isTrue(wv._wvTabsSearchSavedOn(), "unset: ticked (master 03:16)");
        delete wv._tabsMenuSearchSaved;
        Zotero.Prefs.set(PREF, false);
        assert.isFalse(wv._wvTabsSearchSavedOn(), "the pref's value");
        assert.isFalse(wv._tabsMenuSearchSaved, "cached on the plugin");
    });

    it("ticked: under a filter the saved windows and groups with a match stay", () => {
        wv._tabsMenuSearchSaved = true;
        const s = scratchList();
        wv._wvTmScopes(s.list, null, true, new Map());
        for (const n of [s.savedWin, s.savedGrp, s.winHdr, s.grpHdr]) assert.isFalse(n.classList.contains(H), n.className + " stays");
        for (const r of [s.wrow, s.grow]) assert.isFalse(r.classList.contains(RH), r.className + " stays");
    });

    it("unticked: under a filter both kinds go -- boxes, rows and section headers; the current window stays", () => {
        wv._tabsMenuSearchSaved = false;
        wv._tabsMenuSearchAllSessions = true;
        const s = scratchList();
        wv._wvTmScopes(s.list, null, true, new Map());
        assert.isTrue(s.savedWin.classList.contains(H), "the saved window is hidden");
        assert.isTrue(s.wrow.classList.contains(RH), "and its row, so nothing reads it as a match");
        assert.isTrue(s.savedGrp.classList.contains(H), "the saved group is hidden");
        assert.isTrue(s.grow.classList.contains(RH), "and its row");
        assert.isTrue(s.winHdr.classList.contains(H), "the Saved Windows header goes");
        assert.isTrue(s.grpHdr.classList.contains(H), "the Saved Tab Groups header goes");
        assert.isFalse(s.cur.classList.contains(H), "the current window stays");
        assert.isFalse(s.crow.classList.contains(RH), "its row too");
    });

    it("independent of Search All Sessions: all-sessions unticked keeps them (decision (a)); only this box removes them", () => {
        wv._tabsMenuSearchAllSessions = false;
        wv._tabsMenuSearchSaved = true;
        let s = scratchList();
        wv._wvTmScopes(s.list, null, true, new Map());
        assert.isFalse(s.savedWin.classList.contains(H), "a saved window counts as the current session");
        assert.isFalse(s.savedGrp.classList.contains(H), "a saved group too");
        wv._tabsMenuSearchSaved = false;
        s = scratchList();
        wv._wvTmScopes(s.list, null, true, new Map());
        assert.isTrue(s.savedWin.classList.contains(H) && s.savedGrp.classList.contains(H), "this box removes them");
    });

    it("unticked, no filter: the list is unchanged", () => {
        wv._tabsMenuSearchSaved = false;
        const s = scratchList();
        wv._wvTmScopes(s.list, null, false, new Map());
        for (const n of [s.savedWin, s.savedGrp, s.winHdr, s.grpHdr]) assert.isFalse(n.classList.contains(H), n.className + " shown");
        for (const r of [s.wrow, s.grow]) assert.isFalse(r.classList.contains(RH), r.className + " shown");
    });

    it("both gears show it right after Search All Sessions; unticking survives the popup closing and a fresh read", () => {
        const host = el("div"), anchor = el("button"), wrapper = el("div");
        host.appendChild(anchor);
        for (const n of [host, wrapper]) doc.documentElement.appendChild(n);
        host.refreshList = () => {};
        wv._tabsMenuSearchSaved = true;
        const labels = (pop) => [...pop.querySelectorAll(".wv-tabs-menu-settings-label")].map((l) => l.textContent);
        const find = (pop) => [...pop.querySelectorAll(".wv-tabs-menu-settings-row")]
            .find((r) => r.querySelector(".wv-tabs-menu-settings-label").textContent === LABEL);
        const savedWT = Object.prototype.hasOwnProperty.call(wv, "_wvWTPanelState") ? wv._wvWTPanelState : undefined;
        const savedRender = Object.prototype.hasOwnProperty.call(wv, "_wvWTRenderTabListPanel") ? wv._wvWTRenderTabListPanel : undefined;
        try {
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            const pop = host.querySelector("#wv-tabs-menu-settings-popup");
            const ls = labels(pop);
            assert.strictEqual(ls.indexOf(LABEL), ls.indexOf("Search All Sessions") + 1, "right after Search All Sessions: " + JSON.stringify(ls));
            const cb = find(pop).querySelector(".wv-tabs-menu-settings-cb");
            assert.isTrue(cb.checked, "ticked");
            cb.checked = false;
            cb.dispatchEvent(new win.Event("change", { bubbles: true }));
            assert.isFalse(wv._tabsMenuSearchSaved, "the field follows the box");
            assert.isFalse(Zotero.Prefs.get(PREF), "and the pref");
            // The second click on the gear closes the popup; the next opening reads the box unticked.
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            assert.isNull(host.querySelector("#wv-tabs-menu-settings-popup"), "closed");
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            assert.isFalse(find(host.querySelector("#wv-tabs-menu-settings-popup")).querySelector(".wv-tabs-menu-settings-cb").checked, "reopened: still unticked");
            // A fresh instance reads the pref.
            delete wv._tabsMenuSearchSaved;
            assert.isFalse(wv._wvTabsSearchSavedOn(), "the pref keeps it");
            wv._wvWTPanelState = () => ({});
            wv._wvWTRenderTabListPanel = () => {};
            wv._wvWTToggleSettingsPopup(win, wrapper, anchor);
            const pop2 = wrapper.querySelector("#wv-wtl-settings-popup");
            const ls2 = labels(pop2);
            assert.strictEqual(ls2.indexOf(LABEL), ls2.indexOf("Search All Sessions") + 1, "the reader window's gear, same place: " + JSON.stringify(ls2));
            assert.isFalse(find(pop2).querySelector(".wv-tabs-menu-settings-cb").checked, "the shared toggle shows");
        }
        finally {
            lib.wvDismissOff(wv, "_wvSettingsOutsideClose");
            lib.wvDismissOff(win, "_wvWTSettingsOutsideClose");
            if (savedWT === undefined) delete wv._wvWTPanelState; else wv._wvWTPanelState = savedWT;
            if (savedRender === undefined) delete wv._wvWTRenderTabListPanel; else wv._wvWTRenderTabListPanel = savedRender;
            for (const n of [host, wrapper]) n.remove();
        }
    });
});
