/* global describe, it, before, assert, Zotero, Services, wvT */

// The tabs-menu file-type and settings popups, one builder each for the main
// window's tabs menu and the reader window's tab list (survey 2026-10-06 §4,
// main-window / reader-window twins; 2026-10-21). Driven on scratch hosts in
// the main window with the surfaces' refresh hooks stubbed; the plugin-global
// filter state is saved and restored.

describe("Weavero — tabs-menu popups: one builder for the main window and the reader window", () => {
    let wv, lib, win;
    const X = "http://www.w3.org/1999/xhtml";

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        lib = Zotero.Weavero && Zotero.Weavero.lib;
        win = Zotero.getMainWindow();
        if (!wv || !lib || !win) wvT.absent("!wv || !lib");
        for (const m of ["_toggleTabsMenuFileTypePopup", "_toggleTabsMenuSettingsPopup", "_wvWTToggleFileTypePopup", "_wvWTToggleSettingsPopup",
            "_wvTabsFilterPopupToggle", "_wvTabsSettingsPopupToggle"]) assert.isFunction(wv[m], m);
    });

    /** Run `fn` with plugin methods replaced, restoring them after. */
    function withStubs(stubs, fn) {
        const saved = Object.keys(stubs).map((name) => {
            const own = Object.prototype.hasOwnProperty.call(wv, name);
            const orig = wv[name];
            wv[name] = stubs[name];
            return { name, own, orig };
        });
        try { return fn(); }
        finally { for (const s of saved) { if (s.own) wv[s.name] = s.orig; else delete wv[s.name]; } }
    }
    const el = (tag, id) => { const e = /** @type {any} */ (win.document.createElementNS(X, tag)); if (id) e.id = id; return e; };
    const click = (node, alt) => node.dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: !!alt }));
    const types = () => wv._ATTACHMENT_FILE_TYPES;

    it("the file-type popup: a tile per file type and Note, the clear bar hidden while nothing filters, click includes, Alt+click excludes, the surface refreshed; the reader entry builds the same popup on the same state; both close through their stash", () => {
        const doc = win.document;
        const host = el("div"), anchor = el("button"), wrapper = el("div"), list = el("div", "wv-wtl-list");
        host.appendChild(anchor);
        for (const n of [host, wrapper, list]) doc.documentElement.appendChild(n);
        const saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter };
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        const calls = [];
        try {
            withStubs({ _refreshFileTypeFilterButtonState: () => calls.push("btn"), _wvRegroupTabsMenu: () => calls.push("regroup") }, () => {
                wv._toggleTabsMenuFileTypePopup(win, host, anchor);
                const pop = host.querySelector("#wv-tabs-menu-filetype-popup");
                assert.isOk(pop, "the main popup");
                const tiles = pop.querySelectorAll(".wv-filter-opt-icon");
                assert.strictEqual(tiles.length, types().length + 1, "every file type and Note");
                assert.strictEqual(pop.querySelector(".wv-filter-clear-btn").style.visibility, "hidden", "nothing filters: the clear bar is hidden");
                click(tiles[0]);
                assert.isTrue(wv._tabsMenuFileTypeFilter.include.has(types()[0].value), "click includes");
                assert.deepEqual(calls, ["btn", "regroup"], "the main surface refreshed");
                assert.strictEqual(host.querySelector("#wv-tabs-menu-filetype-popup"), pop, "re-rendered in place");
                assert.notStrictEqual(pop.querySelector(".wv-filter-clear-btn").style.visibility, "hidden", "something filters: the clear bar shows");
                click(pop.querySelectorAll(".wv-filter-opt-icon")[1], true);
                assert.isTrue(wv._tabsMenuFileTypeFilter.exclude.has(types()[1].value), "Alt+click excludes");
                click(pop.querySelectorAll(".wv-filter-opt-icon")[1]);
                assert.deepEqual([[...wv._tabsMenuFileTypeFilter.include], [...wv._tabsMenuFileTypeFilter.exclude]], [[types()[0].value], []], "a plain click on an excluded type brings it back");
                click(pop.querySelectorAll(".wv-filter-opt-icon")[1], true);
                assert.isFunction(wv._wvFileTypeOutsideClose, "the dismisser's teardown is stashed");
                wv._toggleTabsMenuFileTypePopup(win, host, anchor);
                assert.isNull(host.querySelector("#wv-tabs-menu-filetype-popup"), "toggled closed");
                assert.isUndefined(wv._wvFileTypeOutsideClose, "the stash is dropped");
            });
            calls.length = 0;
            withStubs({ _wvWTPanelState: () => ({}), _wvWTRefreshFunnelState: () => calls.push("funnel"), _wvWTRenderTabListPanel: () => calls.push("render") }, () => {
                wv._wvWTToggleFileTypePopup(win, wrapper, anchor);
                const pop = wrapper.querySelector("#wv-wtl-filetype-popup");
                assert.isOk(pop, "the reader popup");
                const tiles = pop.querySelectorAll(".wv-filter-opt-icon");
                assert.strictEqual(tiles.length, types().length + 1);
                assert.strictEqual(tiles[0].dataset.selected, "true", "the main popup's include shows: one plugin-global state");
                assert.strictEqual(tiles[1].dataset.excluded, "true");
                click(pop.querySelector(".wv-filter-clear-icon"));
                assert.strictEqual(wv._tabsMenuFileTypeFilter.include.size + wv._tabsMenuFileTypeFilter.exclude.size, 0, "Clear and Close clears");
                assert.deepEqual(calls, ["funnel", "render"], "the reader surface refreshed");
                assert.isNull(wrapper.querySelector("#wv-wtl-filetype-popup"), "and closed");
                assert.isUndefined(win._wvWTFileTypeOutsideClose, "the window stash is dropped");
            });
        } finally {
            lib.wvDismissOff(wv, "_wvFileTypeOutsideClose");
            lib.wvDismissOff(win, "_wvWTFileTypeOutsideClose");
            for (const n of [host, wrapper, list]) n.remove();
            wv._tabsMenuFileTypeFilter = saved.ft;
            wv._tabsMenuLibraryFilter = saved.lf;
        }
    });

    // One "any filter on" test behind every funnel mark (issue #78 plan commit
    // 5): the main funnel's dot read the file type alone, while the reader's
    // funnel and the toolbar button read the library choice too -- a
    // library-only choice lit two marks of three.
    it("a library-only choice lights the main funnel's dot, the reader's and the popup's clear bar: one test for all", () => {
        const doc = win.document;
        const host = el("div"), anchor = el("button"), btn = el("button", "wv-tabs-menu-filetype-btn"), rbtn = el("button", "wv-wtl-filetype-btn");
        host.appendChild(anchor);
        host.appendChild(btn);
        for (const n of [host, rbtn]) doc.documentElement.appendChild(n);
        const saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter };
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map([[Zotero.Libraries.userLibraryID, "include"]]);
        try {
            assert.isFunction(wv._wvTabsFilterAnyActive, "_wvTabsFilterAnyActive");
            assert.isTrue(wv._wvTabsFilterAnyActive(), "a library choice is a filter");
            wv._refreshFileTypeFilterButtonState(host);
            assert.isTrue(btn.classList.contains("wv-active"), "the main funnel's dot");
            wv._wvWTRefreshFunnelState(win);
            assert.isTrue(rbtn.classList.contains("wv-active"), "the reader funnel's dot");
            withStubs({ _wvRegroupTabsMenu: () => {} }, () => {
                wv._toggleTabsMenuFileTypePopup(win, host, anchor);
                const pop = host.querySelector("#wv-tabs-menu-filetype-popup");
                assert.notStrictEqual(pop.querySelector(".wv-filter-clear-btn").style.visibility, "hidden", "the clear bar shows");
                wv._toggleTabsMenuFileTypePopup(win, host, anchor);
            });
            wv._tabsMenuLibraryFilter.clear();
            assert.isFalse(wv._wvTabsFilterAnyActive(), "nothing chosen: no filter");
            wv._refreshFileTypeFilterButtonState(host);
            wv._wvWTRefreshFunnelState(win);
            assert.isFalse(btn.classList.contains("wv-active"), "the main dot goes");
            assert.isFalse(rbtn.classList.contains("wv-active"), "the reader dot goes");
            for (const m of ["_refreshFileTypeFilterButtonState", "_wvWTRefreshFunnelState"]) {
                assert.include(String(wv[m]), "_wvTabsFilterAnyActive", m + " reads the one test");
            }
        } finally {
            lib.wvDismissOff(wv, "_wvFileTypeOutsideClose");
            for (const n of [host, rbtn]) n.remove();
            wv._tabsMenuFileTypeFilter = saved.ft;
            wv._tabsMenuLibraryFilter = saved.lf;
        }
    });

    // The Linked File tile is Zotero's linked-file item-type artwork (the page
    // with the chain badge), drawn like its neighbours. History: with
    // `data-item-type="attachmentLinkedFile"` Zotero's CSS had no rule and drew
    // the generic document, Other File's (2026-10-23, "make sure that all icons
    // are consistent across all filter popups"); then the library filter's
    // monochrome copy in currentColor painted full white beside the neighbours'
    // 60 % white in the dark theme (MJT 2026-12-11, "Why so bright?",
    // 1.4.0-rtab.2: max luminance 251 against 170).
    it("the Linked File tile is Zotero's linked-file artwork, painted in its neighbours' tones, light and dark", async () => {
        const doc = win.document;
        const host = el("div"), anchor = el("button");
        host.style.cssText = "position:fixed;left:20px;top:20px;width:420px;height:140px;z-index:99999;";
        host.appendChild(anchor);
        doc.documentElement.appendChild(host);
        const saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter };
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        const savedHooks = [wv._refreshFileTypeFilterButtonState, wv._wvRegroupTabsMenu];
        const ownHooks = ["_refreshFileTypeFilterButtonState", "_wvRegroupTabsMenu"].map((n) => Object.prototype.hasOwnProperty.call(wv, n));
        wv._refreshFileTypeFilterButtonState = () => {};
        wv._wvRegroupTabsMenu = () => {};
        /** Luminance extremes of what is drawn in `node`'s box (wvT.picture). */
        const tones = async (node) => {
            const r = node.getBoundingClientRect();
            const bmp = await wvT.picture(win, new win.DOMRect(Math.floor(r.left), Math.floor(r.top), Math.ceil(r.width), Math.ceil(r.height)), 1, "rgb(255,0,255)");
            const c = /** @type {any} */ (el("canvas"));
            c.width = bmp.width; c.height = bmp.height;
            const g = c.getContext("2d");
            g.drawImage(bmp, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height).data;
            let min = 255, max = 0;
            for (let k = 0; k < d.length; k += 4) {
                const L = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
                if (L < min) min = L;
                if (L > max) max = L;
            }
            return { min: Math.round(min), max: Math.round(max) };
        };
        // Every check of both themes is collected, then asserted at once.
        // The theme pref is put back as it was found (a run may pin it).
        const darkPref = "ui.systemUsesDarkTheme";
        const darkWas = Services.prefs.prefHasUserValue(darkPref) ? Services.prefs.getIntPref(darkPref) : null;
        const problems = [], seen = {};
        try {
            for (const dark of [0, 1]) {
                const mode = dark ? "dark" : "light";
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), mode);
                wv._toggleTabsMenuFileTypePopup(win, host, anchor);
                try {
                    const pop = host.querySelector("#wv-tabs-menu-filetype-popup");
                    const i = types().findIndex((d) => d.value === "attachmentLinkedFile");
                    assert.isAtLeast(i, 0, "the pseudo-kind is listed");
                    const tiles = [...pop.querySelectorAll(".wv-filter-opt-icon")];
                    const ic = tiles[i].firstElementChild;
                    const bg = win.getComputedStyle(ic).backgroundImage;
                    if (!ic.classList.contains("icon-item-type")) problems.push(mode + ": not drawn by Zotero's item-type rules as its neighbours (<" + ic.localName + " class=" + ic.className + ">)");
                    if (ic.getAttribute("data-item-type") !== "attachmentLink") problems.push(mode + ": data-item-type " + ic.getAttribute("data-item-type") + ", not Zotero's linked-file type");
                    if (!bg.includes("/" + mode + "/attachment-link")) problems.push(mode + ": not Zotero's " + mode + " linked-file file (" + bg.slice(0, 120) + ")");
                    // Painted like the neighbours: no lighter (dark) nor darker
                    // (light) than the brightest / darkest other item-type tile.
                    const others = [];
                    for (let k = 0; k < types().length; k++) if (k !== i) others.push(await tones(tiles[k].firstElementChild));
                    const lf = await tones(ic);
                    const hi = Math.max(...others.map((t) => t.max)), lo = Math.min(...others.map((t) => t.min));
                    seen[mode] = { lf, neighbours: { hi, lo } };
                    if (lf.max > hi + 8) problems.push(mode + ": brighter than its neighbours, max " + lf.max + " > " + hi);
                    if (lf.min < lo - 8) problems.push(mode + ": darker than its neighbours, min " + lf.min + " < " + lo);
                } finally {
                    wv._toggleTabsMenuFileTypePopup(win, host, anchor);
                }
            }
            assert.deepEqual(problems, [], JSON.stringify(seen));
        } finally {
            if (darkWas === null) Services.prefs.clearUserPref(darkPref);
            else Services.prefs.setIntPref(darkPref, darkWas);
            lib.wvDismissOff(wv, "_wvFileTypeOutsideClose");
            host.remove();
            ["_refreshFileTypeFilterButtonState", "_wvRegroupTabsMenu"].forEach((n, k) => { if (ownHooks[k]) wv[n] = savedHooks[k]; else delete wv[n]; });
            wv._tabsMenuFileTypeFilter = saved.ft;
            wv._tabsMenuLibraryFilter = saved.lf;
        }
    });

    // MJT 2026-12-16 22:03 ("Fix if needed"): the gear's and the funnel's popups of the REAL tabs menu, opened
    // by a click on their button. They open from a menu, so below the button, as the items funnel's does (a side
    // pane's filter opens beside its pane: DEC-53). FAILS on 1.4.0-dev.23: 3 px over the button.
    it("in the real tabs menu each popup opens just below its button: no overlap, a gap like the other funnels', its near edge on the button's, also right to left", async () => {
        const doc = win.document, root = doc.documentElement;
        const panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => +v.toFixed(2)); };
        const seen = [], problems = [];
        try {
            for (const dir of ["ltr", "rtl"]) {
                if (dir === "rtl") root.style.direction = "rtl";
                assert.ok(await wvT.menuOpen(win, () => panel, () => panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false)), "fixture: the tabs menu: " + wvT.menuSaid);
                assert.ok(await wvT.waitFor(() => panel.state === "open" && doc.getElementById("wv-tabs-menu-settings-btn") && doc.getElementById("wv-tabs-menu-filetype-btn"), 5000, 50), "fixture: the tabs menu open, its two buttons");
                for (const [kind, near] of [["settings", "start"], ["filetype", "end"]]) {
                    const btn = /** @type {any} */ (doc.getElementById("wv-tabs-menu-" + kind + "-btn"));
                    btn.click();
                    const pop = await wvT.waitFor(() => panel.querySelector("#wv-tabs-menu-" + kind + "-popup"), 3000, 50);
                    assert.ok(pop, kind + ": open");
                    const b = R(btn), q = R(pop), gap = +(q[1] - b[3]).toFixed(2);
                    const side = (near === "start") === (dir === "ltr") ? 0 : 2;
                    const off = +(q[side] - b[side]).toFixed(2);
                    seen.push({ kind, dir, btn: b, pop: q, gap, off, dirNow: win.getComputedStyle(btn).direction });
                    if (gap < 0) problems.push(kind + " " + dir + ": over its button by " + -gap + " px");
                    if (gap > 4) problems.push(kind + " " + dir + ": " + gap + " px under its button");
                    if (Math.abs(off) > 1) problems.push(kind + " " + dir + ": its near edge " + off + " px from the button's");
                    btn.click();
                    assert.ok(await wvT.waitFor(() => !panel.querySelector("#wv-tabs-menu-" + kind + "-popup"), 3000, 50), kind + ": closed by its button");
                }
                panel.hidePopup();
                await wvT.waitFor(() => panel.state === "closed", 5000, 50);
            }
            const line = "[wv-test] tabs menu popups placement: " + JSON.stringify(seen);
            try { Zotero.debug(line); } catch (e) {}
            try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
            assert.deepEqual(problems, [], JSON.stringify(seen));
        }
        finally {
            root.style.removeProperty("direction");
            try { panel.hidePopup(); } catch (e) {}
            lib.wvDismissOff(wv, "_wvFileTypeOutsideClose");
            lib.wvDismissOff(wv, "_wvSettingsOutsideClose");
        }
    });

    it("the settings popup: two checkbox rows bound to the plugin-global toggles and their prefs, the surface refreshed on change; the reader entry builds the same rows", () => {
        const doc = win.document;
        const host = el("div"), anchor = el("button"), wrapper = el("div");
        host.appendChild(anchor);
        for (const n of [host, wrapper]) doc.documentElement.appendChild(n);
        const P = /** @type {any} */ (Zotero.Prefs);
        const prefs = ["weavero.tabsMenuGroupByLibrary", "weavero.tabsMenuShowAnnotationCount"];
        const savedPrefs = prefs.map(k => P.get(k));
        const savedFields = [wv._tabsMenuGroupByLibrary, wv._tabsMenuShowAnnotationCount];
        const calls = [];
        try {
            wv._tabsMenuGroupByLibrary = false; wv._tabsMenuShowAnnotationCount = false;
            host.refreshList = () => calls.push("refreshList");
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            const pop = host.querySelector("#wv-tabs-menu-settings-popup");
            assert.isOk(pop, "the main popup");
            const boxes = pop.querySelectorAll(".wv-tabs-menu-settings-cb");
            // Issue #78 N3: the display toggles, then "Search All Sessions" and
            // "Search Saved Windows and Groups" (both gears, MJT 2026-12-12 03:15),
            // then the main panel's "Also Filter the Tab Bar"; their own specs:
            // tabs-search-all-sessions, tabs-search-saved, tabs-bar-filter-option.
            assert.strictEqual(boxes.length, 5, "five rows");
            assert.deepEqual([...pop.querySelectorAll(".wv-tabs-menu-settings-label")].map(l => l.textContent), ["Sort Tabs by Library", "Show Annotations Count", "Search All Sessions", "Search Saved Windows and Groups", "Also Filter the Tab Bar"]);
            boxes[0].checked = true; boxes[0].dispatchEvent(new win.Event("change", { bubbles: true }));
            assert.isTrue(wv._tabsMenuGroupByLibrary, "the field follows the box");
            assert.isTrue(P.get("weavero.tabsMenuGroupByLibrary"), "and the pref");
            assert.deepEqual(calls, ["refreshList"], "upstream refreshList re-runs");
            wv._toggleTabsMenuSettingsPopup(win, host, anchor);
            assert.isNull(host.querySelector("#wv-tabs-menu-settings-popup"));
            assert.isUndefined(wv._wvSettingsOutsideClose);
            calls.length = 0;
            withStubs({ _wvWTPanelState: () => ({}), _wvWTRenderTabListPanel: () => calls.push("render") }, () => {
                wv._wvWTToggleSettingsPopup(win, wrapper, anchor);
                const pop2 = wrapper.querySelector("#wv-wtl-settings-popup");
                assert.isOk(pop2, "the reader popup");
                const boxes2 = pop2.querySelectorAll(".wv-tabs-menu-settings-cb");
                assert.deepEqual([...pop2.querySelectorAll(".wv-tabs-menu-settings-label")].map(l => l.textContent), ["Sort Tabs by Library", "Show Annotations Count", "Search All Sessions", "Search Saved Windows and Groups"],
                    "the reader window's gear: no tab-bar row (its strip is Weavero's own)");
                assert.isTrue(boxes2[0].checked, "the shared toggle shows");
                boxes2[1].checked = true; boxes2[1].dispatchEvent(new win.Event("change", { bubbles: true }));
                assert.isTrue(wv._tabsMenuShowAnnotationCount);
                assert.deepEqual(calls, ["render"], "the reader surface re-rendered");
                wv._wvWTToggleSettingsPopup(win, wrapper, anchor);
                assert.isNull(wrapper.querySelector("#wv-wtl-settings-popup"));
                assert.isUndefined(win._wvWTSettingsOutsideClose);
            });
        } finally {
            lib.wvDismissOff(wv, "_wvSettingsOutsideClose");
            lib.wvDismissOff(win, "_wvWTSettingsOutsideClose");
            for (const n of [host, wrapper]) n.remove();
            prefs.forEach((k, i) => { if (savedPrefs[i] === undefined) { try { P.clear(k); } catch (_) {} } else P.set(k, savedPrefs[i]); });
            [wv._tabsMenuGroupByLibrary, wv._tabsMenuShowAnnotationCount] = savedFields;
        }
        // The four surface methods are wrappers of the two builders.
        for (const m of ["_toggleTabsMenuFileTypePopup", "_wvWTToggleFileTypePopup"]) {
            const s = String(wv[m]);
            assert.include(s, "_wvTabsFilterPopupToggle", m + " delegates");
            assert.notInclude(s, "makeOpt", m + " builds no tile itself");
        }
        for (const m of ["_toggleTabsMenuSettingsPopup", "_wvWTToggleSettingsPopup"]) {
            const s = String(wv[m]);
            assert.include(s, "_wvTabsSettingsPopupToggle", m + " delegates");
            assert.notInclude(s, "makeRow", m + " builds no row itself");
        }
    });
});
