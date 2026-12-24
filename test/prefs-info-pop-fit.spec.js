/* global describe, it, after, assert, Zotero, Services, wvT */

// G-20261220-16 (GUI campaign S08, 2026-12-20): Settings > Weavero > Literature > Feeds, the info button's
// panel (~585 px of text) opened under a button in the middle of the screen ran past the screen's bottom,
// cut mid-sentence, and could not be scrolled. The rule guarded here: an info panel opened anywhere shows
// all its text -- on the screen, and either whole or scrollable inside the panel.

describe("Weavero — Settings: an info panel never runs off the screen", function () {
    this.timeout(90000);
    let pw = null, origOpen = null, origLit = null;
    const BR = "extensions.zotero.weavero.";
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const until = async (fn, ms, why) => {
        const v = await wvT.waitFor(fn, ms, 50);
        assert.ok(v, why ? why() : "timed out");
        return v;
    };
    const readPref = (k) => { try { return Services.prefs.getStringPref(BR + k); } catch (e) { return null; } };
    const putPref = (k, v) => { try { if (v == null) Services.prefs.clearUserPref(BR + k); else Services.prefs.setStringPref(BR + k, v); } catch (e) {} };

    after(async function () {
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !prefsOpen(), 8000, 50);
        pw = null;
        putPref("_prefsOpenG11", origOpen);
        putPref("_prefsOpenG5", origLit);
    });

    it("the Feeds info panel, opened from the middle of the screen: on the screen, all its text reachable", async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        origOpen = readPref("_prefsOpenG11");
        origLit = readPref("_prefsOpenG5");
        // A try before this one may have left its window (its popup did not open, GitHub's Ubuntu, 2026-12-24).
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await until(() => !prefsOpen(), 8000, () => "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        await until(() => !!paneID(), 10000, () => "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        const doc = pw.document;
        const ib = await until(() => doc.getElementById("wv-fd-info-btn"), 15000, () => "the Feeds info button");
        const pop = doc.getElementById("wv-info-feeds");
        const body = pop.querySelector(".wv-info-body");
        await until(() => [...pop.querySelectorAll("p")].every((p) => p.textContent.length > 40), 8000, () => "the info texts");
        // The Feeds text is one short paragraph since 2026-12-20: the panel gets a text of its own, taller than
        // half of any screen, so the case still fails without the fit.
        const long = doc.createElementNS("http://www.w3.org/1999/xhtml", "p");
        long.textContent = "A line of a long information text. ".repeat(200);
        body.appendChild(long);
        // The window over the whole screen's height, so the button can sit in its middle.
        const scr = pw.screen;
        const top = scr.availTop, bottom = scr.availTop + scr.availHeight;
        pw.moveTo(scr.availLeft, top);
        pw.resizeTo(Math.min(1000, scr.availWidth), scr.availHeight);
        await wvT.sleep(300);   // fixed-wait: the window manager's resize
        const lit = doc.getElementById("wv-g5-literature");
        if (lit && lit.classList.contains("wv-collapsed")) lit.querySelector(".wv-tophead .wv-collapse-arrow").click();
        const fhead = doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-feeds"]');
        if (fhead && fhead.classList.contains("wv-sub-collapsed")) fhead.querySelector(":scope > label").click();
        await until(() => ib.getBoundingClientRect().width > 0, 5000, () => "the info button drawn");
        ib.scrollIntoView({ block: "center" });
        await wvT.sleep(200);   // fixed-wait: the scroll's layout
        const br = ib.getBoundingClientRect();
        const btnY = pw.mozInnerScreenY + br.top;
        const box = (w) => [w.screenX, w.screenY, w.outerWidth, w.outerHeight].join(",");
        assert.ok(await wvT.menuOpen(pw, () => pop, () => ib.click()), "the info popup: " + wvT.menuSaid + "; window " + box(pw) + ", asked " + [scr.availLeft, top, Math.min(1000, scr.availWidth), scr.availHeight].join(",") + ", button " + JSON.stringify(br));
        const pr = pop.getOuterScreenRect();
        const bodyR = body.getBoundingClientRect();
        const popR = pop.getBoundingClientRect();
        const ov = pw.getComputedStyle(body).overflowY;
        const facts = JSON.stringify({ screen: [top, bottom], btnY: Math.round(btnY), panel: [Math.round(pr.top), Math.round(pr.bottom)],
            body: [Math.round(bodyR.top), Math.round(bodyR.bottom), body.scrollHeight, body.clientHeight, ov], popBox: [Math.round(popR.top), Math.round(popR.bottom)] });
        try {
            assert.isAtLeast(pr.top, top - 1, "the panel starts on the screen: " + facts);
            assert.isAtMost(pr.bottom, bottom + 1, "the panel ends on the screen: " + facts);
            assert.isAtMost(bodyR.bottom, popR.bottom + 1, "the text's box is not cut by the panel: " + facts);
            assert.isAbove(body.scrollHeight, (bottom - top) / 2, "fixture: a text taller than half the screen: " + facts);
            const whole = body.scrollHeight <= body.clientHeight + 1;
            assert.isTrue(whole || ov === "auto" || ov === "scroll", "the text whole, or scrollable: " + facts);
        }
        finally {
            try { pop.hidePopup(); } catch (e) {}
        }
    });
});
