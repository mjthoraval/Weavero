/* global describe, it, before, after, afterEach, assert, Zotero, wvT, Components, ChromeUtils */
// The theme watch is not left on a closed window (2026-11-13).
//
// At init Weavero follows theme changes through the most recent main
// window: its prefers-color-scheme MediaQueryList and a MutationObserver on
// its documentElement. Both belong to that window and keep it; nothing moved
// them when the window closed, so a plugin started (startup, enable, reload)
// while a second window was the most recent kept that window, closed, for
// the session -- and stopped hearing theme changes (end of a full
// 11.0-beta.4 run: plugin -> _uiThemeMq -> the closed window). Named zz-:
// it reloads the plugin. Since 2026-12-30 each main window has a watch of its own.
describe("Weavero — the theme watch is not left on a closed window", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    let A, addon;
    const sleep = (ms) => new Promise(r => A.setTimeout(r, ms));
    async function reload() {
        /** @type {any} */ (Zotero)._weaveroReady = false;
        await addon.reload();
        for (let i = 0; i < 600 && /** @type {any} */ (Zotero)._weaveroReady !== true; i++) await sleep(100);
        assert.strictEqual(/** @type {any} */ (Zotero)._weaveroReady, true, "Weavero is back after the reload");
        await sleep(4000);
    }

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        A = Zotero.getMainWindow();
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
    });

    // A case that failed before its own close().
    afterEach(() => wvT.closeMainWindowsBut([A]));

    it("a plugin started with two windows open follows the theme in both, and lets go of the one that closes", async function () {
        let B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        await sleep(2000);
        try { B.focus(); } catch (e) {}
        await wvT.waitFor(() => Zotero.getMainWindow() === B || null, 5000);
        assert.strictEqual(Zotero.getMainWindow(), B, "precondition: the second window is the most recent one");
        await reload();
        const wv = wvT.plugin();
        /** The window the plugin's theme objects belong to: closed or not. */
        const owners = () => wv._uiThemeWatches.length === 0 ? ["none"] : wv._uiThemeWatches.flatMap((t) => ["mq", "obs"].map((k) => {
            const o = t[k];
            if (!o) return k + ":none";
            let g = null;
            try { g = Cu.getGlobalForObject(o); } catch (e) {}
            let closed = null;
            try { closed = !!(g && g.closed); } catch (e) { closed = "dead"; }
            return k + ":" + (closed === true ? "CLOSED window" : closed === "dead" ? "dead" : "open window");
        }));
        const before = owners();
        assert.strictEqual(before.length, 4, "each of the two windows has its own watch, two objects each: " + before.join(", "));
        B._wvSavedParkClose = true;
        B.close();
        assert.isOk(await wvT.waitFor(() => B.closed && Zotero.getMainWindows().length === 1, 10000), "fixture: the second window closed");
        B = null;
        try {
            const S = /** @type {any} */ (Zotero).Session;
            const last = S && typeof S.getLastClosed === "function" && S.getLastClosed();
            if (last && last.window) S.takeLastClosed();
        }
        catch (e) {}
        await sleep(1500);
        const after = owners();
        assert.notInclude(after.join(" "), "CLOSED", "the theme watch holds the closed window (before the close: " + before.join(", ") + "; after: " + after.join(", ") + ")");
        assert.notInclude(after.join(" "), "none", "the theme watch went altogether while a main window is open: " + after.join(", "));
        assert.strictEqual(after.length, 2, "the window that stays keeps its own watch: " + after.join(", "));
    });
});
