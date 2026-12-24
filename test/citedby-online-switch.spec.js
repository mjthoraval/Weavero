/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// Citing Papers' question to OpenAlex has a visible switch (netgate140; MJT 2026-12-22 18:29, "Automatic, with a visible
// switch"): Settings > Weavero > Literature, in Cited By under the section's own switch, since netset141 in Data Sources after the
// services ("The Citing Papers switch in the same place", MJT 2026-12-23 06:35). Until then the setting was hidden.
// What the switch does in the section: cited-by.spec.js; what gates it: option-gates.spec.js, prefs-gates.spec.js; its words
// in every language: l10n-locales.spec.js. The box is only read and clicked here: no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/citedby-switch/<state>-<light|dark>-z<major>.png.

describe("Weavero — Citing Papers: the switch for OpenAlex in Settings", function () {
    this.timeout(90000);
    const BR = "extensions.zotero.weavero.", KEY = "weavero.citedByOnlineAuto", DARK = "ui.systemUsesDarkTheme";
    const FOLDS = [BR + "_prefsOpenG5", BR + "_prefsOpenG11"];
    const saved = [];
    let pw = null, doc = null;
    const until = (f, what) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, 15000, 50).then((r) => { assert.isOk(r, what); return r; });
    const box = () => doc.querySelector('checkbox[preference="' + BR + 'citedByOnlineAuto"]');
    const master = () => doc.querySelector('checkbox[preference="' + BR + 'referencesCitedBy"]');
    const block = (cb) => cb.closest(".wv-block");
    const desc = (cb) => cb.parentElement.querySelector(":scope > .wv-desc");
    const lines = (el) => { const r = doc.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((c) => c.width > 1).map((c) => Math.round(c.bottom / 6))).size; };

    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "citedby-switch");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const r = doc.documentElement.getBoundingClientRect();
            const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, 0, r.width, pw.innerHeight), 1, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        for (const p of FOLDS) saved.push([p, Services.prefs.prefHasUserValue(p) ? Services.prefs.getStringPref(p) : null]);
        for (const p of [KEY, "weavero.referencesCitedBy"]) saved.push([p, Zotero.Prefs.get(p)]);
        Services.prefs.setStringPref(FOLDS[1], "@A,@B,g11-citedby,g11-sources");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        const id = await until(() => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k)), "Weavero's pane registered");
        // Read here: the window's first document is a blank one.
        doc = pw.document;
        await pw.Zotero_Preferences.navigateToPane(id);
        await until(() => doc.querySelector(".wv-pane[data-wv-fold-ready]"), "the folds bound");
        const g = doc.getElementById("wv-g5-literature");
        if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
        for (const k of ["g11-citedby", "g11-sources"]) {
            const s = doc.querySelector('.wv-g11[data-wv-head="' + k + '"]');
            if (s.classList.contains("wv-sub-collapsed")) s.querySelector(":scope > label").click();
        }
        await until(() => master().getBoundingClientRect().height > 0 && box().getBoundingClientRect().height > 0, "Cited By and Data Sources open");
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements() || null, 8000, 50);
        for (const [p, v] of saved) {
            try {
                if (!FOLDS.includes(p)) Zotero.Prefs.set(p, v);
                else if (v === null) Services.prefs.clearUserPref(p);
                else Services.prefs.setStringPref(p, v);
            } catch (e) {}
        }
    });

    it("a row of its own in Data Sources, in the look of the section's switch: label, one line under it", async function () {
        assert.isOk(box(), "the switch is in Settings");
        assert.strictEqual(block(box()).getAttribute("data-wv-in"), "g5-literature g11-sources", "with the services");
        assert.lengthOf(doc.querySelectorAll('checkbox[preference="' + BR + 'citedByOnlineAuto"]'), 1, "in one place");
        await until(() => box().getAttribute("label") && desc(box()).textContent, "its words");
        for (const el of [box(), desc(box())]) assert.include(el.getAttribute("label") || el.textContent, "OpenAlex");
        const a = doc.querySelector(".wv-src-row > checkbox").getBoundingClientRect(), b = box().getBoundingClientRect();
        const say = (e) => { const c = doc.defaultView.getComputedStyle(e), r = e.getBoundingClientRect(), k = e.querySelector(".checkbox-check"); return [r.left, r.width, "margin " + c.marginInlineStart, "padding " + c.paddingInlineStart, "box " + (k ? k.getBoundingClientRect().left : "none"), "in " + e.parentElement.getBoundingClientRect().left].join(" "); };
        assert.isBelow(Math.abs(a.left - b.left), 0.5, "the boxes on one line down: " + say(doc.querySelector(".wv-src-row > checkbox")) + " | " + say(box()));
        assert.strictEqual(lines(desc(box())), 1, "one line (DEC-41): " + desc(box()).textContent);
    });

    it("a click turns the question to OpenAlex off and on", async function () {
        Zotero.Prefs.set(KEY, true);
        await until(() => box().checked, "shown on");
        await shot("on");
        box().click();
        await until(() => Zotero.Prefs.get(KEY) === false, "off");
        await until(() => !box().checked, "shown off");
        await shot("off");
        box().click();
        await until(() => Zotero.Prefs.get(KEY) === true, "on again");
    });

    it("grey while the section is off", async function () {
        Zotero.Prefs.set("weavero.referencesCitedBy", true);
        await until(() => !block(box()).classList.contains("wv-disabled"), "the section on");
        Zotero.Prefs.set("weavero.referencesCitedBy", false);
        await until(() => block(box()).classList.contains("wv-disabled"), "the section off: grey");
        assert.isFalse(block(master()).classList.contains("wv-disabled"), "its own switch stays");
        await shot("section-off");
        Zotero.Prefs.set("weavero.referencesCitedBy", true);
    });
});
