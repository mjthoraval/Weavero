/* global describe, it, before, after, assert, Zotero */

// "Search All Sessions" (issue #78, MJT 2026-12-11 22:36, ticked by default
// 22:38): a checkbox in both tab lists' gear, pref
// `weavero.tabsMenuSearchAllSessions`. Ticked, the typed search and the
// funnel's choices cover every stored session (plan H7); unticked, the current
// session only: every stored session's box is hidden under a filter, its rows
// too (even one opened by its twisty), and its records are not drawn for the
// filter. Saved windows and groups are not sessions and stay. Driven on a
// scratch list; the plugin-global state is saved and restored.

describe("Weavero — tab lists: Search All Sessions", function () {
    this.timeout(30000);
    const PREF = "weavero.tabsMenuSearchAllSessions";
    let wv, lib, win, doc, saved;
    const X = "http://www.w3.org/1999/xhtml";

    before(function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvTabsSearchAllSessionsOn", "_wvTmScopes", "_toggleTabsMenuSettingsPopup", "_wvWTToggleSettingsPopup"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        saved = { on: wv._tabsMenuSearchAllSessions, pref: Zotero.Prefs.get(PREF) };
    });

    after(function () {
        if (saved.on === undefined) delete wv._tabsMenuSearchAllSessions;
        else wv._tabsMenuSearchAllSessions = saved.on;
        if (saved.pref === undefined) { try { Zotero.Prefs.clear(PREF); } catch (_) {} }
        else Zotero.Prefs.set(PREF, saved.pref);
    });

    const el = (tag, cls) => { const e = /** @type {any} */ (doc.createElementNS(X, tag)); if (cls) e.className = cls; return e; };

    /** A list with the current window (one shown row), a saved window (one
     *  shown row) and a stored session opened by its twisty (one shown row). */
    function scratchList() {
        const list = el("div");
        const cur = el("div", "wv-winscope wv-winscope-current");
        cur.appendChild(el("div", "row"));
        const savedWin = el("div", "wv-winscope");
        savedWin.appendChild(el("div", "wv-tabs-menu-library-header"));
        savedWin.appendChild(el("div", "row"));
        const sess = el("div", "wv-sessscope wv-sessmenu-scope");
        const head = el("div", "wv-sessmenu-row");
        head.appendChild(el("span", "wv-sessmenu-count"));
        sess.appendChild(head);
        const body = el("div", "wv-sess-body");
        const srow = el("div", "row");
        body.appendChild(srow);
        sess.appendChild(body);
        for (const n of [cur, savedWin, sess]) list.appendChild(n);
        return { list, cur, savedWin, sess, srow };
    }
    const H = "wv-tabs-menu-scope-hidden";

    it("ticked by default: the pref is read once, true when unset", () => {
        delete wv._tabsMenuSearchAllSessions;
        try { Zotero.Prefs.clear(PREF); } catch (_) {}
        assert.isTrue(wv._wvTabsSearchAllSessionsOn(), "unset: ticked (MJT 22:38)");
        delete wv._tabsMenuSearchAllSessions;
        Zotero.Prefs.set(PREF, false);
        assert.isFalse(wv._wvTabsSearchAllSessionsOn(), "the pref's value");
        assert.isFalse(wv._tabsMenuSearchAllSessions, "cached on the plugin");
    });

    it("ticked: a stored session with a shown row stays under a filter", () => {
        wv._tabsMenuSearchAllSessions = true;
        const { list, sess, srow } = scratchList();
        wv._wvTmScopes(list, null, true, new Map());
        assert.isFalse(sess.classList.contains(H), "the session stays");
        assert.isFalse(srow.classList.contains("wv-tabs-menu-row-hidden"), "its row too");
    });

    it("unticked: under a filter every stored session goes with its rows; the current window and saved windows stay", () => {
        wv._tabsMenuSearchAllSessions = false;
        const { list, cur, savedWin, sess, srow } = scratchList();
        wv._wvTmScopes(list, null, true, new Map());
        assert.isTrue(sess.classList.contains(H), "the session is hidden, even opened by its twisty");
        assert.isTrue(srow.classList.contains("wv-tabs-menu-row-hidden"), "and its row, so nothing reads it as a match");
        assert.isFalse(cur.classList.contains(H), "the current window stays");
        assert.isFalse(savedWin.classList.contains(H), "a saved window is not a session: it stays");
    });

    it("unticked, no filter: nothing is hidden (the box only acts under a filter)", () => {
        wv._tabsMenuSearchAllSessions = false;
        const { list, sess } = scratchList();
        wv._wvTmScopes(list, null, false, new Map());
        assert.isFalse(sess.classList.contains(H));
    });

    it("the gears: both lists show the box after the display toggles, ticked, bound to the field and the pref", () => {
        const host = el("div"), anchor = el("button"), wrapper = el("div");
        host.appendChild(anchor);
        for (const n of [host, wrapper]) doc.documentElement.appendChild(n);
        host.refreshList = () => {};
        wv._tabsMenuSearchAllSessions = true;
        const find = (pop) => [...pop.querySelectorAll(".wv-tabs-menu-settings-row")]
            .find((r) => r.querySelector(".wv-tabs-menu-settings-label").textContent === "Search All Sessions");
        const savedWT = Object.prototype.hasOwnProperty.call(wv, "_wvWTPanelState") ? wv._wvWTPanelState : undefined;
        const savedRender = Object.prototype.hasOwnProperty.call(wv, "_wvWTRenderTabListPanel") ? wv._wvWTRenderTabListPanel : undefined;
        try {
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            const row = find(host.querySelector("#wv-tabs-menu-settings-popup"));
            assert.isOk(row, "the main gear");
            const cb = row.querySelector(".wv-tabs-menu-settings-cb");
            assert.isTrue(cb.checked, "ticked");
            cb.checked = false;
            cb.dispatchEvent(new win.Event("change", { bubbles: true }));
            assert.isFalse(wv._tabsMenuSearchAllSessions, "the field follows the box");
            assert.isFalse(Zotero.Prefs.get(PREF), "and the pref");
            wv._wvWTPanelState = () => ({});
            wv._wvWTRenderTabListPanel = () => {};
            wv._wvWTToggleSettingsPopup(win, wrapper, anchor);
            const row2 = find(wrapper.querySelector("#wv-wtl-settings-popup"));
            assert.isOk(row2, "the reader window's gear");
            assert.isFalse(row2.querySelector(".wv-tabs-menu-settings-cb").checked, "the shared toggle shows");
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
