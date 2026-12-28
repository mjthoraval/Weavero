/* global describe, it, before, after, assert, Zotero, wvT, Services, IOUtils, PathUtils */

// Every explanation in Weavero's Settings is ONE line (MJT 2026-12-20 16:45: "Any explanation should not be longer
// than one line. Anything else should move to the online documentation"; 16:41, on the Feeds info popup: "Put a simple
// explanation with a link to the online documentation"). One line = one line in en-US at the Settings window's
// default size: preferences.xhtml opens it 800 px wide (width="800"), the width test/feeds-settings-band.spec.js
// already measures the Feeds line at. What a line used to say lives in the guide (docs/features/*.md), reached by the
// band's "Learn more" link.
//
// What it measures, on the rendered pane: every `.wv-desc` and `.wv-master-desc` of the pane and every paragraph of
// an info popup (opened as a user opens it), each one's line count = its content height / its computed line-height.
// A description the pane hides in this profile (a platform note, a status shown only while a build runs, a folded
// group) is shown for the measure and hidden again.
//
// In every language Weavero ships, each its own case (brief docsrev141c, 2026-12-23): the open pane is translated in
// place by a DOMLocalization of that language, whatever the run's own, so the full suite and CI hold all six. Until then
// a run measured its own language only, and the other five were an estimate that failed nothing: Italian's line about
// the libraries shown by default stood on two lines from 1.4.0-dev.175 to dev.203. The buttons take the language too: a
// line beside one has the room that button leaves. $WV_TEST_OUT/prefs-one-line-<locale>-z<major>.json has the figures.

describe("Weavero — Settings: every explanation on one line (MJT 2026-12-20)", function () {
    this.timeout(120000);
    const LOCALES = ["en-US", "de", "es-ES", "fr-FR", "it-IT", "zh-CN"];
    let pw = null;
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const until = async (fn, ms, why) => {
        const v = await wvT.waitFor(fn, ms, 50);
        assert.ok(v, why ? why() : "timed out");
        return v;
    };
    const outDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : ""; }
        catch (e) { return ""; }
    };

    /** The lines the pane's script words itself (no data-l10n-id): their message, as a new profile shows them.
     *  @type {Record<string, [string, any]>} */
    const WORDED = {
        "wv-cf-def-libs": ["weavero-pref-collfunnel-libs", { mode: "none", names: "" }],
        "wv-nd-count": ["weavero-pref-nondup-count", { count: 0 }],
    };

    /** The open pane in one language: Weavero's words only, in place. */
    async function speak(loc) {
        const doc = pw.document;
        const pane = doc.querySelector(".wv-pane");
        await new pw.DOMLocalization(["weavero.ftl"], false, undefined, [loc]).translateFragment(pane);
        const words = new Localization(["weavero.ftl"], true, undefined, [loc]);
        for (const [id, [msg, args]] of Object.entries(WORDED)) doc.getElementById(id).textContent = words.formatValueSync(msg, args);
        const one = pane.querySelector('.wv-desc[data-l10n-id="weavero-pref-collections-funnel-desc"]');
        assert.strictEqual(one.textContent.trim(), words.formatValueSync("weavero-pref-collections-funnel-desc"), "the pane is in " + loc);
        await wvT.sleep(200); // fixed-wait: one layout after the words changed
    }

    before(async function () {
        await until(() => !prefsOpen(), 8000, () => "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        await until(() => !!paneID(), 10000, () => "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        await until(() => pw.document.querySelector(".wv-pane .wv-desc[data-l10n-id]")
            && pw.document.querySelector(".wv-pane .wv-desc[data-l10n-id]").textContent.length > 0, 15000, () => "the pane translated");
        // The pane's script bound (bindAll: bindSearchExpand, which sets `.wv-searching` from the search box, runs before
        // bindFeeds marks its block), so the unfold below is not undone.
        await until(() => pw.document.getElementById("wv-fd-move-block")
            && pw.document.getElementById("wv-fd-move-block").getAttribute("data-wv-bound") === "true", 15000, () => "the pane's script bound it");
        assert.ok(await wvT.sizeInside(pw, 800, Math.max(pw.innerHeight, 700)), "the window's page 800 px wide, is " + pw.innerWidth);
        // Every group unfolded, as a Settings search shows them (bindSearchExpand: `.wv-searching`).
        pw.document.querySelector(".wv-pane").classList.add("wv-searching");
        await wvT.sleep(400); // fixed-wait: one layout after the resize and the unfold
    });

    after(async function () {
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !prefsOpen(), 8000, 50);
        pw = null;
    });

    /** `el`'s rendered lines and widths. A hidden element (or ancestor) is shown for the measure, then hidden again. */
    function measure(el) {
        const w = el.ownerDocument.defaultView;
        const undo = [];
        for (let a = el; a && !a.classList?.contains("main-section"); a = a.parentElement) {
            if (a.hasAttribute("hidden")) { undo.push(() => a.setAttribute("hidden", a.getAttribute("data-wv-was-hidden") || "true")); a.setAttribute("data-wv-was-hidden", a.getAttribute("hidden")); a.removeAttribute("hidden"); }
            if (w.getComputedStyle(a).display === "none") {
                const prev = a.style.getPropertyValue("display"), pri = a.style.getPropertyPriority("display");
                a.style.setProperty("display", a.namespaceURI === "http://www.w3.org/1999/xhtml" ? "block" : "flex", "important");
                undo.push(() => { if (prev) a.style.setProperty("display", prev, pri); else a.style.removeProperty("display"); });
            }
        }
        const shown = undo.length > 0;
        const cs = w.getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
        const r = el.getBoundingClientRect();
        const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
        const lines = r.height > 0 ? Math.round((r.height - pad) / lh) : 0;
        const box = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const ctx = el.ownerDocument.createElementNS("http://www.w3.org/1999/xhtml", "canvas").getContext("2d");
        ctx.font = cs.font || (cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily);
        const width = (t) => Math.ceil(ctx.measureText(t).width);
        const res = { lines, box: Math.floor(box), text: width(el.textContent.trim()), shown };
        for (const f of undo.reverse()) f();
        for (let a = el; a && !a.classList?.contains("main-section"); a = a.parentElement) a.removeAttribute("data-wv-was-hidden");
        return res;
    }

    // The one row whose count grows: with a key SciX says how many requests are left, once asked, and the words beside it lose that room.
    it("SciX's row stays on one line beside the requests made today, and with a key those left, in every language", async function () {
        const doc = pw.document, bad = [], figs = [];
        for (const loc of LOCALES) {
            await speak(loc);
            const words = new Localization(["weavero.ftl"], true, undefined, [loc]);
            const gives = doc.getElementById("wv-src-g-ads"), today = gives.parentElement.querySelector(".wv-src-today");
            for (const source of ["ads", "adskey"]) {
                gives.textContent = words.formatValueSync("weavero-pref-source-gives", { source });
                today.textContent = source === "ads" ? words.formatValueSync("weavero-pref-source-today", { n: 1110 }) : words.formatValueSync("weavero-pref-source-left", { n: 1110, left: 3890 });
                const m = measure(gives);
                figs.push(loc + " " + source + " " + m.text + "/" + m.box);
                if (m.lines !== 1) bad.push(loc + " " + source + " (" + m.lines + " lines, " + m.text + " px in " + m.box + ")");
            }
        }
        this.test.title += " [" + figs.join(", ") + "]";
        assert.deepEqual(bad, []);
    });

    for (const loc of LOCALES) it("every Settings description and info paragraph is one line at the default 800-px window: " + loc, async function () {
        await speak(loc);
        const doc = pw.document;
        const pane = doc.querySelector(".wv-pane");
        const rows = [];
        const record = (el, kind) => {
            const inner = el.querySelector("[data-l10n-id]");
            const id = el.getAttribute("data-l10n-id") || (inner && inner.getAttribute("data-l10n-id")) || el.id || "(no id)";
            if (!el.textContent.trim()) return;
            const m = measure(el);
            const row = { id, kind, lines: m.lines, box: m.box, text: m.text, shown: m.shown };
            rows.push(row);
        };
        // Status lines show data -- a path, a name, a date, a count -- not an explanation: measured and reported, not
        // held to one line (a long path or library name wraps whatever the words).
        const STATUS = '.wv-bk-line, [role="status"], #wv-fd-you, #wv-fd-move, #wv-upd-status';
        for (const el of pane.querySelectorAll(".wv-desc, .wv-master-desc")) record(el, el.matches(STATUS) ? "status" : "desc");
        // The info popups, opened as a user opens them (their button drawn: the group unfolded above).
        pane.classList.add("wv-searching");
        for (const btn of pane.querySelectorAll(".wv-info-btn[data-wv-info]")) {
            const pop = doc.getElementById(btn.getAttribute("data-wv-info"));
            assert.ok(pop, "the popup of " + btn.getAttribute("data-wv-info"));
            btn.scrollIntoView({ block: "center" });
            const hiddenBy = () => {
                for (let a = btn; a; a = a.parentElement) {
                    if (pw.getComputedStyle(a).display === "none") return a.localName + "." + a.className + " " + (a.getAttribute("data-wv-head") || a.getAttribute("data-wv-in") || "");
                }
                return "nothing (searching: " + pane.classList.contains("wv-searching") + ")";
            };
            await until(() => btn.getBoundingClientRect().width > 0, 5000, () => "the info button drawn: " + pop.id + ", hidden by " + hiddenBy());
            btn.click();
            await until(() => pop.state === "open", 5000, () => "the info popup " + pop.id + ": " + pop.state);
            await wvT.sleep(150); // fixed-wait: one layout of the open popup
            for (const p of pop.querySelectorAll("p")) record(p, "popup " + pop.id);
            pop.hidePopup();
            await wvT.waitFor(() => pop.state === "closed", 3000, 50);
        }
        assert.isAbove(rows.length, 100, "the pane's descriptions were found");
        const bad = rows.filter((r) => r.lines !== 1 && r.kind !== "status");
        const figs = rows.length + " lines measured; widest " + Math.max(...rows.map((r) => r.text)) + " px of a " + Math.min(...rows.filter((r) => r.box > 0).map((r) => r.box)) + "-px narrowest box";
        this.test.title += " [" + figs + "]";
        const dir = outDir();
        if (dir) {
            await IOUtils.makeDirectory(dir, { ignoreExisting: true });
            await IOUtils.writeUTF8(PathUtils.join(dir, "prefs-one-line-" + loc + "-z" + parseInt(Zotero.version) + ".json"),
                JSON.stringify({ window: pw.outerWidth, inner: pw.innerWidth, zotero: Zotero.version, locale: loc, rows }, null, 1));
        }
        assert.deepEqual(bad.map((r) => r.id + " (" + r.lines + " lines, " + r.text + " px in " + r.box + ")"), [], "explanations over one line in " + loc + " at 800 px");
    });
});
