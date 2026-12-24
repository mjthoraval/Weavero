/* global describe, it, before, after, assert, Zotero, Services, wvT */

// The four Settings-pane findings of the 2026-12-20 GUI campaigns (marjane X 15:28-15:37, tournesol S12
// 15:58-16:06; ~/weavero-gui/FINDINGS.md), each as the rule it broke:
// - G-20261220-19: NOT a defect as the design stands. A group box follows Zotero's tri-state rule over ITS
//   switches (all on = ticked, some = mixed), so Links and Files is pale at default (App links off).
//   Literature leaves Structure Data's build option out of its switches on purpose (g5cf.4, MJT 2026-12-10
//   09:24; test/sdt-build.spec.js "the Literature group's box: its state ignores the option"), so it stays
//   solid with that option off. A fix making it mixed was withdrawn (red against g5cf.4); MJT decides.
// - G-20261220-20: no garbled "a zotero:// link is Item Links’" in en-US.
// - G-20261220-21: a backup's size tells a small backup from an empty one (KB under 1 MB, as Zotero writes
//   it), never "0.0 MB" for 6863 bytes.
// - G-20261220-22: "Remove Built Data…" starts on its description's text column, as every button row under
//   a description does (prefs.html, .wv-block > .wv-btn-row), not 24 px left of it.

describe("Weavero — Settings: group boxes, sizes, a text and a button (G-20261220-19..22)", function () {
    this.timeout(90000);
    const BR = "extensions.zotero.weavero.";
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const until = async (fn, ms) => !!(await wvT.waitFor(() => { try { return !!fn(); } catch (e) { return false; } }, ms, 50));
    const bare = (s) => String(s || "").replace(/[⁨⁩]/g, "");
    const restore = [];
    let pw = null;

    const openPane = async () => {
        if (pw && !pw.closed) return pw.document;
        assert.isTrue(await until(() => !prefsOpen(), 8000), "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        assert.isTrue(await until(() => !!paneID(), 10000), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        assert.isTrue(await until(() => !!pw.document.querySelector(".main-section.wv-pane[data-wv-fold-ready]"), 15000), "the folds bound");
        return pw.document;
    };

    before(function () {
        // The boxes' memory (guard C) is not used here; kept as it was.
        const p = BR + "_g5AggOn";
        restore.push(["s", p, Services.prefs.prefHasUserValue(p) ? Services.prefs.getStringPref(p) : null]);
    });

    after(async function () {
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await until(() => !prefsOpen(), 8000);
        pw = null;
        for (const [t, k, v] of restore.reverse()) {
            try {
                if (v === null) Services.prefs.clearUserPref(k);
                else if (t === "b") Services.prefs.setBoolPref(k, v);
                else Services.prefs.setStringPref(k, v);
            } catch (e) {}
        }
    });

    it("G-19: Literature's box counts its own switches only (Structure Data off leaves it ticked, g5cf.4) and never switches the build option; Links and Files keeps the tri-state rule", async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        const doc = await openPane();
        const box = doc.querySelector("#wv-g5-literature .wv-g5-agg");
        assert.ok(box, "Literature's box");
        const keys = String(box.getAttribute("data-wv-switches") || "").split(/\s+/).filter(Boolean);
        assert.notInclude(keys, "referencesBuildStructure", "the build option is not one of the switches the box turns on and off");
        const SDT = BR + "referencesBuildStructure";
        // Never written to true here: that starts a build.
        assert.isFalse(Services.prefs.getBoolPref(SDT, false), "fixture: Structure Data off (the test profile's default)");
        for (const k of keys) {
            const p = BR + k;
            const had = Services.prefs.prefHasUserValue(p);
            restore.push(["b", p, had ? Services.prefs.getBoolPref(p) : null]);
            Services.prefs.setBoolPref(p, true);
        }
        const state = () => !box.checked ? "off" : box.classList.contains("wv-g5-mixed") ? "mixed" : "on";
        assert.isTrue(await until(() => state() === "on", 5000),
            "every Literature switch on, Structure Data off: the box ticked (g5cf.4: it ignores the build option), seen " + state());
        // Links and Files keeps the same rule: all its switches on = ticked, one off = mixed.
        const lf = doc.querySelector("#wv-g5-linksfiles .wv-g5-agg");
        const lfKeys = String(lf.getAttribute("data-wv-switches") || "").split(/\s+/).filter(Boolean);
        for (const k of lfKeys) {
            const p = BR + k;
            const had = Services.prefs.prefHasUserValue(p);
            restore.push(["b", p, had ? Services.prefs.getBoolPref(p) : null]);
            Services.prefs.setBoolPref(p, true);
        }
        const lfState = () => !lf.checked ? "off" : lf.classList.contains("wv-g5-mixed") ? "mixed" : "on";
        assert.isTrue(await until(() => lfState() === "on", 5000), "Links and Files, all on: ticked, seen " + lfState());
        Services.prefs.setBoolPref(BR + lfKeys[0], false);
        assert.isTrue(await until(() => lfState() === "mixed", 5000), "Links and Files, one off: mixed, seen " + lfState());
        assert.isFalse(Services.prefs.getBoolPref(SDT, false), "Structure Data still off");
    });

    it("G-20: no en-US text says 'a zotero:// link is Item Links’' (the External Links column, the filter's help)", async function () {
        const rootURI = await wvT.rootURI();
        const src = await (await fetch(rootURI + "locale/en-US/weavero.ftl")).text();
        assert.isAbove(src.length, 1000, "en-US weavero.ftl read");
        const bad = src.split("\n").map((l, i) => (i + 1) + ": " + l.trim().slice(0, 120)).filter((l) => /link is (Has )?Item Links['’]/.test(l));
        assert.deepEqual(bad, [], "garbled lines");
        const lib = wvT.lib();
        const ext = bare(lib.wvStr("weavero-pref-columns-ext-links-desc"));
        // Since dev.100 the column's own text is one line and no longer speaks of zotero:// links (69f3d455f,
        // "Library explanations on one line"): the two filter helps keep the sentence.
        assert.isAbove(ext.length, 10, "the column's text: " + ext);
        const tip = bare(lib.wvStr("weavero-filter-has-external-link-tip"));
        assert.match(tip, /zotero:\/\/ link counts under Has Item Links\./, "the filter's help: " + tip);
    });

    it("G-21: a backup's size under 1 MB in KB, never 0.0 MB; MB and GB above", async function () {
        const wv = wvT.plugin();
        if (!wv || typeof wv._wvBkSizeText !== "function") wvT.absent("plugin._wvBkSizeText");
        const t = (b) => bare(wv._wvBkSizeText(b));
        assert.equal(t(6863), "7 KB", "6863 bytes (tournesol's two backups)");
        assert.equal(t(23768), "23 KB", "23768 bytes (marjane's ten backups)");
        assert.equal(t(300), "1 KB", "a few hundred bytes are not 0");
        assert.equal(t(0), "0 KB", "nothing");
        assert.equal(t(5 * 1048576), "5.0 MB");
        assert.equal(t(1048575), "1.0 MB", "just under 1 MB: never '1024 KB'");
        assert.equal(t(1000 * 1024), "1000 KB","1000 KB, no group separator");
        assert.equal(t(3 * 1073741824), "3.0 GB");
    });

    it("G-22: 'Remove Built Data…' starts on its description's text column", async function () {
        const doc = await openPane();
        const block = await wvT.waitFor(() => doc.getElementById("wv-sdt-clean-block"), 15000, 50);
        assert.ok(block, "the block");
        assert.isTrue(await until(() => block.getAttribute("data-wv-bound") === "true" || block.style.display === "none", 15000), "the pane's script bound it");
        // Hidden by the pane's own code only where the plugin cannot measure (bindSdtClean); a folded
        // group hides it too, so reveal first, as a deep link does (sdt-clean.spec.js).
        if (block.style.display === "none") wvT.absent("Remove Built Data (no _wvSbCleanMeasure)");
        doc.dispatchEvent(new pw.CustomEvent("wv-prefs-reveal", { detail: "#wv-sdt-clean-block" }));
        assert.notEqual(pw.getComputedStyle(block).display, "none", "revealed");
        const btn = doc.getElementById("wv-sdt-clean");
        const desc = block.querySelector(".wv-desc");
        assert.isTrue(await until(() => btn.getBoundingClientRect().width > 0 && desc.getBoundingClientRect().width > 0, 8000), "both drawn");
        const b = btn.getBoundingClientRect().left, d = desc.getBoundingClientRect().left;
        // macOS's own button starts 2 px before its text's column (GitHub's machines, 2026-12-24; not with its style
        // sheets on Linux): not to be seen. What G-22 was about is far more.
        assert.isBelow(Math.abs(b - d), Zotero.isMac ? 2.5 : 1.5, "the button at x=" + Math.round(b) + ", its description at x=" + Math.round(d));
    });
});
