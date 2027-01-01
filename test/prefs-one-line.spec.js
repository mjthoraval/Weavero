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
    let pw = null, wv = null, builtBefore;
    /** Built data as a big library has it: the line of Remove Built Data shows only then (2026-12-30: two lines in five languages,
     *  seen in full runs only, where an earlier file had built some). */
    const BUILT = () => ({ packs: 88888, packBytes: 1023 * 1048576, storeFiles: 1, storeBytes: 0, bytes: 1023 * 1048576, index: true, at: Date.now() });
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

    // A usual Chinese font draws a letter as wide as the font size. A computer without one may take a bitmap font: the Linux
    // runner's draws 16 px at a font size of 14, and two lines that fit everywhere else stood on two (2026-12-30). There the
    // letters are set closer by the difference, so the page is laid out as with a usual font; elsewhere nothing changes.
    const ZH = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]+/g;
    const fontOf = (cs) => cs.font || (cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily);
    const canvas = (doc, cs) => { const ctx = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas").getContext("2d"); ctx.font = fontOf(cs); return ctx; };
    /** How much wider than its font size a Chinese letter is drawn (px), 0 with a usual font. */
    const overOf = (doc, cs) => { const d = canvas(doc, cs).measureText("\u56fd").width - parseFloat(cs.fontSize); return d > 0.25 ? d : 0; };
    function usualLetters(root) {
        const doc = root.ownerDocument, w = doc.defaultView, H = "http://www.w3.org/1999/xhtml", nodes = [];
        const walk = doc.createTreeWalker(root, w.NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) if (walk.currentNode.data.search(ZH) >= 0 && !walk.currentNode.parentElement.hasAttribute("data-wv-zh")) nodes.push(walk.currentNode);
        for (const n of nodes) {
            const over = overOf(doc, w.getComputedStyle(n.parentElement));
            if (!over) continue;
            const parts = doc.createDocumentFragment();
            let at = 0;
            for (const m of n.data.matchAll(ZH)) {
                parts.append(n.data.slice(at, m.index));
                const s = doc.createElementNS(H, "span");
                s.setAttribute("data-wv-zh", "");
                s.style.letterSpacing = -over + "px";
                s.textContent = m[0];
                parts.append(s);
                at = m.index + m[0].length;
            }
            parts.append(n.data.slice(at));
            n.replaceWith(parts);
        }
    }

    /** The open pane in one language: Weavero's words only, in place. */
    async function speak(loc) {
        const doc = pw.document;
        const pane = doc.querySelector(".wv-pane");
        await new pw.DOMLocalization(["weavero.ftl"], false, undefined, [loc]).translateFragment(pane);
        const words = new Localization(["weavero.ftl"], true, undefined, [loc]);
        for (const [id, [msg, args]] of Object.entries(WORDED)) doc.getElementById(id).textContent = words.formatValueSync(msg, args);
        const one = pane.querySelector('.wv-desc[data-l10n-id="weavero-pref-collections-funnel-desc"]');
        assert.strictEqual(one.textContent.trim(), words.formatValueSync("weavero-pref-collections-funnel-desc"), "the pane is in " + loc);
        usualLetters(pane);
        await wvT.sleep(200); // fixed-wait: one layout after the words changed
    }

    before(async function () {
        await until(() => !prefsOpen(), 8000, () => "no Settings window left from an earlier spec");
        wv = wvT.plugin();
        builtBefore = wv._wvSbCleanM;
        wv._wvSbCleanM = BUILT();
        wv._wvSbCleanMeasure = async () => (wv._wvSbCleanM = BUILT());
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
        const size = pw.document.getElementById("wv-sdt-clean-size");
        await until(() => !size.hidden && size.getAttribute("data-l10n-id") === "weavero-sdt-clean-size", 5000,
            () => "the pane shows the size of the built data, shows " + size.getAttribute("data-l10n-id"));
    });

    after(async function () {
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await wvT.waitFor(() => !prefsOpen(), 8000, 50);
        pw = null;
        if (wv) { delete wv._wvSbCleanMeasure; wv._wvSbCleanM = builtBefore; }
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
        const ctx = canvas(el.ownerDocument, cs), over = overOf(el.ownerDocument, cs);
        const width = (t) => Math.ceil(ctx.measureText(t).width - over * (t.match(ZH) || []).join("").length);
        const res = { lines, box: Math.floor(box), text: width(el.textContent.trim()), shown };
        for (const f of undo.reverse()) f();
        for (let a = el; a && !a.classList?.contains("main-section"); a = a.parentElement) a.removeAttribute("data-wv-was-hidden");
        return res;
    }

    it("a Chinese letter is measured as wide as the font size, whatever font this computer has: the line that is full stays one, a letter more makes two", async function () {
        await speak("zh-CN");
        const desc = pw.document.querySelector('.wv-pane .wv-desc[data-l10n-id="weavero-pref-collections-funnel-desc"]');
        const p = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        p.className = "wv-desc";
        desc.after(p);
        try {
            const px = parseFloat(pw.getComputedStyle(p).fontSize), over = overOf(pw.document, pw.getComputedStyle(p));
            this.test.title += " [a letter " + Math.round((px + over) * 100) / 100 + " px at " + px + " px]";
            p.style.cssText = "box-sizing: content-box; padding: 0; width: " + (20 * px + 1) + "px; min-width: 0; max-width: none; flex: none";
            const lines = (n) => { p.textContent = "\u56fd".repeat(n); usualLetters(p); return measure(p).lines; };
            assert.deepEqual([lines(20), lines(21)], [1, 2]);
        }
        finally { p.remove(); }
    });

    // The one row whose count grows: with a key SciX says how many requests are left, once asked, and the words beside it lose that room.
    it("SciX's row stays on one line beside the requests made today, and with a key those left, in every language", async function () {
        const doc = pw.document, bad = [], figs = [];
        for (const loc of LOCALES) {
            await speak(loc);
            const words = new Localization(["weavero.ftl"], true, undefined, [loc]);
            const gives = doc.getElementById("wv-src-g-ads"), today = gives.parentElement.querySelector(".wv-src-today");
            for (const source of ["ads", "adskey"]) {
                gives.textContent = words.formatValueSync("weavero-pref-source-gives", { source }).replace(/<[^>]+>/g, "");
                today.textContent = source === "ads" ? words.formatValueSync("weavero-pref-source-today", { n: 1110 }) : words.formatValueSync("weavero-pref-source-left", { n: 1110, left: 3890 });
                usualLetters(gives.parentElement);
                const m = measure(gives);
                figs.push(loc + " " + source + " " + m.text + "/" + m.box);
                if (m.lines !== 1) bad.push(loc + " " + source + " (" + m.lines + " lines, " + m.text + " px in " + m.box + ")");
            }
        }
        this.test.title += " [" + figs.join(", ") + "]";
        assert.deepEqual(bad, []);
    });

    // Remove Built Data's line, the progress in its place and the report below it, with the longest figures there can be: five digits of
    // documents, and a size (lib/sdt-build.ts wvSbBytesRange rounds to 1,023 MB or 9.9 GB; 1.23 GB is shorter than the first). A letter
    // is wider on another computer: a text must fit as the widest font met so far would draw it. That font draws SAMPLE WIDEST px wide (two
    // Ubuntu computers, 2026-12-31); what this computer's font draws it narrower is asked as free room, nothing where the letters are the
    // wide ones. weavero-sdt-clean-done-failed is two sentences, an error: not held to a line.
    it("Remove Built Data: what is built, the progress and the report stay on one line with five-digit counts, in every language", async function () {
        const doc = pw.document, line = doc.getElementById("wv-sdt-clean-size"), bad = [], figs = [];
        const N = 88888, WIDEST = 469, SAMPLE = "Die erstellten Daten werden entfernt: 88.888 von 88.888 Dokumenten\u2026";
        const kept = [line.getAttribute("data-l10n-id"), line.getAttribute("data-l10n-args"), line.textContent];
        try {
            line.textContent = SAMPLE;
            // A Mac's letters have other proportions (GitHub's, 2027-01-01: the sample 436 px, a Spanish line 437, with 32 px free): what
            // another computer's font would draw is not told from them. Its own lines are held to its own box; the others' are on Ubuntu.
            const sample = measure(line).text, room = Zotero.isMac ? 0 : Math.max(0, WIDEST - sample);
            /** @param {{ lines: number, text: number, box: number }} m */
            const tooLong = (m) => m.lines !== 1 || m.text > m.box - room;
            this.test.title += " [the sample " + sample + " px, room asked " + room + "]";
            line.textContent = SAMPLE + (Zotero.isMac ? "mmmmmmmm" : "mm");
            const more = measure(line);
            assert.isTrue(tooLong(more), "two letters more are too long, on any computer; on a Mac eight (" + more.lines + " lines, " + more.text + " px in " + more.box + ")");
            for (const loc of LOCALES) {
                await speak(loc);
                const words = new Localization(["weavero.ftl"], true, undefined, [loc]);
                let widest = null;
                for (const [n, unit] of [[1023, "MB"], [1.23, "GB"]]) {
                    const size = words.formatValueSync("weavero-sdt-build-size-one", { n, unit });
                    /** @type {Array<[string, any]>} */
                    const says = [["weavero-sdt-clean-running", { done: N, total: N }]];
                    for (const count of [0, 1, N]) {
                        for (const index of ["yes", "no"]) says.push(["weavero-sdt-clean-size", { size, count, index }]);
                        says.push(["weavero-sdt-clean-done", { size, count }]);
                    }
                    for (const [id, args] of says) {
                        line.textContent = words.formatValueSync(id, args);
                        const m = measure(line);
                        assert.isAbove(m.text, 0, loc + " " + id);
                        if (!widest || m.text > widest.text) widest = { text: m.text, box: m.box, id };
                        if (tooLong(m)) bad.push(loc + " " + id + " " + JSON.stringify(args) + " (" + m.lines + " lines, " + m.text + " px in " + m.box + ")");
                    }
                }
                figs.push(loc + " " + widest.text + "/" + widest.box + " " + widest.id.replace("weavero-sdt-clean-", ""));
            }
        }
        finally { line.textContent = kept[2]; line.setAttribute("data-l10n-id", kept[0]); if (kept[1]) line.setAttribute("data-l10n-args", kept[1]); }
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
            usualLetters(pop);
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
