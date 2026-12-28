/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// Settings > Weavero > Literature > Data Sources (netset141; MJT 2026-12-23 06:35, "One list, all on"): a line per service
// Weavero asks -- a tick, its name, what it gives, the requests sent today -- all on at first; a click on a name says what is
// sent and when; the Citing Papers switch in the same place; the sites Weavero only opens in a second group. The names, the
// order and the defaults are held to the one table by test/unit/net-sources.unit.ts; one line each in six languages by
// prefs-one-line.spec.js; half a screen by settings-g5-pane.spec.js. No request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/data-sources/<state>-<light|dark>-z<major>.png.

describe("Weavero — Settings: Data Sources, every service Weavero asks", function () {
    this.timeout(90000);
    const BR = "extensions.zotero.weavero.", DARK = "ui.systemUsesDarkTheme", TODAY = "weavero._sourcesToday";
    const FOLDS = [BR + "_prefsOpenG5", BR + "_prefsOpenG11"];
    const IDS = ["openalex", "orcid", "hal", "zbmath", "thesesfr", "idref", "wikidata", "s2", "epmc", "inspire", "anr", "scholar"];
    const NAMES = ["OpenAlex", "ORCID", "HAL", "zbMATH Open", "theses.fr", "IdRef", "Wikidata", "Semantic Scholar", "Europe PMC", "INSPIRE-HEP", "ANR", "Google Scholar"];
    const saved = [];
    let pw = null, doc = null;
    const until = (f, what) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, 15000, 50).then((r) => { assert.isOk(r, what); return r; });
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const name = (id) => doc.querySelector('.wv-src-name[data-wv-src="' + id + '"]');
    const row = (id) => name(id).closest(".wv-src-row");
    const box = (id) => row(id).querySelector("checkbox");
    const count = (id) => txt(row(id).querySelector(".wv-src-today"));
    const gives = (id) => txt(row(id).querySelector(".wv-src-gives"));
    const pop = () => doc.getElementById("wv-src-pop");
    const blocks = () => [...doc.querySelectorAll('.wv-pane > .wv-block[data-wv-in~="g11-sources"]:not([hidden])')];   // SciX is there, hidden until it is offered (ads.spec.js)
    const day = (n) => JSON.stringify({ day: new Date().toLocaleDateString("en-CA"), n });

    const shot = async (state, pic) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "data-sources");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        // The band at the top: the window opens on the first group.
        doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-sources"]').scrollIntoView({ block: "start", behavior: "instant" });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const bc = (pic ? pic() : pw).browsingContext || pw.browsingContext;
            const r = doc.documentElement.getBoundingClientRect();
            const bmp = await bc.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, 0, r.width, pw.innerHeight), 1, "white");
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
        for (const k of IDS) assert.isFalse(Services.prefs.prefHasUserValue(BR + "sources." + k), "fixture: " + k + " as installed");
        Zotero.Prefs.clear(TODAY);
        // SciX is offered by itself in a -dev.N build (ads.spec.js): not here.
        Zotero.Prefs.set("weavero.adsTrial", false);
        wvT.key("s2", "");
        Services.prefs.setStringPref(FOLDS[1], "@A,@B,g11-sources");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        const id = await until(() => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k)), "Weavero's pane registered");
        // Read here: the window's first document is a blank one.
        doc = pw.document;
        await pw.Zotero_Preferences.navigateToPane(id);
        await until(() => doc.querySelector(".wv-pane[data-wv-fold-ready]"), "the folds bound");
        const g = doc.getElementById("wv-g5-literature");
        if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
        await until(() => row("openalex").getBoundingClientRect().height > 0 && gives("scholar"), "Data Sources open");
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements() || null, 8000, 50);
        wvT.key("s2", "");
        for (const p of [TODAY, "weavero.adsTrial", "weavero.citedByOnlineAuto", "weavero.referencesCitedBy", ...IDS.map((k) => "weavero.sources." + k)]) try { Zotero.Prefs.clear(p); } catch (e) {}
        // The runner's own value (zotero-plugin.config.ts): no question by itself in the suite.
        try { Zotero.Prefs.set("weavero.citedByOnlineAuto", false); } catch (e) {}
        for (const [p, v] of saved) { try { if (v === null) Services.prefs.clearUserPref(p); else Services.prefs.setStringPref(p, v); } catch (e) {} }
    });

    it("one list: every service, all on, what each gives, no request yet today", async function () {
        const rows = [...doc.querySelectorAll(".wv-block:not([hidden]) > .wv-src-row")];
        assert.deepEqual(rows.map((r) => r.querySelector(".wv-src-name").textContent), NAMES);
        for (const k of IDS) {
            await until(() => box(k).checked === true, k + " on");
            assert.isAbove(gives(k).length, 10, k + ": what it gives");
            assert.equal(count(k), "none today", k);
            assert.equal(row(k).querySelector(".wv-src-today").getAttribute("title"), "Requests sent today", k + ": what the count is of");
        }
        assert.equal(gives("s2"), "Citations, abstracts; no key: mostly refused");
        await until(() => /Click a name/.test(txt(blocks()[0])), "the line above the list");
    });

    it("one line each, in columns: the ticks, the names, what they give, the counts at the end", function () {
        const b = (el) => el.getBoundingClientRect();
        const first = row("openalex");
        for (const k of IDS) {
            const r = row(k), g = r.querySelector(".wv-src-gives"), n = r.querySelector(".wv-src-today");
            assert.equal(pw.getComputedStyle(name(k)).opacity, "1", k + ": on, its name is not dimmed");
            for (const el of [name(k), g, n]) assert.isBelow(b(el).height, 1.7 * parseFloat(pw.getComputedStyle(el).fontSize), k + ": one line of text: " + b(el).height);
            // The ticks of Settings stand 28 px apart at the least (the native checkbox); a line here is no taller.
            assert.isBelow(b(r).height, 29, k + ": the line: " + b(r).height);
            assert.approximately(b(name(k)).left, b(name("openalex")).left, 0.5, k + ": the names' column");
            assert.approximately(b(g).left, b(first.querySelector(".wv-src-gives")).left, 0.5, k + ": what they give");
            assert.approximately(b(n).right, b(first.querySelector(".wv-src-today")).right, 0.5, k + ": the counts end together");
            assert.isAtMost(b(name(k)).right, b(g).left, k + ": the name is not cut by what it gives");
            const mid = (el) => (b(el).top + b(el).bottom) / 2, tick = box(k).querySelector(".checkbox-check") || box(k);
            for (const [el, what] of [[tick, "the tick"], [g, "what it gives"], [n, "the count"]]) assert.approximately(mid(el), mid(name(k)), 1, k + ": level with its name, " + what);
        }
    });

    it("the count follows the requests as they are sent; another day's is not shown", async function () {
        Zotero.Prefs.set(TODAY, day({ openalex: 31, orcid: 5, s2: 2 }));
        await until(() => count("openalex") === "31 today", "live: " + count("openalex"));
        assert.deepEqual([count("orcid"), count("s2"), count("hal")], ["5 today", "2 today", "none today"]);
        await shot("list");
        Zotero.Prefs.set(TODAY, JSON.stringify({ day: "2026-01-01", n: { openalex: 31 } }));
        await until(() => count("openalex") === "none today", "yesterday's are gone");
        Zotero.Prefs.set(TODAY, day({ openalex: 31, orcid: 5, s2: 2 }));
    });

    it("a click on a tick turns the service off and on", async function () {
        box("thesesfr").click();
        await until(() => Zotero.Prefs.get("weavero.sources.thesesfr") === false && !box("thesesfr").checked, "off");
        assert.isTrue(box("idref").checked, "it alone");
        assert.isBelow(Number(pw.getComputedStyle(name("thesesfr")).opacity), 1, "its name dimmed");
        assert.equal(pw.getComputedStyle(name("idref")).opacity, "1", "the others' are not");
        await shot("one-off");
        box("thesesfr").click();
        await until(() => Zotero.Prefs.get("weavero.sources.thesesfr") === true && box("thesesfr").checked, "on again");
    });

    it("a click on a name: what the service is, when it is asked and what is sent; again closes it; another name takes its place", async function () {
        const lines = () => [...pop().querySelectorAll("dt")].map(txt);
        name("orcid").click();
        await until(() => pop().state === "open", "open");
        assert.equal(txt(doc.getElementById("wv-src-pop-name")), "ORCID");
        assert.deepEqual(lines(), ["Asked", "Sent"]);
        assert.deepEqual([...pop().querySelectorAll("dd")].map(txt)[1], "Their ORCID iD.");
        assert.equal(name("orcid").getAttribute("aria-expanded"), "true");
        name("openalex").click();
        await until(() => pop().state === "open" && txt(doc.getElementById("wv-src-pop-name")) === "OpenAlex", "OpenAlex's");
        assert.deepEqual(lines(), ["Asked", "Sent", "Also used for"]);
        await until(() => name("orcid").getAttribute("aria-expanded") === "false" && name("openalex").getAttribute("aria-expanded") === "true", "the pressed one says so");
        name("openalex").click();
        await until(() => pop().state === "closed", "closed");
        await until(() => name("openalex").getAttribute("aria-expanded") === "false", "and says so");
        const a = pop().querySelector("a.wv-info-more");
        assert.match(a.getAttribute("href"), /features\/researchers#settings-sources$/);
        assert.equal(name("hal").localName, "button", "reached by the keyboard");
    });

    it("Semantic Scholar's line says that a key is set, once it is", async function () {
        void wvT.plugin()._wvKeyPut("s2", "made-up-key-of-the-spec-0123456789");
        await until(() => gives("s2") === "Citations, missing abstracts. Your key: set", gives("s2"));
        wvT.key("s2", "");
        await until(() => /no key: mostly refused/.test(gives("s2")), gives("s2"));
    });

    it("the Citing Papers switch after them, grey while OpenAlex is off; then the sites Weavero only opens", async function () {
        const all = blocks(), cb = doc.querySelector('checkbox[preference="' + BR + 'citedByOnlineAuto"]');
        const at = all.indexOf(cb.closest(".wv-block"));
        assert.equal(at, all.length - 2, "after the services");
        // The address for Crossref between them (crossref-mail.spec.js).
        assert.equal(all.indexOf(doc.getElementById("wv-cr-mail").closest(".wv-block")), at - 1);
        assert.equal(all.indexOf(row("scholar").closest(".wv-block")), at - 2);
        await until(() => !all[at].classList.contains("wv-disabled"), "usable");
        Zotero.Prefs.set("weavero.sources.openalex", false);
        await until(() => all[at].classList.contains("wv-disabled"), "OpenAlex off: nothing to ask");
        Zotero.Prefs.clear("weavero.sources.openalex");
        await until(() => !all[at].classList.contains("wv-disabled"), "back");
        await until(() => /never read by Weavero/.test(txt(all[at + 1])), "links only");
        assert.equal(txt(all[at + 1].querySelector("h3")), "Links only (opened in your browser)");
        assert.isNull(all[at + 1].querySelector("checkbox"), "nothing to turn off");
    });

    it("the Settings search finds a service by its name", async function () {
        const f = pw.document.getElementById("prefs-search");
        f.value = "INSPIRE-HEP";
        f.dispatchEvent(new pw.Event("command", { bubbles: true }));
        await until(() => !row("inspire").closest(".wv-block").classList.contains("hidden-by-search") && row("hal").closest(".wv-block").classList.contains("hidden-by-search"), "its line alone");
        f.value = "";
        f.dispatchEvent(new pw.Event("command", { bubbles: true }));
        await until(() => !row("hal").closest(".wv-block").classList.contains("hidden-by-search"), "all back");
    });
});
