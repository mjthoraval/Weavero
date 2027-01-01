/* global describe, it, beforeEach, afterEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// Settings > Weavero > Literature > Researchers: the user's own keys stand together (adskey359; MJT 2026-12-27 22:30, on
// OpenAlex's and Semantic Scholar's: "Why still not possibility to add the NASA ADS API key?" It was there, under SciX's own
// line in Data Sources, a group that is folded). Guards:
//  - SciX's field right under Semantic Scholar's, of the same form, with one line under it; none in Data Sources;
//  - where SciX is not offered (betas, releases): no field and no gap;
//  - the three usable with Researchers off: Citing Papers asks OpenAlex and SciX too, and a key kept can always be removed;
//  - in Data Sources its line says whether a key is set, and a press on those words leads to the field, its groups opened;
//  - the Settings search finds each of the three by "key", "API" and "token", SciX's by "NASA", "ADS" and "SciX".
// What a key does once put: key-check.spec.js, ads.spec.js. No request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/prefs-keys/<state>-<light|dark>-z<major>.png.

describe("Weavero — Settings: the keys of OpenAlex, Semantic Scholar and SciX together", function () {
    this.timeout(90000);
    const BR = "extensions.zotero.weavero.", DARK = "ui.systemUsesDarkTheme", TRIAL = "weavero.adsTrial", FOLDS = [BR + "_prefsOpenG5", BR + "_prefsOpenG11"];
    const KEYS = ["oa", "s2", "ads"], FAKE = "wvFAKEkeys0000";
    let pw = null, doc = null, saved = [];
    const until = (f, what, ms = 15000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const bare = (e) => String((e && e.textContent) || "").replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    const $ = (id) => /** @type {any} */ (doc.getElementById(id));
    const field = (k) => $("wv-" + k + "-key"), box = (e) => e.getBoundingClientRect(), high = (e) => box(e).height;
    const head = (k) => doc.querySelector('.wv-g11[data-wv-head="' + k + '"]');
    const gives = () => $("wv-src-g-ads"), link = () => gives().querySelector("a");

    /** Settings at Weavero's pane, Literature open; `subs`: its sub-groups open too. */
    const open = async (there, subs) => {
        Zotero.Prefs.set(TRIAL, there);
        Services.prefs.setStringPref(FOLDS[1], ["@A", "@B", ...subs].join(","));
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        const id = await until(() => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k)), "Weavero's pane");
        doc = pw.document;
        await pw.Zotero_Preferences.navigateToPane(id);
        await until(() => doc.querySelector(".wv-pane[data-wv-fold-ready]"), "the folds bound");
        const g = $("wv-g5-literature");
        if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
        await until(() => high(head("g11-researchers")) > 0 && field("s2")._wvBound && bare($("wv-s2-key-desc")), "Literature open, the fields bound");
        assert.isOk(await wvT.sizeInside(pw, 800, 700), "the page 800 px wide, is " + pw.innerWidth);
    };
    const close = async () => {
        try { if (pw) pw.close(); } catch (e) {}
        pw = doc = null;
        await until(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements(), "Settings closed");
    };
    const shot = async (state, first, last) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "prefs-keys");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        first.scrollIntoView({ block: "start", behavior: "instant" });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const top = Math.max(0, box(first).top - 10), bottom = Math.min(pw.innerHeight, box(last).bottom + 40);
            const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, top, pw.innerWidth, bottom - top), 2, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    beforeEach(function () {
        saved = FOLDS.map((p) => (Services.prefs.prefHasUserValue(p) ? Services.prefs.getStringPref(p) : null));
        for (const s of ["openalex", "s2", "ads"]) wvT.key(s, "");
    });
    afterEach(async function () {
        await close();
        for (const s of ["openalex", "s2", "ads"]) wvT.key(s, "");
        Services.prefs.clearUserPref(DARK);
        Zotero.Prefs.clear("weavero.enablePeople");
        // As ads.spec.js leaves it: SciX not offered to the files after this one.
        Zotero.Prefs.clear(TRIAL);
        FOLDS.forEach((p, i) => { if (saved[i] === null) Services.prefs.clearUserPref(p); else Services.prefs.setStringPref(p, saved[i]); });
    });

    it("SciX's key right under Semantic Scholar's, of the same form, one line under each; at Zotero's narrowest and wider", async function () {
        await open(true, ["g11-researchers"]);
        await until(() => high(field("ads")) > 0, "SciX's field is seen with Researchers open");
        assert.isFalse(!!field("ads").closest('[data-wv-in~="g11-sources"]'), "not in Data Sources");
        const all = [...doc.querySelectorAll('.wv-pane input[type="password"][id$="-key"]')].map((e) => e.id).filter((id) => KEYS.some((k) => id === "wv-" + k + "-key"));
        assert.deepEqual(all, KEYS.map((k) => "wv-" + k + "-key"));
        for (const k of KEYS) for (const part of ["-name", "-check", "-state", "-kept", "-remove", "-desc"]) assert.isOk($("wv-" + k + "-key" + part), k + part);
        await until(() => /Get a key/.test(bare($("wv-ads-key-desc"))), "its line");
        assert.strictEqual(bare($("wv-ads-key-name")), "SciX (NASA ADS) Key:");
        assert.strictEqual($("wv-ads-key-desc").querySelector("a[data-l10n-name='key-page']").getAttribute("href"), "https://ui.adsabs.harvard.edu/user/settings/token");
        assert.isOk($("wv-ads-key-desc").querySelector("a.wv-guide-link.wv-info-btn"), "the guide");
        // The same distance from field to field, and from the last one's line to it.
        const tops = KEYS.map((k) => box(field(k)).top), pitch = [tops[1] - tops[0], tops[2] - tops[1]];
        assert.closeTo(pitch[1], pitch[0], 1.5, "as far from Semantic Scholar's as that one from OpenAlex's");
        assert.closeTo(high(field("ads")), high(field("s2")), 0.6);
        assert.strictEqual(pw.getComputedStyle($("wv-ads-key-name")).fontSize, pw.getComputedStyle($("wv-s2-key-name")).fontSize);
        const one = (e) => assert.isBelow(high(e), 1.6 * parseFloat(pw.getComputedStyle(e).lineHeight), e.id + " on one line");
        for (const k of KEYS) one($("wv-" + k + "-key-desc"));
        await shot("keys-800", head("g11-researchers"), $("wv-ads-key-desc"));
        // 800 px is as narrow as Zotero lets its Settings be (scss/preferences.scss #zotero-prefs): wider, then.
        assert.isOk(await wvT.sizeInside(pw, 1000, 700), "wider, is " + pw.innerWidth);
        for (const k of KEYS) assert.isAtMost(box(field(k)).right, pw.innerWidth, k + "'s field inside the window");
        for (const k of KEYS) assert.isAtMost($("wv-" + k + "-key-desc").scrollWidth, $("wv-" + k + "-key-desc").clientWidth + 1, k + "'s line inside its block");
        await shot("keys-1000", head("g11-researchers"), $("wv-ads-key-desc"));
    });

    it("where SciX is not offered: no field, no line in Data Sources, no gap", async function () {
        await open(false, ["g11-researchers", "g11-sources"]);
        const own = field("ads").closest(".wv-block"), next = head("g11-peoplenames");
        assert.strictEqual(high(field("ads")), 0);
        assert.strictEqual(high(gives()), 0);
        const at = box(next).top - box(field("s2")).top;
        assert.isAbove(at, 0, "fixture: Researcher Names under the keys");
        own.remove();
        assert.strictEqual(box(next).top - box(field("s2")).top, at, "the same as without the block");
    });

    it("Researchers off: the three fields can still be used", async function () {
        Zotero.Prefs.set("weavero.enablePeople", false);
        await open(true, ["g11-researchers"]);
        const map = doc.querySelector('.wv-pane checkbox[preference$=".peopleMap"]');
        await until(() => map.closest(".wv-disabled") && high(field("ads")) > 0, "fixture: Researchers' own settings are grey");
        assert.deepEqual(KEYS.filter((k) => field(k).closest(".wv-disabled")), [], "greyed");
        for (const k of KEYS) assert.isAbove(high(field(k)), 0, k);
        await shot("researchers-off", head("g11-researchers"), $("wv-ads-key-desc"));
    });

    it("Data Sources: its line says whether a key is set, and a press on those words leads to the field", async function () {
        await open(true, ["g11-sources"]);
        assert.strictEqual(high(field("ads")), 0, "its field is not in Data Sources, but under Researchers, which is folded");
        await until(() => bare(gives()) === "Astronomy, physics. Needs your key", "without a key");
        assert.isOk($("wv-src-c-ads"), "its tick is there");
        await until(() => $("wv-src-c-ads").getAttribute("disabled") === "true", "grey");
        assert.strictEqual(bare(link()), "Needs your key");
        await shot("sources", head("g11-sources"), $("wv-cr-mail"));
        const seen = () => high(field("ads")) > 0 && box(field("ads")).top >= 0 && box(field("ads")).bottom <= pw.innerHeight;
        link().click();
        await until(seen, "the field, its group opened");
        assert.isTrue(high(head("g11-researchers")) > 0 && !head("g11-researchers").classList.contains("wv-sub-collapsed"));
        // As the field does: Settings is told (wvT.key writes the setting behind its back).
        void wvT.plugin()._wvKeyPut("ads", FAKE);
        await until(() => bare(gives()) === "Astronomy, physics. Your key: set", "with a key");
        assert.notEqual($("wv-src-c-ads").getAttribute("disabled"), "true");
        head("g11-sources").scrollIntoView({ block: "start", behavior: "instant" });
        await until(() => !seen(), "fixture: the field out of view");
        link().click();
        await until(seen, "and from there");
        wvT.key("ads", "");
        await until(() => bare(link()) === "Needs your key", "taken away: the words, still a link");
    });

    it("the Settings search finds the three by “key”, “API” and “token”, SciX's by its names", async function () {
        await open(true, []);
        const f = $("prefs-search"), shown = (k) => high(field(k)) > 0;
        const type = (text) => { f.value = text; f.dispatchEvent(new pw.Event("command", { bubbles: true })); };
        /** The pane's last part, About, is looked at last. */
        const last = () => doc.querySelector(".wv-pane").lastElementChild;
        const search = async (text, want) => {
            type(text);
            await until(() => last().classList.contains("hidden-by-search"), "fixture: “" + text + "” searched to the end");
            assert.deepEqual(KEYS.filter(shown), want, "“" + text + "”");
            // Emptied before the next one, so that nothing of this one is read for it.
            type("");
            await until(() => !doc.querySelector(".hidden-by-search") && !KEYS.some(shown), "emptied: folded as before");
        };
        for (const text of ["key", "API", "API key", "token"]) await search(text, KEYS);
        for (const text of ["NASA", "ADS)", "SciX"]) await search(text, ["ads"]);
    });
});
