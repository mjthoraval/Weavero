/* global describe, it, after, assert, Zotero, Services, wvT */

// DEC-47 (MJT 2026-12-11 12:05, "A (recommended): keep notes separate"): "Clickable links
// and markdown in annotation comments" (commentLinks) is the switch for COMMENTS only;
// notes keep their own (Apply To -> Notes, enableNotes). The shared link settings -- Show:
// URLs / Zotero links / App links, the app-link schemes, "Open without confirmation dialog",
// file links -- act in both (notes read them raw: note-editor.ts linkify, url.ts), so their
// block greys only when BOTH switches are off. Before the fix they sat under commentLinks
// alone: greyed while they still acted in notes (g5merge review item 4). Markdown stays a
// comments-only setting (reader.ts reads it; prefs-table masters commentLinks).

describe("Weavero — the shared link settings grey only when comments AND notes are off", function () {
    this.timeout(90000);
    const until = async (fn, ms) => !!(await wvT.waitFor(() => { try { return !!fn(); } catch (e) { return false; } }, ms));
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const BR = "extensions.zotero.weavero.";
    const KEYS = ["commentLinks", "enableNotes", "enableAppLinks"];
    /** @type {Array<{ p: string, had: boolean, v: boolean }>} */
    const saved = KEYS.map(k => ({ p: BR + k, had: Services.prefs.prefHasUserValue(BR + k), v: Services.prefs.prefHasUserValue(BR + k) && Services.prefs.getBoolPref(BR + k) }));
    let pw = null;

    after(async function () {
        for (const { p, had, v } of saved) {
            try { if (had) Services.prefs.setBoolPref(p, v); else Services.prefs.clearUserPref(p); } catch (e) {}
        }
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await until(() => !prefsOpen(), 8000);
    });

    it("the code side: the three Show boxes are gated by ONE any-of token, the schemes add App links", function () {
        const wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvPrefGateKeys !== "function") wvT.absent("_wvPrefGateKeys");
        for (const k of ["enableInlineUrls", "enableZoteroLinks", "enableAppLinks"]) {
            assert.deepEqual(wv._wvPrefGateKeys(k), ["commentLinks|enableNotes"], k);
        }
        assert.deepEqual(wv._wvPrefGateKeys("enableAppLinksSkipConfirm"), ["commentLinks|enableNotes", "enableAppLinks"]);
        assert.deepEqual(wv._wvPrefGateKeys("enableCommentMarkdown"), ["commentLinks"], "Markdown: comments only");
    });

    it("live when comments are off and notes on; greyed when both are off; Markdown follows comments", async function () {
        assert.isTrue(await until(() => !prefsOpen(), 8000), "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        const paneId = () => [...pw.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k));
        assert.isTrue(await until(() => !!(pw.Zotero_Preferences && pw.Zotero_Preferences.navigation && paneId()), 15000), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneId());
        const $ = (id) => pw.document.getElementById(id);
        assert.isTrue(await until(() => !!$("wv-links-shared-block"), 15000), "the shared block rendered");
        const shared = $("wv-links-shared-block"), schemes = $("wv-links-schemes-block"), md = $("wv-links-markdown-block");
        assert.ok(schemes && md, "the schemes and Markdown blocks");
        for (const k of ["enableInlineUrls", "enableZoteroLinks", "enableAppLinks"]) {
            assert.ok(shared.querySelector('checkbox[preference="' + BR + k + '"]'), k + " is in the shared block");
        }
        assert.ok(schemes.querySelector('checkbox[preference="' + BR + 'enableAppLinksSkipConfirm"]'), "Open without confirmation is with the schemes");
        const grey = (el) => el.classList.contains("wv-disabled");
        const set = (c, n) => { Services.prefs.setBoolPref(BR + "commentLinks", c); Services.prefs.setBoolPref(BR + "enableNotes", n); };
        Services.prefs.setBoolPref(BR + "enableAppLinks", true);

        set(true, true);
        assert.isTrue(await until(() => !grey(shared) && !grey(schemes) && !grey(md), 5000), "both on: all live");
        set(false, true);
        assert.isTrue(await until(() => grey(md), 5000), "comments off: Markdown greyed");
        assert.isFalse(grey(shared), "comments off, notes on: the shared block stays live");
        assert.isFalse(grey(schemes), "comments off, notes on: the schemes stay live");
        set(false, false);
        assert.isTrue(await until(() => grey(shared) && grey(schemes), 5000), "both off: the shared block and the schemes greyed");
        set(true, false);
        assert.isTrue(await until(() => !grey(shared) && !grey(schemes) && !grey(md), 5000), "comments on, notes off: live again");
        Services.prefs.setBoolPref(BR + "enableAppLinks", false);
        assert.isTrue(await until(() => grey(schemes) && !grey(shared), 5000), "App links off: the schemes greyed, the Show row live");
    });
});
