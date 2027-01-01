/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, PathUtils, IOUtils, Cc, Ci, wvT */

// G-20261220-15 (GUI campaign S08, 2026-12-20): switching Weavero off with the Researchers tab open logged
// "DOMException: Node.removeChild: The node to be removed is not a child of this node" (react-dom), stack
// wvPpTableDrop < dropView < _wvPeopleTabClose < _wvPeopleDestroy < destroy. Cause: destroy()'s chrome strip
// (_wvStripWindowChrome, every `[id^='wv-']`) ran first and took the table's own VirtualizedTable node
// (#wv-pp-tbl, React's child of our box) out of the box; React's unmount then removed a node that was no
// longer there and logged the error itself (its own catch: our try/catch never saw it). The guard: a reload
// with the table on screen logs no removeChild error.

describe("Weavero — the Researchers table goes quietly when the plugin stops", function () {
    this.timeout(180000);
    let addon, win;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const wv = () => /** @type {any} */ (wvT.plugin());
    const table = () => { try { const r = wv()._wvPeopleRootOf(win); return r ? r.querySelector(".wv-pp-table .virtualized-table-body .row[data-wv-pp-person]") : null; } catch (e) { return null; } };

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        for (const m of ["_wvPeopleCreate", "_wvPeopleSave", "_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleTabRender", "_wvPeopleTabClose", "_wvPeopleRootOf"]) wvT.method(m);
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        for (const m of ["_wvLoOpen", "_wvLoViewOf", "_wvLoClose"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv()._wvPeopleDB = null;
        await wv()._wvPeopleLoad();
        const r = await wv()._wvPeopleCreate("Quillfeather", "Odalys");
        r.followed = true;
        await wv()._wvPeopleSave([r]);
    });

    after(async function () {
        const p = wv();
        try { if (p) p._wvPeopleTabClose(win); } catch (e) {}
        try { if (p) for (const r of p._wvPeopleAllSync().slice()) await p._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { if (p) p._wvPeopleDB = null; } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a reload with the table on screen logs no removeChild error", async function () {
        wv()._wvPeopleTabOpen(win, {});
        const v = wv()._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table"; v.fix = null;
        wv()._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => table(), 8000, 50), "fixture: the table shows its row");
        await reloadedQuietly();
    });

    // The papers of the Library Overview (libover-papers.ts) are such a table, #wv-lo-ptbl (review of 1.4.0-libover.9, 2026-12-29).
    it("the same with the papers of the Library Overview", async function () {
        const it = new Zotero.Item("journalArticle"), file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json");
        it.setField("title", "Wv a rim on screen");
        await it.saveTx({ skipSelect: true });
        try {
            wv()._wvPeopleTabClose(win);
            wv()._wvLoOpen(win, { scope: { lib: Zotero.Libraries.userLibraryID } });
            assert.isOk(await wvT.waitFor(() => { const v = wv()._wvLoViewOf(win); return v && v.box.querySelector(".wv-lo-pvt .row[data-wv-lo-paper]"); }, 30000, 50), "fixture: the papers show");
            await reloadedQuietly();
        }
        finally {
            if (wv()) wv()._wvLoClose(win);
            await it.eraseTx();
            await IOUtils.remove(file, { ignoreAbsent: true });
        }
    });

    /** The plugin reloaded: no removeChild error is logged meanwhile. */
    async function reloadedQuietly() {
        // Heard as they are logged (prefs-pane-unload.spec.js): React reports the error through console.error
        // (the console API: ConsoleAPIStorage's log-event listener -- the old "console-api-log-event"
        // notification is gone from Firefox), a thrown one would reach the console service.
        const seen = [];
        let probeHeard = false;
        const PROBE = "wvgf-probe-" + Date.now();
        const hit = (s) => {
            const t = String(s || "");
            if (t.includes(PROBE)) probeHeard = true;
            if (/removeChild|not a child of this node/.test(t)) seen.push(t.slice(0, 300));
        };
        const listener = { observe(m) { try { hit(m.message || m.errorMessage || String(m)); } catch (e) {} } };
        const storage = Cc["@mozilla.org/consoleAPI-storage;1"].getService(Ci.nsIConsoleAPIStorage);
        const apiListener = (msg) => {
            try { const o = msg && (msg.wrappedJSObject || msg); for (const a of (o && o.arguments) || []) hit(a && (a.message ? a.name + ": " + a.message : a)); } catch (e) {}
        };
        const apiObs = { observe(subject) { apiListener(subject); } };
        const newApi = typeof storage.addLogEventListener === "function";
        Services.console.registerListener(listener);
        if (newApi) storage.addLogEventListener(apiListener, Services.scriptSecurityManager.getSystemPrincipal());
        else Services.obs.addObserver(apiObs, "console-api-log-event");
        try {
            // The listeners hear the window's console.error (where react-dom reports), or the test proves nothing.
            win.console.error(new win.Error(PROBE));
            assert.isOk(await wvT.waitFor(() => probeHeard || null, 3000, 50), "fixture: the window's console.error is heard");
            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.reload();
            assert.isOk(await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 50), "the plugin ready");
            await wvT.sleep(500);   // fixed-wait: a deferred report of the teardown's error
        }
        finally {
            try { Services.console.unregisterListener(listener); } catch (e) {}
            try { if (newApi) storage.removeLogEventListener(apiListener); else Services.obs.removeObserver(apiObs, "console-api-log-event"); } catch (e) {}
        }
        assert.deepEqual(seen, [], "no removeChild error while the plugin stopped");
    }
});
