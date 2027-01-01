/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// One section "Connections" in the item pane instead of References, Cited by, Item Links and Backlinks
// (src/modules/connections.ts; connsec142, MJT 2026-12-24 23:23: "the item pane should get only one Weavero section,
// making a useful summary of the 4 sections", "make this an options design choice, so that I can still come back to the 4
// sections current design"). One is the default since
// 1.4.0-beta.4 (MJT 2026-12-27); either way the other design's sections are not there: they draw and
// read nothing. The choice loses nothing: order, folds, locks.
//
// The fixture, all invented: P (Lindqvist 2019) has a PDF that prints five references -- two of the library's (one with
// a PDF), three others --, two citing papers in the library and three on OpenAlex (a stub, wv._wvPeopleGet); a comment in
// its PDF and a note of its own link to T; a standalone note links to P.

describe("Weavero — one section “Connections” or four", function () {
    this.timeout(180000);
    const FOUR = ["weavero-references", "weavero-citedby", "weavero-links", "weavero-backlinks"], CONN = "weavero-connections";
    const PREF = "weavero.itemPaneConnections", WINDOW = "weavero.connectionsWindow", ONLINE = "weavero.citedByOnlineAuto", made = [], saved = [];
    const perWin = typeof (/** @type {any} */ (Zotero.Prefs)).setForWindow === "function";
    let wv, L, win, zp, P, T, EMPTY, ONE, LONG, att, calls = [], launch = null, paneWas = true;

    const line = (a, y, t, j) => [a + ", J. & Second, K. " + y + " " + t + ".", j + "."];
    /** @type {any[]} */
    const REFS = [["Tamsin", 2007, "Rim growth of a droplet hitting a frozen pond"], ["Brisketh", 2003, "Splash thresholds on roughened copper plates"],
        ["Corvane", 2009, "Entrapped air rings beneath viscous droplets"], ["Dunmorel", 2011, "Spreading laws of shear thinning paint drops"], ["Eskerby", 2001, "Crown formation in shallow layers of oil"]];
    /** Two pages: a body, then "References" and a numbered list (as test/set-lists.spec.js builds its own). */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of [entries.length > 1 ? (entries.length > 3 ? "We study drops [2] and films [4], as others did before us." : "We study drops [2], as others did before us.") : "We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article([name, year, title], doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", String(year));
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-conn-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
        return att;
    }
    async function note(title, body, parentID) {
        const n = new Zotero.Item("note");
        n.libraryID = Zotero.Libraries.userLibraryID;
        if (parentID) n.parentID = parentID;
        n.setNote("<h1>" + title + "</h1><p>" + body + "</p>");
        await n.saveTx({ skipSelect: true });
        made.push(n);
        return n;
    }
    async function comment(att, page, text) {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "words";
        a.annotationComment = text;
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = page;
        a.annotationSortIndex = "0000" + page + "|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        return a;
    }
    const link = (it) => "zotero://select/library/items/" + it.key;

    const until = (f, what, ms = 20000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const det = () => zp.itemPane.querySelector("item-details");
    const secs = () => Array.from(det().querySelectorAll("item-pane-custom-section")).map((s) => String(s.dataset.pane));
    const has = (id) => secs().some((p) => p.endsWith("-" + id));
    const sec = (id) => Array.from(det().querySelectorAll("item-pane-custom-section")).find((s) => String(s.dataset.pane).endsWith("-" + id));
    const coll = (id) => sec(id).querySelector("collapsible-section");
    const kind = (k) => sec(CONN).querySelector('.wv-conn-kind[data-kind="' + k + '"]');
    const text = (el) => (el ? String(el.textContent).replace(/[\u2066-\u2069]/g, "").trim() : null);
    const count = (k) => text(kind(k).querySelector(".wv-conn-count"));
    const backs = (n) => n + (n === 1 ? " Backlink" : " Backlinks");
    /** The numbers of a line's tiles, and the tile of one mark ("pdf", "nopdf", "web"). */
    const tiles = (k) => Array.from(kind(k).querySelectorAll(".wv-refs-chips .wv-scope-count-n")).map((t) => text(t)).join("/");
    const tile = (k, m) => kind(k).querySelector('.wv-refs-chips .wv-scope-count[data-kind="' + m + '"]');
    /** Which are lit (+) or crossed out (-). */
    const on = (k) => Array.from(kind(k).querySelectorAll(".wv-refs-chips .wv-scope-count")).map((c) => (c.dataset.selected ? "+" : c.dataset.excluded ? "-" : "") + c.dataset.kind).join(" ");
    const who = (k) => said(k).map((x) => x.split(" ")[0]).join(" ");
    /** Presses `el` until `f` holds; says what is there when it does not. */
    const see = (f, what, now) => until(f, what).catch((e) => { throw new Error(e.message + ", not " + now()); });
    /** What a line does to fold: its name is the button. */
    const fold = (k) => kind(k).querySelector(".wv-conn-count");
    /** The button under a line's rows: "Show All N", or "Show Less" at the end of the whole list. */
    const all = (k) => kind(k).querySelector(".wv-conn-all");
    const focused = () => { const ae = win.document.activeElement; return (ae && ae.localName + "#" + ae.id + "." + ae.className + " " + text(ae).slice(0, 40)) + (win.document.hasFocus() ? "" : " (window not active)"); };
    const isWhole = (k) => text(all(k)) === "Show Less";
    const rows = (k) => Array.from(kind(k).querySelectorAll(".wv-refs-sec-row, .wv-bl-row"));
    const said = (k) => rows(k).map((r) => text(r.querySelector(".wv-refs-sec-text")) || Array.from(r.querySelectorAll(".wv-bl-end-main, .wv-bl-end-chip")).map(text).filter((x) => x).join(" | "));
    const press = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const settled = (one) => until(() => (one ? has(CONN) && !FOUR.some(has) : !has(CONN) && FOUR.every(has)), one ? "one section, not the four" : "the four, not the one");
    const design = async (v) => { Zotero.Prefs.set(PREF, v); await settled(v === "one"); };
    const order = () => String((perWin ? (/** @type {any} */ (Zotero.Prefs)).getForWindow(win, "sidenav.order") : Zotero.Prefs.get("sidenav.order")) || "");
    const names = () => order().split(",").map((x) => x.replace(/^.*-(?=weavero-)/, "")).filter((x) => x !== CONN);
    const ready = () => until(() => kind("references") && rows("references").length && rows("citing").length && rows("links").length && rows("backlinks").length, "the four lines have rows");
    /** The kinds' buttons under the title. */
    const chip = (k) => sec(CONN).querySelector('.wv-conn-show > [data-kind="' + k + '"]');
    const lit = () => Array.from(sec(CONN).querySelectorAll(".wv-conn-show > [data-kind]")).map((c) => (c.dataset.selected ? "+" : c.dataset.excluded ? "-" : "") + c.dataset.kind).join(" ");
    const lines = () => Array.from(sec(CONN).querySelectorAll(".wv-conn-kind")).map((k) => k.dataset.kind + (rows(k.dataset.kind).length || "")).join(" ");
    /** The line under the buttons, null without one: "1 of 10 papers · 2024 · Clear"; what is hidden with a "-". */
    const chosen0 = () => { const l = sec(CONN).querySelector(".wv-chosen"); return l && Array.from(l.children).filter((c) => !c.matches(".wv-chosen-more"))
        .map((c) => (c.matches(".wv-filter-chip") ? (c.dataset.excluded ? "-" : "") + (text(c.querySelector(".wv-chip-value")) || c.title) : text(c))).join(" · "); };
    const DARK = "ui.systemUsesDarkTheme";
    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "section-line");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            sec(CONN).scrollIntoView({ block: "start" });
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = sec(CONN).getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }
    const menuEntry = (id) => { const s = coll(id), m = s._contextMenu || s.querySelector(":scope > .head menupopup"); return m && m.querySelector(":scope > .wv-conn-hmi-design"); };
    /** What `names` were called with while `fn` ran. */
    async function watched(ms, fn) {
        const got = [];
        for (const m of ms) wv[m] = function (...a) { got.push(m); return Object.getPrototypeOf(wv)[m].apply(this, a); };
        try { await fn(); } finally { for (const m of ms) delete wv[m]; }
        return got;
    }

    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased, and made[0] is asked for
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnData", "_wvConnSecApply", "_wvConnSecBuild", "_wvPeopleGet", "_wvCbPass", "_wvRefsFlush", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        paneWas = !!win.ZoteroContextPane.collapsed;
        zp = win.ZoteroPane;
        for (const p of [PREF, PREF + ".folded", PREF + ".order", PREF + ".locked", PREF + ".folds", PREF + ".chosen", PREF + ".shown", WINDOW, ONLINE, "weavero.suggestedTab", "weavero.paneLock.library", "weavero.paneLock.heights"]) saved.push([p, Zotero.Prefs.get(p)]);
        // Its line, with its rows, is connections-suggested.spec.js's; here the four kinds and the Overview.
        Zotero.Prefs.set("weavero.suggestedTab", false);
        Zotero.Prefs.set(ONLINE, true);   // its default; the runner has it off
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        const own = await article(REFS[0]);
        await article(REFS[1]);
        await pdfOf(own, [line("Zellmar", 1990, "An older paper about splashes", "J. Test Mech. 1, 1-2")]);
        T = await article(["Vexmoor", 2017, "A target of links from other papers"]);
        P = await article(["Lindqvist", 2019, "Oblique impacts on a moving film"], "10.5555/wv-conn-0");
        EMPTY = await article(["Nobodin", 1999, "A paper alone in the world"]);
        att = await pdfOf(P, REFS.map((r) => line(r[0], r[1], r[2], "J. Test Mech. 310, 11-40")));
        for (const c of /** @type {any[]} */ ([["Vandermi", 2024, "A later paper on oblique drops"], ["Wolfensn", 2022, "A second later paper on films"]])) { ONE = await article(c); await pdfOf(ONE, [line("Lindqvist", 2019, "Oblique impacts on a moving film", "J. Test Mech. 9, 1-9")]); }
        // Twenty-five references, more than the pane shows at once; the 8th and the 18th are the library's two.
        LONG = await article(["Marrowby", 2021, "A long survey of splashes"]);
        await pdfOf(LONG, "Abelwin Bortrik Cadmore Delquist Ebberly Fanshore Gildwick Tamsin Ilverson Jespwick Kelmarsh Lorrimar Medwyck Norquill Osterby Pellwood Quarmby Brisketh Selborne Thornbye Ulverby Velmarsh Wadworth Yarmouth Zanderby".split(" ")
            .map((n, i) => { const r = REFS.find((x) => x[0] === n) || [n, 1980 + i, "Notes on splashes of kind " + n.toLowerCase()]; return line(r[0], r[1], r[2], "J. Test Mech. " + (100 + i) + ", 1-" + (2 + i)); }));
        await comment(att, "3", "See " + link(T) + " here.");
        await note("To compare", "With " + link(T) + " too.", P.id);
        await note("Plan of chapter 2", "Start from " + link(P) + " here.");
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvBlEnsure();
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        const work = (n, title, year, who) => ({ id: "https://openalex.org/W7900" + n, doi: "https://doi.org/10.5555/wv-conn-on-" + n, display_name: title, publication_year: year,
            primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [{ author: { display_name: who } }] });
        const list = [work(1, "A review of droplets meeting surfaces", 2025, "Mette-Jane Thoranel"), work(2, "Learning splash shapes from video", 2023, "Vera Wexcombe"), work(3, "Raindrops on photovoltaic glass", 2026, "Yorick Zellman")];
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            const u = decodeURIComponent(url);
            if (/doi:.*wv-conn-0/.test(u)) return { id: "https://openalex.org/W7800", doi: "https://doi.org/10.5555/wv-conn-0", cited_by_count: 3 };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            return { meta: { count: /cites:/.test(u) ? 3 : 0, next_cursor: null }, results: /cites:/.test(u) ? list : [] };
        };
        // A row in none of the libraries opens a web search: no browser is started from here.
        launch = Zotero.launchURL;
        Zotero.launchURL = () => {};
        if (zp.itemPane.collapsed) zp.itemPane.collapsed = false;
        await zp.selectItem(P.id);
        await design("four");
    });

    after(async function () {
        try { await zp.selectItem(P.id); if (has(CONN)) for (const k of ["references", "citing"]) for (const m of ["pdf", "nopdf", "web"]) if (tile(k, m) && (tile(k, m).dataset.selected || tile(k, m).dataset.excluded)) press(tile(k, m), { altKey: !!tile(k, m).dataset.excluded }); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (launch) Zotero.launchURL = launch;
        // The document tabs' pane, opened by a case, as it was: a later file takes what it finds as the state to give back.
        // Zotero's setter shows the pane whatever tab is in front; for the library it stays away.
        win.ZoteroContextPane.collapsed = paneWas;
        win.document.getElementById("zotero-context-pane").setAttribute("collapsed", "true");
        try { delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        try { await settled(Zotero.Prefs.get(PREF) === "one"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    /** Zotero's Attachments, folded by a case; unfolded after it. */
    let folded = null;

    // A case that failed half-way leaves nothing pressed, folded or open for the next.
    afterEach(async function () {
        if (folded) { folded.open = true; folded = null; }
        if (!this.currentTest || this.currentTest.state !== "failed" || !has(CONN)) return;
        for (const k of ["references", "citing"]) { wv._wvConnSecWhole(k, false); wv._wvConnSecTiles(win, k, { inc: [], exc: [] }); }
        Zotero.Prefs.set(PREF + ".folded", "");
        Zotero.Prefs.set(PREF + ".shown", "");
        // Its line, with its rows, is connections-suggested.spec.js's; here the four kinds and the Overview.
        Zotero.Prefs.set("weavero.suggestedTab", false);
        if (sec(CONN).querySelector(".wv-chosen-clear")) press(sec(CONN).querySelector(".wv-chosen-clear"));
        await zp.selectItem(P.id);
        await wvT.waitFor(() => { try { return count("references") === "5 References"; } catch (e) { return false; } }, 5000, 50);
    });

    it("one section is the default, and nothing of the four is there; in the four, each offers the one", async function () {
        assert.strictEqual(Services.prefs.getDefaultBranch("extensions.zotero.").getCharPref(PREF), "one", "the default itself");
        Zotero.Prefs.clear(PREF);
        await settled(true);
        await design("four");
        assert.isFalse(has(CONN));
        assert.isOk(menuEntry("weavero-links"), "each of the four offers the one");
        assert.strictEqual(menuEntry("weavero-links").getAttribute("label") || "", "Show as One Section");
    });

    // 1.4.0-beta.4: the default for somebody who updates and never pressed the switch. The switch gave Connections its place and
    // the lock; without it Connections came after the user's own order, unlocked, and the four did not come back where they were.
    it("first there without the switch, as after an update: right before the first of the four in each window, the lock taken once; back to four, all as it was", async function () {
        this.timeout(120000);
        await design("four");
        const was = order(), put = (w, v) => { if (perWin) (/** @type {any} */ (Zotero.Prefs)).setForWindow(w, "sidenav.order", v); else Zotero.Prefs.set("sidenav.order", v); };
        const get = (w) => String(perWin ? (/** @type {any} */ (Zotero.Prefs)).getForWindow(w, "sidenav.order") : Zotero.Prefs.get("sidenav.order")), end = (x, id) => x.endsWith("-" + id);
        const base = was.split(",").filter((x) => ![CONN, ...FOUR].some((id) => end(x, id))), of = (id) => was.split(",").find((x) => end(x, id));
        // The four apart, another way in each window.
        const mine = [base[0], of(FOUR[1]), ...base.slice(1, 3), of(FOUR[3]), ...base.slice(3), of(FOUR[2]), of(FOUR[0])], other = [of(FOUR[2]), ...base, of(FOUR[0]), of(FOUR[1]), of(FOUR[3])];
        const kept = ["weavero.paneLock.library", "weavero.paneLock.reader", "weavero.paneLock.heights"].map((k) => /** @type {[string, any]} */ ([k, Zotero.Prefs.get(k)]));
        let B = null;
        try {
            if (perWin) { B = await wvT.openMainWindow(); put(B, other.join(",")); }
            put(win, mine.join(","));
            Zotero.Prefs.set("weavero.paneLock.library", JSON.stringify(["weavero-references"]));
            Zotero.Prefs.set("weavero.paneLock.reader", JSON.stringify(["top:weavero-citedby"]));
            Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ "weavero-references": 180 }));
            for (const k of [".order", ".locked"]) Zotero.Prefs.set(PREF + k, "");
            // The start's own calls, and no switch.
            wv._wvConnSecApply = () => {};
            try { Zotero.Prefs.set(PREF, "one"); wv._wvRefsApplySectionPref(); wv._wvCbApplySectionPref(); wv._wvLkSectionSync(); wv._wvBlSectionSync(); wv._wvConnSecSync(); await settled(true); }
            finally { delete wv._wvConnSecApply; }
            const placed = (w, o) => { const i = o.findIndex((x) => FOUR.some((id) => end(x, id))), now = get(w).split(","); return now.length === o.length + 1 && end(now[i], CONN) && now.filter((x) => !end(x, CONN)).join() === o.join(); };
            await until(() => placed(win, mine), "right before the first of the four, the others where they were").catch((e) => { throw new Error(e.message + ": " + get(win)); });
            if (B) await until(() => placed(B, other), "in the other window too, by its own order").catch((e) => { throw new Error(e.message + ": " + get(B)); });
            const locks = (v) => JSON.parse(String(Zotero.Prefs.get("weavero.paneLock." + v)));
            assert.deepEqual([locks("library"), locks("reader")], [["weavero-references", CONN], ["top:weavero-citedby", "top:" + CONN]], "each view's lock, its edge");
            assert.strictEqual(locks("heights")[CONN], 180, "its height");
            await until(() => sec(CONN).classList.contains("wv-panelock-locked"), "locked");
            // The user unlocks it: not locked again by a later start.
            Zotero.Prefs.set("weavero.paneLock.library", JSON.stringify(["weavero-references"]));
            wv._wvConnSecKey = null;   // as a start finds it
            try { wv._wvConnSecSync(); } finally { await until(() => wv._wvConnSecKey, "registered"); }
            assert.deepEqual(locks("library"), ["weavero-references"]);
            await design("four");
            const same = (w, o) => get(w).split(",").filter((x) => !end(x, CONN)).join() === o.join();
            assert.isTrue(same(win, mine), "back where they were: " + get(win));
            if (B) assert.isTrue(same(B, other), "in the other window too: " + get(B));
            await until(() => sec("weavero-references").classList.contains("wv-panelock-locked"), "References locked as it was");
        }
        finally {
            if (B) await wvT.closeMainWindowsBut([win]);
            put(win, was);
            for (const [k, v] of kept) Zotero.Prefs.set(k, v);
        }
    });

    // The master, 2026-12-27: what goes to outside services does not grow by the new default. Somebody who had folded Citing
    // Papers was asked for nothing; the line came open, and OpenAlex was asked for each paper looked at.
    it("Citing Papers folded in the four: its line comes folded, at each switch, and OpenAlex is asked for nothing, nor for the Overview; opened, once", async function () {
        const FOLDED = PREF + ".folded", FOLDS = PREF + ".folds", key = "panes." + secs().find((p) => p.endsWith("-weavero-citedby")) + ".open", quiet = () => wvT.sleep(800);   // fixed-wait: long enough for a request, to see that none is made.
        const had = Zotero.Prefs.get(FOLDED), shown = (k) => { const b = kind(k) || sec(CONN).querySelector(".wv-conn-over"); if (b) b.scrollIntoView({ block: "center" }); };
        let B = null;
        LONG.setField("DOI", "10.5555/wv-conn-long");
        await LONG.saveTx({ skipSelect: true });
        try {
            await design("four");
            await until(() => coll("weavero-citedby") && !coll("weavero-citedby").empty, "Citing Papers has something");
            coll("weavero-citedby").open = false;
            Zotero.Prefs.set(FOLDS, "");
            Zotero.Prefs.set(FOLDED, "suggested");
            await design("one");
            await until(() => Zotero.Prefs.get(FOLDED) === "suggested,citing", "folded as its section, and nothing else");
            const n = calls.length, asked = () => calls.slice(n).map((u) => decodeURIComponent(u));
            await zp.selectItem(LONG.id);
            await until(() => count("references") === "25 References" && sec(CONN).querySelector(".wv-conn-over"), "its references and the Overview");
            shown("citing");
            await quiet();
            assert.deepEqual(asked(), [], "the folded line in view");
            shown("overview");
            await quiet();
            assert.deepEqual(asked(), [], "the Overview in view");
            Zotero.Prefs.set(PREF + ".shown", "overview");
            wv._wvConnSecRefresh();
            await until(() => !kind("citing"), "the Overview alone");
            await quiet();
            assert.deepEqual(asked(), [], "the Overview alone");
            Zotero.Prefs.set(PREF + ".shown", "");
            wv._wvConnSecRefresh();
            await until(() => kind("citing"), "all the lines");
            assert.isOk(kind("citing").querySelector(".wv-conn-twisty"), "nothing known, and it can be opened");
            shown("citing");
            press(fold("citing"));
            await until(() => asked().length, "opened, OpenAlex is asked");
            await quiet();
            assert.lengthOf(asked().filter((u) => u.includes("wv-conn-long")), 1, "once: " + asked().join(" "));
            assert.lengthOf(asked().filter((u) => !u.includes("wv-conn-long")), 0, "for nothing else: " + asked().join(" "));
            // The line was opened by hand: its section still folded in the four folds it again, References keeps the line's own.
            LONG.setField("DOI", "10.5555/wv-conn-long-2");   // not asked for yet: the first one's answer is kept
            await LONG.saveTx({ skipSelect: true });
            for (const open of [false, true]) {
                await zp.selectItem(P.id);
                await design("four");
                await until(() => ["weavero-citedby", "weavero-references"].every((p) => coll(p) && !coll(p).empty), "Citing Papers and References again");
                if (!open) assert.isFalse(coll("weavero-citedby").open, "in the four, folded as it was");
                coll("weavero-citedby").open = open;
                coll("weavero-references").open = false;
                Zotero.Prefs.set(FOLDED, "suggested");
                const from = calls.length;
                await design("one");
                await until(() => kind("citing") && kind("references"), "the lines");
                assert.strictEqual(Zotero.Prefs.get(FOLDED), open ? "suggested" : "suggested,citing", "Citing Papers " + (open ? "open" : "folded") + " in the four");
                if (open) continue;
                await zp.selectItem(LONG.id);
                await until(() => count("references") === "25 References" && kind("citing"), "the paper with a DOI");
                shown("citing");
                await quiet();
                assert.lengthOf(calls.slice(from), 0, "folded again, nothing asked");
            }
            Zotero.Prefs.set(FOLDED, "suggested");
            // Folded in another window alone.
            if (perWin) {
                await design("four");
                await until(() => coll("weavero-citedby") && !coll("weavero-citedby").empty, "Citing Papers once more");
                coll("weavero-citedby").open = coll("weavero-references").open = true;
                B = await wvT.openMainWindow();
                await B.ZoteroPane.selectItem(P.id);
                (/** @type {any} */ (Zotero.Prefs)).setForWindow(B, key, false);
                Zotero.Prefs.set(FOLDS, "");
                await design("one");
                await until(() => Zotero.Prefs.get(FOLDED) === "suggested,citing", "the other window's fold").catch((e) => { throw new Error(e.message + ": " + Zotero.Prefs.get(FOLDED)); });
            }
        }
        finally {
            if (B) await wvT.closeMainWindowsBut([win]);
            Zotero.Prefs.set(PREF + ".shown", "");
            await zp.selectItem(P.id);
            await design("four");
            await until(() => coll("weavero-citedby") && !coll("weavero-citedby").empty, "Citing Papers at the end");
            coll("weavero-citedby").open = true;
            if (coll("weavero-references")) coll("weavero-references").open = true;
            Zotero.Prefs.set(FOLDED, had);
            LONG.setField("DOI", "");
            await LONG.saveTx({ skipSelect: true });
        }
    });

    // The master, 2026-12-27: the line's folds are one for every window; a window that comes later must not undo what the user opened.
    if (perWin) it("a window opened later, also one that comes back with the folds it had before: a line opened by hand stays open; one never opened is folded, as its section there", async function () {
        this.timeout(120000);
        const FOLDED = PREF + ".folded", FOLDS = PREF + ".folds", OPENED = PREF + ".opened", had = [FOLDED, OPENED].map((k) => /** @type {[string, any]} */ ([k, Zotero.Prefs.get(k)])), folded = () => Zotero.Prefs.get(FOLDED);
        const another = async (/** @type {any} */ settings) => {
            const before = Zotero.getMainWindows();
            if (settings) (/** @type {any} */ (Zotero)).openMainWindow({ windowSettings: settings }); else zp.newWindow();
            const w = await until(() => { const x = Zotero.getMainWindows().find((y) => !before.includes(y)); return wvT.paneViewsReady(x) && x; }, "another window", 30000);
            await w.ZoteroPane.selectItem(P.id);
            await until(() => w.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="-' + CONN + '"] .wv-conn-kind[data-kind="citing"]'), "Connections there");
            const now = folded();
            await wvT.closeMainWindowsBut([win]);
            return now;
        };
        try {
            await design("four");
            await until(() => coll("weavero-citedby") && !coll("weavero-citedby").empty, "Citing Papers has something");
            coll("weavero-citedby").open = false;
            Zotero.Prefs.set(FOLDS, "");
            Zotero.Prefs.set(FOLDED, "suggested");
            await design("one");
            await until(() => folded() === "suggested,citing" && kind("citing"), "folded as its section");
            const old = (/** @type {any} */ (zp)).getWindowSettings();
            delete old.prefs[FOLDS];   // as it was saved before the one section came
            press(fold("citing"));
            await until(() => folded() === "suggested", "opened by hand");
            assert.strictEqual(await another(null), "suggested", "a new window");
            assert.strictEqual(await another(old), "suggested", "one that comes back from before");
            Zotero.Prefs.set(OPENED, "");
            assert.strictEqual(await another(old), "suggested,citing", "never opened by hand: folded there is not asked for");
        }
        finally {
            await wvT.closeMainWindowsBut([win]);
            await design("four");
            await until(() => coll("weavero-citedby") && !coll("weavero-citedby").empty, "Citing Papers at the end");
            coll("weavero-citedby").open = true;
            for (const [k, v] of had) Zotero.Prefs.set(k, v);
        }
    });

    it("a design chosen by hand stays when the default is another one; without a choice, the default", async function () {
        const CHOSEN = PREF + ".chosen", start = () => {
            // As a start finds it: no value of the user's, the default there; no switch.
            wv._wvConnSecApply = () => {};
            try { Zotero.Prefs.clear(PREF); wv._wvRegisterDefaultPrefs(); return Zotero.Prefs.get(PREF); }
            finally { delete wv._wvConnSecApply; }
        };
        try {
            Zotero.Prefs.set(CHOSEN, "");
            await design("one");
            assert.strictEqual(Zotero.Prefs.get(CHOSEN), "", "a pref written is no choice");
            assert.strictEqual(start(), "one", "nobody chose");
            menuEntry(CONN).dispatchEvent(new win.Event("command"));
            await settled(false);
            assert.strictEqual(Zotero.Prefs.get(CHOSEN), "four", "chosen in the head's menu");
            assert.strictEqual(start(), "four", "the choice, not the default");
            await design("one");
            assert.strictEqual(Zotero.Prefs.get(CHOSEN), "one", "changed since: that is the choice");
        }
        finally { Zotero.Prefs.set(CHOSEN, ""); await design("four"); }
    });

    it("the head's menu: the one section in place of the four, at once; its four lines, counts and rows", async function () {
        const was = names();
        menuEntry("weavero-citedby").dispatchEvent(new win.Event("command"));
        await until(() => Zotero.Prefs.get(PREF) === "one", "chosen (Zotero sends a menu's command again once the menu is closed)");
        await settled(true);
        await ready();
        assert.strictEqual(coll(CONN).getAttribute("label"), "Connections");
        assert.strictEqual(count("references"), "5 References");
        assert.strictEqual(tiles("references"), "1/1/3", "with a PDF, without one, in none of the libraries");
        assert.deepEqual(said("references").map((s) => s.replace(/(\d{4}).*$/, "$1")), ["Tamsin 2007", "Brisketh 2003", "Corvane and Second 2009"], "in the order of the paper");
        // In view, and kept there: the sections above grow as they are drawn.
        await until(() => { kind("citing").scrollIntoView({ block: "center" }); return count("citing") === "5 Citing Papers"; }, "OpenAlex's papers came in once the line was in view");
        assert.strictEqual(tiles("citing"), "2/3");
        assert.deepEqual(said("citing").map((s) => s.slice(0, 13)), ["Vandermi 2024", "Wolfensn 2022", "Zellman 2026 "]);
        assert.strictEqual(count("links"), "2 Item Links");
        assert.sameMembers(said("links"), ["A target of links from other papers | from your comment on p. 3", "A target of links from other papers | from the note “To compare”"]);
        assert.strictEqual(count("backlinks"), "1 Backlink");
        assert.deepEqual(said("backlinks"), ["Plan of chapter 2 | a note"]);
        if (was.join("")) assert.deepEqual(names(), was, "the four keep their places in the saved order");
    });

    it("each row is one line, and nothing is wider than the pane", function () {
        const w = sec(CONN).getBoundingClientRect();
        for (const k of ["references", "citing", "links", "backlinks"]) {
            for (const r of rows(k)) {
                const b = r.getBoundingClientRect();
                assert.isAtMost(b.height, 26, k + ": one line: " + text(r));
                assert.isAtMost(b.right, w.right + 0.5, k + ": inside the pane");
            }
        }
    });

    // MJT 2026-12-25 19:40, "I am not able to use these filters", "They collapse the section rather than filter".
    it("a tile filters its line's rows as in the References section, and does not fold it; the numbers stay", async function () {
        const shut = () => fold("references").getAttribute("aria-expanded") !== "true";
        const go = async (m, o, names, state, more) => {
            press(tile("references", m), o);
            await see(() => who("references") === names && on("references") === state && (text(all("references")) || "") === more, names + " | " + state + " | " + more, () => who("references") + " | " + on("references") + " | " + text(all("references")));
            assert.strictEqual(tiles("references"), "1/1/3", "the totals");
            assert.strictEqual(count("references"), "5 References");
            assert.isFalse(shut(), "not folded");
        };
        assert.strictEqual(tile("references", "web").title, "Not found in your libraries: 3\nClick: show only these · Alt+click: hide these");
        assert.strictEqual(tile("references", "web").getAttribute("aria-pressed"), "false");
        const marks = Array.from(kind("references").querySelectorAll(".wv-refs-chips .wv-scope-count")), look = (el) => win.getComputedStyle(el), clear = "rgba(0, 0, 0, 0)";
        assert.deepEqual(marks.map((c) => c.dataset.kind + (look(c).borderTopColor === clear ? "" : " edge")), ["pdf edge", "nopdf edge", "web edge"], "each a button of its own");
        assert.notStrictEqual(look(marks[0].parentElement).backgroundColor, clear, "on one grey ground");
        marks.slice(1).forEach((c, i) => assert.isAtLeast(c.getBoundingClientRect().left - marks[i].getBoundingClientRect().right, 0.9, "space before " + c.dataset.kind));
        await go("web", {}, "Corvane Dunmorel Eskerby", "pdf nopdf +web", "");
        assert.strictEqual(tile("references", "web").getAttribute("aria-pressed"), "true");
        await go("pdf", {}, "Tamsin Corvane Dunmorel", "+pdf nopdf +web", "Show All 4");
        await go("web", {}, "Tamsin", "+pdf nopdf web", "");
        await go("pdf", {}, "Tamsin Brisketh Corvane", "pdf nopdf web", "Show All 5");
        await go("pdf", { altKey: true }, "Brisketh Corvane Dunmorel", "-pdf nopdf web", "Show All 4");
        assert.strictEqual(who("citing").split(" ")[0], "Vandermi", "the citing papers have their own");
        await go("pdf", { altKey: true }, "Tamsin Brisketh Corvane", "pdf nopdf web", "Show All 5");
    });

    it("a tile by the keyboard: the focus stays on it; on a folded line it shows what it was asked for", async function () {
        const key = (k) => win.document.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        await until(() => { tile("citing", "web").focus(); return win.document.activeElement === tile("citing", "web"); }, "the tile can have the keyboard");
        key("Enter");
        await see(() => who("citing") === "Zellman Thoranel Wexcombe", "OpenAlex's alone", () => who("citing"));
        assert.isTrue(win.document.activeElement === tile("citing", "web"), "the keyboard stays on the tile, not on " + focused());
        press(fold("citing"));
        await until(() => !rows("citing").length, "folded by its name");
        press(tile("citing", "pdf"));
        await see(() => rows("citing").length === 3 && on("citing") === "+pdf +web", "unfolded, both kinds", () => who("citing") + " | " + on("citing"));
        press(tile("citing", "web"));
        await see(() => who("citing") === "Vandermi Wolfensn", "yours alone", () => who("citing"));
        press(tile("citing", "pdf"));
        await see(() => on("citing") === "pdf web" && rows("citing").length === 3, "none lit", () => on("citing"));
    });

    it("one filter for this section and the References section of the four", async function () {
        press(tile("references", "web"));
        await until(() => rows("references").length === 3 && on("references") === "pdf nopdf +web", "here");
        await design("four");
        const chips = () => Array.from(coll("weavero-references").querySelectorAll(".head .wv-refs-chips .wv-scope-count")), list = () => coll("weavero-references").querySelectorAll(".wv-refs-sec-list > .wv-refs-sec-row").length;
        await see(() => chips().length === 3 && chips()[2].dataset.selected === "true" && list() === 3, "lit there, three rows", () => chips().map((c) => c.dataset.kind + c.dataset.selected).join(" ") + " " + list());
        press(chips()[2]);
        await until(() => list() === 5, "off there");
        await design("one");
        await ready();
        await see(() => on("references") === "pdf nopdf web", "off here too", () => on("references"));
    });

    it("a kept filter that leaves nothing of another paper: one line says so, with Clear; a tile alone is a plain count", async function () {
        press(tile("references", "nopdf"));
        await until(() => who("references") === "Brisketh", "kept");
        await zp.selectItem(ONE.id);
        const none = () => kind("references").querySelector(".wv-lf-none");
        await see(() => text(none()) === "No references match the filter. Clear filter", "said", () => text(kind("references")));
        assert.strictEqual(count("references"), "1 Reference");
        assert.strictEqual(tiles("references"), "1/0", "the lit tile stays in reach");
        press(none().querySelector(".wv-cb-unfilter"));
        await see(() => rows("references").length === 1 && !none() && tiles("references") === "1", "its one reference", () => text(kind("references")));
        const alone = tile("references", "pdf");
        assert.isNull(alone.getAttribute("role"), "nothing to filter: no button");
        assert.isNull(alone.getAttribute("tabindex"));
        assert.strictEqual(alone.title, "In your libraries, with a PDF or EPUB: 1");
        press(alone);
        await wvT.sleep(200);   // fixed-wait: long enough for a fold or a filter, to see that there is none.
        assert.lengthOf(rows("references"), 1);
        await zp.selectItem(P.id);
        await ready();
        assert.strictEqual(on("references"), "pdf nopdf web");
    });

    // MJT 2026-12-25 19:41, "Show all should expand in the item pane directly. There is already another button to open in another window".
    it("“Show All” opens the whole list under its line, as the References section draws it; “Show Less” goes back to three", async function () {
        const asked = [];
        wv._wvConnOpen = () => { asked.push(1); return null; };
        try {
            assert.isNull(all("links"), "all two are there");
            assert.strictEqual(text(all("references")), "Show All 5");
            press(all("references"));
            await see(() => rows("references").length === 5 && isWhole("references"), "all five", () => who("references"));
            assert.strictEqual(who("references"), "[1] [2] [3] [4] [5]", "in the order of the three: the paper's");
            assert.isOk(kind("references").querySelector(".wv-refs-sec-list"), "the section's own list");
            const head = kind("references").querySelector(".wv-conn-line");
            assert.isFalse(head.querySelector(".wv-lf-toggle").hidden, "its search");
            assert.isFalse(head.querySelector(".wv-lf-sortbox").hidden, "its sort");
            assert.strictEqual(tiles("references"), "1/1/3");
            const list = kind("references").querySelector(".wv-refs-sec-list");
            press(tile("references", "web"));
            await see(() => rows("references").length === 3 && on("references") === "pdf nopdf +web", "filtered there", () => who("references"));
            // The other lines drawn again: this list is not made anew.
            press(tile("citing", "web"));
            await until(() => on("citing") === "pdf +web", "the other line's tile");
            press(tile("citing", "web"));
            await until(() => on("citing") === "pdf web", "off");
            assert.isTrue(kind("references").contains(kind("references").querySelector(".wv-refs-sec")) && isWhole("references"), "still open");
            assert.isFalse(list.isConnected && list.childElementCount === 5, "the list of five is gone");
            press(tile("references", "web"));
            await until(() => rows("references").length === 5, "all again");
            // Kept for another paper, and there only where there is more than the line shows.
            await zp.selectItem(ONE.id);
            await see(() => count("references") === "1 Reference" && rows("references").length === 1 && !all("references"), "one reference: nothing more", () => text(kind("references")));
            await zp.selectItem(LONG.id);
            await see(() => rows("references").length === 25 && isWhole("references"), "the next long list is open", () => rows("references").length + " " + text(all("references")));
            await zp.selectItem(P.id);
            await see(() => rows("references").length === 5 && isWhole("references"), "open still", () => who("references"));
            press(all("references"));
            await see(() => who("references") === "Tamsin Brisketh Corvane" && text(all("references")) === "Show All 5", "three again", () => who("references"));
            press(all("citing"));
            await see(() => rows("citing").length === 5 && isWhole("citing") && kind("citing").querySelector(".wv-cb-sec"), "the citing papers too", () => who("citing"));
            press(all("citing"));
            await until(() => rows("citing").length === 3, "three");
            assert.deepEqual(asked, [], "no window");
        }
        finally { delete wv._wvConnOpen; }
    });

    // MJT 2026-12-26, the few rows being [31] 2023, [21] 2021, [30] 2021: "What is the default order?"
    it("the tooltip of “Show All” and of the line's name: the order of the few rows and of the whole list, as its control says it", async function () {
        const tip = (el) => { el.dispatchEvent(new win.MouseEvent("mouseenter")); return String(el.getAttribute("title")).replace(/[\u2066-\u2069]/g, ""); };
        const both = (k, words) => see(() => [all(k), fold(k)].every((el) => tip(el) === words), words, () => tip(all(k)) + " / " + tip(fold(k)));
        try {
            await both("references", "Sort order\nOrder in the paper");
            await both("citing", "Sort order\nIn your libraries first, then newest first");
            assert.strictEqual(fold("links").getAttribute("title"), "In this order: those in its notes, then those in its annotations", "links have an order of their own");
            wv._wvLfSetSort("connReferences", "title:asc");
            await both("references", "Sort order\nTitle\nA to Z");
            wv._wvLfSetSort("connReferences", "paper");
            await both("references", "Sort order\nOrder in the paper");
            press(all("references"));
            await until(() => rows("references").length === 5 && isWhole("references"), "all five");
            // Read from the PDF's full text, as before Zotero has read its structure, the whole list says that here.
            assert.notInclude(String(fold("references").getAttribute("title")), "Sort order", "the list has its sort beside its name");
            press(all("references"));
            await until(() => rows("references").length === 3, "three again");
            await zp.selectItem(ONE.id);
            await until(() => count("references") === "1 Reference", "one reference");
            assert.isNull(fold("references").getAttribute("title"), "one has no order");
        }
        finally { wv._wvLfSetSort("connReferences", "paper"); await zp.selectItem(P.id); await until(() => count("references") === "5 References", "the first paper again"); }
    });

    it("an open list longer than the pane: nothing jumps as it opens, its line stays in view while it scrolls, and “Show Less” keeps it there", async function () {
        await zp.selectItem(LONG.id);
        await see(() => text(all("references")) === "Show All 25", "closed", () => text(kind("references")));
        const pp = sec(CONN).closest(".zotero-view-item"), head = () => kind("references").querySelector(".wv-conn-line").getBoundingClientRect();
        // Zotero's preview of the PDF in Attachments, above, is drawn when it first comes into view and gets 36 px lower a second later:
        // all that is below it moves up.
        const files = pp.querySelector('collapsible-section[data-pane="attachments"], [data-pane="attachments"] > collapsible-section');
        if (files.open) { folded = files; files.open = false; }
        // The sections above are still being drawn for a moment, and grow.
        let last = NaN, still = 0;
        await until(() => { kind("references").scrollIntoView({ block: "center" }); const y = pp.scrollTop + head().top; still = Math.abs(y - last) < 0.5 ? still + 1 : 0; last = y; return still >= 12; }, "the pane is drawn");
        const was = head().top;
        press(all("references"));
        await until(() => rows("references").length === 25, "open");
        assert.approximately(head().top, was, 1, "no jump");
        const top = () => pp.getBoundingClientRect().top;
        const under = () => { const h = coll(CONN).querySelector(".head").getBoundingClientRect(); return Zotero.Prefs.get("weavero.itemPaneStickyHeaders") === false ? top() : Math.max(top(), h.bottom); };
        rows("references")[20].scrollIntoView({ block: "center" });
        await wvT.sleep(300);   // fixed-wait: the sticky place is the layout's; the scroll's own listeners run meanwhile.
        assert.approximately(head().top, under(), 2, "under the section's title");
        const at = win.document.elementFromPoint(head().left + 40, head().top + head().height / 2);
        assert.isTrue(kind("references").querySelector(".wv-conn-line").contains(at), "over the rows, not under them");
        // A filter while it is stuck: the line stays where it is, the list from its first row.
        press(tile("references", "web"), { altKey: true });
        await see(() => rows("references").length === 2 && /Tamsin.*Brisketh/.test(said("references").join(" ")), "the library's two", () => said("references").join(" / "));
        assert.isAtLeast(head().top, under() - 2, "in view after a filter");
        assert.isBelow(head().top, pp.getBoundingClientRect().bottom, "in view after a filter");
        press(tile("references", "web"), { altKey: true });
        await until(() => rows("references").length === 25, "all again");
        // The search, opened in the middle of the list: under the line, and it stays there while the rows pass and while it finds.
        rows("references")[20].scrollIntoView({ block: "center" });
        kind("references").querySelector(".wv-conn-line > .wv-lf-toggle").dispatchEvent(new win.Event("command", { bubbles: true }));
        const field = () => kind("references").querySelector(".wv-lf-bar .wv-lf-input");
        await until(() => field() && field().getBoundingClientRect().height, "the search");
        rows("references")[12].scrollIntoView({ block: "center" });
        const bar = () => field().closest(".wv-lf-bar").getBoundingClientRect();
        await see(() => Math.abs(head().top - under()) < 2 && Math.abs(bar().top - head().bottom) < 2, "the search under the line", () => [under(), head().top, head().bottom, bar().top].join(" "));
        const f = field().getBoundingClientRect();
        assert.isTrue(field().closest(".wv-lf-bar").contains(win.document.elementFromPoint(f.left + 20, f.top + f.height / 2)), "over the rows");
        field().value = "Tamsin";
        field().dispatchEvent(new win.Event("input", { bubbles: true }));
        await until(() => rows("references").length === 1, "found");
        await see(() => head().top >= under() - 2 && Math.abs(bar().top - head().bottom) < 4 && rows("references")[0].getBoundingClientRect().top >= bar().bottom - 1, "all in view after a search", () => [under(), head().top, head().bottom, bar().top, bar().bottom, rows("references")[0].getBoundingClientRect().top].join(" "));
        kind("references").querySelector(".wv-conn-line > .wv-lf-toggle").dispatchEvent(new win.Event("command", { bubbles: true }));
        await until(() => rows("references").length === 25 && !field(), "the search closed");
        rows("references")[20].scrollIntoView({ block: "center" });
        press(all("references"));
        await until(() => rows("references").length === 3, "three");
        assert.isAtLeast(head().top, under() - 2, "in view after Show Less");
        assert.isBelow(head().top, pp.getBoundingClientRect().bottom, "in view after Show Less");
        await zp.selectItem(P.id);
        await ready();
    });

    it("the order of a list is said in its line and changed there: one for the few rows and the whole list, one for each list", async function () {
        const box = (k) => kind(k).querySelector(".wv-conn-line > .wv-lf-sortbox"), drop = (k) => box(k).querySelector(".wv-lf-sortdrop"), menu = () => win.document.getElementById("wv-lf-sort-menu");
        const word = (k) => text(box(k).querySelector(".wv-lf-sortlab")), tip = (k) => drop(k).getAttribute("title"), nums = () => said("references").map((x) => x.split(" ")[0]).join(" ");
        const pref = (k) => Zotero.Prefs.get("weavero.listSort." + k), was = ["connReferences", "connCiting", "references"].map((k) => [k, pref(k)]);
        const pick = async (k, f) => {
            press(drop(k));
            const m = await until(() => menu() && menu().state === "open" && menu(), "the menu");
            const got = Array.from(m.children).filter((x) => x.dataset.wvLfField).map((x) => x.dataset.wvLfField + (x.getAttribute("checked") ? "*" : "") + (x.getAttribute("acceltext") ? "(default)" : ""));
            m.querySelector('[data-wv-lf-field="' + f + '"]').doCommand();
            m.hidePopup();
            await until(() => !menu(), "closed");
            return got.join(" ");
        };
        await zp.selectItem(P.id);
        await ready();
        try {
            // MJT 2026-12-31 00:08, "I would expect the order in the paper to be the default": the references'; the citing papers keep theirs.
            assert.deepEqual([pref("connReferences"), pref("connCiting"), word("references"), word("citing")], ["paper", "mine", "Paper", "Yours first"]);
            assert.deepEqual([tip("references"), tip("citing")], ["Sort order\nOrder in the paper", "Sort order\nIn your libraries first, then newest first"]);
            assert.strictEqual(who("references"), "Tamsin Brisketh Corvane");
            assert.isTrue(box("references").nextElementSibling.classList.contains("wv-refs-chips"), "before the tiles");
            assert.isNull(kind("links").querySelector(".wv-lf-sortbox"), "none for links");
            assert.match(fold("links").title, /^In this order: those in its notes/);
            assert.match(fold("backlinks").title, /^In this order: those to the item itself/);
            // The three lit, their numbers are there to read.
            Zotero.Prefs.set(PREF + ".shown", "references"); wv._wvConnSecRefresh();
            await see(() => nums() === "[1] [2] [3] [4] [5]", "lit: as printed", nums);
            assert.match(await pick("references", "mine"), /^mine paper\*\(default\) year /, "the full list's menu, the default marked");
            await see(() => nums() === "[1] [2] [4] [3] [5]", "yours first, each part newest first", nums);
            assert.deepEqual([word("references"), pref("connReferences"), pref("connCiting"), pref("references")], ["Yours first", "mine", "mine", was[2][1]], "this list's, not the other's, nor the section's of the four");
            assert.isTrue(box("references").querySelector(".wv-lf-sortdir").hidden, "no direction");
            Zotero.Prefs.set(PREF + ".shown", ""); wv._wvConnSecRefresh();
            await see(() => who("references") === "Tamsin Brisketh Dunmorel" && kind("citing"), "the first three of the order chosen", () => who("references"));
            assert.strictEqual(word("citing"), "Yours first", "the other list as it was");
            await pick("references", "year");
            await see(() => who("references") === "Dunmorel Corvane Tamsin" && word("references") === "Year", "newest first", () => who("references"));
            assert.strictEqual(tip("references"), "Sort order\nYear\nNewest first");
            press(all("references"));
            await see(() => isWhole("references") && nums() === "[4] [3] [1] [2] [5]", "the whole list in that order", nums);
            press(box("references").querySelector(".wv-lf-sortdir"));
            await see(() => nums() === "[5] [2] [1] [3] [4]", "oldest first", nums);
            press(all("references"));
            await see(() => !isWhole("references") && who("references") === "Eskerby Brisketh Tamsin", "and the three", () => who("references"));
            // By the keyboard, the focus stays on it.
            const dir = box("references").querySelector(".wv-lf-sortdir");
            dir.focus();
            dir.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            await see(() => who("references") === "Dunmorel Corvane Tamsin", "turned", () => who("references"));
            assert.strictEqual(win.document.activeElement, box("references").querySelector(".wv-lf-sortdir"), "the focus: " + focused());
            // By a count, each line ends with it (list-count.ts): the few rows' and the whole list's.
            const ends = () => rows("references").map((r) => { const n = r.querySelector(":scope > .wv-lf-n"); return n ? n.textContent : "none"; }).join(" ");
            assert.strictEqual(ends(), "none none none", "by year: no number");
            await pick("references", "cited");
            await see(() => word("references") === "By yours" && /^\d+ \d+ –$/.test(ends()), "the two of yours have a count", ends);
            press(all("references"));
            await see(() => isWhole("references") && /^\d+ \d+ – – –$/.test(ends()), "those in no library a dash, last", ends);
            assert.strictEqual(nums(), "[1] [2] [4] [3] [5]", "newest first among those with the same number, and among those without");
            press(all("references"));
            await see(() => !isWhole("references") && /^\d+ \d+ –$/.test(ends()), "the few again", ends);
            await pick("references", "year");
            await see(() => word("references") === "Year" && ends() === "none none none", "no number again", ends);
            assert.match(await pick("citing", "title"), /^mine\*\(default\) year /, "the citing papers' default");
            const titles = await see(() => word("citing") === "Title" && rows("citing").length === 3, "the citing papers by title", () => word("citing"));
            assert.isOk(titles);
            assert.strictEqual(word("references"), "Year");
            const cited = who("citing");
            press(all("citing"));
            await see(() => isWhole("citing") && rows("citing").length === 5, "all five", () => who("citing"));
            assert.strictEqual(who("citing").split(" ").slice(0, 3).join(" "), cited, "the three are its first");
            press(all("citing"));
            await until(() => !isWhole("citing"), "three");
        }
        finally {
            if (menu()) menu().hidePopup();
            for (const [k, v] of was) wv._wvLfSetSort(k, v);
            Zotero.Prefs.set(PREF + ".shown", "");
            for (const k of ["references", "citing"]) wv._wvConnSecWhole(k, false);
        }
        await see(() => who("references") === "Tamsin Brisketh Corvane", "as before", () => who("references"));
    });

    it("the order's word gives way before the count and the tiles: an icon, then without its arrow; its tooltip says all", async function () {
        const cn = sec(CONN).querySelector(".wv-conn"), got = [], head = () => kind("references").querySelector(".wv-conn-line"), box = () => head().querySelector(".wv-lf-sortbox");
        await zp.selectItem(P.id);
        await ready();
        try {
            Zotero.Prefs.set(PREF + ".shown", "references"); wv._wvLfSetSort("connReferences", "year:desc"); wv._wvConnSecRefresh();
            await until(() => box() && text(box().querySelector(".wv-lf-sortlab")) === "Year", "by year");
            for (const w of [365, 297, 235, 200, 175]) {
                cn.style.width = w + "px";
                await see(() => { const c = head().querySelector(".wv-conn-count"); return Math.abs(cn.clientWidth - w) < 1 && (c.scrollWidth <= c.clientWidth || box().getAttribute("data-wv-short") === "arrow"); }, w + ": fitted", () => String(box() && box().getAttribute("data-wv-short")));
                const r = head().getBoundingClientRect(), wide = (c) => { const el = head().querySelector(c); return el && el.getBoundingClientRect().width ? el.getBoundingClientRect() : null; };
                const t = wide(".wv-refs-chips"), n = head().querySelector(".wv-conn-count"), s = box().getAttribute("data-wv-short") || "whole";
                assert.isTrue(!!t && t.right <= r.right + 0.5 && box().getBoundingClientRect().right <= t.left, w + ": the tiles in the line, after the order");
                assert.isAtLeast(n.clientWidth, 14, w + ": the count is there");
                assert.isTrue(!!wide(".wv-lf-sortdrop"), w + ": the control stays");
                assert.strictEqual(!!wide(".wv-lf-sortic"), s !== "whole", w + ": an icon for the word");
                assert.strictEqual(!!wide(".wv-lf-sortdir"), s !== "arrow", w + ": its arrow");
                if (n.scrollWidth > n.clientWidth) assert.strictEqual(s, "arrow", w + ": all of it gave way before the title");
                assert.strictEqual(box().querySelector(".wv-lf-sortdrop").title, "Sort order\nYear\nNewest first");
                got.push(w + " " + s);
            }
            assert.match(got[0], /whole$/);
            assert.match(got[got.length - 1], /arrow$/);
        }
        finally { cn.style.width = ""; wv._wvLfSetSort("connReferences", "paper"); Zotero.Prefs.set(PREF + ".shown", ""); wv._wvConnSecRefresh(); }
        this.test.title += " (" + got.join(", ") + ")";
    });

    // MJT 2026-12-30: "It is still way too slow". Each line, the buttons and the chart were measured one after the other, and each time
    // the whole window was laid out: 7 to 12 times in a switch of tab, 20 to 50 ms each beside an open PDF.
    it("drawn in one go: its lines, buttons and chart are measured together, and each is fitted as it was alone", async function () {
        const cn = sec(CONN).querySelector(".wv-conn"), body = cn.parentNode, E = win.Element.prototype, got = [];
        await zp.selectItem(P.id);
        await ready();
        /** How often `go` reads a size in the section after a write to it: each has the window laid out there and then. */
        const laid = (go) => {
            const mo = new win.MutationObserver(() => {}), was = [], at = [];
            const read = () => { if (mo.takeRecords().length) at.push(String(new Error().stack).split("\n").slice(2, 6).map((l) => l.replace(/@.*\/|@/, " ")).join(" < ")); };
            mo.observe(body, { childList: true, subtree: true, attributes: true, characterData: true });
            for (const k of ["clientWidth", "clientHeight", "scrollWidth", "scrollHeight"]) { const d = Object.getOwnPropertyDescriptor(E, k); was.push([k, d]); Object.defineProperty(E, k, { ...d, get() { read(); return d.get.call(this); } }); }
            for (const k of ["getBoundingClientRect", "getClientRects"]) { const d = Object.getOwnPropertyDescriptor(E, k); was.push([k, d]); Object.defineProperty(E, k, { ...d, value(...a) { read(); return d.value.apply(this, a); } }); }
            try { go(); } finally { for (const [k, d] of was) Object.defineProperty(E, k, d); mo.disconnect(); }
            return at;
        };
        const shape = () => [cn.querySelector(".wv-conn-show"), ...cn.querySelectorAll(".wv-conn-line .wv-lf-sortbox")].map((e) => (e.matches(".wv-conn-show") ? (e.hasAttribute("data-tight") ? "tight" : e.hasAttribute("data-under") ? "under" : "beside") : e.getAttribute("data-wv-short") || "whole")).join(" ");
        try {
            for (const [w, most] of [[365, 2], [235, 3], [175, 3]]) {
                cn.style.width = w + "px";
                await until(() => Math.abs(cn.clientWidth - w) < 1, w + " px");
                await wvT.sleep(400);   // fixed-wait: the watch on its size, and the drawing it may ask for.
                const was = shape();
                cn.replaceChildren();
                const at = laid(() => wv._wvConnSecBuild(body, P));
                got.push(w + ": " + at.length);
                assert.isAtLeast(cn.querySelectorAll(".wv-conn-line").length, 4, w + ": drawn");
                assert.strictEqual(shape(), was, w + ": fitted at once, as the watch on its size left it");
                assert.isAtMost(at.length, most, w + " px, measured at:\n" + at.join("\n"));
                await wvT.sleep(300);   // fixed-wait: what the watch on its size does then.
                assert.strictEqual(shape(), was, w + ": and it stays");
            }
            // A tab's new pane: its width is the one known in the window, not read before the lines are there.
            cn.style.width = "";
            await wvT.sleep(400);   // fixed-wait: the watch on its size.
            const was = shape();
            wv._wvConnSecInit({ body, doc: win.document, setSectionButtonStatus: () => {} });
            const at = laid(() => { cn.replaceChildren(); wv._wvConnSecBuild(body, P); });
            got.push("new: " + at.length);
            assert.strictEqual(shape(), was, "new: fitted at once");
            assert.isAtMost(at.length, 2, "new, measured at:\n" + at.join("\n"));
            // Another width than the one known, a window made narrower meanwhile: as drawn from scratch there, by the next frame.
            const loop = (e) => { if (/ResizeObserver/.test(String(e.message))) loops.push(e.message); }, loops = [];
            for (const [known, w, times] of [[365, 175, 2], [175, 365, 2], [365, 365, 1], [365, 300, 1]]) {
                const as = {};
                for (const x of [w, known]) { cn.style.width = x + "px"; await until(() => Math.abs(cn.clientWidth - x) < 1, x + " px"); await wvT.sleep(400); as[x] = shape(); }   // fixed-wait: the watch on its size.
                let drawings = 0;
                win.addEventListener("error", loop);
                wv._wvConnSecBuild = function (...a) { drawings++; return Object.getPrototypeOf(wv)._wvConnSecBuild.apply(this, a); };
                try {
                    wv._wvConnSecInit({ body, doc: win.document, setSectionButtonStatus: () => {} });
                    cn.replaceChildren();
                    cn.style.width = w + "px";
                    wv._wvConnSecBuild(body, P);
                    await new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));
                    const first = shape();
                    await wvT.sleep(500);   // fixed-wait: a drawing more, when it asks for one.
                    assert.deepEqual([first, shape()], [as[w], as[w]], known + " known, " + w + " there");
                    assert.strictEqual(drawings, times, known + " known, " + w + " there: drawn");
                    assert.deepEqual(loops, [], known + " known, " + w + " there: said by the window");
                    got.push(known + ">" + w + ": " + drawings);
                }
                finally { delete wv._wvConnSecBuild; win.removeEventListener("error", loop); }
            }
        }
        finally { cn.style.width = ""; await design("four"); await design("one"); }
        await ready();
        this.test.title += " (" + got.join(", ") + ")";
    });

    // MJT 2026-12-30: "It is still way too slow". The first look at a reference reads its text, 5 to 10 ms each beside an open PDF, and
    // the Overview's count looked at the time after 16 of them: 84 to 138 ms within the drawing at each switch to a paper's tab.
    it("the Overview reads no paper within the drawing, then a few in each turn of Zotero's; read once, it is counted within the drawing", async function () {
        const cn = sec(CONN).querySelector(".wv-conn"), body = cn.parentNode, proto = Object.getPrototypeOf(wv), N = 40, MS = 6, turns = [];
        await zp.selectItem(P.id);
        await ready();
        const web = proto._wvConnData.call(wv, P, { win, body }).references.rows.find((r) => !r.ids.length), box = () => cn.querySelector(".wv-conn-over");
        assert.isOk(web, "a reference in no library");
        let n = 0;
        const read = () => {
            // The count's own reads: a line drawn has a few of its own.
            if (!String(new Error().stack).includes("wvCoSteps")) return;
            if (!n++) Promise.resolve().then(() => { turns.push(n); n = 0; });
            for (const t = Date.now(); Date.now() - t < MS;);
        };
        let slow = Array.from({ length: N }, (_, i) => Object.create(web, { key: { value: "slow" + i }, year: { get() { read(); return 1980 + i % 9; } } }));
        wv._wvConnData = function (...a) { const d = proto._wvConnData.apply(this, a); return a[0] === P && d.references ? { ...d, references: { ...d.references, rows: slow, count: N } } : d; };
        const bars = () => box() && box().querySelectorAll('.wv-pp-wkslot[data-wv-pp-year^="198"] .wv-pp-wbar').length;
        try {
            wv._wvConnSecBuild(body, P);
            assert.strictEqual(n, 0, "none read within the drawing");
            await see(() => bars(), "counted, and drawn", () => text(box()));
            assert.strictEqual(turns.reduce((x, y) => x + y, 0), N, "each read once: " + turns);
            assert.isAtMost(Math.max(...turns), 3, "of " + MS + " ms each, in one turn: " + turns);
            // As a tile pressed: all are read, nothing is empty meanwhile.
            cn.replaceChildren();
            slow = slow.slice();   // another list of the same papers
            wv._wvConnSecBuild(body, P);
            assert.isAbove(bars(), 0, "its bars at once");
            this.test.title += " (" + turns.length + " turns, " + Math.max(...turns) + " at most)";
        }
        finally { delete wv._wvConnData; wv._wvConnSecRefresh(); }
        await see(() => bars() === 0 && count("references") === "5 References", "as it was", () => bars() + " | " + count("references"));
        await ready();
    });

    // MJT 2026-12-30: "It is still way too slow". The end of the count drew every line again, 96 to 121 ms beside an open PDF 1.4 s after it.
    it("the end of the Overview's count, and a press on its line, draw its box alone: the buttons, the lines and their rows stay; the keyboard too", async function () {
        const cn = sec(CONN).querySelector(".wv-conn"), body = cn.parentNode, proto = Object.getPrototypeOf(wv), box = () => cn.querySelector(".wv-conn-over"), q = (x) => box() && box().querySelector(x);
        await zp.selectItem(P.id);
        await ready();
        const web = proto._wvConnData.call(wv, P, { win, body }).references.rows.find((r) => !r.ids.length);
        const own = Array.from({ length: 20 }, (_, i) => Object.create(web, { key: { value: "own" + i }, year: { get() { return 1980 + i % 9; } } }));
        wv._wvConnData = function (...a) { const d = proto._wvConnData.apply(this, a); return a[0] === P && d.references ? { ...d, references: { ...d.references, rows: own, count: own.length } } : d; };
        const bars = () => box() && box().querySelectorAll('.wv-pp-wkslot[data-wv-pp-year^="198"] .wv-pp-wbar').length;
        /** What is in the section, but for the Overview; and that its box is another one than `was`. */
        const others = () => [...Array.from(cn.children).filter((el) => el !== box()), ...cn.querySelectorAll(".wv-refs-sec-row, .wv-bl-row")];
        const kept = (was, over, what) => {
            const now = others();
            assert.lengthOf(now, was.length, what);
            now.forEach((el, i) => assert.isTrue(el === was[i], what + ": the same " + was[i].className + " " + (was[i].dataset.kind || "")));
            assert.isTrue(box() !== over && box().nextElementSibling === kind("references"), what + ": its box is drawn, in its place");
            assert.isTrue(win.document.activeElement === q(".wv-conn-count"), what + ": the keyboard, not " + focused());
        };
        try {
            wv._wvConnSecBuild(body, P);
            let was = others(), over = box();
            assert.isAtLeast(was.length, 10, "fixture: the buttons, four lines and their rows");
            assert.strictEqual(bars(), 0, "fixture: not counted yet");
            q(".wv-conn-count").focus();
            await see(() => bars(), "counted, and drawn", () => text(box()));
            kept(was, over, "counted");
            for (const open of ["false", "true"]) {
                was = others(); over = box();
                press(q(".wv-conn-count"));
                await see(() => q(".wv-conn-count").getAttribute("aria-expanded") === open, "aria-expanded " + open, () => q(".wv-conn-count").getAttribute("aria-expanded"));
                kept(was, over, open === "true" ? "unfolded" : "folded");
            }
        }
        finally { delete wv._wvConnData; wv._wvConnSecRefresh(); }
        await see(() => bars() === 0 && count("references") === "5 References", "as it was", () => bars() + " | " + count("references"));
        await ready();
    });

    it("the Overview's box drawn alone: what waits for the citing papers to be in view waits for its new line, and is let go when nothing is to be asked", async function () {
        const cn = sec(CONN).querySelector(".wv-conn"), body = cn.parentNode, proto = Object.getPrototypeOf(wv), IO = win.IntersectionObserver, eyes = [], box = () => sec(CONN).querySelector(".wv-conn-over");
        await zp.selectItem(P.id);
        await ready();
        const web = proto._wvConnData.call(wv, P, { win, body }).references.rows.find((r) => !r.ids.length);
        let own = [];
        const fill = (from) => { own = Array.from({ length: 20 }, (_, i) => Object.create(web, { key: { value: "eye" + from + "-" + i }, year: { get() { return from + i % 9; } } })); };
        const bars = (dec) => box() && box().querySelectorAll('.wv-pp-wkslot[data-wv-pp-year^="' + dec + '"] .wv-pp-wbar').length;
        /** The lines waited for: the section's own watch has a root, and is not one of them. */
        const waits = () => eyes.filter((e) => e.on).map((e) => e.on);
        win.IntersectionObserver = class { constructor(go, o) { this.go = go; this.on = null; if (!o || !o.root) eyes.push(this); } observe(el) { this.on = el; } unobserve() { this.on = null; } disconnect() { this.on = null; } takeRecords() { return []; } };
        try {
            // P was looked at: another paper is waited for.
            wv._wvConnSecBuild(body, P);
            for (const e of eyes.filter((x) => x.on)) e.go([{ isIntersecting: true }]);
            wv._wvConnData = function (...a) { const d = proto._wvConnData.apply(this, a); return a[0] === LONG && d.references ? { ...d, references: { ...d.references, rows: own, count: own.length } } : d; };
            Zotero.Prefs.set(PREF + ".shown", "overview");
            await zp.selectItem(LONG.id);
            fill(1980);
            wv._wvConnSecBuild(body, LONG);
            const over = box();
            assert.deepEqual(waits().map((el) => el === over.querySelector(".wv-conn-line")), [true], "fixture: the Overview alone, its line waited for");
            await see(() => bars("198"), "counted, and drawn", () => text(box()));
            assert.isTrue(box() !== over, "fixture: its box is another one");
            assert.deepEqual(waits().map((el) => el === box().querySelector(".wv-conn-line")), [true], "its new line, and only it");
            wv._wvConnSecAsks = () => false;
            fill(1960);
            wv._wvConnSecBuild(body, LONG);
            await see(() => bars("196"), "counted again", () => text(box()));
            assert.lengthOf(waits(), 0, "let go");
        }
        finally {
            win.IntersectionObserver = IO;
            delete wv._wvConnSecAsks; delete wv._wvConnData;
            Zotero.Prefs.set(PREF + ".shown", "");
            await zp.selectItem(P.id);
        }
        await ready();
    });

    it("drawn in the same frame as the pane gets another width, or right before another text size: it ends as if drawn there; the line of what is chosen too", async function () {
        const cn = sec(CONN).querySelector(".wv-conn"), body = cn.parentNode, SIZE = "fontSize", size = Zotero.Prefs.get(SIZE), at = {};
        await zp.selectItem(P.id);
        await ready();
        const shape = () => [cn.querySelector(".wv-conn-show"), ...cn.querySelectorAll(".wv-conn-line .wv-lf-sortbox")].map((e) => (e.matches(".wv-conn-show") ? (e.hasAttribute("data-tight") ? "tight" : e.hasAttribute("data-under") ? "under" : "beside") : e.getAttribute("data-wv-short") || "whole")).join(" ")
            + " | " + Array.from(cn.querySelectorAll(":scope > .wv-chosen > *")).map((e) => (e.hidden ? "(" + e.className + ")" : e.className + " " + e.style.flexShrink + (e.matches(".wv-chosen-more") ? text(e) : ""))).join(", ");
        const wide = (w) => { cn.style.width = w + "px"; }, draw = () => { cn.replaceChildren(); wv._wvConnSecBuild(body, P); };
        const rest = () => wvT.sleep(600);   // fixed-wait: the watch on its size, and the drawing it may ask for.
        try {
            wv._wvConnSecTiles(win, "references", { inc: ["pdf"], exc: [] });
            await until(() => cn.querySelector(":scope > .wv-chosen"), "the line of what is chosen");
            for (const w of [365, 175]) { wide(w); await rest(); draw(); at[w + " drawn"] = shape(); await rest(); at[w] = shape(); assert.strictEqual(at[w + " drawn"], at[w], w + " px: fitted by the drawing itself"); }
            assert.notStrictEqual(at[175], at[365], "fixture: the two widths differ");
            wide(365); await rest();
            wide(175); draw(); await rest();
            assert.strictEqual(shape(), at[175], "narrower in the same frame");
            wide(365); draw(); await rest();
            assert.strictEqual(shape(), at[365], "wider in the same frame");
            // A width at which a larger text takes another shape: which one it is depends on the font.
            const back = () => { if (size === undefined) Zotero.Prefs.clear(SIZE); else Zotero.Prefs.set(SIZE, size); };
            let plain = "", large = "";
            for (const w of [330, 297, 260, 235, 200]) {
                wide(w); await rest(); plain = shape();
                Zotero.Prefs.set(SIZE, "2.0"); await rest(); large = shape();
                back(); await rest();
                assert.strictEqual(shape(), plain, w + " px: the text size back");
                if (large !== plain) break;
            }
            assert.notStrictEqual(large, plain, "fixture: a width where the two text sizes differ");
            draw(); Zotero.Prefs.set(SIZE, "2.0"); await rest();
            assert.strictEqual(shape(), large, "a larger text right after a drawing");
        }
        finally {
            if (size === undefined) Zotero.Prefs.clear(SIZE); else Zotero.Prefs.set(SIZE, size);
            cn.style.width = ""; wv._wvConnSecTiles(win, "references", { inc: [], exc: [] });
        }
        await ready();
    });

    it("what comes by itself is gathered: one drawing for several; while scrolled away all of it is waited for, then one drawing; in a pane that is not shown none until it is, its counts right then; a press draws at once", async function () {
        const s = sec(CONN), body = s.querySelector(".wv-conn").parentNode, pane = s.closest("item-details"), scroller = s.closest(".zotero-view-item");
        const news = () => wv._wvRefsSecRefreshFor({ itemID: att.id, libItemID: P.id }), builds = (go, ms) => watched(["_wvConnSecBuild"], async () => { await go(); await wvT.sleep(ms); }).then((l) => l.length);   // fixed-wait: long enough for a drawing, to count them.
        const rest = () => wvT.sleep(1500);   // fixed-wait: nothing left to come.
        await zp.selectItem(P.id);
        await ready();
        const links = Number(count("backlinks").split(" ")[0]);
        let n = null;
        const extra = [], held = [];
        // The pass over the citing PDFs, on its own clock a minute or so after items are added, has every section look again, rightly:
        // it is kept for after the counts (it came while the pages were turned: Zotero 10.0.12 on another computer, 2026-12-31).
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        wv._wvCbPass = async (...a) => { held.push(a); };
        try {
            s.scrollIntoView({ block: "start" });
            await rest();
            // What comes within 150 ms of the first is gathered (connections-away.ts, NEWS_MS); what comes later is rightly drawn a second time. A few ms apart,
            // as when a tab opens, six may take longer than that on a slow computer (GitHub's Mac drew twice, 2027-01-01): counted against when they came. A red
            // says when, and who asked for each drawing.
            const told = async (go) => {
                const at = [], t0 = performance.now(), ms = () => Math.round(performance.now() - t0), spied = ["_wvConnSecNews", "_wvConnSecSoon", "_wvConnSecLines"], came = [];
                for (const m of spied) wv[m] = function (...a) {
                    at.push([ms(), m.slice(10), a[0] === body ? "here" : "another", String(new Error().stack).split("\n").slice(1, 7).map((l) => l.replace(/@.*\/(?=[^/]*$)/, "@")).join(" < ")].join(" "));
                    return Object.getPrototypeOf(wv)[m].apply(this, a);
                };
                try { const n = await builds(() => go(() => { came.push(performance.now() - t0); news(); }), 700); return { n, came, words: "; came at " + came.map(Math.round).join(", ") + " ms\nASKED\n" + at.join("\n") + "\nEND\n" }; }
                finally { for (const m of spied) delete wv[m]; }
            };
            const once6 = await told((one) => { for (let i = 0; i < 6; i++) one(); });
            assert.strictEqual(once6.n, 1, "six at once" + once6.words);
            const six = await told(async (one) => { for (let i = 0; i < 6; i++) { one(); await wvT.sleep(10); } });   // fixed-wait: a few ms apart.
            let most = 0, from = -Infinity;
            for (const t of six.came) if (t - from >= 150) { most++; from = t; }
            assert.isTrue(six.n >= 1 && six.n <= most, "six a few ms apart: " + six.n + " drawings, " + most + " at most" + six.words);
            assert.strictEqual(await builds(() => press(chip("references")), 100), 1, "a press");
            assert.strictEqual(await builds(() => press(chip("references")), 100), 1, "and back");
            await rest();
            // Far under what is seen.
            s.style.marginTop = "3000px"; scroller.scrollTop = 0;
            await rest();
            /** The references as if they were still being read, or one fewer of them; each time a note more that links here, so that there is something to draw. */
            const refs = (how) => {
                if (!how) { delete wv._wvConnData; return; }
                let kept = null;
                wv._wvConnData = function (...a) {
                    const d = Object.getPrototypeOf(wv)._wvConnData.apply(this, a), r = d.references;
                    if (!r) return d;
                    kept = kept || r.rows.slice(0, -1);
                    return { ...d, references: Object.create(r, how === "busy" ? { busy: { value: true } } : { rows: { value: kept }, count: { value: r.count - 1 } }) };
                };
            };
            const more = async () => { extra.push(await note("One more, away " + extra.length, "From " + link(P) + ".")); news(); }, said = () => count("backlinks") === backs(links + extra.length);
            // Drawn away in two idle moments when the Overview says something else too: the lines, then the Overview.
            const over = () => s.querySelector(".wv-conn-over"), once = async (go, ms, what, two = false) => { const n = await builds(go, ms); assert.strictEqual(n, two && over() ? 2 : 1, what); assert.isTrue(!over() || over().childElementCount > 0, what + ": the Overview too"); };
            const away = async () => { s.style.marginTop = "3000px"; scroller.scrollTop = 0; await rest(); };
            try {
                refs("busy");
                assert.strictEqual(await builds(more, 2500), 0, "scrolled away, the references still being read: not drawn");
                refs("");
                await once(async () => { news(); await wvT.sleep(200); news(); }, 2500, "the last of it is in: one drawing, still away");   // fixed-wait: the second after the first was gathered.
                assert.isTrue(said(), "with all that came: " + count("backlinks"));
                assert.strictEqual(await builds(news, 2500), 0, "news of nothing: not drawn");
                refs("fewer");
                await once(news, 3000, "another list of references, its papers counted: one drawing", true);
                refs("");
                await once(news, 3000, "and back", true);
                // Pages turned in the PDF beside it (the page read is given here: the library's pane has none).
                let page = 1;
                wv._wvConnSecPageOf = () => page;
                // Who asks for a drawing, from before the turning on: said when one came (red once, in a whole suite alone, 2026-12-31).
                const asked = [], from0 = Date.now(), spied = ["_wvConnSecNews", "_wvConnSecSoon", "_wvConnSecPaged", "_wvConnSecLines"];
                const unspy = () => { for (const m of spied) delete wv[m]; };
                const whoAsked = () => "\nASKED\n" + asked.join("\n") + "\nEND\n";
                try {
                    for (const m of spied) wv[m] = function (...a) {
                        const by = m === "_wvConnSecPaged" ? "" : String(new Error().stack).split("\n").slice(1, 9).map((l) => l.replace(/@.*\/(?=[^/]*$)/, "@")).join(" < ");
                        asked.push([Date.now() - from0, m.slice(10), !a[0] ? "" : a[0] === body ? "here" : "another", m === "_wvConnSecLines" ? a[2] || "whole" : "", by].join(" "));
                        return Object.getPrototypeOf(wv)[m].apply(this, a);
                    };
                    news(); await rest();
                    asked.push((Date.now() - from0) + " the turning begins");
                    refs("fewer");
                    const turn = async (n) => { for (let i = 0; i < n; i++) { page++; wv._wvConnSecPaged(); await wvT.sleep(400); } };   // fixed-wait: the pages of a PDF that is scrolled.
                    const drawn7 = await builds(() => turn(7), 0);
                    unspy();
                    assert.strictEqual(drawn7, 0, "pages turned one after the other: not drawn" + (drawn7 ? whoAsked() : ""));
                    await once(() => {}, 5000, "the PDF still: drawn", true);
                    refs(""); await turn(1);
                    // The list is whole again: its papers are counted within that drawing when it is quick (connections-overview.ts, wvCoOf),
                    // else just after it, and the Overview is drawn once more (Zotero 10, 2026-12-31: 65 ms after, once in five runs).
                    const near = await builds(() => s.scrollIntoView({ block: "start" }), 700);
                    assert.isTrue(near === 1 || (near === 2 && !!over()), "a page turned, come near before the PDF is still: drawn (" + near + ")");
                }
                finally { unspy(); delete wv._wvConnSecPageOf; refs(""); }
                await away();
                news(); await rest();
                // Scrolled away above, the pane at its end: what is under it moves as the lines do, no more, after each part.
                assert.isOk(over(), "fixture: an Overview");
                const foot = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div"), own1 = Object.getPrototypeOf(wv)._wvConnSecBuild, parts = [];
                foot.style.cssText = "flex: none; order: 9999; height: " + (scroller.clientHeight + 400) + "px;";
                s.style.marginTop = "";
                s.parentNode.append(foot);
                try {
                    scroller.scrollTop = 1e6;
                    await rest();
                    assert.isBelow(s.getBoundingClientRect().bottom, scroller.getBoundingClientRect().top - 200, "fixture: away, above");
                    const top = () => foot.getBoundingClientRect().top, from = top(), box = over();
                    wv._wvConnSecBuild = function (...a) { const r = own1.apply(this, a); parts.push({ by: Math.round(top() - from), same: over() === box, full: !!over() && over().childElementCount > 0 }); return r; };
                    refs("fewer"); news();
                    await wvT.sleep(3000);   // fixed-wait: long enough for both parts, to count them.
                    const end = parts.length ? parts[parts.length - 1].by : 0, said1 = JSON.stringify(parts);
                    assert.lengthOf(parts, 2, "two parts: " + said1);
                    assert.isTrue(parts[0].same && parts[0].full, "the Overview that was there stays for the first: " + said1);
                    assert.isFalse(parts[1].same, "and is another after the second: " + said1);
                    for (const p of parts) assert.isTrue(p.by >= Math.min(0, end) - 1 && p.by <= Math.max(0, end) + 1, "what is under it does not go and come back: " + said1);
                }
                finally { delete wv._wvConnSecBuild; refs(""); foot.remove(); }
                await away();
                news(); await rest();
                refs("busy");
                assert.strictEqual(await builds(more, 3000), 0, "one that never comes: waited for");
                await once(() => {}, 5000, "but not for ever");
                assert.isTrue(said(), "with what is there: " + count("backlinks"));
                // The work done ahead fails: drawn all the same.
                refs("");
                const own = Object.getPrototypeOf(wv)._wvConnSecLines, logged = Zotero.logError;
                let failed = 0;
                try {
                    wv._wvConnSecLines = function (b, it, how) { if (how === "ahead") { failed++; throw new Error("wv-test: ahead fails"); } return own.call(this, b, it, how); };
                    Zotero.logError = function (e, ...a) { if (!String(e).includes("wv-test: ahead fails")) logged.call(Zotero, e, ...a); };
                    await once(more, 3000, "the work ahead fails: drawn");
                    assert.isAbove(failed, 0, "fixture: it failed");
                }
                finally { delete wv._wvConnSecLines; Zotero.logError = logged; }
                assert.isTrue(said(), "with what came, after a failure: " + count("backlinks"));
                refs("busy");
                await more(); await wvT.sleep(400);   // fixed-wait: gathered, and waited for.
                assert.strictEqual(await builds(() => s.scrollIntoView({ block: "start" }), 700), 1, "come near before that: drawn");
                assert.isTrue(said(), "with what is there, near: " + count("backlinks"));
                await away();
                const view = wv._wvPaneLockView(pane), was = wv._wvPaneLockPref(view), lock = (ids) => { wv._wvPaneLockSetPref(view, ids); wv._wvPaneLockApplyAll(); };
                try {
                    await more(); await wvT.sleep(400);   // fixed-wait: gathered, and waited for.
                    assert.isAbove(await builds(() => lock([CONN]), 1500), 0, "locked in sight: drawn");
                    assert.isTrue(said(), "with what is there, locked: " + count("backlinks"));
                    let at = 1;
                    wv._wvConnSecPageOf = () => at;
                    refs(""); news(); await rest();
                    refs("fewer"); at++;
                    assert.isAbove(await builds(() => wv._wvConnSecPaged(), 700), 0, "locked, a page turned: drawn, the PDF still or not");
                }
                finally { delete wv._wvConnSecPageOf; lock(was); }
            }
            finally { refs(""); for (const x of extra.splice(0)) { made.splice(made.indexOf(x), 1); await wvT.erase(x); } }
            s.style.marginTop = "";
            s.scrollIntoView({ block: "start" });
            await rest();
            // As in a tab that is not shown.
            pane.style.display = "none";
            await rest();
            assert.strictEqual(await builds(async () => { n = await note("One more", "From " + link(P) + "."); news(); wv._wvConnSecRefresh(); }, 1500), 0, "not shown: not drawn");
            pane.style.display = "";
            await see(() => count("backlinks") === backs(links + 1), "shown again: with what came", () => count("backlinks"));
            // Behind a reader's tab: Zotero keeps the library's pane laid out, at its size.
            const ZT = win.Zotero_Tabs, lib = ZT.selectedID, mine = [], own = Object.getPrototypeOf(wv)._wvConnSecBuild;
            await Zotero.Reader.open(att.id);
            const tab = await until(() => ZT.selectedID !== lib && ZT._tabs.find((t) => t.id === ZT.selectedID && t.data && t.data.itemID === att.id) && ZT.selectedID, "the reader's tab");
            wv._wvConnSecBuild = function (b, ...a) { mine.push(b); return own.call(this, b, ...a); };
            try {
                if (win.ZoteroContextPane.collapsed) win.ZoteroContextPane.collapsed = false;
                const beside = await until(() => Array.from(win.document.querySelectorAll("#zotero-context-pane item-pane-custom-section")).find((x) => String(x.dataset.pane).endsWith("-" + CONN) && x.closest("item-details").tabID === tab && x.querySelector(".wv-conn-kind")), "the section beside the PDF");
                beside.scrollIntoView({ block: "start" });
                await rest(); await rest();
                const wide = body.clientWidth;
                mine.length = 0;
                await wvT.erase(made.splice(made.indexOf(n), 1)[0]); n = null;
                news(); wv._wvConnSecRefresh();
                await rest();
                assert.strictEqual(mine.filter((b) => b === body).length, 0, "behind a tab: not drawn (its width there: " + wide + ")");
                assert.isAbove(mine.filter((b) => b !== body).length, 0, "the reader's own pane is");
                ZT.select(lib);
                await see(() => count("backlinks") === backs(links), "the library again: right", () => count("backlinks"));
                this.test.title += " (behind a tab: " + wide + " px wide)";
            }
            finally { delete wv._wvConnSecBuild; ZT.select(lib); ZT.close(tab); }
        }
        finally {
            delete wv._wvCbPass;
            pane.style.display = ""; s.style.marginTop = "";
            if (n) { made.splice(made.indexOf(n), 1); await wvT.erase(n); }
            for (const a of held) await wv._wvCbPass(...a);
            this.test.title += " (passes kept for after: " + held.length + ")";
        }
        await see(() => count("backlinks").startsWith(links + " "), "as before", () => count("backlinks"));
        assert.isTrue(body.isConnected);
    });

    it("behind a reader's tab, then put beside it in a split view: what came meanwhile is drawn", async function () {
        const ZT = win.Zotero_Tabs, lib = ZT.selectedID;
        await zp.selectItem(P.id);
        await ready();
        const links = Number(count("backlinks").split(" ")[0]), apart = () => { for (const x of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, x.id); };
        let n = null, tab = null;
        try {
            await Zotero.Reader.open(att.id);
            tab = await until(() => ZT.selectedID !== lib && ZT._tabs.find((t) => t.id === ZT.selectedID && t.data && t.data.itemID === att.id) && ZT.selectedID, "the reader's tab");
            await wvT.sleep(1500);   // fixed-wait: nothing left to come.
            n = await note("One beside", "From " + link(P) + ".");
            await wvT.sleep(1500);   // fixed-wait: it would have been drawn by then.
            assert.strictEqual(count("backlinks"), backs(links), "behind the tab: not drawn");
            assert.isOk(wv._wvTabSplitCreate(win, lib, tab, { select: "right" }), "fixture: the split");
            await see(() => count("backlinks") === backs(links + 1), "beside the reader: drawn", () => count("backlinks"));
            assert.strictEqual(ZT.selectedID, tab, "the reader is still the one selected");
        }
        finally {
            apart();
            ZT.select(lib);
            if (tab) ZT.close(tab);
            if (n) { made.splice(made.indexOf(n), 1); await wvT.erase(n); }
        }
        await see(() => count("backlinks") === backs(links), "as before", () => count("backlinks"));
    });

    it("a paper first read in a tab, the tab closed, then chosen in the library: a reference drawn there for the first time has its words", async function () {
        const ZT = win.Zotero_Tabs, lib = ZT.selectedID;
        await zp.selectItem(T.id);
        await until(() => count("references") === "0 References", "another item in the library");
        // As when its tab is there from the start: nothing of its list is kept.
        wv._wvRefsRowCache.delete(att.id);
        let tab = null;
        try {
            await Zotero.Reader.open(att.id);
            tab = await until(() => ZT.selectedID !== lib && ZT._tabs.find((t) => t.id === ZT.selectedID && t.data && t.data.itemID === att.id) && ZT.selectedID, "the reader's tab");
            // Put back at the end of the file: set with the library in front, it lays the reader's pane out beside the library's.
            if (win.ZoteroContextPane.collapsed) win.ZoteroContextPane.collapsed = false;
            const beside = () => Array.from(win.document.querySelectorAll("#zotero-context-pane item-pane-custom-section")).find((x) => String(x.dataset.pane).endsWith("-" + CONN) && x.closest("item-details").tabID === tab && x.querySelector('.wv-conn-kind[data-kind="references"] .wv-refs-sec-row'));
            await until(() => { const s = Array.from(win.document.querySelectorAll("#zotero-context-pane item-pane-custom-section")).find((x) => String(x.dataset.pane).endsWith("-" + CONN) && x.closest("item-details").tabID === tab); if (s) s.scrollIntoView({ block: "start" }); return beside(); }, "its references beside the PDF", 40000);
            ZT.select(lib);
            ZT.close(tab);
            tab = null;
            await wvT.sleep(1000);   // fixed-wait: the closed tab's reader goes.
            await zp.selectItem(P.id);
            await ready();
            assert.strictEqual(who("references"), "Tamsin Brisketh Corvane", "fixture: the first three");
            wv._wvLfSetSort("connReferences", "year:desc"); wv._wvConnSecRefresh();
            await see(() => who("references") === "Dunmorel Corvane Tamsin", "newest first, each with its words", () => JSON.stringify(said("references")));
        }
        finally {
            if (tab) { ZT.select(lib); ZT.close(tab); }
            wv._wvLfSetSort("connReferences", "paper"); wv._wvConnSecRefresh();
        }
        await zp.selectItem(P.id);
        await see(() => who("references") === "Tamsin Brisketh Corvane", "as before", () => who("references"));
    });

    it("an order that takes time to work out: the rows shown stay until it is there, then change once; none seen in another order before it", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvLfCompute"), real = wv._wvLfCompute, seen = [];
        let held = [];
        const list = () => kind("references") && kind("references").querySelector(".wv-conn-rows");
        const now = () => { const r = rows("references"); return r.length ? (win.getComputedStyle(r[0]).visibility === "hidden" ? "none" : who("references")) : ""; };
        /** The short lists' orders wait for `go`, as a long list's read in slices do; one kept from a case before is forgotten, and with `never` the rows shown too. */
        const hold = (never) => { held = []; const at = sec(CONN).querySelector('.wv-conn-sorter[data-kind="references"]'); if (at) wv._wvLfSectionDestroy(at); if (at && never) at.remove(); wv._wvLfCompute = function (body, st, l, ...more) { if (!l.bare) return real.call(this, body, st, l, ...more); held.push([body, st, l, ...more]); return false; }; };
        const go = () => { const h = held; delete wv._wvLfCompute; if (own) wv._wvLfCompute = real; for (const a of h) real.apply(wv, a); wv._wvConnSecSorted(h[h.length - 1][0]); };
        await zp.selectItem(P.id);
        await ready();
        const eye = new win.MutationObserver(() => { const s = now(); if (s && seen[seen.length - 1] !== s) seen.push(s); });
        eye.observe(sec(CONN), { childList: true, subtree: true, attributes: true, attributeFilter: ["data-wait"] });
        try {
            const first = who("references");
            assert.strictEqual(first, "Tamsin Brisketh Corvane");
            hold();
            wv._wvLfSetSort("connReferences", "year:desc"); wv._wvConnSecRefresh();
            await see(() => held.length && text(kind("references").querySelector(".wv-lf-sortlab")) === "Year", "asked for", () => String(held.length));
            assert.strictEqual(now(), first, "the rows shown stay");
            go();
            await see(() => who("references") === "Dunmorel Corvane Tamsin", "newest first", () => who("references"));
            assert.deepEqual(seen.filter((s) => s !== first), ["Dunmorel Corvane Tamsin"], "changed once");
            // The paper shown for the first time in that order: its place is held, no row is seen before.
            await zp.selectItem(T.id);
            await until(() => count("references") === "0 References", "another item");
            seen.length = 0;
            hold(true);
            await zp.selectItem(P.id);
            await see(() => held.length && list() && list().hasAttribute("data-wait"), "its place held", () => held.length + " " + now());
            assert.lengthOf(rows("references"), 3);
            assert.strictEqual(now(), "none");
            go();
            await see(() => who("references") === "Dunmorel Corvane Tamsin" && now() !== "none", "newest first, seen", now);
            assert.deepEqual(seen.filter((s) => s !== "none"), ["Dunmorel Corvane Tamsin"], "one order seen");
        }
        finally {
            eye.disconnect();
            delete wv._wvLfCompute; if (own) wv._wvLfCompute = real;
            wv._wvLfSetSort("connReferences", "paper"); wv._wvConnSecRefresh();
        }
        await see(() => who("references") === "Tamsin Brisketh Corvane", "as before", () => who("references"));
    });

    it("“Show All” by the keyboard: the focus goes to the line's name, and back to “Show All”", async function () {
        const key = (el) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await until(() => { all("references").focus(); return win.document.activeElement === all("references"); }, "it can have the keyboard");
        key(all("references"));
        await until(() => isWhole("references"), "open");
        assert.isTrue(win.document.activeElement === fold("references"), "at the list's top, not on " + focused());
        all("references").focus();
        key(all("references"));
        await until(() => rows("references").length === 3, "three");
        assert.isTrue(win.document.activeElement === all("references"), "on Show All, not on " + focused());
    });

    // connless143 (MJT 2026-12-25 23:11, "I want to get another less button from here, so that I do not need to go to the bottom
    // of the list to shrink it back after pressing more").
    const lineOf = (k) => kind(k).querySelector(".wv-conn-line"), topOf = (k) => lineOf(k).getBoundingClientRect().top;
    const less = (k) => lineOf(k).querySelector(".wv-sh-less");
    const pane = () => sec(CONN).closest(".zotero-view-item");
    /** Where the line of an open list is pinned. */
    const edge = () => Math.max(pane().getBoundingClientRect().top, coll(CONN).querySelector(".head").getBoundingClientRect().bottom);
    /** LONG's references open, Zotero's Attachments folded (its preview changes height by itself); the pane drawn. */
    async function longOpen() {
        await zp.selectItem(LONG.id);
        const files = pane().querySelector('collapsible-section[data-pane="attachments"], [data-pane="attachments"] > collapsible-section');
        if (files.open) { folded = files; files.open = false; }
        await until(() => all("references"), "the long list");
        if (!isWhole("references")) press(all("references"));
        await until(() => rows("references").length === 25 && isWhole("references"), "open");
        let last = NaN, still = 0;
        await until(() => { const y = pane().scrollTop + kind("references").getBoundingClientRect().top; still = Math.abs(y - last) < 0.5 ? still + 1 : 0; last = y; return still >= 12; }, "the pane is drawn");
    }
    const short = (n = 3) => see(() => rows("references").length === n && text(all("references")) === "Show All 25", "the first rows", () => rows("references").length + " " + text(all("references")));

    it("“Show Less” in the line of an open list, after the sort and the tiles: from the middle and from the end, the line stays where it is", async function () {
        await zp.selectItem(LONG.id);
        await until(() => all("references"), "the long list");
        assert.isNull(less("references"), "a short list has none");
        await longOpen();
        const btn = less("references"), order = Array.from(lineOf("references").children).filter((el) => el.localName !== "popupset" && !el.hidden).map((el) => ["wv-refs-chips", "wv-sh-less", "wv-lf-sortbox", "wv-lf-toggle", "twisty"].find((c) => el.classList.contains(c)) || el.className);
        assert.strictEqual(text(btn), text(all("references")), "the same words");
        assert.deepEqual(order.slice(-5), ["wv-lf-sortbox", "wv-refs-chips", "wv-sh-less", "wv-lf-toggle", "twisty"], "after the tiles, in the keyboard's order too");
        const cs = win.getComputedStyle(btn), end = win.getComputedStyle(all("references"));
        for (const p of ["color", "fontSize", "fontWeight", "textDecorationLine"]) assert.strictEqual(cs[p], end[p], "the same look: " + p);
        // From the middle of the list, its line pinned.
        rows("references")[14].scrollIntoView({ block: "center" });
        await see(() => Math.abs(topOf("references") - edge()) < 2, "pinned", () => topOf("references") + " " + edge());
        let was = topOf("references");
        const b = less("references").getBoundingClientRect();
        assert.isTrue(less("references").contains(win.document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)), "over the rows, to be pressed");
        press(less("references"));
        await short();
        assert.approximately(topOf("references"), was, 1, "no jump, from the middle");
        assert.isNull(less("references"), "gone with the list");
        // The line in the middle of the pane, not pinned.
        press(all("references"));
        await until(() => isWhole("references"), "open again");
        kind("references").scrollIntoView({ block: "start" });
        pane().scrollTop -= 60;
        was = topOf("references");
        assert.isAbove(was, edge() + 20, "not pinned");
        press(less("references"));
        await short();
        assert.approximately(topOf("references"), was, 1, "no jump, not pinned");
        // The button at the list's end, the pane scrolled to its end.
        press(all("references"));
        await until(() => isWhole("references"), "open again");
        pane().scrollTop = pane().scrollHeight;
        await see(() => Math.abs(topOf("references") - edge()) < 2, "pinned at the end", () => topOf("references") + " " + edge());
        was = topOf("references");
        press(all("references"));
        await short();
        assert.approximately(topOf("references"), was, 1, "no jump, from the end");
    });

    it("“Show Less” in the line by the keyboard; and a row that takes the keyboard is never behind the line", async function () {
        const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        await longOpen();
        const list = rows("references");
        list[22].setAttribute("tabindex", "0");
        list[22].focus();
        for (let i = 21; i >= 6; i--) {
            key(win.document.activeElement, "ArrowUp");
            assert.isTrue(win.document.activeElement === list[i], "row " + i + ", not " + focused());
            assert.isAtLeast(list[i].getBoundingClientRect().top, lineOf("references").getBoundingClientRect().bottom - 1, "row " + i + " is under the line, not behind it");
        }
        const was = topOf("references");
        less("references").focus({ preventScroll: true });
        key(less("references"), "ArrowLeft");
        assert.isTrue(isWhole("references") && coll(CONN).open, "an arrow folds nothing");
        key(less("references"), "Enter");
        await short();
        assert.isTrue(win.document.activeElement === all("references"), "on Show All, not on " + focused());
        assert.approximately(topOf("references"), was, 1, "no jump");
        const r = all("references").getBoundingClientRect(), v = pane().getBoundingClientRect();
        assert.isTrue(r.top >= edge() && r.bottom <= v.bottom, "in view");
    });

    // MJT 2026-12-27: "It is good to keep the default view compact, if more sections come below, but when going deeper in the data,
    // using more space seems better."
    it("one button lit alone: its whole list at once, with its sort and tiles, no “Show All” and no “Show Less”; kept while it is scrolled and drawn again; for the next paper too; two lit or none: as before", async function () {
        const R = "references", now = () => [lines(), text(all(R)), String(less(R))].join(" | "), whole = () => lines() === "references25" && !all(R) && !less(R);
        await zp.selectItem(LONG.id);
        const files = pane().querySelector('collapsible-section[data-pane="attachments"], [data-pane="attachments"] > collapsible-section');
        if (files.open) { folded = files; files.open = false; }
        // Zotero folds it little by little, and all under it moves up meanwhile.
        let tall = -1;
        await until(() => { const h = files.getBoundingClientRect().height, same = h === tall && h < 60; tall = h; return same; }, "Attachments folded");
        await short();
        try {
            press(chip(R));
            await see(whole, "all of them", now);
            assert.isTrue(kind(R).hasAttribute("data-whole"));
            assert.isNull(kind(R).querySelector(".wv-conn-twisty"), "nothing to fold");
            assert.isOk(kind(R).querySelector(".wv-conn-line > .wv-lf-sortbox"), "its sort");
            assert.isOk(tile(R, "web"), "its tiles");
            assert.isOk(kind(R).querySelector(".wv-conn-line > .wv-lf-toggle"), "its search");
            for (const el of kind(R).querySelectorAll(".body, .body *")) assert.isFalse(/auto|scroll/.test(win.getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1, "no scroll bar of its own: " + el.className);
            await until(() => { rows(R)[14].scrollIntoView({ block: "center" }); return Math.abs(topOf(R) - edge()) < 2; }, "its line pinned");
            const row = rows(R)[14], y = row.getBoundingClientRect().top;
            wv._wvConnSecRefresh();
            await wvT.sleep(400);   // fixed-wait: a refresh that draws would have.
            assert.isTrue(rows(R)[14] === row, "the same rows after a refresh");
            assert.approximately(row.getBoundingClientRect().top, y, 1, "where they were");
            press(tile(R, "web"), { altKey: true });
            await see(() => rows(R).length === 2 && !less(R), "the library's two", now);
            assert.isAtLeast(topOf(R), edge() - 2, "in view");
            press(tile(R, "web"), { altKey: true });
            await see(whole, "all again", now);
            await zp.selectItem(P.id);
            await see(() => lines() === "references5", "another paper: its five", now);
            await zp.selectItem(LONG.id);
            await see(whole, "and back: whole at once", now);
            const two = Array.from(sec(CONN).querySelectorAll(".wv-conn-show > [data-kind]")).map((c) => c.dataset.kind).find((k) => k !== R && k !== "overview");
            if (two) {
                press(chip(two));
                await see(() => rows(R).length === 4 && text(all(R)) === "Show All 25", "two lit: four", now);
                press(chip(two));
                await see(whole, "alone again", now);
            }
            press(chip(R));
            await short();
        }
        finally { Zotero.Prefs.set(PREF + ".shown", ""); wv._wvConnSecRefresh(); await zp.selectItem(P.id); }
        await ready();
    });

    it("“Show Less” in the line: words where there is room, else its icon with a tooltip; never a third row, nothing wider than the pane", async function () {
        await longOpen();
        const p = win.document.getElementById("zotero-item-pane"), root = win.document.documentElement;
        const had = [p.getAttribute("width"), p.style.width, root.style.fontSize], seen = new Set();
        try {
            // The last three: words as long as the German ones.
            const LONG_WORDS = "Weniger anzeigen";
            for (const [px, size, words = "Show Less"] of [[600, ""], [420, ""], [357, ""], [290, ""], [230, ""], [357, "20px"], [357, "26px"], [357, "20px", LONG_WORDS], [357, "26px", LONG_WORDS], [600, "", LONG_WORDS]]) {
                less("references").firstElementChild.textContent = words;
                p.setAttribute("width", String(px));
                p.style.width = px + "px";
                root.style.fontSize = size;
                await wvT.sleep(400);   // fixed-wait: the pane's new width, the heads laid out after it.
                const at = px + " px " + size + " " + words, line = lineOf("references"), box = line.getBoundingClientRect(), el = less("references"), b = el.getBoundingClientRect(), icon = el.hasAttribute("data-wv-icon");
                const two = line.getAttribute("data-wv-sh") === "2", tl = line.querySelector(".wv-refs-chips").getBoundingClientRect(), so = line.querySelector(".wv-lf-sortdrop").getBoundingClientRect();
                const mid = (r) => (r.top + r.bottom) / 2;
                seen.add((icon ? "icon" : "words") + (words === LONG_WORDS ? " " + px + size : ""));
                assert.approximately(mid(b), mid(so), 5, at + ": beside the sort");
                assert.approximately(mid(tl), mid(so), 5, at + ": the tiles and the sort on one row");
                if (two) assert.isAbove(b.top, line.querySelector(".title-box").getBoundingClientRect().top + 8, at + ": the second row");
                assert.isAtLeast(b.left, tl.right - 0.5, at + ": after the tiles");
                assert.isAtMost(so.right, tl.left + 0.5, at + ": the sort before the tiles, on one row or two");
                assert.isAtMost(b.right, box.right + 0.5, at + ": inside the pane");
                assert.strictEqual(el.getAttribute("title") || "", icon ? words : "", at + ": its tooltip");
                assert.strictEqual(el.getAttribute("aria-label"), "Show Less");
            }
            for (const s of ["words", "icon 35726px", "words 600"]) assert.isTrue(seen.has(s), s + ", among " + Array.from(seen).join(", "));
        }
        finally {
            if (had[0] === null) p.removeAttribute("width"); else p.setAttribute("width", had[0]);
            p.style.width = had[1]; root.style.fontSize = had[2];
        }
        press(less("references"));
        await short();
    });

    it("“Show Less” in the lines of Item Links and Backlinks, and of Citing Papers", async function () {
        const ends = [];
        const HUB = await article(["Quillon", 2018, "A paper with many notes"]);
        for (let i = 1; i <= 5; i++) ends.push(await note("Note " + i + " on many things", "About " + link(HUB) + "."));
        ends.push(await note("All of them", ends.map(link).join(" and "), HUB.id));
        try {
            await zp.selectItem(HUB.id);
            for (const k of ["links", "backlinks"]) {
                await see(() => text(all(k)) === "Show All 5" && rows(k).length === 3, k + ": three of five", () => text(kind(k)));
                assert.isNull(less(k));
                press(all(k));
                await see(() => isWhole(k) && less(k), k + ": open", () => text(kind(k)));
                const b = less(k).getBoundingClientRect(), line = lineOf(k).getBoundingClientRect(), n = lineOf(k).querySelector(".wv-conn-count").getBoundingClientRect();
                assert.isAbove(b.left, n.right, "after the name");
                assert.isTrue(b.right <= line.right && b.top >= line.top - 1 && b.bottom <= line.bottom + 1, "in the line");
                const was = topOf(k);
                press(less(k));
                await see(() => rows(k).length === 3 && text(all(k)) === "Show All 5", k + ": three", () => text(kind(k)));
                assert.approximately(topOf(k), was, 1, k + ": no jump");
            }
        }
        finally { await zp.selectItem(P.id); await wvT.erase(...ends.reverse()); }
        await ready();
        press(all("citing"));
        await until(() => rows("citing").length === 5 && less("citing"), "the citing papers");
        assert.lengthOf(sec(CONN).querySelectorAll(".wv-sh-less"), 1, "in that line alone");
        press(less("citing"));
        await until(() => rows("citing").length === 3 && !less("citing"), "three");
    });

    // A paper with 3 backlinks to itself and 2 to its note: "Show All 5" opened a list of 3, the four's own start.
    it("“Show All N” of Backlinks opens a list of N, its parts' links too, each time; in the four, the item's own alone at first", async function () {
        const HUB = await article(["Quenby", 2015, "A paper linked to in two places"]), ends = [], list = () => kind("backlinks").querySelectorAll(".wv-bl-row").length;
        const part = await note("A note of its own", "Words.", HUB.id);
        for (let i = 1; i <= 3; i++) ends.push(await note("On it " + i, "About " + link(HUB) + "."));
        for (let i = 1; i <= 2; i++) ends.push(await note("On its note " + i, "About " + link(part) + "."));
        try {
            await zp.selectItem(HUB.id);
            for (const turn of [1, 2]) {
                await see(() => text(all("backlinks")) === "Show All 5", "five, turn " + turn, () => text(kind("backlinks")));
                press(all("backlinks"));
                await see(() => isWhole("backlinks") && list() === 5, "a list of five, turn " + turn, () => list() + " " + text(kind("backlinks")));
                if (turn === 1) {
                    const own = () => kind("backlinks").querySelector('.wv-scope-count[data-kind="own"]');
                    await see(own, "the count of its own links in the line", () => kind("backlinks").querySelector(".wv-conn-line").outerHTML);
                    press(own());
                    await see(() => list() === 3 && own() && own().dataset.selected, "its own alone, by the count in the line", list);
                    assert.isNull(coll(CONN).querySelector(":scope > .head .wv-scope-count"), "no count of one list beside the section's own title");
                }
                press(less("backlinks"));
            }
            assert.deepEqual(wv._wvScopeFilterFor(win, "backlinks").inc, ["own"], "the section of the four keeps its own start");
        }
        finally { await zp.selectItem(P.id); await wvT.erase(...ends.reverse(), part, HUB); }
        await ready();
    });

    it("“Reset Filters to Default” in the head's menu: greyed with no filter; the buttons, the tiles and the links' counts all go back", async function () {
        const menu = coll(CONN)._contextMenu || coll(CONN).querySelector(":scope > .head menupopup"), entry = menu.querySelector(":scope > .wv-conn-hmi-reset");
        const grey = () => { menu.dispatchEvent(new win.Event("popupshowing", { bubbles: true })); return entry.hasAttribute("disabled"); }, was = lines();
        assert.strictEqual(entry.getAttribute("label"), "Reset Filters to Default");
        assert.isTrue(grey(), "nothing to reset");
        const f = () => wv._wvScopeFilterFor(win, "links", true);
        for (const [what, on, off] of /** @type {any[]} */ ([
            ["a button", () => press(chip("links")), () => lines() === was],
            ["a tile", () => press(tile("references", "web")), () => !tile("references", "web").dataset.selected && lines() === was],
            ["a count of the links", () => { f().exc.push("note"); }, () => !f().exc.length]])) {
            on();
            await until(() => !grey(), what + ": it can be reset");
            entry.dispatchEvent(new win.Event("command"));
            await until(() => off() && grey(), what + ": reset").catch((e) => { throw new Error(e.message + ", not " + lines()); });
        }
    });

    it("“Show Less” in a section locked at the top: the line stays where it is there too", async function () {
        const wasL = Zotero.Prefs.get("weavero.paneLock.library"), wasH = Zotero.Prefs.get("weavero.paneLock.heights");
        try {
            await longOpen();
            wv._wvPaneLockSetPref("library", ["top:" + CONN]);
            Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ [CONN]: 320 }));
            wv._wvPaneLockApplyAll();
            const body = () => coll(CONN).querySelector(":scope > :not(.head)");
            await see(() => win.getComputedStyle(body()).overflowY === "auto" && body().scrollHeight > body().clientHeight + 200, "it scrolls by itself", () => body().clientHeight + " " + body().scrollHeight);
            for (const by of [less, all]) {
                if (!isWhole("references")) { press(all("references")); await until(() => isWhole("references"), "open"); }
                body().scrollTop = body().scrollHeight;
                await see(() => Math.abs(topOf("references") - body().getBoundingClientRect().top) < 2, "pinned", () => topOf("references") + " " + body().getBoundingClientRect().top);
                const was = topOf("references");
                press(by("references"));
                await short();
                assert.approximately(topOf("references"), was, 1, "no jump");
            }
            body().scrollTop = 0;
            await until(() => !sec(CONN).querySelector(".wv-conn").style.minHeight, "the room given back");
        }
        finally {
            if (wasL === undefined) Zotero.Prefs.clear("weavero.paneLock.library"); else Zotero.Prefs.set("weavero.paneLock.library", wasL);
            if (wasH === undefined) Zotero.Prefs.clear("weavero.paneLock.heights"); else Zotero.Prefs.set("weavero.paneLock.heights", wasH);
            wv._wvPaneLockApplyAll();
        }
        await zp.selectItem(P.id);
        await ready();
    });

    it("“so far” comes after the count and lies on nothing, also once Suggested's map was open in this window; its tooltip says why, with the figures now; a press on it does nothing", async function () {
        const TAB = "weavero.suggestedTab", own = ["_wvCbRunning", "_wvCbStatsObj"].filter((k) => Object.prototype.hasOwnProperty.call(wv, k)), was = wv._wvCbRunning, pass = { ...wv._wvCbStatsObj(), done: 17464, total: 18866 };
        const statsWas = wv._wvCbStatsObj, note = () => kind("citing").querySelector(".wv-conn-note"), Z = win.Zotero_Tabs;
        try {
            await zp.selectItem(P.id);
            await ready();
            Zotero.Prefs.set(TAB, true);
            wv._wvSgOpen(win, { base: { kind: "items", lib: P.libraryID, keys: [P.key] } });
            await until(() => { const v = wv._wvSgViewOf(win); return v && v.calc && !v.busy; }, "Suggested's tab", 60000);
            assert.include(Array.from(win.document.querySelectorAll("style")).map((s) => s.textContent).join(""), ".wv-conn-map {", "the map's sheet is in the window");
            Z.select("zotero-pane");
            wv._wvCbRunning = true;
            wv._wvCbStatsObj = () => pass;
            wv._wvConnSecRefresh();
            await see(() => text(note()) === "so far" && !note().hidden, "said", () => text(note()));
            const box = (el) => el.getBoundingClientRect();
            /** Every line's words after its name: on their own line, after the name, on nothing else of the section. */
            const clear = (how) => {
                const notes = Array.from(sec(CONN).querySelectorAll(".wv-conn-note")).filter((x) => !x.hidden && text(x));
                assert.isAtLeast(notes.length, 2, how + ": “so far”, and the Overview's");
                for (const x of notes) {
                    const line = x.closest(".wv-conn-line"), n = box(x), l = box(line), what = how + ", “" + text(x) + "”: ";
                    assert.isAbove(n.width, 10, what + "it is seen");
                    assert.isAtLeast(n.left, box(line.querySelector(".wv-conn-count")).right - 0.5, what + "after the name");
                    assert.isTrue(n.top >= l.top - 0.5 && n.bottom <= l.bottom + 0.5, what + "in its line");
                    for (const el of sec(CONN).querySelectorAll(".wv-conn-ic, .wv-conn-count, .wv-lf-sortbox, .wv-refs-chips, .wv-conn-twisty, .wv-conn-rows, .wv-conn-over svg")) {
                        const r = box(el);
                        assert.isTrue(!r.width || !r.height || r.right <= n.left + 0.5 || r.left >= n.right - 0.5 || r.bottom <= n.top + 0.5 || r.top >= n.bottom - 0.5, what + "not on " + (text(el) || el.getAttribute("class")));
                    }
                }
            };
            clear("open");
            await shot("so-far-open");
            Zotero.Prefs.set(PREF + ".folded", "references,citing,links,backlinks,suggested");
            wv._wvConnSecRefresh();
            await until(() => !sec(CONN).querySelector(".wv-conn-rows"), "folded");
            clear("folded");
            await shot("so-far-folded");
            Zotero.Prefs.set(PREF + ".folded", "");
            wv._wvConnSecRefresh();
            await until(() => rows("citing").length, "open again");
            assert.strictEqual(note().title.replace(/[\u2066-\u2069]/g, ""), "More may be found: Weavero is still reading your PDFs (17,464 of 18,866).");
            pass.done = 18000;
            note().dispatchEvent(new win.MouseEvent("mouseenter"));
            assert.include(note().title.replace(/[\u2066-\u2069]/g, ""), "(18,000 of 18,866)", "the figures now");
            const shown = rows("citing").length;
            press(note());
            await wvT.sleep(300);   // fixed-wait: nothing is to happen.
            assert.strictEqual(rows("citing").length, shown, "not folded");
        }
        finally {
            if (own.includes("_wvCbStatsObj")) wv._wvCbStatsObj = statsWas; else delete wv._wvCbStatsObj;
            if (own.includes("_wvCbRunning")) wv._wvCbRunning = was; else delete wv._wvCbRunning;
            const t = Z._tabs.find((x) => /suggested/.test(x.type));
            if (t) Z.close(t.id);
            Z.select("zotero-pane");
            Zotero.Prefs.set(TAB, false);
            Zotero.Prefs.set(PREF + ".folded", "");
            wv._wvConnSecRefresh();
        }
        await until(() => note().hidden, "said no more");
    });

    it("the head's button opens the window", async function () {
        const asked = [];
        wv._wvConnOpen = (w, it, k) => { asked.push([w === win, it.id, k || ""]); return null; };
        try {
            const btn = sec(CONN).querySelector(".head .wv-conn-window");
            assert.isOk(btn, "the head's button");
            assert.isFalse(btn.hidden);
            btn.dispatchEvent(new win.Event("command", { bubbles: true }));
            if (!asked.length) press(btn);
            assert.deepEqual(asked, [[true, P.id, ""]]);
        }
        finally { delete wv._wvConnOpen; }
    });

    // The two features together: each one's methods are on the same prototype, and once had two names in common.
    it("the real window, from the head's button; the section is still drawn after it", async function () {
        const cw = () => Array.from(Services.wm.getEnumerator(null)).find((w) => w._wvConnFor && !w.closed);
        const paper = () => text(cw().document.querySelector(".wv-conn-paper")) || "";
        const listed = () => cw() ? cw().document.querySelectorAll(".wv-conn-side > .wv-conn-papers .wv-conn-row").length : 0;
        /** Another item and back: the section is drawn anew, by its own code. */
        const drawn = async (when) => {
            await zp.selectItem(T.id);
            await until(() => count("backlinks") === "2 Backlinks" && count("references") === "0 References", when + ": another item's lines");
            await zp.selectItem(P.id);
            await ready();
            assert.deepEqual([count("references"), count("links"), count("backlinks")], ["5 References", "2 Item Links", "1 Backlink"], when);
            assert.lengthOf(rows("references"), 3, when);
            assert.isNull(sec(CONN).querySelector(".wv-conn-bar, .wv-conn-map"), when + ": nothing of the window in the pane");
        };
        const btn = () => sec(CONN).querySelector(".head .wv-conn-window");
        assert.isNotOk(cw(), "no window yet");
        try {
            btn().dispatchEvent(new win.Event("command", { bubbles: true }));
            await until(listed, "the window, its papers listed");
            assert.include(paper(), "Oblique impacts on a moving film");
            await drawn("with the window open");
        }
        finally { const w = cw(); if (w) w.close(); }
        await until(() => !cw(), "closed again");
        await drawn("at the end");
        assert.isTrue(has(CONN) && !FOUR.some(has), "the one section, as before");
    });

    it("the window switched off: no button for it, at once, and “Show All” stays; on again: the button", async function () {
        const btn = () => sec(CONN).querySelector(".head .wv-conn-window");
        assert.isFalse(btn().hidden, "on");
        Zotero.Prefs.set(WINDOW, false);
        try {
            await until(() => btn().hidden, "off");
            assert.strictEqual(text(all("references")), "Show All 5");
            await zp.selectItem(T.id);
            await until(() => count("backlinks") === "2 Backlinks", "another item");
            assert.isTrue(btn().hidden, "nor for another item");
            await zp.selectItem(P.id);
            await ready();
            assert.isTrue(btn().hidden && !!all("references"));
        }
        finally { Zotero.Prefs.set(WINDOW, true); }
        await until(() => !btn().hidden, "on again");
    });

    it("a line folds and unfolds, by a click and by the keyboard, and stays so", async function () {
        const head = () => fold("citing");
        press(kind("citing").querySelector(".wv-conn-line"));
        await until(() => !rows("citing").length && head().getAttribute("aria-expanded") === "false", "folded");
        assert.strictEqual(count("citing"), "5 Citing Papers", "its number stays");
        await zp.selectItem(T.id);
        await until(() => count("backlinks") === "2 Backlinks", "another item");
        await zp.selectItem(P.id);
        await until(() => rows("references").length, "back");
        assert.lengthOf(rows("citing"), 0, "still folded");
        // Zotero gives the keyboard to the items list a moment after an item is selected.
        await until(() => { head().focus(); return win.document.activeElement === head(); }, "the line can have the keyboard");
        head().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await until(() => rows("citing").length === 3, "unfolded");
        assert.isTrue(win.document.activeElement === head(), "the keyboard stays on the line, not on " + focused());
    });

    it("the kinds' buttons: a click shows one kind alone, another adds its own, again takes it out; Alt+click hides; more rows for fewer lines", async function () {
        const go = async (k, shows, state, o = {}) => {
            chip(k).dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
            await until(() => lines() === shows && lit() === state, shows + " | " + state).catch((e) => { throw new Error(e.message + ", not " + lines() + " | " + lit()); });
        };
        const ALL = "references3 citing3 links2 backlinks1", NONE = "overview references citing links backlinks";
        assert.strictEqual(lines(), ALL);
        assert.strictEqual(lit(), NONE, "none lit: all shown");
        assert.strictEqual(sec(CONN).querySelector(".wv-conn").firstElementChild.className.includes("wv-conn-show"), true, "right under the title");
        assert.strictEqual(chip("references").title, "5 References\nClick: show only these · Alt+click: hide these");
        assert.strictEqual(chip("citing").getAttribute("aria-label"), "5 Citing Papers");
        assert.deepEqual(["overview", "references", "citing", "links", "backlinks"].map((k) => text(chip(k))), ["", "5", "5", "2", "1"], "each its number, the Overview none");
        await go("references", "references5", "overview +references citing links backlinks");
        assert.isNull(kind("references").querySelector(".wv-conn-all, .wv-conn-twisty"), "all five are there, and nothing to fold");
        await go("citing", "references4 citing4", "overview +references +citing links backlinks");
        await go("references", "citing5", "overview references +citing links backlinks");
        await zp.selectItem(T.id);
        await until(() => count("citing") && lines() === "citing", "kept for another item");
        await zp.selectItem(P.id);
        await until(() => lines() === "citing5", "and back");
        await go("citing", ALL, NONE);
        await go("links", "references3 citing3 backlinks1", "overview references citing -links backlinks", { altKey: true });
        await go("links", ALL, NONE, { altKey: true });
    });

    // MJT 2026-12-26 12:52, on the drawings: "Good to implement with the latest suggestions".
    it("the Overview: the papers of both lists by year, the paper's own year marked; its tiles filter both lists, the numbers beside the icons follow", async function () {
        const box = () => sec(CONN).querySelector(".wv-conn-over"), q = (x) => box().querySelector(x), note = () => text(q(".wv-conn-note"));
        const bars = () => Array.from(box().querySelectorAll(".wv-pp-wkslot")).filter((g) => g.dataset.wvPpN !== "0").map((g) => g.getAttribute("data-wv-pp-year") + ":" + Array.from(g.querySelectorAll(".wv-pp-wbar")).map((b) => (b.classList.contains("wv-co-pdf") ? "pdf" : b.classList.contains("wv-co-lib") ? "lib" : "web") + b.getAttribute("data-wv-pp-n")).join("+")).join(" ");
        const chips = () => Array.from(box().querySelectorAll(".wv-refs-chips .wv-scope-count")).map((c) => (c.dataset.selected ? "+" : c.dataset.excluded ? "-" : "") + text(c)).join(" ");
        const vals = (part) => Array.from(box().querySelectorAll('.wv-co-vals[data-part="' + part + '"] > *')).map(text).join(", ");
        const ALL = "2001:web1 2003:lib1 2007:pdf1 2009:web1 2011:web1 2022:pdf1 2023:web1 2024:pdf1 2025:web1 2026:web1";
        await see(() => bars() === ALL, ALL, bars);
        assert.strictEqual(text(q(".wv-conn-count")), "Overview");
        assert.isAtMost(q(".wv-conn-count").scrollWidth, q(".wv-conn-count").clientWidth, "its name whole, what follows is cut");
        assert.strictEqual(note(), "of 5 references and 5 citing papers");
        assert.isTrue(box().previousElementSibling.classList.contains("wv-conn-show") && box().nextElementSibling === kind("references"), "under the buttons, over the lists");
        const slot = q('.wv-pp-wkslot[data-wv-pp-year="2019"] .wv-pp-whit').getBoundingClientRect(), mark = q(".wv-co-mark > line").getBoundingClientRect();
        assert.approximately((mark.left + mark.right) / 2, (slot.left + slot.right) / 2, 1.5, "the dashed line in the middle of the paper's year");
        assert.isTrue(text(q(".wv-co-this")).startsWith("2019"), "that year under it");
        const b = box().getBoundingClientRect();
        for (const el of box().querySelectorAll("svg, .wv-pp-wkaxis > span, .wv-co-way")) assert.isTrue(el.getBoundingClientRect().left >= b.left - 0.5 && el.getBoundingClientRect().right <= b.right + 0.5, "inside the pane: " + (text(el) || el.getAttribute("class")));
        assert.strictEqual(vals("journal"), "Test Journal of Drops 3", "in few words: the journals");
        assert.isNull(q(".wv-co-name"), "without a heading");
        // Its button: all of it, and it alone.
        press(chip("overview"));
        await see(() => lines() === "" && box() && !!q(".wv-co-name"), "the Overview alone, whole", () => lines() + " | " + text(box()));
        assert.strictEqual(chips(), "3 1 6", "with a PDF, without one, not in the libraries, of both lists");
        assert.strictEqual(vals("author"), "J. Brisketh 1, J. Tamsin 1, M. Thoranel 1, J. Vandermi 1, V. Wexcombe 1, 2 more", "one each: by the family name");
        assert.deepEqual(Array.from(box().querySelectorAll(".wv-co-note")).map(text), ["Not known: journal of 7, authors of 3"]);
        press(q(".wv-co-more"));
        await see(() => !q(".wv-co-more") && vals("author").includes("J. Wolfensn 1") && vals("author").includes("Y. Zellman 1"), "all seven", () => vals("author"));
        // A tile: both lists, and all that counts them.
        press(q('.wv-refs-chips [data-kind="web"]'));
        const WEB = "2001:web1 2009:web1 2011:web1 2023:web1 2025:web1 2026:web1";
        await see(() => bars() === WEB && chips() === "3 1 +6", WEB, () => bars() + " | " + chips());
        assert.strictEqual(note(), "of references and citing papers", "the numbers are in the line under the buttons");
        assert.deepEqual(["references", "citing", "links"].map((k) => text(chip(k))), ["3", "3", "2"], "the numbers follow");
        assert.isTrue(chip("references").title.startsWith("3 of 5 References\n"), chip("references").title);
        press(chip("citing"));
        await see(() => lines() === "citing3" && on("citing") === "pdf +web" && !note() && /^3 of \d+ papers · Shown: Not found in your libraries · Clear$/.test(chosen0()), "with Citing Papers: these alone, their tile lit too", () => lines() + " | " + note() + " | " + chosen0());
        press(chip("overview"));
        press(chip("citing"));
        await until(() => lines() === "references3 citing3 links2 backlinks1" && on("references") === "pdf nopdf +web", "both lists filtered");
        press(tile("references", "web"));
        press(tile("citing", "web"));
        await see(() => bars() === ALL && note() === "of 5 references and 5 citing papers", "all again", bars);
        // Folded by its line, hidden by Alt+click.
        press(q(".wv-conn-count"));
        await until(() => !q(".wv-co") && q(".wv-conn-count").getAttribute("aria-expanded") === "false", "folded");
        press(q(".wv-conn-count"));
        await until(() => q(".wv-co"), "unfolded");
        press(chip("overview"), { altKey: true });
        await until(() => !box() && lines() === "references3 citing3 links2 backlinks1", "hidden");
        press(chip("overview"), { altKey: true });
        await until(() => box(), "back");
        // Fewer than eight papers: none, and no button.
        await zp.selectItem(ONE.id);
        await until(() => count("references") === "1 Reference", "a paper with one reference");
        assert.isNull(box());
        assert.isNull(chip("overview"));
        await zp.selectItem(P.id);
        await ready();
    });

    // MJT 2026-12-26: a click on a bar, a journal, an author shows only these, Alt+click hides them.
    it("the Overview filters: a bar, a journal, an author; the lists, their heads, the icons and a line count what is left; Clear, and the cross after the icons", async function () {
        const box = () => sec(CONN).querySelector(".wv-conn-over"), q = (x) => box().querySelector(x), left = chosen0;
        const bar = (y) => q('.wv-pp-wkslot[data-wv-pp-year="' + y + '"]'), cross = () => sec(CONN).querySelector(".wv-conn-let");
        const val = (part, name) => Array.from(box().querySelectorAll('.wv-co-vals[data-part="' + part + '"] > .wv-co-v')).find((x) => text(x).startsWith(name));
        const icons = () => ["references", "citing", "links", "backlinks"].map((k) => text(chip(k))).join(" "), now = () => lines() + " | " + left() + " | " + icons();
        const go = (el, o, want) => { press(el, o); return see(() => now() === want, want, now); };
        const ALL = "references3 citing3 links2 backlinks1";
        await see(() => lines() === ALL && box() && bar(2024), "the Overview", now);
        assert.isNull(sec(CONN).querySelector(".wv-chosen"), "nothing filtered, nothing said");
        const there = Array.from(box().querySelectorAll(".wv-pp-wkslot")).length;
        await go(bar(2024), {}, "references citing1 links2 backlinks1 | 1 of 10 papers · 2024 · Clear | 0 1 2 1");
        assert.deepEqual([count("references"), count("citing")], ["0 References", "1 Citing Paper"], "the heads");
        assert.isNull(kind("references").querySelector(".wv-conn-twisty, .wv-refs-chips"), "of nothing: no arrow, no marks");
        assert.strictEqual(bar(2024).getAttribute("data-wv-pp-fstate"), "in");
        assert.lengthOf(box().querySelectorAll(".wv-pp-wkslot"), there, "the chart stays whole");
        assert.strictEqual(text(q(".wv-conn-note")), "of references and citing papers", "and its line");
        assert.strictEqual(win.getComputedStyle(kind("links").querySelector(".wv-conn-line")).opacity, "0.5", "the links have no year: they stay, and stand back");
        await go(bar(2026), { shiftKey: true }, "references citing3 links2 backlinks1 | 3 of 10 papers · 2024–2026 · Clear | 0 3 2 1");
        await go(sec(CONN).querySelector(".wv-chosen-clear"), {}, ALL + " | null | 5 5 2 1");
        // Hidden; the whole list leaves out the same.
        await go(bar(2024), { altKey: true }, ALL + " | 9 of 10 papers · -2024 · Clear | 5 4 2 1");
        assert.strictEqual(bar(2024).getAttribute("data-wv-pp-fstate"), "out");
        assert.strictEqual(text(all("citing")), "Show All 4");
        press(all("citing"));
        await see(() => isWhole("citing") && rows("citing").length === 4 && tiles("citing") === "1/3", "the four that are left", () => rows("citing").length + " " + tiles("citing"));
        await go(sec(CONN).querySelector(".wv-chosen-clear"), {}, "references3 citing5 links2 backlinks1 | null | 5 5 2 1");
        assert.strictEqual(tiles("citing"), "2/3");
        press(all("citing"));
        await see(() => lines() === ALL, "short again", now);
        // Whole, with a journal and an author; the buttons do not move when the cross comes.
        const at = () => Array.from(sec(CONN).querySelectorAll(".wv-conn-show > [data-kind]")).map((c) => Math.round(c.getBoundingClientRect().left)).join(), was = at();
        assert.isNull(cross(), "all shown: no cross");
        press(chip("overview"));
        await see(() => q(".wv-co-name") && val("author", "M. Thoranel"), "whole", now);
        assert.strictEqual(at(), was, "the buttons stay where they are");
        assert.strictEqual(cross().title, "Clear: show all 5 again");
        await go(val("journal", "Test Journal"), {}, " | 3 of 10 papers · Test Journal of Drops · Clear | 0 3 2 1");
        assert.strictEqual(val("journal", "Test Journal").dataset.selected, "true");
        const who1 = val("author", "M. Thoranel");
        await until(() => { who1.focus(); return win.document.activeElement === who1; }, "an author can have the keyboard");
        who1.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await see(() => now() === " | 1 of 10 papers · Test Journal of Drops · M. Thoranel · Clear | 0 1 2 1", "both", now);
        assert.isTrue(win.document.activeElement === val("author", "M. Thoranel"), "the keyboard stays on the author, not " + focused());
        await go(cross(), {}, "references citing1 links2 backlinks1 | 1 of 10 papers · Test Journal of Drops · M. Thoranel · Clear | 0 1 2 1");
        assert.isNull(cross(), "all six back, the filters stay");
        // Another paper lets go.
        await zp.selectItem(T.id);
        await see(() => count("citing") !== "1 Citing Paper" && !left(), "another paper", () => count("citing") + " | " + now());
        await zp.selectItem(P.id);
        await see(() => now() === ALL + " | null | 5 5 2 1", "nothing chosen any more", now);
    });

    it("the Overview's filters and “Show All”, in either order: the open list is what its head counts, also once let go, and closed by a filter then open again", async function () {
        const box = () => sec(CONN).querySelector(".wv-conn-over"), clear = () => press(sec(CONN).querySelector(".wv-chosen-clear"));
        const bar = (y) => box().querySelector('.wv-pp-wkslot[data-wv-pp-year="' + y + '"]');
        const now = (k) => [count(k), isWhole(k) ? "whole" : "short", rows(k).length, tiles(k), said(k).join(" / ")].join(" | ");
        await zp.selectItem(P.id);
        await ready();
        for (const k of ["citing", "references"]) {
            await see(() => box() && !sec(CONN).querySelector(".wv-chosen-clear") && !isWhole(k) && rows(k).length === 3, k + ": the Overview", () => now(k));
            const y = k === "citing" ? 2024 : /\b(19|20)\d\d\b/.exec(said(k)[0])[0], n = (m) => count(k).startsWith(m + " ") && isWhole(k) && rows(k).length === m;
            await see(() => bar(y), k + ": " + y, () => now(k));
            // The filter, then Show All.
            press(bar(y), { altKey: true });
            await see(() => count(k).startsWith("4 "), k + ": one left out", () => now(k));
            press(all(k));
            await see(() => n(4), k + ": the filter first", () => now(k));
            const want = now(k);
            clear();
            await see(() => n(5), k + ": let go", () => now(k));
            const whole = now(k);
            press(all(k));
            await see(() => !isWhole(k) && rows(k).length === 3, k + ": short", () => now(k));
            // Show All, then the filter; let go, and again.
            press(all(k));
            await see(() => now(k) === whole, k + ": all of it", () => now(k));
            for (const turn of ["Show All first", "again"]) {
                press(bar(y), { altKey: true });
                await see(() => now(k) === want, k + ": " + turn + ", " + want, () => now(k));
                clear();
                await see(() => now(k) === whole, k + ": " + turn + ", let go", () => now(k));
            }
            // So few are left that the line has nothing more to open: short; let go, it is open again, and filtered as before.
            press(bar(y));
            await see(() => !isWhole(k), k + ": few left", () => now(k));
            assert.strictEqual(count(k).split(" ")[0], String(rows(k).length), k + ": few left, its head");
            clear();
            await see(() => now(k) === whole, k + ": open again", () => now(k));
            press(bar(y), { altKey: true });
            await see(() => now(k) === want, k + ": open again, " + want, () => now(k));
            clear();
            await see(() => now(k) === whole, k + ": all of it at the end", () => now(k));
            press(all(k));
        }
        await see(() => !isWhole("references") && !isWhole("citing"), "short again", lines);
    });

    // Review of 1.4.0-dev.349, F4: the second press took what was chosen when the section was drawn, and the first was lost.
    it("two quick presses in the Overview, the second before the first is drawn: both count", async function () {
        const box = () => sec(CONN).querySelector(".wv-conn-over"), q = (x) => box().querySelector(x), left = chosen0;
        const val = (part, name) => Array.from(box().querySelectorAll('.wv-co-vals[data-part="' + part + '"] > .wv-co-v')).find((x) => text(x).startsWith(name));
        const bar = (y) => q('.wv-pp-wkslot[data-wv-pp-year="' + y + '"]'), mark = (m) => q('.wv-refs-chips .wv-scope-count[data-kind="' + m + '"]');
        const chosen = () => Array.from(box().querySelectorAll(".wv-co-v[data-selected]")).map((x) => text(x)).join(", ") + " | " + left();
        const tilesOn = () => Array.from(box().querySelectorAll(".wv-refs-chips .wv-scope-count")).map((c) => (c.dataset.selected ? "+" : c.dataset.excluded ? "-" : "") + c.dataset.kind).join(" ");
        const none = () => see(() => !left(), "nothing chosen", chosen);
        await see(() => box() && bar(2024), "the Overview", lines);
        press(chip("overview"));
        try {
            await see(() => q(".wv-co-name") && val("author", "M. Thoranel"), "whole", lines);
            press(val("journal", "Test Journal"));
            press(val("author", "M. Thoranel"));
            await see(() => chosen() === "Test Journal of Drops 3, M. Thoranel 1 | 1 of 10 papers · Test Journal of Drops · M. Thoranel · Clear", "the journal and the author", chosen);
            press(sec(CONN).querySelector(".wv-chosen-clear"));
            await none();
            press(bar(2024));
            press(bar(2026), { shiftKey: true });
            await see(() => left() === "3 of 10 papers · 2024–2026 · Clear", "from the first bar to the second", chosen);
            press(sec(CONN).querySelector(".wv-chosen-clear"));
            await none();
            const was = tilesOn();
            press(mark("web"), { altKey: true });
            press(mark("nopdf"), { altKey: true });
            await see(() => /-web/.test(tilesOn()) && /-nopdf/.test(tilesOn()), "both marks hidden", tilesOn);
            press(mark("web"), { altKey: true });
            press(mark("nopdf"), { altKey: true });
            await see(() => tilesOn() === was, "both back", tilesOn);
        }
        finally { press(chip("overview")); }
        await ready();
    });

    // MJT 2026-12-27: "I cannot see that I have filtered by a year", "Is 78 repeating the same information?"
    it("the line names what is chosen, each with its own ×; the year is under its bar; the number of papers is said once", async function () {
        const box = () => sec(CONN).querySelector(".wv-conn-over"), q = (x) => box().querySelector(x), line = () => sec(CONN).querySelector(".wv-chosen");
        const bar = (y) => q('.wv-pp-wkslot[data-wv-pp-year="' + y + '"]'), chips = () => Array.from(line().querySelectorAll(".wv-filter-chip"));
        const val = (part, name) => Array.from(box().querySelectorAll('.wv-co-vals[data-part="' + part + '"] > .wv-co-v')).find((x) => text(x).startsWith(name));
        const x = (name) => chips().find((c) => c.title.includes(name)).querySelector(".wv-chip-remove");
        const want = (w) => see(() => chosen0() === w, String(w), chosen0);
        const picks = () => Array.from(box().querySelectorAll(".wv-pp-wkpick")).map((el) => text(el)).join(" ");
        const shows = (el) => win.getComputedStyle(el).visibility !== "hidden" && text(el);
        await zp.selectItem(P.id);
        await ready();
        await see(() => box() && bar(2024), "the Overview", lines);
        assert.strictEqual(text(q(".wv-conn-note")), "of 5 references and 5 citing papers", "nothing chosen: with its numbers");
        assert.strictEqual(picks(), "");
        try {
            press(bar(2009));
            await want("1 of 10 papers · 2009 · Clear");
            await see(() => picks() === "2009", "the year under its bar", picks);
            const pick = q(".wv-pp-wkpick"), at = pick.getBoundingClientRect(), b = bar(2009).querySelector(".wv-pp-whit").getBoundingClientRect();
            assert.closeTo(at.left + at.width / 2, b.left + b.width / 2, 1.5, "in the middle of it");
            assert.isAtLeast(Number(win.getComputedStyle(pick).fontWeight), 600, "bold");
            const axis = q(".wv-pp-wkaxis"), others = Array.from(axis.children).filter((el) => el !== pick && !el.classList.contains("wv-pp-wktick") && shows(el));
            for (const el of others) { const r = el.getBoundingClientRect(); assert.isTrue(r.right <= at.left || r.left >= at.right, text(el) + " touches the year"); }
            assert.notMatch(text(q(".wv-conn-note")) || "", /\d/, "the head does not say the number again");
            assert.strictEqual(chips()[0].title, "Shown: 2009");
            await shot("year");
            press(x("2009"));
            await want(null);
            assert.strictEqual(picks(), "", "its × lets go");
            assert.strictEqual(text(q(".wv-conn-note")), "of 5 references and 5 citing papers");
            // Two ends of some years.
            press(bar(2009));
            await want("1 of 10 papers · 2009 · Clear");
            press(bar(2024), { shiftKey: true });
            await see(() => /· 2009–2024 ·/.test(chosen0()) && picks() === "2009 2024", "the first and the last", () => chosen0() + " | " + picks());
            await shot("span");
            press(sec(CONN).querySelector(".wv-chosen-clear"));
            await want(null);
            // Several, and a tile.
            press(chip("overview"));
            await see(() => q(".wv-co-name") && val("author", "M. Thoranel"), "whole", lines);
            press(val("journal", "Test Journal"));
            press(val("author", "M. Thoranel"));
            press(bar(2009), { altKey: true });
            press(q('.wv-refs-chips [data-kind="nopdf"]'), { altKey: true });
            await see(() => chips().length === 4, "four", chosen0);
            assert.deepEqual(chips().map((c) => c.title), ["Hidden: 2009", "Shown: Test Journal of Drops", "Shown: M. Thoranel", "Hidden: In your libraries, without a PDF"]);
            // The number of papers, the year and Clear are whole; what has no room is a number.
            const cut = (el) => el.scrollWidth > el.clientWidth + 1, room = () => chips().filter((c) => !c.hidden).length, wide = room();
            const whole = (what) => { for (const el of [line().querySelector(".wv-chosen-n"), chips()[0].querySelector(".wv-chip-value"), line().querySelector(".wv-chosen-clear")]) assert.isFalse(cut(el), `${what}: whole, ${text(el)}: ${el.scrollWidth} px in ${el.clientWidth}, the line ${line().clientWidth}`); assert.isAtMost(line().scrollWidth, line().clientWidth + 1, what); };
            whole("as wide as the pane");
            await shot("many");
            // Too narrow for all: a number, with the names; the first and Clear stay in sight.
            const host = line().parentNode;
            // 240 px: under the 304 the section has in Zotero's narrowest item pane. Under 230 a first chip alone is cut (to 44 px at
            // the least, chosen-line.ts) where the font is wide, as macOS's is at 210.
            host.style.maxWidth = "240px";
            try {
                const more = () => line().querySelector(".wv-chosen-more");
                // Where the pane is narrow one was hidden before already: until the line is fitted to its new width.
                await see(() => more() && !more().hidden && chips().some((c) => c.hidden) && line().clientWidth <= 240 && line().scrollWidth <= line().clientWidth + 1, "a number for the rest", () => `${chosen0()} ${line().scrollWidth} in ${line().clientWidth}`);
                const away = chips().filter((c) => c.hidden);
                assert.strictEqual(text(more()), "+" + away.length);
                assert.strictEqual(more().title, away.map((c) => c.title).join("\n"));
                assert.isFalse(chips()[0].hidden);
                const l = line().getBoundingClientRect(), c = line().querySelector(".wv-chosen-clear").getBoundingClientRect();
                assert.isTrue(c.width > 0 && c.right <= l.right + 0.5, `Clear in sight: ends at ${c.right.toFixed(1)}, the line at ${l.right.toFixed(1)}`);
                whole("narrow");
                await shot("narrow");
            }
            finally { host.style.maxWidth = ""; }
            await see(() => room() === wide, "as before", chosen0);
            // From the keyboard: that one alone goes, and the next has the keyboard.
            const first = x("2009");
            await until(() => { first.focus(); return win.document.activeElement === first; }, "the × can have the keyboard");
            first.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            await see(() => chips().length === 3, "without the year", chosen0);
            assert.isTrue(win.document.activeElement === x("Test Journal"), "the next one, not " + focused());
            press(x("without a PDF"));
            await see(() => chips().length === 2 && !/-nopdf/.test(Array.from(box().querySelectorAll(".wv-refs-chips .wv-scope-count")).map((c) => (c.dataset.excluded ? "-" : "") + c.dataset.kind).join(" ")), "the tile alone", chosen0);
            press(x("Test Journal"));
            await see(() => chips().length === 1 && /· M\. Thoranel ·/.test(chosen0()), "the author stays", chosen0);
            press(x("M. Thoranel"));
            await want(null);
        }
        finally { if (chip("overview").dataset.selected) press(chip("overview")); const c = sec(CONN).querySelector(".wv-chosen-clear"); if (c) press(c); }
        await ready();
    });

    it("a retracted paper: a tile after the three marks, counted among them too, and a filter; none without one", async function () {
        const R = /** @type {any} */ (Zotero).Retractions, own = made[0], box = () => sec(CONN).querySelector(".wv-conn-over");
        const gone = () => box() && box().querySelector('.wv-scope-count[data-wv-at="retracted"]');
        const again = async () => { await zp.selectItem(T.id); await until(() => !box(), "another paper"); await zp.selectItem(P.id); await see(() => box() && box().querySelector(".wv-refs-chips"), "back", lines); };
        await until(() => R._initialized, "Zotero's retractions are read");
        press(chip("overview"));
        try {
            await see(() => box() && box().querySelector(".wv-refs-chips"), "the tiles", lines);
            assert.isNull(gone());
            R._retractedItems.set(own.id, R.FLAG_NORMAL);
            await again();
            assert.strictEqual(text(gone()), "1");
            assert.isTrue(gone().title.startsWith("1 retracted. It is also counted among the others.\n"), gone().title);
            assert.strictEqual(Array.from(box().querySelectorAll(".wv-refs-chips .wv-scope-kinds .wv-scope-count")).map(text).join(" "), "3 1 6");
            press(gone());
            await see(() => chosen0() === "1 of 10 papers · Shown: Retracted · Clear" && gone().dataset.selected === "true", "the retracted one alone", () => text(sec(CONN).querySelector(".wv-chosen")));
            assert.deepEqual([text(chip("references")), text(chip("citing"))], ["1", "0"]);
            press(gone(), { altKey: true });
            await see(() => chosen0() === "9 of 10 papers · -Hidden: Retracted · Clear", "without it", () => text(sec(CONN).querySelector(".wv-chosen")));
        }
        finally { R._retractedItems.delete(own.id); press(chip("overview")); }
        await zp.selectItem(T.id);
        await until(() => !box(), "another paper");
        await zp.selectItem(P.id);
        await ready();
    });

    it("a paper is retracted, or no longer, while the section is shown: its row's mark and the Overview's tile follow", async function () {
        const R = /** @type {any} */ (Zotero).Retractions, own = made[0], ON = "retractions.enabled", was = Zotero.Prefs.get(ON), title = own.getField("title");
        const gone = () => { const b = sec(CONN).querySelector(".wv-conn-over"); return b && b.querySelector('.wv-scope-count[data-wv-at="retracted"]'); };
        const what = () => Array.from(sec(CONN).querySelectorAll('.wv-refs-sec-text > .wv-ref-what')).find((x) => text(x).includes(title));
        const mark = () => { const w = what(); return w && w.querySelector(":scope > .wv-rt-mark"); };
        const told = () => Zotero.Notifier.trigger("refresh", "item", [own.id]);
        await until(() => R._initialized, "Zotero's retractions are read");
        await zp.selectItem(P.id);
        // Switched on, Zotero asks its server for the list, and takes off every paper that is not in it when the answer comes.
        const ask = Object.getOwnPropertyDescriptor(R, "updateFromServer");
        R.updateFromServer = async () => {};
        try {
            Zotero.Prefs.set(ON, true);
            await see(what, "its row", lines);
            assert.strictEqual(what().parentNode.getAttribute("data-wv-ref"), "short", "fixture: the one-line row");
            assert.isTrue(what().hasAttribute("data-wv-rt"), "drawn in one line, the row is still the one an answer looks for");
            // The case before took it off the list without a word; Zotero always tells.
            await told();
            assert.isNotOk(mark());
            R._retractedItems.set(own.id, R.FLAG_NORMAL);
            await told();
            await see(mark, "the row is marked", lines);
            R._retractedItems.delete(own.id);
            await told();
            await see(() => what() && !mark(), "nor marked any more", lines);
            press(chip("overview"));
            await see(() => sec(CONN).querySelector(".wv-conn-over .wv-refs-chips"), "the tiles", lines);
            await see(() => !gone(), "no tile of it", lines);
            R._retractedItems.set(own.id, R.FLAG_NORMAL);
            await told();
            await see(() => gone() && text(gone()) === "1", "the tile comes", lines);
            Zotero.Prefs.set(ON, false);
            await see(() => sec(CONN).querySelector(".wv-conn-over .wv-refs-chips") && !gone(), "Zotero's setting off: no tile", lines);
            // Zotero forgets its list with its setting off, once its database has answered: on before that, it would empty the new one.
            await until(() => !R._initialized, "its list is forgotten");
            Zotero.Prefs.set(ON, true);
            await until(() => R._initialized, "on again");
            R._retractedItems.set(own.id, R.FLAG_NORMAL);
            await told();
            await see(() => gone() && text(gone()) === "1", "on: the tile again", lines);
            R._retractedItems.delete(own.id);
            await told();
            await see(() => sec(CONN).querySelector(".wv-conn-over .wv-refs-chips") && !gone(), "retracted no longer: no tile", lines);
            press(chip("overview"));
        }
        finally { R._retractedItems.delete(own.id); Zotero.Prefs.set(ON, was); if (ask) Object.defineProperty(R, "updateFromServer", ask); else delete R.updateFromServer; }
    });

    // 2026-12-26: its place in the side navigation was written half a second after it was there, and Zotero then moved it.
    it("shown for the first time, it is in its place at once: not moved once it is drawn, and a tile keeps the keyboard", async function () {
        const was = order(), put = (v) => { if (perWin) (/** @type {any} */ (Zotero.Prefs)).setForWindow(win, "sidenav.order", v); else Zotero.Prefs.set("sidenav.order", v); };
        const places = () => order().split(",").filter((x) => x.endsWith("-" + CONN)).length;
        await design("four");
        try {
            put(was.split(",").filter((x) => ![CONN, ...FOUR].some((id) => x.endsWith("-" + id))).join(","));
            assert.strictEqual(places(), 0, "never placed before");
            await design("one");
            assert.strictEqual(places(), 1, "placed as soon as it is there");
            // Zotero adds a new section last and puts it in its place in the same go: what counts begins with its element drawn.
            const el = sec(CONN), front = () => Services.focus.activeWindow === win;
            // Another window of the run may still be in front: this one first.
            if (!front()) { win.focus(); await wvT.waitFor(() => front() || null, 3000, 25); }
            let t = null;
            const gone = await watched(["_wvConnSecDestroy"], async () => {
                await until(() => { t = tile("references", "web"); t.focus(); return win.document.activeElement === t; }, "a tile can have the keyboard");
                await wvT.sleep(1200);   // fixed-wait: the place was written 500 ms after the registration; that nothing moves has no sign.
            });
            assert.deepEqual(gone, [], "its element was not moved");
            assert.isTrue(sec(CONN) === el, "the same element");
            // Drawn again meanwhile, the line has another element for the same tile.
            assert.isTrue(win.document.activeElement === tile("references", "web"), "the keyboard is on the tile, not " + focused() + (t.isConnected ? "" : ", its line drawn again"));
        }
        finally { put(was); }
        await ready();
    });

    it("a button by the keyboard: the focus stays on it; a folded line shown alone is open, and folded again after", async function () {
        press(kind("references").querySelector(".wv-conn-line"));
        await until(() => lines() === "references citing3 links2 backlinks1", "folded");
        const key = () => chip("references").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await until(() => { chip("references").focus(); return win.document.activeElement === chip("references"); }, "the button can have the keyboard");
        key();
        await until(() => lines() === "references5", "alone, open");
        assert.isTrue(win.document.activeElement === chip("references"), "the keyboard stays on the button");
        assert.strictEqual(chip("references").getAttribute("aria-pressed"), "true");
        key();
        await until(() => lines() === "references citing3 links2 backlinks1", "all, References folded as it was");
        press(kind("references").querySelector(".wv-conn-line"));
        await ready();
    });

    it("a kind hidden by its button asks nobody; one switched off in Settings has no button, and leaves nothing hidden", async function () {
        const it = await article(["Quillham", 2016, "A paper nobody asks about"], "10.5555/wv-conn-quiet");
        Zotero.Prefs.set(PREF + ".shown", "links");
        try {
            const n = calls.length;
            await zp.selectItem(it.id);
            await until(() => lines() === "links", "Item Links alone");
            await wvT.sleep(800);   // fixed-wait: long enough for a request, to see that none is made.
            assert.lengthOf(calls.slice(n), 0, "OpenAlex");
            await zp.selectItem(P.id);
            await until(() => lines() === "links2", "of the paper");
            Zotero.Prefs.set("weavero.enableLinks", false);
            await until(() => !chip("links") && lines() === "references3 citing3 backlinks1", "the three others").catch((e) => { throw new Error(e.message + ", not " + lines()); });
        }
        finally { Zotero.Prefs.set("weavero.enableLinks", true); Zotero.Prefs.set(PREF + ".shown", ""); wv._wvConnSecRefresh(); }
        await until(() => lines() === "references3 citing3 links2 backlinks1", "as before").catch((e) => { throw new Error(e.message + ", not " + lines()); });
    });

    it("the buttons stay on one line inside the pane, also with text at 200 %", async function () {
        const was = Zotero.Prefs.get("fontSize");
        Zotero.Prefs.set("weavero.suggestedTab", true);
        wv._wvConnSecRefresh();
        try {
            await until(() => chip("suggested"), "Suggested, the sixth");
            for (const size of ["1.0", "2.0"]) {
                Zotero.Prefs.set("fontSize", size);
                await wvT.sleep(300);   // fixed-wait: the font size reaches the windows by a timer of Zotero's own.
                const cs = Array.from(sec(CONN).querySelectorAll(".wv-conn-show > *")).map((c) => c.getBoundingClientRect()), w = sec(CONN).getBoundingClientRect();
                assert.lengthOf(cs, 6);
                assert.lengthOf(new Set(cs.map((c) => Math.round(c.top))), 1, size + ": one line");
                assert.isAtMost(cs[5].right, w.right, size + ": inside");
                assert.isAtLeast(Math.min(...cs.map((c) => Math.min(c.width, c.height))), 22, size + ": a button's size");
            }
        }
        finally {
            if (was === undefined) Zotero.Prefs.clear("fontSize"); else Zotero.Prefs.set("fontSize", was);
            Zotero.Prefs.set("weavero.suggestedTab", false);
            wv._wvConnSecRefresh();
        }
        await until(() => !chip("suggested"), "five again");
    });

    // MJT 2026-12-26: "Separate the buttons better".
    it("each button a box of its own: its number close to its icon, more room to the next; narrower, the numbers go under, then the boxes come closer; the cross always inside", function () {
        const host = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div"), K = ["overview", "references", "citing", "links", "backlinks", "similar"];
        sec(CONN).querySelector(".wv-conn").parentNode.appendChild(host);
        const said = [], bg = (el) => win.getComputedStyle(el).backgroundColor;
        try {
            for (const [w, nums, want] of /** @type {Array<[number, string[], string]>} */ ([
                [365, ["", "147", "1,833", "12", "5"], "beside"], [365, ["", "147", "1,833", "12", "5", "24"], "beside"],
                [297, ["", "147", "1,833", "12", "5"], "beside"], [297, ["", "147", "1,833", "12", "5", "24"], "under"],
                [235, ["", "33", "81", "0", "0"], "under"], [235, ["", "147", "1,833", "12", "5", "24"], "under"],
                [175, ["", "33", "81", "0", "0"], "tight"], [175, ["", "147", "1,833", "12", "5"], "tight"]])) {
                host.replaceChildren();
                host.style.width = w + "px";
                wv._wvConnSecShowDraw(host, win.document, nums.map((n, i) => ({ kind: K[i], name: K[i], n: n || undefined, none: n === "0" })), { inc: ["references"], exc: [] }, null);
                const bar = host.firstElementChild, bs = Array.from(bar.querySelectorAll("[data-kind]")), r = bs.map((b) => b.getBoundingClientRect()), x = bar.querySelector(".wv-conn-let").getBoundingClientRect(), what = w + " px, " + nums.join(" ");
                assert.strictEqual(bar.hasAttribute("data-tight") ? "tight" : bar.hasAttribute("data-under") ? "under" : "beside", want, what);
                assert.lengthOf(new Set(r.map((q) => Math.round(q.top))), 1, what + ": one line");
                // wvConnKindsFit takes a row up to 0.5 px too wide for its room: the cross (16 px and the 6 before it) then goes under it.
                // macOS's digits are such a row at 235 px. Allowed there alone, and by that much, until the fit is exact.
                const end = host.getBoundingClientRect().right, over = r[r.length - 1].right - r[0].left + 22 - w, under = x.top >= r[0].bottom;
                assert.isTrue(!under && x.right <= end + 0.5 || !!Zotero.isMac && under && over > 0 && over <= 0.5, `${what}: the cross on it, inside: the row and its cross ${over.toFixed(3)} px over the room, the cross ${under ? "under it" : "on it"}, ends at ${x.right.toFixed(2)}, the room at ${end.toFixed(2)}`);
                const gaps = r.slice(1).map((q, i) => q.left - r[i].right), [ic, n] = Array.from(bs[1].children).map((c) => c.getBoundingClientRect());
                for (const g of gaps) assert.approximately(g, want === "tight" ? 4 : 6, 0.1, what + ": between two");
                assert.approximately(want === "beside" ? n.left - ic.right : n.top - ic.bottom, want === "beside" ? 3 : 0, 0.1, what + ": the number at its icon");
                bs.forEach((b, i) => { const c = Array.from(b.children).map((q) => q.getBoundingClientRect()), mid = (Math.min(...c.map((q) => q.left)) + Math.max(...c.map((q) => q.right))) / 2; assert.approximately(mid, (r[i].left + r[i].right) / 2, 0.5, what + ": " + K[i] + " in the middle of its box"); });
                assert.isAtLeast(Math.min(...r.map((q) => Math.min(q.width, q.height))), 22, what + ": a button's size");
                assert.notInclude([bg(bar), bg(bs[1])], bg(bs[2]), what + ": a box at rest, on no card, not as when lit");
                said.push(w + "/" + nums.length + " " + want);
            }
        }
        finally { host.remove(); }
        this.test.title += " (" + said.join(", ") + ")";
    });

    it("nothing at all: one sentence, and no button for a window", async function () {
        await zp.selectItem(EMPTY.id);
        await until(() => text(sec(CONN).querySelector(".wv-conn-nothing")) === "No references, citing papers or links.", "said once").catch((e) => { throw new Error(e.message + ": " + sec(CONN).textContent); });
        assert.isNull(sec(CONN).querySelector(".wv-conn-kind, .wv-conn-show"));
        assert.isTrue(sec(CONN).querySelector(".head .wv-conn-window").hidden);
        await zp.selectItem(P.id);
        await ready();
    });

    it("the four sections draw nothing while they are away; the one reads nothing while it is folded, nor when it is away", async function () {
        const got = await watched(["_wvRefsSecRender", "_wvRefsSecAsyncRender", "_wvCbSecRender", "_wvCbSecAsyncRender", "_wvLkHookRender", "_wvLkHookAsyncRender", "_wvBlHookRender", "_wvBlHookAsyncRender"].filter((m) => typeof wv[m] === "function"), async () => {
            await zp.selectItem(T.id);
            await until(() => count("backlinks") === "2 Backlinks", "another item");
        });
        assert.deepEqual(got, [], "the four");
        coll(CONN).open = false;
        try {
            const read = await watched(["_wvConnData"], async () => { await zp.selectItem(P.id); await wvT.sleep(800); });   // fixed-wait: long enough for a draw, to see that none is made.
            assert.deepEqual(read, [], "folded");
        }
        finally { coll(CONN).open = true; }
        await ready();
        await design("four");
        const read = await watched(["_wvConnData", "_wvConnSecBuild"], async () => { await zp.selectItem(T.id); await wvT.sleep(800); });   // fixed-wait: as above.
        assert.deepEqual(read, [], "away");
        await zp.selectItem(P.id);
    });

    it("to one and back: the order, a fold and the locks are what they were; the one takes the first lock once", async function () {
        const fold = "panes." + secs().find((p) => p.endsWith("-weavero-links")) + ".open", was = names();
        coll("weavero-links").open = false;
        Zotero.Prefs.set("weavero.paneLock.library", JSON.stringify(["weavero-backlinks", "top:weavero-citedby"]));
        Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ "weavero-citedby": 222 }));
        Zotero.Prefs.set(PREF + ".locked", "");
        Zotero.Prefs.set(PREF + ".folds", "");
        Zotero.Prefs.set(PREF + ".folded", "");
        await design("one");
        assert.strictEqual(Zotero.Prefs.get(PREF + ".folded"), "links", "its line is folded too");
        const locks = () => JSON.parse(String(Zotero.Prefs.get("weavero.paneLock.library")));
        assert.deepEqual(locks(), ["weavero-backlinks", "top:weavero-citedby", "top:" + CONN], "the first of the four that is locked, its edge");
        assert.strictEqual(JSON.parse(String(Zotero.Prefs.get("weavero.paneLock.heights")))[CONN], 222, "its height");
        await until(() => sec(CONN).classList.contains("wv-panelock-top"), "locked at the top");
        await design("four");
        assert.isFalse(coll("weavero-links").open, "folded as it was: " + Zotero.Prefs.get(fold));
        coll("weavero-links").open = true;
        assert.deepEqual(names(), was, "the order");
        assert.deepEqual(locks().slice(0, 2), ["weavero-backlinks", "top:weavero-citedby"]);
        await until(() => sec("weavero-citedby").classList.contains("wv-panelock-top") && sec("weavero-backlinks").classList.contains("wv-panelock-locked"), "both locked again");
        // Unlocked by the user in the one design: not locked again by the next switch.
        Zotero.Prefs.set("weavero.paneLock.library", JSON.stringify(["weavero-backlinks", "top:weavero-citedby"]));
        await design("one");
        assert.deepEqual(locks(), ["weavero-backlinks", "top:weavero-citedby"]);
        assert.strictEqual(menuEntry(CONN).getAttribute("label"), "Show as Four Sections");
        menuEntry(CONN).dispatchEvent(new win.Event("command"));
        await settled(false);
        Zotero.Prefs.set(PREF + ".folded", "");
    });

    it("beside a PDF: the references the page being read cites, and the usual rows on a page that cites none", async function () {
        await design("one");
        const reader = await wvT.openReaderTab(att.id);
        try {
            const pane = () => Array.from(win.document.querySelectorAll("item-details")).find((d) => d.tabID === reader.tabID || (d.dataset && d.dataset.tabId === reader.tabID));
            if (win.ZoteroContextPane.collapsed) win.ZoteroContextPane.collapsed = false;
            const refs = () => { const s = Array.from(pane().querySelectorAll("item-pane-custom-section")).find((x) => String(x.dataset.pane).endsWith("-" + CONN)); return s.querySelector('.wv-conn-kind[data-kind="references"]'); };
            const now = () => [text(refs().querySelector(".wv-conn-page")) || "", ...Array.from(refs().querySelectorAll(".wv-refs-sec-text")).map((x) => text(x).split(" ")[0])].join(",");
            const turn = (n) => {
                const w = reader._internalReader._primaryView._iframeWindow, app = w.PDFViewerApplication || w.wrappedJSObject.PDFViewerApplication;
                if (app.pdfViewer.currentPageNumber !== n) app.pdfViewer.currentPageNumber = n;
            };
            const see = (what, n) => until(() => { turn(n); return now() === what; }, what, 60000).catch((e) => { throw new Error(e.message + ", not " + (() => { try { return now(); } catch (x) { return String(x); } })()); });
            await see("On page 1,Brisketh,Dunmorel", 1);
            assert.strictEqual(text(refs().querySelector(".wv-conn-all")), "Show All 5", "the others are one click away");
            // The filter is the window's, here too: of the page's two, those in no library.
            press(refs().querySelector('.wv-refs-chips .wv-scope-count[data-kind="web"]'));
            await see("On page 1,Dunmorel", 1);
            press(refs().querySelector('.wv-refs-chips .wv-scope-count[data-kind="web"]'));
            await see(",Tamsin,Brisketh,Corvane", 2);
            await see("On page 1,Brisketh,Dunmorel", 1);
        }
        finally { try { reader.close(); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); } await until(() => win.Zotero_Tabs.selectedType === "library", "back in the library"); }
    });

    it("beside a PDF whose page cites one of three: “Show All” for the others", async function () {
        const few = await pdfOf(await article(["Trevane", 2020, "A short paper with three references"]), REFS.slice(0, 3).map((r) => line(r[0], r[1], r[2], "J. Test Mech. 310, 11-40")));
        const reader = await wvT.openReaderTab(few.id);
        try {
            const box = () => { const d = Array.from(win.document.querySelectorAll("item-details")).find((x) => x.tabID === reader.tabID || (x.dataset && x.dataset.tabId === reader.tabID)); return d && d.querySelector('.wv-conn-kind[data-kind="references"]'); };
            await until(() => text(box().querySelector(".wv-conn-page")) === "On page 1", "the page's", 60000).catch((e) => { throw new Error(e.message + ": " + text(box())); });
            assert.lengthOf(box().querySelectorAll(".wv-refs-sec-row"), 1);
            assert.strictEqual(text(box().querySelector(".wv-conn-all")), "Show All 3");
        }
        finally { try { reader.close(); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); } await until(() => win.Zotero_Tabs.selectedType === "library", "back in the library"); }
    });

    it("no list to read, and a DOI: Crossref's can be asked for here", async function () {
        const it = await article(["Lonewick", 2015, "A paper with a DOI and no PDF"], "10.5555/wv-conn-nopdf");
        const got = [], was = Object.prototype.hasOwnProperty.call(wv, "_wvRefsOnlineGo");
        assert.isFalse(was);
        wv._wvRefsOnlineGo = async (doi) => { got.push(doi); };
        try {
            await zp.selectItem(it.id);
            const go = () => kind("references").querySelector(".wv-refs-online-go");
            await until(() => text(go()) === "Get the References from Crossref", "offered").catch((e) => { throw new Error(e.message + ": " + sec(CONN).textContent); });
            assert.strictEqual(count("references"), "References", "nothing was read: no number");
            press(go());
            assert.deepEqual(got, ["10.5555/wv-conn-nopdf"]);
        }
        finally { delete wv._wvRefsOnlineGo; }
        await zp.selectItem(P.id);
        await ready();
    });

    // Review of 1.4.0-dev.346 (2026-12-26): what came for a PDF was said of its paper alone, and the section waited for ever.
    it("the PDF's own row selected, its list no more in memory: read again, the line says so", async function () {
        await design("one");
        await zp.selectItem(att.id);
        await see(() => count("references") === "5 References", "its list", () => text(kind("references")));
        await zp.selectItem(T.id);
        await until(() => !kind("references") || count("references") !== "5 References", "another item");
        wv._wvRefsEntriesNow.delete(att.id);
        if (wv._wvRefsRowCache) wv._wvRefsRowCache.delete(att.id);
        await zp.selectItem(att.id);
        await see(() => count("references") === "5 References" && rows("references").length, "its list again", () => text(kind("references")));
        // Now and then something else drew it again: what is said of its paper is heard, each time.
        const heard = await watched(["_wvConnSecLines"], async () => { wv._wvRefsSecRefreshFor({ itemID: att.id, libItemID: P.id }); await wvT.sleep(1500); });   // fixed-wait: what comes is looked at within 150 ms, or never.
        // Nothing is another: scrolled away, nothing is drawn for it.
        assert.isAbove(heard.length, 0, "what comes for its paper is looked at");
        await zp.selectItem(P.id);
        await ready();
    });

    it("a backlink written in a library that did not load: no error, the other rows are drawn", async function () {
        await design("one");
        await zp.selectItem(P.id);
        await ready();
        const row = wv._wvConnData(P).backlinks.rows[0], id = row.raw.src.srcID, items = /** @type {any} */ (Zotero.Items), get = items.get, list = win.document.createElement("div");
        // As Zotero.Items.get answers for an item whose library is not loaded.
        items.get = function (x) { if (x === id) throw new Error("Item " + x + " not yet loaded"); return get.call(this, x); };
        try { wv._wvConnSecLinkDraw(list, win.document, P, row, () => {}); }
        finally { items.get = get; }
        assert.lengthOf(list.children, 0, "left out");
        wv._wvConnSecLinkDraw(list, win.document, P, row, () => {});
        assert.lengthOf(list.children, 1, "drawn once it can be read");
    });

    it("the four settings decide which lines there are; with all four off there is no section", async function () {
        const keys = ["weavero.enableLinks", "weavero.enableBacklinks", "weavero.referencesCitedBy"], was = keys.map((k) => Zotero.Prefs.get(k));
        await design("one");
        await ready();
        try {
            Zotero.Prefs.set(keys[0], false);
            await until(() => !kind("links") && kind("backlinks"), "no Item Links line");
            assert.isFalse(has("weavero-backlinks"), "and none of the four comes back");
            Zotero.Prefs.set(keys[2], false);
            await until(() => !kind("citing") && kind("references"), "no Citing Papers line");
        }
        finally { keys.forEach((k, i) => Zotero.Prefs.set(k, was[i])); }
        await ready();
        await design("four");
    });

    it("a reference held twice, the two merged: its row opens the paper that stays, in the one section and in the four", async function () {
        const list = () => (has(CONN) ? rows("references") : Array.from(coll("weavero-references").querySelectorAll(".wv-refs-sec-list > .wv-refs-sec-row")));
        const row = () => list().find((r) => text(r).includes("Entrapped air rings"));
        /** The items the row acts on: what a double-click is given. */
        const acts = () => {
            let ids = null;
            wv._wvRefsViewItem = async (_row, x) => { ids = x.slice(); return true; };
            // In no library yet, or no more: a double-click then opens the reference's web page (Google Scholar's here).
            wv._wvRefsWebOpen = async () => null;
            try { row().dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 })); } finally { delete wv._wvRefsViewItem; delete wv._wvRefsWebOpen; }
            return ids;
        };
        const asked = wvT.notOpened.length;
        await zp.selectItem(P.id);
        for (const one of [true, false]) {
            await design(one ? "one" : "four");
            const two = [await article(REFS[2]), await article(REFS[2])];
            const ids = await until(() => { if (!has(CONN)) coll("weavero-references").scrollIntoView({ block: "center" }); const x = acts(); return x && x.length === 2 && x; }, "both copies, " + (one ? "one section" : "four"));
            const gone = two.find((x) => x.id === ids[0]), stays = two.find((x) => x.id !== ids[0]);
            await Zotero.Items.merge(stays, [gone]);
            assert.isTrue(gone.deleted, "merged");
            await see(() => JSON.stringify(acts()) === JSON.stringify([stays.id]), "the one that stays, " + (one ? "one section" : "four"), () => JSON.stringify([acts(), "stays", stays.id]));
            await wvT.erase(gone, stays);
            await until(() => list().length && !(row() && acts()), "in no library again");   // the one section shows three, the library's first: the row may go
        }
        assert.deepEqual(wvT.notOpened.slice(asked), [], "no page asked of the system");
    });
});
