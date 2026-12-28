/* global describe, it, before, after, assert, Zotero, Services, IOUtils, ChromeUtils, Components, wvT */

// The left pane's Bookmarks list is never drawn before its sheet (MJT on 1.3.0-tablock.2, 2026-12-06: "The UI
// still gets messy during loading" -- the pane's "Current" head, My Library with its +, a "Bookmarks" head and the
// bookmark titles drawn as plain large text above the collections tree, during a reload and at a start). The
// window's saved state put back (_wvBmpRestore -> _wvBmpApplyWin -> the layout's mount -> _wvBmpEnsure) built the
// pane before the wiring entry injected `wv-bmpane-style`, whose rules both draw it and hide it on the Collections
// view. Since tablock.3 _wvBmpEnsure puts the sheets in first (bookmarks-pane.ts _wvBmpEnsureSheets).
//
// The check: a MutationObserver on the main window's document, registered by the spec, reads the document at every
// batch of changes (a microtask checkpoint, before any paint): a `.wv-bmpane` in the document without the pane's
// sheet (`wv-bmpane-style`) or the dropdown's (`wv-bookmarks-style`) is a frame that could be painted unstyled.
// FAILS on 1.3.0-tablock.2 (test 1: the restore builds the pane with no sheet; test 2, the reload, the same path).
//
// Test 2 also measures the plugin reload, three times (master, 2026-12-06: on MJT's Zotero the time to readiness
// grew with each reload, 7.4 -> 9.3 -> 11.7 s): reload() and readiness per round, and the slowest steps of the
// instance's init (`plugin._wvInitTimes`, index.ts init). Reported, never asserted (a machine's load decides them);
// WV_INIT_TIMING_OUT=<path> writes them as JSON. RUNS LATE (zz-): the reloads re-initialize the plugin for every
// spec after it.

describe("Weavero — the left pane's Bookmarks list is never drawn before its sheet (start, restore, reload)", function () {
    this.timeout(300000);
    const LAYOUT = "weavero.bookmarksLayout";
    let win, doc, wv, stateWas = null, layoutHad;
    const branch = () => Services.prefs.getBranch("extensions.zotero.");
    const unstyledNow = (d) => {
        const panes = d.querySelectorAll(".wv-bmpane");
        if (!panes.length) return null;
        const miss = ["wv-bmpane-style", "wv-bookmarks-style"].filter(id => !d.getElementById(id));
        return miss.length ? panes.length + " pane(s), missing " + miss.join(", ") : null;
    };
    /** Watch `d` until stopped: every batch of changes that leaves a pane without its sheets. */
    const watch = (d) => {
        const seen = [];
        const w = d.defaultView;
        const t0 = Date.now();
        const mo = new w.MutationObserver(() => { const u = unstyledNow(d); if (u && seen.length < 20) seen.push((Date.now() - t0) + " ms: " + u); });
        mo.observe(d, { childList: true, subtree: true, attributes: true, attributeFilter: ["id", "class", "data-wv-bmp-mode"] });
        return { seen, stop: () => mo.disconnect() };
    };

    // The hook asks only for the plugin: test 2 also runs on OLDER trees (1.3.0-beta.2, dev.123), overlaid for the
    // reload-time comparison, which lack the pane's methods (the tl5 run on linux-a, 2026-12-06: a hook that required
    // `_wvBmpDropPanes` stopped both tests there and no round ran). Test 1 asks for its methods itself.
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        doc = win.document;
        layoutHad = branch().prefHasUserValue(LAYOUT) ? Zotero.Prefs.get(LAYOUT) : undefined;
        Zotero.Prefs.set(LAYOUT, "tabs");
        if (typeof wv._wvBmpCapture === "function") stateWas = wv._wvBmpCapture(win) || null;
        if (typeof wv._wvBmpOn === "function" && wv._wvBmpOn()) await wvT.waitFor(() => doc.querySelector(".wv-bmpane") || null, 10000, 50);
    });

    after(async function () {
        const p = wvT.plugin();
        try { if (p && typeof p._wvBmpRestore === "function") p._wvBmpRestore(Zotero.getMainWindow(), stateWas); } catch (e) {}
        try { if (layoutHad === undefined) Zotero.Prefs.clear(LAYOUT); else Zotero.Prefs.set(LAYOUT, layoutHad); } catch (e) {}
    });

    it("the window's state put back on a window with no pane and no sheet (a start's, a reload's path): the sheets come first, and on the Collections view the pane is hidden", async () => {
        for (const m of ["_wvBmpRestore", "_wvBmpCapture", "_wvBmpOn", "_wvBmpDropPanes", "_wvBmpEnsure"]) wvT.method(m);
        assert.isTrue(wv._wvBmpOn(), "fixture: the tabs layout shows a list");
        await wvT.waitFor(() => doc.querySelector(".wv-bmpane") || null, 10000, 50);
        // A window as a start or a reload finds it: no pane, no sheet (the dropdown's sheet too, unless it is open).
        wv._wvBmpDropPanes(win);
        const bmSheet = doc.getElementById("wv-bookmarks-style");
        if (bmSheet && !doc.getElementById("wv-bookmarks-popup")) bmSheet.remove();
        assert.isNull(doc.querySelector(".wv-bmpane"), "fixture: no pane");
        assert.isNull(doc.getElementById("wv-bmpane-style"), "fixture: no pane sheet");
        const w = watch(doc);
        try {
            wv._wvBmpRestore(win, null);   // the Collections view, as a saved state at the defaults
            await wvT.waitFor(() => doc.querySelector(".wv-bmpane") || null, 6000, 20);
            await new Promise(r => win.requestAnimationFrame(() => r(undefined)));
        }
        finally { w.stop(); }
        assert.ok(doc.querySelector(".wv-bmpane"), "the pane built by the restore");
        assert.deepEqual(w.seen, [], "never a pane without its sheets: " + w.seen.join(" | "));
        for (const p of doc.querySelectorAll(".wv-bmpane:not(.wv-ltk-part)")) {
            assert.equal(win.getComputedStyle(p).display, "none", "the Collections view: the list hidden (" + p.id + ")");
        }
    });

    it("three plugin reloads: never a pane without its sheets; the reload and init times reported", async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        const rounds = [];
        const seenAll = [];
        // The parent process's memory after a full collection: an instance kept alive by a leftover (a listener,
        // an observer, a timer, a wrap) shows as growth round after round.
        const memMB = async () => {
            try {
                const Cu = Components.utils;
                Cu.forceGC(); Cu.forceCC(); Cu.forceGC();
                const info = await ChromeUtils.requestProcInfo();
                return Math.round((info.memory || 0) / 1048576);
            } catch (e) { return null; }
        };
        // WV_RELOAD_TABS=<n> (at most 60): n reader tabs open during the reloads, as a real session's (MJT's had 35).
        let nTabs = 0;
        try { nTabs = Math.min(60, parseInt(Services.env.get("WV_RELOAD_TABS") || "0", 10) || 0); } catch (e) {}
        const tabItems = [], tabReaders = [];
        for (let i = 0; i < nTabs; i++) {
            const att = await wvT.createTestPDFItem("wv-reload-tab-" + i);
            tabItems.push(att);
            const r = await wvT.openReaderTab(att.id);
            if (r) tabReaders.push(r);
        }
        // An older tree with no left-pane list (the comparison's 1.3.0-beta.2) never builds a pane: wait for one only
        // where the tree built it before the reloads.
        const hadPane = !!doc.querySelector(".wv-bmpane");
        const memStart = await memMB();
        try {
            for (let i = 1; i <= 3; i++) {
                const w = watch(doc);
                const t0 = Date.now();
                let tReload = null, tReady = null;
                try {
                    /** @type {any} */ (Zotero)._weaveroReady = false;
                    await addon.reload();
                    tReload = Date.now() - t0;
                    for (let k = 0; k < 1200 && /** @type {any} */ (Zotero)._weaveroReady !== true; k++) await wvT.sleep(50);   // fixed-wait: polls readiness, bounded at 60 s
                    tReady = Date.now() - t0;
                    if (hadPane) await wvT.waitFor(() => doc.querySelector(".wv-bmpane") || null, 10000, 50);
                    await wvT.sleep(500);   // fixed-wait: the late passes after readiness (preload, render)
                }
                finally { w.stop(); }
                assert.strictEqual(/** @type {any} */ (Zotero)._weaveroReady, true, "round " + i + ": the plugin is back");
                const p = wvT.plugin();
                const times = (p && Array.isArray(p._wvInitTimes)) ? p._wvInitTimes.slice() : [];
                const top = times.slice().sort((a, b) => b[1] - a[1]).slice(0, 15);
                const mem = await memMB();
                rounds.push({ round: i, reloadMs: tReload, readyMs: tReady, memMB: mem, memStartMB: memStart, initTop: top, steps: times });
                for (const s of w.seen) seenAll.push("round " + i + ", " + s);
                Zotero.debug("[wv-test] reload round " + i + ": reload() " + tReload + " ms, ready " + tReady + " ms, memory " + mem + " MB (" + memStart + " before); init slowest: "
                    + top.map(([k, v]) => k + " " + v).join("; "));
            }
        }
        finally {
            for (const r of tabReaders) wvT.closeReaderTab(r);
            for (const att of tabItems) { try { await att.eraseTx(); } catch (e) {} }
        }
        win = Zotero.getMainWindow();
        doc = win.document;
        wv = wvT.plugin();
        let out = null;
        try { out = Services.env.get("WV_INIT_TIMING_OUT"); } catch (e) {}
        if (out) await IOUtils.writeUTF8(out, JSON.stringify({ zotero: Zotero.version, tabs: tabReaders.length, weavero: wv && wv._wvWireTag ? wv._wvWireTag() : null, rounds }, null, 1));
        assert.deepEqual(seenAll, [], "never a pane without its sheets during a reload: " + seenAll.join(" | "));
    });
});
