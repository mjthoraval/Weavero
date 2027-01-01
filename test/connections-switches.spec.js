/* global describe, it, before, after, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// The boxes of the Connections window, the Suggested tab and a researcher's Connections tab in Settings (MJT 2026-12-27: the
// first two on in a public beta): each has a block of its own that Zotero's Settings search finds, and a click acts at once.
// With WV_TEST_OUT: pictures of the two sub-groups, light and dark, in <WV_TEST_OUT>/connections-switches/.
describe("Weavero — Settings: Connections, Suggested and a researcher's Connections tab", function () {
    this.timeout(120000);
    const BR = "extensions.zotero.weavero.", DARK = "ui.systemUsesDarkTheme";
    const KEYS = ["connectionsWindow", "suggestedTab", "peopleMap", "enablePeople"], FOLDS = [BR + "_prefsOpenG5", BR + "_prefsOpenG11"];
    const LABELS = { connectionsWindow: "Connections window", suggestedTab: "Suggested tab", peopleMap: "Connections tab in a researcher’s page" };
    const saved = [];
    let wv, win, pw;
    const until = async (f, what, ms = 15000) => { const r = await wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50); assert.isOk(r, what); return r; };
    const box = (k) => pw.document.querySelector('.wv-pane checkbox[preference="' + BR + k + '"]');
    const seen = (el) => el.getBoundingClientRect().height > 0;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        for (const k of KEYS) { saved.push([BR + k, Services.prefs.prefHasUserValue(BR + k) ? Services.prefs.getBoolPref(BR + k) : null]); Services.prefs.setBoolPref(BR + k, true); }
        for (const k of FOLDS) saved.push([k, Services.prefs.prefHasUserValue(k) ? Services.prefs.getStringPref(k) : null]);
        Services.prefs.setStringPref(FOLDS[0], "g5-literature");
        Services.prefs.setStringPref(FOLDS[1], "@A,@B,g11-connections,g11-researchers");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        const id = await until(() => pw.Zotero_Preferences && [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k)), "Weavero's pane is registered");
        await pw.Zotero_Preferences.navigateToPane(id);
        await until(() => pw.document.querySelector(".wv-pane[data-wv-fold-ready]"), "the folds are bound");
        const g = pw.document.getElementById("wv-g5-literature");
        if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
        for (const k of ["g11-connections", "g11-researchers"]) { const s = pw.document.querySelector('.wv-pane .wv-g11[data-wv-head="' + k + '"]'); if (s.classList.contains("wv-sub-collapsed")) s.querySelector(":scope > label").click(); }
    });

    after(async function () {
        Services.prefs.clearUserPref(DARK);
        if (pw && !pw.closed) pw.close();
        for (const [k, v] of saved) { if (v === null) Services.prefs.clearUserPref(k); else if (typeof v === "boolean") Services.prefs.setBoolPref(k, v); else Services.prefs.setStringPref(k, v); }
        await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements(), 8000);
    });

    it("one box each, by the name on screen, in a block of its own, with its line", async function () {
        for (const k of Object.keys(LABELS)) {
            const b = box(k);
            assert.isOk(b, k);
            await until(() => b.label === LABELS[k] && seen(b), k + " is seen: " + b.label);
            assert.isTrue(b.checked, k + " shows its setting");
            const block = b.closest(".wv-block");
            assert.lengthOf(block.querySelectorAll("checkbox"), 1, k + ": alone in its block");
            assert.isOk(block.querySelector(".wv-desc").textContent.trim(), k + ": its line");
        }
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "connections-switches");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const [k, at] of [["connectionsWindow", "g11-connections"], ["peopleMap", "g11-researchers"]]) for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            pw.document.querySelector('.wv-pane .wv-g11[data-wv-head="' + at + '"]').scrollIntoView({ block: "start" });
            await wvT.sleep(600);   // fixed-wait: the theme settles before the picture.
            const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, 0, pw.innerWidth, pw.innerHeight), 2, "white");
            const cv = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            cv.width = bmp.width; cv.height = bmp.height;
            cv.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, k + (dark ? "-dark" : "-light") + "-z" + parseInt(Zotero.version) + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    });

    it("Suggested: off, its open tab closes and its button goes; on, the button is back and no tab opens", async function () {
        const tabs = () => win.Zotero_Tabs._tabs.filter((t) => t.type.startsWith("wvsuggested"));
        assert.isOk(wv._wvSgOpen(win, { base: { kind: "library", lib: Zotero.Libraries.userLibraryID } }), "fixture: the tab opens");
        await until(() => tabs().length === 1, "the tab");
        box("suggestedTab").click();
        await until(() => !tabs().length && !wv._wvSgOn(), "the tab closed");
        assert.isFalse(wv._wvSgTbOn(), "no button");
        assert.isNull(wv._wvSgOpen(win), "nothing opens it");
        box("suggestedTab").click();
        await until(() => wv._wvSgTbOn(), "on again");
        assert.lengthOf(tabs(), 0, "no tab by itself");
    });

    it("Connections window: a click turns it off and on", async function () {
        box("connectionsWindow").click();
        await until(() => !wv._wvConnSecWindowOn(), "off");
        box("connectionsWindow").click();
        await until(() => wv._wvConnSecWindowOn(), "on");
    });

    it("Literature's box: off, the window, the Suggested tab and its button go with the rest; on again, each is as it was", async function () {
        const lit = pw.document.querySelector("#wv-g5-literature .wv-g5-agg"), MEM = "weavero._g5AggOn", mem = Zotero.Prefs.get(MEM);
        const keys = lit.getAttribute("data-wv-switches").split(/\s+/).filter(Boolean), had = keys.map((k) => [BR + k, Services.prefs.prefHasUserValue(BR + k) ? Services.prefs.getBoolPref(BR + k) : null]);
        const on = () => keys.filter((k) => wv._wvPref(k) === true), tabs = () => win.Zotero_Tabs._tabs.filter((t) => t.type.startsWith("wvsuggested"));
        assert.includeMembers(keys, ["connectionsWindow", "suggestedTab"]);
        try {
            for (const k of keys) Services.prefs.setBoolPref(BR + k, true);
            Zotero.Prefs.clear(MEM);
            await until(() => on().length === keys.length && lit.checked && !lit.classList.contains("wv-g5-mixed"), "fixture: all on");
            assert.isOk(wv._wvSgOpen(win, { base: { kind: "library", lib: Zotero.Libraries.userLibraryID } }), "fixture: the tab opens");
            await until(() => tabs().length === 1, "the tab");
            lit.click();
            await until(() => !on().length && !tabs().length, "all off, the tab closed");
            assert.deepEqual([wv._wvConnSecWindowOn(), wv._wvSgOn(), wv._wvSgTbOn(), wv._wvSgOpen(win)], [false, false, false, null], "the window, the tab, its button, and nothing opens the tab");
            lit.click();
            await until(() => on().length === keys.length, "all back");
            assert.deepEqual([wv._wvConnSecWindowOn(), wv._wvSgOn(), wv._wvSgTbOn(), tabs().length], [true, true, true, 0], "back, no tab by itself");
            // One of the two off by itself.
            box("connectionsWindow").click();
            await until(() => !wv._wvConnSecWindowOn() && lit.classList.contains("wv-g5-mixed"), "the window off alone, Literature's box mixed");
            lit.click();
            await until(() => !on().length, "all off again");
            lit.click();
            await until(() => wv._wvSgOn(), "back");
            assert.deepEqual(keys.filter((k) => !on().includes(k)), ["connectionsWindow"], "what was off by itself stays off");
        }
        finally {
            for (const [k, v] of had) { if (v === null) Services.prefs.clearUserPref(k); else Services.prefs.setBoolPref(k, v); }
            if (mem === undefined) Zotero.Prefs.clear(MEM); else Zotero.Prefs.set(MEM, mem);
        }
    });

    it("who had the rest of Literature off starts with the two off, once; ticking Literature brings them back", async function () {
        const lit = pw.document.querySelector("#wv-g5-literature .wv-g5-agg"), MEM = "weavero._g5AggOn", FLAG = BR + "literatureTwoMigrated", mem = Zotero.Prefs.get(MEM);
        const TWO = ["connectionsWindow", "suggestedTab"], keys = lit.getAttribute("data-wv-switches").split(/\s+/).filter(Boolean), older = keys.filter((k) => !TWO.includes(k));
        const had = keys.map((k) => [BR + k, Services.prefs.prefHasUserValue(BR + k) ? Services.prefs.getBoolPref(BR + k) : null]), on = () => keys.filter((k) => wv._wvPref(k) === true);
        const start = (left) => {   // as a profile whose older switches are off but for `left` starts for the first time
            Services.prefs.setBoolPref(FLAG, false);
            for (const k of older) Services.prefs.setBoolPref(BR + k, left.includes(k));
            for (const k of TWO) Services.prefs.clearUserPref(BR + k);
            Zotero.Prefs.clear(MEM);
            wv._wvLitTwo();
        };
        try {
            assert.lengthOf(older, 6);
            start(["enableFeeds"]);
            assert.sameMembers(on(), ["enableFeeds", ...TWO], "five of six off: nothing happens");
            start([]);
            assert.deepEqual(on(), [], "all six off: the two are off too");
            await until(() => !lit.checked, "Literature's box is empty");
            lit.click();
            await until(() => on().length === keys.length, "ticked: all on, the two with them");
            for (const k of older) Services.prefs.setBoolPref(BR + k, false);
            wv._wvLitTwo();
            assert.sameMembers(on(), TWO, "once only");
        }
        finally {
            for (const [k, v] of had) { if (v === null) Services.prefs.clearUserPref(k); else Services.prefs.setBoolPref(k, v); }
            if (mem === undefined) Zotero.Prefs.clear(MEM); else Zotero.Prefs.set(MEM, mem);
            Services.prefs.setBoolPref(FLAG, true);
        }
    });

    it("a researcher's Connections tab: off and on by its box, greyed while Researchers is off", async function () {
        box("peopleMap").click();
        await until(() => !wv._wvPpMapOn(), "off");
        box("peopleMap").click();
        await until(() => wv._wvPpMapOn(), "on");
        Services.prefs.setBoolPref(BR + "enablePeople", false);
        await until(() => box("peopleMap").closest(".wv-disabled"), "greyed");
        Services.prefs.setBoolPref(BR + "enablePeople", true);
        await until(() => !box("peopleMap").closest(".wv-disabled"), "back");
    });
});
