/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Connections window (src/modules/connections-window.ts and the modules beside it, lib/conn-places.ts, lib/conn-view.ts;
// connwin142, MJT 2026-12-25 16:33 and 18:48): one paper in the middle, around it the papers most strongly connected to it by
// citations in 1 to 3 steps, the nearer the stronger; its item links and backlinks as squares; the same papers in a list.
//
// The fixture, all invented: HUB, a paper with a PDF of 80 numbered references, 26 of them in the library (18 with a PDF);
// OpenAlex, a stub (wv._wvPeopleGet), lists 300 papers citing it, 40 of them in the library. A few of those have a PDF that
// cites papers of the list, so that dots have sizes, and six works HUB has no direct link with. A note of HUB links to two
// items; two notes link to HUB. LONE has no citation at all, and a note with five links.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/connections/<state>-<light|dark>-z<major>.png.

describe("Weavero — the Connections window", function () {
    this.timeout(240000);
    const DARK = "ui.systemUsesDarkTheme", DOI = "10.5555/wv-conn-hub";
    const AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO);
    const made = [], NAMES = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik", "Lindqvist", "Okafor", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Wendt", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Dimples", "Slow jets", "Late droplets", "Rough plates", "Thin rims", "Sliding films", "Vapor layers", "Capillary waves"];
    const HOW = ["on a curved wall", "at small speed", "with surfactant", "near rupture", "over a heated surface", "in a narrow gap", "without gravity", "under an electric field"];
    const REFS = 80, OWN_REFS = 26, PDF_REFS = 18, CITING = 300, OWN_CITING = 40, READ = 12, FAR = 6, ALL = REFS + CITING + FAR;
    let wv, L, win, zp, hub, lone, one, refs = [], cites = [], calls = [], c, groups = null;
    /** What was asked about papers citing one; the reference lists the map has none of are asked for as well (connections-lists.spec.js). */
    const asks = () => calls.filter((u) => !/referenced_works/.test(decodeURIComponent(u)));

    /** Work i. Two that are 400 apart have the same authors, year and nearly the same title: taken for one work. */
    const work = (i) => ({ who: NAMES[i % 16], second: NAMES[(i * 5 + 3) % 16], year: 1970 + (i * 7) % 50, title: `${WHAT[i % 10]} ${HOW[Math.floor(i / 10) % 8]} in case ${i + 1}` });
    const line = (w) => [`${w.who}, J. & ${w.second}, K. ${w.year} ${w.title}.`, "J. Test Mech. 310, 11-40."];
    /** A body page, then "References" and a numbered list, 24 to a page. */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."].map((t, i) => put(72, 700 - 14 * i, 10, t)).join("")];
        for (let at = 0; at < entries.length; at += 24) {
            let p = at ? "" : put(72, 740, 12, "References"), y = 715;
            entries.slice(at, at + 24).forEach(([a, b], i) => { p += put(72, y, 9, "[" + (at + i + 1) + "]") + put(94, y, 9, a); y -= 11; p += put(94, y, 9, b); y -= 15; });
            pages.push(p);
        }
        const n = pages.length, font = 3 + 2 * n;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + n + i) + " 0 R >>"),
            ...pages.map((p) => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    function article(w, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", w.title);
        it.setField("date", String(w.year));
        it.setField("publicationTitle", "Test Journal of Drops");
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: w.who, firstName: "J." }, { creatorType: "author", lastName: w.second, firstName: "K." }]);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-conn-" + item.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        if (entries.length) await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    async function note(html, parent) {
        const n = new Zotero.Item("note");
        n.libraryID = Zotero.Libraries.userLibraryID;
        if (parent) n.parentID = parent.id;
        n.setNote(html);
        await n.saveTx();
        made.push(n);
        return n;
    }
    const linkTo = (it, text) => `<a href="${Zotero.URI ? "zotero://select/library/items/" + it.key : ""}">${text}</a>`;
    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow();
    const $ = (sel) => now().win.document.querySelector(sel);
    const $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel));
    /** Everything worked out, read and drawn. */
    const still = (what = "at rest") => until(() => {
        const n = now(), box = n && n.map && n.map.box;
        // Drawn in the size it has now, unless it is not seen.
        return box && !n.busy && (!box.clientHeight || box.querySelector("svg").getAttribute("viewBox") === `0 0 ${box.clientWidth} ${box.clientHeight}`);
    }, what, 60000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const errors = [];
    const plain = (t) => t.replace(/[\u2066-\u2069]/g, "");

    async function shot(state, size) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const w = now().win, dir = PathUtils.join(out, "connections");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        if (size) { w.resizeTo(size[0], size[1]); await wvT.sleep(700); }   // fixed-wait: the window's new size and the map in it.
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(0, 0, w.innerWidth, w.innerHeight), 2, "white");
            const cv = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            cv.width = bmp.width; cv.height = bmp.height;
            cv.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    /** What was measured, in a file beside the pictures. */
    const told = [];
    async function tell(text) {
        const out = Services.env.get("WV_TEST_OUT");
        told.push(text);
        if (out) await IOUtils.writeUTF8(PathUtils.join(out, "measured-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), told.join("\n") + "\n");
    }

    before(async function () {
        calls.length = errors.length = unseen.length = made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnData", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        zp = win.ZoteroPane;
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        hub = article({ who: "Norwood", second: "Eskelund", year: 2014, title: "Drops that float on their own air film" }, DOI);
        // Works 0 to 79 are its references, every third of the first 78 in the library; works 100 to 399 cite it.
        const ownRef = Array.from({ length: OWN_REFS }, (_x, i) => i * 3);
        refs = ownRef.map((i) => article(work(i)));
        cites = Array.from({ length: OWN_CITING }, (_x, i) => article(work(100 + i * 7), "10.5555/wv-conn-" + (100 + i * 7)));
        // For the filters: two tags and a collection of invented names.
        for (const it of refs.slice(0, 6)) it.addTag("to read");
        for (const it of [...refs.slice(4, 8), ...cites.slice(0, 5)]) it.addTag("levitation");
        [lone, one] = [490, 491].map((i) => article(work(i)));
        await Zotero.DB.executeTransaction(async () => { for (const it of [hub, lone, one, ...refs, ...cites]) await it.save(); });
        made.push(hub, lone, one, ...refs, ...cites);
        await pdfOf(hub, Array.from({ length: REFS }, (_x, i) => line(work(i))));
        for (const it of refs.slice(0, PDF_REFS)) await pdfOf(it, []);
        // Citing paper k's list: HUB, the references of a number that k reaches, and a few of the citing papers.
        for (let k = 0; k < READ; k++) {
            await pdfOf(cites[k], [["Norwood, J. & Eskelund, K. 2014 Drops that float on their own air film.", "J. Test Mech. 1, 1-9."],
                ...ownRef.filter((_i, n) => k < 14 - n * 2 || (n * 5 + k) % 9 === 0).map((i) => line(work(i))),
                // Works in none of the libraries: a reference of HUB, and a paper only OpenAlex lists.
                ...(k < 4 ? [line(work(1))] : []), ...(k < 6 ? [line(work(101))] : []),
                // In 9, 8, ... 4 of these lists, and in no list of HUB.
                ...Array.from({ length: FAR }, (_x, n) => n).filter((n) => k < 9 - n).map((n) => line(work(480 + n))),
                ...cites.slice(READ, READ + 9).filter((_c, n) => k < 12 - n * 2).map((_c, n) => line(work(100 + (READ + n) * 7)))]);
        }
        await note(`<p>Compare with ${linkTo(refs[1], "this one")} and ${linkTo(refs[4], "that one")}.</p>`, hub);
        await note(`<h1>Plan of chapter 2</h1><p>Start from ${linkTo(hub, "Norwood")}.</p>`);
        await note(`<h1>Questions for the group</h1><p>See ${linkTo(hub, "Norwood")}.</p>`);
        await note(`<p>See ${refs.slice(8, 13).map((it, i) => linkTo(it, "paper " + i)).join(", ")}.</p>`, lone);
        await note(`<p>See ${linkTo(refs[8], "this one")}.</p>`, one);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        // Not the table a window of the spec before may have left: it is good for 30 s, whatever came since.
        wv._wvConnForget();
        wv._wvOaHold = null;
        const online = Array.from({ length: CITING }, (_x, i) => { const w = work(100 + i); return { id: "https://openalex.org/W66000" + (100 + i), doi: "https://doi.org/10.5555/wv-conn-" + (100 + i), display_name: w.title, publication_year: w.year,
            primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [w.who, w.second].map((n) => ({ author: { display_name: "J. " + n } })) }; });
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(10);   // fixed-wait: a network answer's delay
            const u = decodeURIComponent(url);
            const more = groups && groups(u);
            if (more) return more;
            if (/doi:.*wv-conn-hub/.test(u)) return { id: "https://openalex.org/W550001", doi: "https://doi.org/" + DOI, cited_by_count: CITING };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            if (!/cites:W550001/.test(u)) return { meta: { count: 0, next_cursor: null }, results: [] };
            // Without a key the pages after the first are asked for by their number (lib/cited-online.ts wvCoAsk).
            const per = Number((/per[-_]page=(\d+)/.exec(u) || [0, 200])[1]), nth = /[?&]page=(\d+)/.exec(u);
            const at = nth ? (Number(nth[1]) - 1) * per : Number((/cursor=p(\d+)/.exec(u) || [0, 0])[1]);
            return { meta: { count: CITING, next_cursor: at + per < CITING ? "p" + (at + per) : null }, results: online.slice(at, at + per) };
        };
        const log = Zotero.logError;
        c = { log };
        // Not Zotero's own, of a main window closed while its items list still draws (Zotero 10: renderHasAttachmentCell, an image gone).
        const its = (e) => /NS_ERROR_NOT_INITIALIZED/.test(String(e)) && /renderHasAttachmentCell@chrome:\/\/zotero\/content\/itemTreeRow\.js/.test(String(e && e.stack));
        // Zotero's own too, 10 and 11: a paper's file looked for, then its row drawn again by its number in a list that became shorter. Only with
        // Zotero's frames and no other, and said each time in the run's log. The list's `_renderItem` is called through Weavero's wrap
        // (filter-redraw.ts), which hands the row on as asked: these three frames, in this order, right above Zotero's own, are left out.
        const row = (e) => {
            const all = String((e && e.stack) || "").split("\n").filter(Boolean), ours = /^(wvWrapBase\d*\/<|wvRedrawWatch\d*\/<\/<|stub\d*)@.*\/index\.js:\d+:\d+$/;
            const at0 = all.findIndex((l) => /^_renderItem@chrome:\/\/zotero\/content\/itemTree\.js:/.test(l)) + 1;
            const through = at0 > 0 && all.slice(at0, at0 + 3).map((l) => (ours.exec(l) || ["", ""])[1].replace(/\d+/, "")).join() === "wvWrapBase/<,wvRedrawWatch/</<,stub";
            const frames = through ? [...all.slice(0, at0), ...all.slice(at0 + 3)] : all;
            if (!/^Attempting to get row data for a non-existant tree row \d+$/.test(String((e && e.message) || e))) return false;
            if (!frames.some((l) => /renderHasAttachmentCell/.test(l)) || !frames.every((l) => /@chrome:\/\/zotero\/content\//.test(l))) return false;
            globalThis.debug("[wv-test] connections-window: Zotero's own row error let pass in: " + at);
            return true;
        };
        // Zotero's own full-text indexing, plain text on a slow disk (Zotero 10, fulltext.js: "queues aren't draining"): not the window's.
        const zft = (e) => typeof e === "string" && /\/xpcom\/fulltext\.js/.test(String(new Error().stack));
        Zotero.logError = (e) => { if (!its(e) && !zft(e) && !row(e)) errors.push(String((e && (e.message || e.name)) || e) + "\n" + String((e && e.stack) || new Error().stack).split("\n").slice(0, 25).join("\n")); return log.call(Zotero, e); };
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        if (c) Zotero.logError = c.log;
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        Zotero.Prefs.clear("weavero.connectionsLegend");
        try { if (now()) now().win.close(); } catch (e) {}
        try { delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    // One case that stops half-way does not fail the next ones.
    beforeEach(async function () { try { await cardShut(); if (now() && now().sel) escape(); } catch (e) {} });
    // Each case answers for its own errors. What a case that does not look at them leaves is kept, with its name, for the last one.
    const unseen = /** @type {string[]} */ ([]);
    let at = "the first hook";
    beforeEach(function () { at = (this.currentTest && this.currentTest.title) || at; });
    afterEach(function () {
        const t = this.currentTest;
        if (t && t.state === "passed") unseen.push(...errors.map((e) => t.title + ": " + e));
        errors.length = 0;
    });
    /** The reference card, open here; and closed, with the click that would open one. */
    const cardUp = () => { const m = now().win.document.getElementById("wv-refs-menu"); return m && m.state === "open" && m.querySelector(".wv-refs-card") ? m : null; };
    const cardShut = async () => { if (!now()) return; now().map.cardOff(); const m = now().win.document.getElementById("wv-refs-menu"); if (m) { m.hidePopup(); await until(() => m.state === "closed", "the card closed"); } };

    // ---- what the cases read
    const R = () => now().round, nodeAt = (i) => R().node(i), state = () => now().map.state, size = (w, h) => now().win.resizeTo(w, h);
    const iOf = (it) => R().find("i" + it.id), byTitle = (t) => R().base.order.find((i) => nodeAt(i).title === t || nodeAt(i).tip.includes(t + "."));
    const spot = (i) => state().at.get(nodeAt(i).key), places = () => new Map(state().scene.spots.map((s) => [s.key, [s.x, s.y]]));
    const hubAt = () => state().scene.hub, angle = (s) => Math.atan2(s[1] - hubAt().y, s[0] - hubAt().x);
    /** How far out, as a part of the map: the map is wider than high. */
    const out = (s) => Math.hypot((s.x - hubAt().x) / state().scene.X, (s.y - hubAt().y) / state().scene.Y);
    /** The words of a row of the legend, those of the lines with " | " between them. */
    const legend = (row) => { const el = $(`.wv-conn-legend [data-row="${row}"]`); return plain(row === "lines" ? Array.from(el.querySelectorAll(".wv-conn-lines")).map((l) => l.textContent).join(" | ") : el.textContent).replace(/\s+/g, " ").trim(); };
    /** The legend's lines with `from` said as `to`: by how many px that is too long (over 0), or how many are left (under 0). */
    const longer = (from, to) => {
        const told = $('.wv-conn-legend [data-row="lines"] > .wv-conn-told'), spans = Array.from(told.querySelectorAll(".wv-conn-lines > span")), had = spans.map((s) => s.textContent);
        const hint = told.querySelector(".wv-conn-hint"), rests = hint && hint.style.display;
        if (hint) hint.style.display = "none";
        spans.forEach((s) => { s.textContent = plain(s.textContent).replace(from, to); });
        const over = spans.reduce((n, s) => n + s.scrollWidth - s.clientWidth, 0), left = Math.round(told.getBoundingClientRect().right - told.lastElementChild.getBoundingClientRect().right);
        spans.forEach((s, i) => { s.textContent = had[i]; });
        if (hint) hint.style.display = rests;
        return over || -left;
    };
    const cursor = () => $(".wv-conn-near > input"), cursorSays = () => plain(Array.from($(".wv-conn-near").childNodes).map((x) => x.textContent).join(" ")).replace(/ ,/g, ",").replace(/\s+/g, " ").trim();
    /** The cursor on so many papers, by its keys. */
    /** Said after the number, where some linked directly to the center are not drawn (how many: connections-speed.spec.js). */
    const less = () => (now().near.left ? `, ${now().near.left} linked directly not drawn` : "");
    const count = async (n) => { if (now().near.at === n) return; key(cursor(), n > now().near.at ? "End" : "Home"); await still(); for (let i = 0; i < 80 && now().near.at !== n; i++) key(cursor(), n > now().near.at ? "ArrowRight" : "ArrowLeft"); await still(); assert.strictEqual(now().near.at, n, "the cursor"); };
    const rowKeys = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").map((r) => r.dataset.key), rowOf = (key) => $$(".wv-conn-side .wv-conn-row").find((r) => r.dataset.key === key);
    const mouse = (type, s, more = {}) => { const { win: w, map } = now(), b = map.box.getBoundingClientRect(); map.box.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: b.left + s.x, clientY: b.top + s.y, ...more })); };
    const key = (el, k) => el.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true }));
    const escape = () => key(now().win.document.documentElement, "Escape"), headText = () => plain($(".wv-conn-n").textContent), tip = () => $(".wv-conn-tip"), tipSays = () => plain(tip().getAttribute("aria-label") || "");
    /** The rows of the box: their sign and their words. */
    const boxRows = () => $$(".wv-conn-box-row").map((r) => [r.dataset.sign, plain(r.children[1].textContent)]), row = (sign) => (boxRows().find((r) => r[0] === sign) || ["", ""])[1];
    /** An entry of a menu of the legend, the views or the list, chosen. */
    async function choose(button, entry) {
        press(button);
        const mi = await until(() => $(`menupopup [data-wv-conn-choice="${entry}"]`), "the entry " + entry);
        mi.doCommand();
        const pop = mi.closest("menupopup");
        pop.hidePopup();
        await until(() => !pop.isConnected || pop.state === "closed", "the menu closed");
        await still(entry);
    }
    const display = () => $('.wv-conn-views > [data-menu="display"]'), setTo = async (kind, entry) => { await choose(display(), kind + " " + entry); lies(kind + " " + entry); }, view = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await still(v); lies(v); };
    // The dots that cover another (by more than half a pixel), after every view and every entry of Display that any test here asks for.
    const covers = [], covering = () => {
        const l = state().scene ? state().scene.spots : [], out = [];
        for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const deep = l[i].r + l[j].r - Math.hypot(l[i].x - l[j].x, l[i].y - l[j].y); if (deep > 0.5) out.push([Math.round(deep * 10) / 10, l[i].name + " r " + l[i].r.toFixed(1), l[j].name + " r " + l[j].r.toFixed(1)]); }
        return out.sort((a, b) => b[0] - a[0]);
    };
    const lies = (what) => { const l = covering(); if (l.length) covers.push(`${what} (${state().scene.spots.length} dots, ${now().map.box.clientWidth} px): ${l.length}, the deepest ${l[0].join(", ")}`); };
    /** The list holds the papers of the map, no more and no fewer. */
    const same = (what) => assert.deepEqual(rowKeys().sort(), Array.from(state().at.keys()).sort(), what + ": the list = the map");
    /** No dot and no link's square is under the center's name. */
    function clear(what) {
        const m = now().map.mid, text = $(".wv-conn-name[data-hub]").getBoundingClientRect(), box = now().map.box.getBoundingClientRect();
        assert.isTrue(text.left - box.left >= m.x - 4 && text.right - box.left <= m.x + m.w + 4 && Math.abs((text.top + text.bottom) / 2 - box.top - m.y - m.h / 2) < 5, what + ": the name is where it was put");
        const under = state().scene.spots.filter((s) => Math.hypot(s.x - Math.max(m.x, Math.min(m.x + m.w, s.x)), s.y - Math.max(m.y, Math.min(m.y + m.h, s.y))) < s.r);
        assert.deepEqual(under.map((s) => s.key), [], what + ": dots under the center's name");
        const mid = $(".wv-conn-name[data-hub]").getBoundingClientRect();
        for (const q of $$(".wv-conn-square")) { const r = q.getBoundingClientRect(); assert.isTrue(r.right <= mid.left || r.left >= mid.right || r.bottom <= mid.top + 3 || r.top >= mid.bottom - 3, what + ": a square under the name"); }
    }
    /** Each arrow's head is at the paper cited. */
    function heads(what) {
        const at = (k) => (k === "hub" ? { ...hubAt(), r: 18 } : state().at.get(k)), lines = state().lines;
        const paths = $$(".wv-conn-map .wv-conn-head-at"), tips = (p) => p.getAttribute("d").split("M").filter((d) => !!d).map((d) => d.split(/[ ,LHVZ]/).map(Number));
        const nows = paths.filter((p) => p.hasAttribute("data-now")).reduce((n, p) => n + tips(p).length, 0), base = lines.slice(0, lines.length - nows), on = lines.slice(lines.length - nows);
        let n = 0;
        for (const [set, now2] of [[base, false], [on, true]]) for (const kind of ["references", "citing"]) {
            const ties = set.filter((t) => t.kind === kind), got = paths.filter((p) => p.dataset.kind === kind && p.hasAttribute("data-now") === now2).flatMap(tips);
            if (paths.filter((p) => p.dataset.kind === kind && p.hasAttribute("data-now") === now2).length > 1) continue;   // Two strengths: their order is not told apart here.
            assert.lengthOf(got, ties.length, what + ", " + kind);
            ties.forEach((t, i) => { const to = at(t.to), from = at(t.from), d = Math.hypot(got[i][0] - to.x, got[i][1] - to.y); n++; assert.isBelow(d, to.r + 6, `${what}: ${kind} ${t.from} -> ${t.to}`); assert.isBelow(d - to.r, Math.hypot(got[i][0] - from.x, got[i][1] - from.y) - from.r, "at its end: nearer to its edge, dots of two sizes may touch"); });
        }
        return n;
    }

    /** The paper in the center has the color of what the library has of it, as any other, and two rings in the text's; blue only says "no PDF". */
    function marked(kind) {
        const css = (el, k) => now().win.getComputedStyle(el)[k], mid = $$(".wv-conn-seed"), rings = $$(".wv-conn-seed-ring"), ink = css($(".wv-conn-name[data-hub]"), "fill");
        assert.lengthOf(mid, 1);
        assert.strictEqual(mid[0].getAttribute("data-wv-refs-kind"), kind);
        const same = $$(".wv-conn-dots").find((x) => x.getAttribute("data-wv-refs-kind") === kind);
        if (same) assert.strictEqual(css(mid[0], "color"), css(same, "color"), "the color of the others like it");
        assert.deepEqual(rings.map((r) => css(r, "stroke")), [ink, ink], "two rings");
        assert.lengthOf($$(".wv-conn-hub, .wv-conn-hub-ring"), 0, "no blue disc");
    }

    it("opens on a paper: around it the nearest papers, in the map and in the list; what was not asked is said", async function () {
        assert.isOk(wv._wvConnOpen(win, hub), "a window");
        await still();
        size(1100, 690);
        await until(() => $(".wv-conn").clientWidth > 1000, "wide");
        await still();
        // Asked by itself only when the setting says so (off in the suite's profile): what is missing is said, and can be asked.
        assert.lengthOf(calls, 0);
        assert.include($(".wv-conn-states").textContent, "Show the citing papers found only online");
        assert.notInclude($(".wv-conn-states").textContent, "Reading…");
        assert.isOk($(".wv-conn-states .wv-conn-press"), "a button for it");
        assert.strictEqual(R().dots[R().mid], "green", "fixture: the center has a PDF");
        marked("pdf");
        for (const x of $$(".wv-conn-legend > b, .wv-conn-legend-of > span, .wv-conn-only, .wv-conn-lines > span")) assert.isAtMost(x.scrollWidth, x.clientWidth + 1, "not cut: " + x.textContent);
        await shot("notasked");
        Zotero.Prefs.set(AUTO, true);
        wv._wvConnDraw();
        await until(() => R().direct.size >= REFS + 200, "a page of its list", 60000);
        await still();
        assert.lengthOf(asks(), 2, "the paper, then one page of its list");
        await wv._wvCbOnlineLoad(hub);
        await until(() => R().direct.size === REFS + CITING, "all its citing papers", 60000);
        await until(() => now().counted, "the libraries' lists too", 60000);
        await still();
        const { win: w } = now(), st = state();
        assert.strictEqual(w.document.title, "Connections");
        assert.include($(".wv-conn-paper").textContent, "Norwood");
        assert.strictEqual($(".wv-conn-paper > .wv-ref-where").textContent, "Test Journal of Drops", "its journal");
        assert.lengthOf(R().base.order, ALL, "every paper some way leads to");
        // 300 at first, of as many as the map holds; the cursor says how many, the zoom only how close one looks (MJT 2026-12-27).
        const all = st.scene.spots.length;
        assert.strictEqual(all, 300);
        assert.isOk(cursor());
        assert.strictEqual(cursorSays(), `Show 300 of ${ALL} papers${less()}`);
        assert.strictEqual(headText(), `${all} papers on the map`);
        same("open");
        assert.lengthOf($$(".wv-conn-papers > .wv-conn-row[data-link]"), 4, "its links first");
        if (all < ALL) assert.strictEqual(plain($(".wv-conn-foot").textContent), `${ALL - all} more, farther awayShow ${ALL - all} More`);
        clear("open");
        const b = now().map.box;
        assert.isTrue(st.scene.spots.every((s) => s.x - s.r > -1 && s.x + s.r < b.clientWidth + 1 && s.y - s.r > -1 && s.y + s.r < b.clientHeight + 1), "inside the map");
        const here = st.scene.spots.filter((s) => s.way & 2).length;
        // With its year where that fits, which this width and font decide (Ubuntu: 9 px too long).
        const who = longer(/Norwood(?: 2014)?/g, "Norwood 2014") > 0 ? "Norwood" : "Norwood 2014";
        assert.strictEqual(legend("lines"), `${who} cites 80 | 300 cite ${who}${here < 300 ? ` (${here} here)` : ""} | my links, notes`);
        // Its size: how many of the user's papers cite it.
        const [many, few] = [refs[0], refs[20]].map(iOf);
        assert.isAbove(R().base.cited[many], R().base.cited[few]);
        assert.isAbove(R().base.cited[many], 3);
        if (spot(many) && spot(few)) assert.isAbove(spot(many).r, spot(few).r - 1e-6, "and larger");
        assert.isBelow(st.ms, 200, "drawn at once");
        assert.isAtMost($$(".wv-conn-map > svg *").length, 90, "few elements, whatever the number of papers");
        assert.isAbove(heads("open"), 100);
        // With so many lines each is faint; those of the paper one points at are not.
        const lined = (what) => Number(w.getComputedStyle($(".wv-conn-map .wv-conn-tie" + what)).strokeOpacity);
        assert.isBelow(lined('[data-kind="references"]'), 0.3);
        now().map.show(nodeAt(many).key, false);
        assert.isAbove(lined("[data-now]"), 2 * lined('[data-kind="references"]'));
        now().map.show("");
        await tell("draw ms " + st.ms + ", names " + st.names.length + ", words " + $$(".wv-conn-word").map((x) => x.textContent).join(" | ") );
        await shot("open");
    });

    it("the nearer the stronger: a paper of nine ways stands nearer than one cited directly and nothing else", async function () {
        await still();
        const nine = byTitle(work(480).title), alone = R().base.order.filter((i) => R().direct.get(i) && spot(i)).pop();
        assert.isUndefined(R().direct.get(nine), "no direct link");
        assert.isBelow(out(spot(nine)), out(spot(alone)));
        const order = R().base.order, near = order.slice(0, 20).map((i) => out(spot(i))), last = order.slice(280, 300).map((i) => out(spot(i)));
        assert.isBelow(Math.max(...near), Math.min(...last), "the first of the list in the middle");
    });

    it("the papers made anew under the open window: each is found by its name before a word of it was asked, and a click takes it", async function () {
        await still();
        const r = R(), all = [...r.mids, ...r.order, ...r.apart], keys = all.map((i) => r.node(i).key), was = [r.nodes, r.at];
        /** As the round is when it was just made. */
        const anew = () => { r.nodes = new Map(); r.at = new Map(); };
        assert.isAbove(new Set(keys.map((k) => k[0])).size, 1, "fixture: papers of the library, others too: " + keys.slice(0, 5));
        try {
            anew();
            assert.deepEqual(keys.map((k) => r.find(k)), all);
            anew();
            for (const none of ["", "i0", "i999999999", "o", "onone", "references:none", "hub", "grp:linked::0"]) assert.strictEqual(r.find(none), -1, none);
            anew();
            const s = state().scene.spots.find((x) => !x.off);
            wv._wvConnSelect(s.key);
            assert.strictEqual(now().sel, s.key, "taken at once");
        } finally { [r.nodes, r.at] = was; wv._wvConnSelect(""); await still(); }
        assert.strictEqual(now().sel, "");
    });

    it("the same center twice: the same places", async function () {
        const was = places();
        wv._wvConnOpen(win, refs[1]);
        await until(() => now().item === refs[1].id, "another");
        await still();
        await shot("other");
        // How long the window's other work waits, while the map of 386 papers is made again.
        let last = Date.now(), gap = 0;
        const tick = win.setInterval(() => { const t = Date.now(); gap = Math.max(gap, t - last); last = t; }, 4);
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id, "back");
        await still();
        win.clearInterval(tick);
        await tell("longest hold while the map is made: " + gap + " ms");
        assert.deepEqual(Array.from(places()), Array.from(was));
        assert.isTrue($('.wv-conn-nav[data-step="-1"]').disabled);
        assert.isFalse($('.wv-conn-nav[data-step="1"]').disabled);
        assert.deepEqual(errors, []);
    });

    it("the cursor: from 300 to 40 and back, nobody turns or overtakes", async function () {
        const was = places(), s = cursor(), far = (m) => Array.from(m).sort((a, b) => Math.hypot(a[1][0] - hubAt().x, a[1][1] - hubAt().y) - Math.hypot(b[1][0] - hubAt().x, b[1][1] - hubAt().y)).map(([k]) => k);
        s.focus();
        for (let i = 0; i < 40 && now().shown.length > 40; i++) key(s, "ArrowLeft");
        await still();
        assert.lengthOf(now().shown, 40, "by tens");
        same("40");
        const few = places();
        for (const [k, p] of few) assert.closeTo(angle(p), angle(was.get(k)), 1e-6, "the same direction");
        assert.deepEqual(far(few), far(was).filter((k) => few.has(k)), "the same order");
        assert.strictEqual(now().win.document.activeElement, cursor(), "the slider keeps the focus");
        clear("40");
        await shot("forty");
        s.value = s.max;
        s.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await still();
        assert.isAbove(now().shown.length, 300);
        s.focus();
        while (now().shown.length > 300) key(s, "ArrowLeft");
        await still();
        assert.deepEqual(Array.from(places()), Array.from(was));
        // More of the list than of the map.
        press($(".wv-conn-foot .wv-conn-press"));
        await still();
        assert.lengthOf(rowKeys(), Math.min(ALL, 400));
        assert.lengthOf(now().shown, 300);
        key(s, "ArrowLeft"); key(s, "ArrowRight");
        await still();
        same("the cursor moved: the list goes with the map again");
        // The same in the other views, and with another paper in the center.
        for (let i = 0; i < 5; i++) key(s, "ArrowLeft");
        for (const v of ["time", "worked", "matters"]) { await view(v); assert.lengthOf(now().shown, 250, v); assert.strictEqual(cursorSays(), `Show 250 of ${ALL} papers${less()}`); }
        for (let i = 0; i < 5; i++) key(cursor(), "ArrowRight");
        await still();
        assert.lengthOf(now().shown, 300);
    });

    /** The box of paper `i`, up now, beside what the map draws and knows of it. */
    function boxed(i) {
        const w = now().win, css = (el, p) => w.getComputedStyle(el)[p], signs = boxRows().map((r) => r[0]), way = R().direct.get(i) || 0, order = ["references", "citing", "through", "size", "near", "works", "why"], n = nodeAt(i), kind = { green: "pdf", blue: "nopdf", ring: "web" }[n.dot];
        assert.deepEqual(signs, order.filter((x) => signs.includes(x)), "one order");
        assert.deepEqual([signs.includes("references"), signs.includes("citing")], [!!(way & 1), !!(way & 2)], "the arrows are the links to the center");
        assert.strictEqual(plain($(".wv-conn-box-who").textContent), n.cite);
        const dot = $(".wv-conn-box-dot");
        assert.strictEqual(dot.dataset.wvRefsKind, kind);
        if (kind !== "web") assert.strictEqual(css(dot, "backgroundColor"), css($(`.wv-conn-dots[data-wv-refs-kind="${kind}"]`), "fill"), "the dot's color is the map's");
        for (const k of ["references", "citing"]) {
            const line = $(`.wv-conn-box-row[data-sign="${k}"] line`), on = $(`.wv-conn-legend .wv-conn-arrow[data-kind="${k}"] line`);
            if (line && on) assert.deepEqual([css(line, "stroke"), css(line, "strokeDasharray")], [css(on, "stroke"), css(on, "strokeDasharray")], k + ": color and dash as in the Legend");
        }
        const near = $(".wv-conn-box-bar > i");
        assert.isOk(near, "how close it is, for every paper with a distance");
        const full = near.getBoundingClientRect().width / near.parentNode.clientWidth, m = /closer than (\d+) of (\d+)/.exec(row("near"));
        assert.approximately(full, m ? Number(m[1]) / Number(m[2]) : /^among the farthest/.test(row("near")) ? 0 : 1, 0.03, "the bar: " + row("near"));
        const works = $('.wv-conn-box-row[data-sign="works"]');
        if (works) assert.strictEqual(css(works.querySelector(".wv-conn-box-art"), "fill"), css(works, "color"), "what it cites itself: a neutral sign");
        const b = tip().getBoundingClientRect();
        assert.isAtMost(b.width, 320.5);
        for (const el of tip().querySelectorAll(".wv-conn-box-row > span:last-child, .wv-conn-box-who")) { const r = el.getBoundingClientRect(); assert.isTrue(r.left >= b.left && r.right <= b.right + 0.5, "inside: " + el.textContent); }
    }

    it("the pointer on a paper: what it is, how it is linked, what lies between lit", async function () {
        await still();
        const nine = byTitle(work(480).title), s = spot(nine);
        mouse("mousemove", s);
        await until(() => !tip().hidden, "its words");
        const said = tipSays().split("\n");
        assert.include(said[0], work(480).title);
        assert.include(said, "Linked through 9 papers");
        assert.isFalse(said.some((t) => /Lit:/.test(t)), "all that is linked to it is lit; the line of the ways says through how many: " + said.join(" / "));
        assert.include(said, "Size: cited by 9 of my papers");
        assert.strictEqual(row("through"), "9 papers link it to Norwood 2014");
        assert.strictEqual(row("size"), "9 of my papers cite it");
        assert.notInclude(boxRows().map((r) => r[0]), "references", "no arrow without a link to the center");
        assert.strictEqual(state().lit, nodeAt(nine).key);
        assert.isAbove(state().lines.length, state().scene.spots.filter((x) => x.way).length, "its ways drawn");
        heads("pointed at");
        await shot("tip");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        assert.isTrue(tip().hidden);
        assert.strictEqual(state().lit, "");
        const own = spot(iOf(refs[0]));
        mouse("mousemove", own);
        await until(() => !tip().hidden, "a direct one");
        assert.match(tipSays(), /Cited by Norwood 2014, and linked through \d+ papers/);
        assert.strictEqual(tip().querySelector(".wv-ref-pub").textContent, "Test Journal of Drops");
        boxed(iOf(refs[0]));
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        const n = $$(".wv-conn-square").length;
        assert.strictEqual(n, 4, "a square for each linked paper or note");
        mouse("mousemove", Array.from(state().squares.values())[0]);
        await until(() => !tip().hidden, "a link");
        assert.match(tipSays(), /Item Links|Backlinks/);
        assert.isTrue(boxRows().length > 0 && boxRows().every(([sign, t]) => sign === "links" && /^(Item Links|Backlinks)$/.test(t)), JSON.stringify(boxRows()));
        assert.isTrue(!!$(".wv-conn-box-icon") && !$(".wv-conn-box-dot"), "its own icon, no dot");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
    });

    it("a work in no library: its references are not known, at every size, and what its distance rests on", async function () {
        const nine = byTitle(work(480).title), out = () => now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        assert.strictEqual(nodeAt(nine).dot, "ring", "fixture");
        const says = async () => {
            out();
            await until(() => tip().hidden, "away");
            mouse("mousemove", spot(nine));
            await until(() => !tip().hidden, "its words");
            return [row("why"), tipSays().split("\n").find((t) => /own references/.test(t))];
        };
        const far = "Its own references are not known: its distance comes from the papers that cite it.", plainly = "Its own references are not known.";
        for (const e of ["shown", "notes", "same", "cited"]) { await setTo("size", e); await still(e); assert.deepEqual(await says(), [far, far], e); }
        await shot("norefs");
        for (const e of ["years", "none", "ways"]) { await setTo("dist", e); await still(e); const t = e === "ways" ? far : plainly; assert.deepEqual(await says(), [t, t], e); }
        out();
    });

    it("its words at once; swept over many, one drawing a frame; off the dots they stay a moment", async function () {
        const { win: w, map } = now(), dots = state().scene.spots, wait = wvT.sleep, out2 = () => map.box.dispatchEvent(new w.MouseEvent("mouseleave"));
        await still();
        const t0 = w.performance.now();
        mouse("mousemove", dots[5]);
        while (tip().hidden && w.performance.now() - t0 < 600) await wait(5);   // fixed-wait: how long it takes is what is looked at.
        const at = w.performance.now() - t0;
        assert.isBelow(at, 250, "no rest of half a second before them");
        let n = 0;
        const paint = map.paint;
        map.paint = function () { n++; return paint.apply(this, arguments); };
        try {
            for (const s of dots.slice(0, 200)) mouse("mousemove", s);
            assert.strictEqual(n, 0, "nothing drawn for those passed over");
            await until(() => state().lit === dots[199].key, "the last one");
            assert.isAtMost(n, 2, "drawn once, not 200 times");
            // On nothing, then on another: never dark between the two.
            mouse("mousemove", { x: 1, y: 1 });
            assert.isFalse(tip().hidden);
            mouse("mousemove", dots[7]);
            await until(() => state().lit === dots[7].key, "the next one");
            mouse("mousemove", { x: 1, y: 1 });
            await until(() => tip().hidden && !state().lit, "gone, off every dot");
        }
        finally { delete map.paint; }
        // With as many papers as the map holds.
        const had = now().near.at;
        await count(Math.min(now().near.most, now().near.of));
        assert.strictEqual(now().shown.length, Math.min(now().near.most, ALL));
        const took = [];
        for (const d of state().scene.spots.filter((_x, i) => i % 15 === 0)) { mouse("mousemove", d); await until(() => state().lit === d.key, "lit"); took.push(Math.round(state().hover * 10) / 10); }
        took.sort((a, b) => a - b);
        await tell(`words after ${Math.round(at)} ms; pointed at among ${now().shown.length} papers: drawn in ${took[took.length >> 1]} ms (median of ${took.length}), at most ${took[took.length - 1]}`);
        out2();
        await count(had);
    });

    it("one code for every line: orange and whole, the center or the paper pointed at cites that paper; purple and dashed, that paper cites one of them; the center's line keeps its color and is the thickest; the legend's Lines says those of the paper one is on, in the place of the center's", async function () {
        const about = () => $$('.wv-conn-legend [data-row="lines"] .wv-conn-lines').map((l) => plain(l.textContent)), ways = new Set(), rest = state().lines.slice();
        let unread = false;
        const box = $(".wv-conn-legend"), was = legend("lines"), high = box.getBoundingClientRect().height, shapes = new Map();
        for (const s of state().scene.spots.slice()) {
            mouse("mousemove", s);
            await until(() => state().lit === s.key, "lit");
            const own = state().lines.filter((l) => l.own), said = $$(".wv-conn-lines").map((l) => l.dataset.kind);
            for (const l of state().lines) assert.include(["references", "citing"], l.kind, "no third kind");
            // Seen from the paper pointed at.
            for (const l of own) assert.strictEqual(l.kind, l.from === s.key ? "references" : "citing");
            assert.strictEqual(box.getBoundingClientRect().height, high, "the map does not move");
            assert.deepEqual(said, ["references", "citing"], "its own alone");
            const [c1, c2] = about(), key = (l) => l.from + l.kind + l.to, mine = state().lines.filter((l) => l.main), i = R().find(s.key), [n1, n2] = [1, 2].map((w) => Array.from(R().g.to.subarray(R().g.off[i], R().g.off[i + 1])).filter((_k, at) => R().g.way[R().g.off[i] + at] & w).length);
            assert.match(c1, R().read(i) ? new RegExp(`^(\\S.* cites|It cites) ${n1 || "(0|no paper known here)"}\\b`) : (s.way & 2 ? /^\S.* cites Norwood( 2014)?; the rest is not known$/ : /^what .+ cites is not known$/));
            // The only one that cites it is the center: its name in the place of the number.
            const sole = n2 === 1 && !!(s.way & 1);
            assert.match(c2, sole ? /^Norwood( 2014)? cites it$/ : n2 ? new RegExp(`^${n2} cites? it`) : /^No paper known here cites it/);
            assert.strictEqual(/, Norwood( 2014)? among them/.test(c1), !!(s.way & 2) && R().read(i), "the center among those it cites: " + c1);
            assert.strictEqual(/, Norwood( 2014)? among them/.test(c2), !!(s.way & 1) && !sole, "the center among those that cite it: " + c2);
            unread = unread || (!R().read(i) && !!(s.way & 2));
            // From the center, as when no paper is pointed at.
            assert.deepEqual(mine.map(key).sort(), rest.filter((l) => l.from === s.key || l.to === s.key).map(key).sort());
            assert.deepEqual(mine.map((l) => l.kind).sort(), [...(s.way & 2 ? ["citing"] : []), ...(s.way & 1 ? ["references"] : [])]);
            for (const l of state().lines) assert.isTrue(l.from === "hub" ? l.kind === "references" : l.to !== "hub" || l.kind === "citing");
            const wide = (sel) => $$(".wv-conn-map .wv-conn-tie" + sel).map((p) => parseFloat(now().win.getComputedStyle(p).strokeWidth));
            if (s.way) assert.isAbove(Math.min(...wide("[data-main]")), Math.max(...wide(":not([data-main])"), 0), "the thickest");
            if (!ways.has(s.way)) { ways.add(s.way); await shot("way-" + s.way); }
            if (!own.length) continue;
            // By parts of a pixel: less than one too few already puts the "…".
            for (const x of $$(".wv-conn-lines > span")) { const r = x.ownerDocument.createRange(); r.selectNodeContents(x); assert.isAtMost(r.getBoundingClientRect().width, x.getBoundingClientRect().width + 0.1, "not cut: " + x.textContent); }
            // The shape says how the two are linked: the arrows at each paper in between.
            for (const l of own) {
                const k = l.from === s.key ? l.to : l.from, mid = state().lines.find((x) => !x.own && x !== l && [x.from, x.to].includes(k) && [x.from, x.to].includes("hub"));
                // Not linked to the center: its own line alone.
                if (!mid) { assert.strictEqual(state().at.get(k).way, 0); shapes.set("far", (shapes.get("far") || 0) + 1); continue; }
                const shape = l.kind === mid.kind ? (l.kind === "references" ? "shared" : "both") : "chain";
                shapes.set(shape, (shapes.get(shape) || 0) + 1);
                if (shapes.get(shape) === 1) await shot("two-" + shape);
            }
            // Between the lines and their heads: the gaps; the dots over them.
            const order = Array.from(now().map.box.querySelectorAll('[data-layer="lines"] > path')).map((p) => p.getAttribute("class"));
            assert.strictEqual(order.filter((c) => c === "wv-conn-gap").length, 1);
            assert.isTrue(order.indexOf("wv-conn-gap") > order.lastIndexOf("wv-conn-tie") && order.indexOf("wv-conn-gap") < order.indexOf("wv-conn-head-at"));
            if (["shared", "both", "chain"].every((x) => shapes.has(x)) && [0, 1, 2, 3].every((x) => ways.has(x)) && unread) break;
        }
        await tell("lines of two papers: " + JSON.stringify(Array.from(shapes)));
        assert.isAbove(shapes.size, 0, "one with papers in between");
        assert.includeMembers(Array.from(ways), [0, 1, 2], "each way of being linked to the center");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        await until(() => !state().lit, "gone");
        assert.strictEqual(legend("lines"), was, "the center's again");
    });

    it("pointed at and selected are one view: the same papers lit, the same lines in the same colors, the same words in the legend; the line to the center is as it was at rest", async function () {
        const seen = new Set(), rest = state().lines.slice(), dirs = (k) => rest.filter((l) => l.from === k || l.to === k).map((l) => l.from + l.kind + l.to).sort();
        const look = () => ({ lit: Array.from(state().about.lit).sort(), ties: state().about.ties.map((t) => [t.from, t.to, t.kind, !!t.own].join()).sort(), legend: legend("lines"),
            drawn: $$(".wv-conn-map [data-layer='lines'] > [data-now]").map((p) => p.getAttribute("class") + p.dataset.kind + p.hasAttribute("data-own") + p.getAttribute("d")) });
        assert.isEmpty(state().lit, "fixture: at rest");
        // First those with the most links, then some of all.
        const all = state().scene.spots.slice(), R0 = R(), deg = (s) => { const i = R0.find(s.key); return R0.g.off[i + 1] - R0.g.off[i]; }, by = all.slice().sort((a, b) => deg(b) - deg(a));
        for (const s of [...by.slice(0, 4), ...all.filter((_s, n) => n % 9 === 0)]) {
            mouse("mousemove", s);
            await until(() => state().lit === s.key, "lit");
            const a = look(), about = state().about;
            if (!seen.size) { await shot("one-hover"); await tell(`most links: ${deg(s)}, lit ${a.lit.length}, lines ${a.ties.length}, hover ${Math.round(state().hover * 10) / 10} ms`); }
            now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
            mouse("mousedown", s);
            mouse("click", s);
            now().map.cardOff();
            await still();
            assert.strictEqual(now().sel, s.key);
            assert.deepEqual(look(), a);
            if (!seen.size) await shot("one-click");
            assert.deepEqual(about.ties.filter((t) => !t.own && (t.from === s.key || t.to === s.key)).map((l) => l.from + l.kind + l.to).sort(), dirs(s.key), "its line to the center does not turn");
            // Every paper of the map that is linked to it is lit, with its line.
            const i = R0.find(s.key), linked = Array.from(R0.g.to.subarray(R0.g.off[i], R0.g.off[i + 1])).filter((k) => k !== R0.mid && now().shown.includes(k)).map((k) => nodeAt(k).key);
            assert.deepEqual(a.lit, [s.key, ...linked].sort());
            for (const k of linked) {
                const t = about.ties.filter((x) => x.own && (x.from === k || x.to === k)), way = state().at.get(k).way;
                assert.isAtLeast(t.length, 1);
                for (const x of t) seen.add(!way ? "far" : (way & 1) === (x.kind === "references" ? 1 : 0) ? "shared" : "chain");
            }
            if (s.way) seen.add("direct");
            escape();
            await until(() => !state().lit, "let go");
        }
        assert.includeMembers(Array.from(seen), ["direct", "shared", "chain", "far"]);
    });

    it("a click opens the reference card beside the dot, its words gone; the next dot takes one click; a double-click opens the PDF and no card", async function () {
        const w = now().win, i = iOf(refs[0]), s = spot(i), opened = [], shown = [], focus = win.focus;
        const see = (e) => { if (e.target.id === "wv-refs-menu") shown.push(1); };
        w.addEventListener("popupshown", see, true);
        try {
            mouse("mousemove", s);
            await until(() => !tip().hidden, "its words");
            const mine = nodeAt(i).key, named = () => state().names.includes(mine);
            assert.isFalse(named(), "its words say its name");
            now().map.show(mine, false);
            assert.isTrue(named(), "pointed at in the list, without words: its name beside the dot");
            now().map.show(mine);
            assert.isFalse(named(), "with them again");
            const said = tipSays().split("\n").filter((t) => /^(Size|Closer|Cited by|Cites|Linked)/.test(t));
            assert.isAbove(said.length, 1, "fixture");
            // As large as the last one seen: with that its place is chosen.
            const asked = { ...now().map.size };
            mouse("click", s);
            assert.strictEqual(now().sel, nodeAt(i).key, "selected at once");
            assert.isTrue(tip().hidden, "one of the two, not both");
            const m = await until(cardUp, "its card");
            assert.include(m.textContent + Array.from(m.querySelectorAll("[label]")).map((x) => x.getAttribute("label")).join(), nodeAt(i).title.slice(0, 20));
            for (const t of said) assert.include($$(".wv-conn-card-note").map((x) => plain(x.textContent)), t, "said in the panel");
            // The map answers beside it: the words of another paper, in a moment, and none of them under it.
            const other = spot(iOf(refs[2])), off = () => { const t = tip().getBoundingClientRect(), c = m.getOuterScreenRect(), l = c.left - w.mozInnerScreenX, o = c.top - w.mozInnerScreenY; return t.right <= l || t.left >= l + c.width || t.bottom <= o || t.top >= o + c.height; };
            mouse("mousemove", other);
            assert.isTrue(tip().hidden, "not at once: one may be on the way to the card");
            await until(() => !tip().hidden, "the other paper's words, with the card up");
            assert.include(tipSays(), nodeAt(iOf(refs[2])).title.slice(0, 20), "that paper's");
            assert.isTrue(off(), "beside the card, not under it");
            assert.strictEqual(m.state, "open", "the card stays");
            assert.strictEqual(now().sel, mine, "and its paper selected");
            await shot("card-beside");
            // Its own paper has the card.
            mouse("mousemove", s);
            await until(() => tip().hidden, "the words gone");
            await wvT.sleep(250);   // fixed-wait: that nothing comes.
            assert.isTrue(tip().hidden, "one of the two for its own paper");
            // A menu of the card's own: it alone speaks.
            const copy = m.querySelector('menu[data-wv-refs-act="copy-as"]'), menu = copy.querySelector(":scope > menupopup");
            copy.dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, cancelable: true, view: w, button: 0 }));
            await until(() => menu.state === "open", "Copy As");
            mouse("mousemove", other);
            await wvT.sleep(250);   // fixed-wait: that nothing comes.
            assert.isTrue(tip().hidden, "no words with a menu up");
            menu.hidePopup();
            await until(() => menu.state === "closed", "its menu closed");
            assert.strictEqual(m.state, "open", "the card is still there");
            assert.isFalse(named(), "its card says its name");
            // It lies on the map, off its dot.
            const r = m.getOuterScreenRect(), b = now().map.box.getBoundingClientRect(), x = w.mozInnerScreenX + b.left + s.x, y = w.mozInnerScreenY + b.top + s.y;
            await tell("card " + JSON.stringify([r.left - w.mozInnerScreenX - b.left, r.top - w.mozInnerScreenY - b.top, r.width, r.height].map(Math.round)) + " beside " + JSON.stringify([s.x, s.y].map(Math.round)) + " of " + b.width + " x " + b.height);
            assert.isFalse(x > r.left && x < r.right && y > r.top && y < r.bottom, "its dot is seen");
            // Over the title and the search it goes only when the center or its dot would be under it all over the map.
            const foot = w.innerHeight - b.top, under = now().map.beside(mine, now().map.acts.about(mine, true), asked.w, asked.h, { left: 0, top: 0, right: b.width >= asked.w + 60 ? b.width : w.innerWidth - b.left, bottom: foot });
            const on = (q) => q.x + 8 > under[0] && q.x - 8 < under[0] + asked.w && q.y + 8 > under[1] && q.y - 8 < under[1] + asked.h, high = Math.round(r.top - w.mozInnerScreenY - b.top);
            await tell("card asked " + JSON.stringify(asked) + ", its best place on the map " + JSON.stringify(under.map(Math.round)) + ", it is at " + high);
            if (asked.h + 8 <= foot && !on(s) && !on(state().scene.hub)) assert.isAtLeast(high, 0, "on the map, not over the title and the search");
            assert.strictEqual(m.getAttribute("consumeoutsideclicks"), "false", "a press beside it is a press");
            await shot("card");
            // As the press beside it does.
            m.hidePopup();
            await until(named, "the card gone, its name is back");
            // A card where the other paper's words would go: they go elsewhere, off it.
            const at = () => { const t = tip().getBoundingClientRect(); return [t.left, t.top, t.right, t.bottom].map(Math.round); };
            mouse("mousemove", other);
            await until(() => !tip().hidden, "its words, no card up");
            const free = at();
            mouse("mousemove", { x: 2, y: 2 });
            await until(() => tip().hidden, "gone");
            // Of a third paper: the card of the same one stays closed for 2 s after a press (connections-card.ts, open).
            now().map.acts.card(nodeAt(iOf(refs[1])).key, [w.mozInnerScreenX + free[0], w.mozInnerScreenY + free[1]]);
            const m2 = await until(cardUp, "a card there"), lies = () => { const c = m2.getOuterScreenRect(), l = c.left - w.mozInnerScreenX, o = c.top - w.mozInnerScreenY; return [l, o, l + c.width, o + c.height].map(Math.round); };
            const meet = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1];
            assert.isTrue(meet(free, lies()), "fixture: the card lies there: " + JSON.stringify([free, lies()]));
            mouse("mousemove", other);
            await until(() => !tip().hidden, "its words, with that card up");
            await tell("words " + JSON.stringify(free) + " alone, " + JSON.stringify(at()) + " with the card " + JSON.stringify(lies()));
            assert.isFalse(meet(at(), lies()), "off the card: " + JSON.stringify([at(), lies()]));
            mouse("mousemove", { x: 2, y: 2 });
            m2.hidePopup();
            await until(() => m2.state === "closed", "closed");
            const j = iOf(refs[2]);
            mouse("mousedown", spot(j));
            mouse("click", spot(j));
            assert.strictEqual(now().sel, nodeAt(j).key);
            await until(cardUp, "that one's card");
            // The press that closes it on the empty map lets the paper go too: the click brought both (MJT 2026-12-27).
            now().win.document.getElementById("wv-refs-menu").hidePopup();
            mouse("mousedown", { x: 2, y: 2 });
            mouse("click", { x: 2, y: 2 });
            assert.strictEqual(now().sel, "", "one press");
            const real = Object.getOwnPropertyDescriptor(wv, "_wvRefsViewItem"), n = shown.length;
            wv._wvRefsViewItem = async (_el, ids) => { opened.push(ids[0]); return true; };
            win.focus = () => {};
            try {
                mouse("mousedown", s); mouse("click", s, { detail: 1 }); mouse("mousedown", s, { detail: 2 }); mouse("click", s, { detail: 2 }); mouse("dblclick", s, { detail: 2 });
                await until(() => opened.length, "opened");
                await wvT.sleep(400);   // fixed-wait: that no card comes.
            }
            finally { win.focus = focus; if (real) Object.defineProperty(wv, "_wvRefsViewItem", real); else delete wv._wvRefsViewItem; }
            assert.deepEqual(opened, [refs[0].id]);
            assert.lengthOf(shown, n, "no card flashed");
            escape();
            // In the list: the dot opens it and selects nothing; Shift+Enter on the row too.
            const row = rowOf(nodeAt(i).key);
            press(row.querySelector(".wv-conn-dot"));
            await until(cardUp, "from the row's dot");
            assert.strictEqual(now().sel, "");
            await cardShut();
            const list = $(".wv-conn-side > .wv-conn-papers");
            list.focus();
            key(list, "Home");
            const to = now().list.listed.findIndex((k) => state().at.has(k));
            for (let k = 0; k < to; k++) key(list, "ArrowDown");
            list.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true, cancelable: true }));
            await until(cardUp, "from the keyboard");
            await cardShut();
        }
        finally { w.removeEventListener("popupshown", see, true); }
        assert.deepEqual(errors, []);
    });

    // MJT 2026-12-31, "Positioning and size feel strange": it stood at the map's edge, 600 px from its dot, where it hid no line.
    it("the box of each paper stands beside its dot, wherever that is on the map; farther only where the center is in the way", async function () {
        const b = now().map.box, far = [], off = [], HUB = 19;   // the center's dot and 4 px around it (connections-round.ts beside)
        /** How near to the dot `p` a box `w` wide and `h` high can be that covers neither the center, nor its name, nor the dot, nor the dot's name. */
        const nearest = (key, p, w, h) => {
            const hub = hubAt(), m = now().map.mid, free = [{ x: hub.x - HUB, y: hub.y - HUB, w: 2 * HUB, h: 2 * HUB }, m, { x: p.x - p.r - 2, y: p.y - p.r - 2, w: 2 * p.r + 4, h: 2 * p.r + 4 }];
            let d = Infinity;
            for (let x = 4; x <= b.clientWidth - w - 4; x += 4) for (let y = 4; y <= b.clientHeight - h - 4; y += 4) {
                const at = Math.hypot(Math.max(x - p.x, 0, p.x - x - w), Math.max(y - p.y, 0, p.y - y - h)) - p.r;
                if (at < d && !free.some((f) => f.x < x + w && f.x + f.w > x && f.y < y + h && f.y + f.h > y) && !now().map.byName.under(key, x, y, w, h)) d = at;
            }
            return d;
        };
        try {
            for (const s of state().scene.spots.filter((p) => !p.off)) {
                now().map.show(s.key);
                const t = tip(), p = state().at.get(s.key), l = t.offsetLeft, o = t.offsetTop;
                assert.isFalse(t.hidden, "fixture: its words");
                far.push(Math.hypot(Math.max(l - p.x, 0, p.x - l - t.offsetWidth), Math.max(o - p.y, 0, p.y - o - t.offsetHeight)) - p.r);
                const d = far[far.length - 1];
                // In a small window the center and its name fill much of the map (GitHub's Windows, 2027-01-01: 193 px, where a limit of 160 was written here).
                if (d > 18) { const n = nearest(s.key, p, t.offsetWidth, t.offsetHeight); off.push(Math.round(d) + " px, " + Math.round(n) + " at the nearest"); if (d > n + 24) off.push("TOO FAR: " + s.name); }
            }
        }
        finally { now().map.quiet(); }
        far.sort((x, y) => x - y);
        await tell("box to dot, " + far.length + " papers on " + b.clientWidth + " x " + b.clientHeight + ": middle " + Math.round(far[far.length >> 1]) + ", farthest " + Math.round(far[far.length - 1]) + " px; " + off.join("; "));
        assert.isAbove(far.length, 10, "fixture");
        assert.isAtLeast(far.filter((d) => d <= 18).length, far.length * 0.75, "beside its dot: " + far.map(Math.round).join());
        assert.deepEqual(off.filter((x) => x.startsWith("TOO FAR")), [], "farther only where the center is in the way: " + off.join("; "));
    });

    // MJT 2026-12-27: "One click brings both: fix the lines around that point and show the popup. So escape should discard both at once also."
    it("one Escape shuts the card and lets go the paper its click selected, by the years too; a menu of the card's takes the first; a card opened over a selected paper leaves that one", async function () {
        const w = now().win, map = () => now().map.box, field = $(".wv-conn-find > input"), a = nodeAt(iOf(refs[0])).key, b = nodeAt(iOf(refs[2])).key;
        const esc = () => wvT.realKey(w, "Escape"), gone = (m, what) => until(() => m.state === "closed", what), sel = () => now().sel;
        /** A click on the dot of `k`: selected, and its card. */
        const click = async (k) => { const s = state().at.get(k); mouse("mousedown", s); mouse("click", s, { detail: 1 }); assert.strictEqual(sel(), k, "selected"); return until(cardUp, "its card"); };
        await wvT.waitFor(() => Services.focus.activeWindow === w || (w.focus(), null), 3000, 100);
        try {
            field.focus();
            field.value = "e";
            field.dispatchEvent(new w.Event("input", { bubbles: true }));
            await until(() => now().filter.text === "e" || now().filter.q === "e" || JSON.stringify(now().filter).includes('"e"'), "a filter");
            await still();
            assert.isTrue(state().at.has(a) && state().at.has(b), "fixture: both pass the filter");
            const filter = JSON.stringify(now().filter), papers = now().pass.length;
            for (const view of ["matters", "time"]) {
                press($(`.wv-conn-views [data-view="${view}"]`));
                await still();
                const m = await click(a);
                esc();
                await gone(m, view + ": the card");
                assert.strictEqual(sel(), "", view + ": and the paper, with the one key");
                assert.strictEqual(state().lit, "", view + ": no line stays");
                assert.isTrue($(".wv-conn-card").hidden, view + ": the list is back at the right");
                assert.strictEqual(w.document.activeElement, map(), view + ": the keyboard is on the map");
            }
            press($('.wv-conn-views [data-view="matters"]'));
            await still();
            // A menu of the card's own first, alone.
            let m = await click(a);
            const copy = m.querySelector('menu[data-wv-refs-act="copy-as"]'), menu = copy.querySelector(":scope > menupopup");
            copy.dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, cancelable: true, view: w, button: 0 }));
            await until(() => menu.state === "open", "Copy As");
            esc();
            await gone(menu, "its menu");
            assert.strictEqual(m.state, "open", "the card stays");
            assert.strictEqual(sel(), a, "and the paper");
            esc();
            await gone(m, "then the card");
            assert.strictEqual(sel(), "", "with the paper");
            // From the list a card selects nothing, and takes nothing away: what was selected before it stays.
            m = await click(a);
            m.hidePopup();
            await gone(m, "closed, not by the key");
            assert.strictEqual(sel(), a, "fixture: selected, no card");
            now().map.acts.card(b, [w.mozInnerScreenX + 40, w.mozInnerScreenY + 40]);
            m = await until(cardUp, "the card of another paper");
            esc();
            await gone(m, "that card");
            assert.strictEqual(sel(), a, "the one selected before it");
            // The press on the empty map closes that card, and no more, as the key.
            await wvT.sleep(200);   // fixed-wait: a press later than what closed the last one.
            now().map.acts.card(b, [w.mozInnerScreenX + 40, w.mozInnerScreenY + 40]);
            m = await until(cardUp, "again");
            m.hidePopup();
            mouse("mousedown", { x: 2, y: 2 });
            mouse("click", { x: 2, y: 2 });
            assert.strictEqual(sel(), a, "nor does the press");
            esc();
            assert.strictEqual(sel(), "", "no card: the key lets it go");
            // Before the card is there: none comes after.
            const s = state().at.get(a);
            mouse("mousedown", s);
            mouse("click", s, { detail: 1 });
            esc();
            assert.strictEqual(sel(), "");
            await wvT.sleep(400);   // fixed-wait: that no card comes.
            assert.isNull(cardUp(), "no card for a paper let go");
            assert.strictEqual(JSON.stringify(now().filter), filter, "the filters are as they were");
            assert.strictEqual(now().pass.length, papers);
            assert.strictEqual(field.value, "e");
        }
        finally {
            await cardShut();
            if (sel()) escape();
            wv._wvConnClear();
            press($('.wv-conn-views [data-view="matters"]'));
            await still();
        }
        assert.deepEqual(errors, []);
    });

    it("the rows: author, title, journal, the word of a direct link; without one, its tooltip begins with it", async function () {
        const texts = rowKeys().map((k) => { const i = R().find(k), r = rowOf(k); return { n: nodeAt(i), way: R().direct.get(i) || 0, r, cited: R().base.cited[i] }; });
        for (const { n, way, r, cited } of texts) {
            const two = r.querySelector(":scope > div + div");
            assert.notMatch(r.textContent, /unknown/i);
            const where = n.where.pub + n.where.nums;
            assert.strictEqual(!!two, !!(where || way || cited), "a second line only when it says something");
            if (!two) continue;
            assert.strictEqual(two.querySelector(".wv-ref-where").textContent, where, "its journal, volume, issue and pages, or nothing");
            assert.strictEqual(plain(two.textContent).slice(where.length), (way & 1 ? "cited by Norwood" : "") + (way & 2 ? "cites Norwood" : "") + (cited ? `cited by ${cited} of my papers` : ""));
        }
        const first = texts.find((t) => !t.way).r;
        first.dispatchEvent(new (now().win.MouseEvent)("mouseover", { bubbles: true }));
        assert.match(plain(first.title), /\nNot a direct citation\. Linked through \d+ papers/);
        assert.strictEqual(state().lit, first.dataset.key, "its dot lit");
        assert.isTrue(tip().hidden, "without the words of the map");
        $(".wv-conn-papers").dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        assert.strictEqual(state().lit, "");
        // The keyboard: the arrows light a paper, Enter selects it.
        const rows = $(".wv-conn-side > .wv-conn-papers");
        rows.focus();
        key(rows, "End");
        assert.strictEqual(state().lit || rowKeys().pop(), rowKeys().pop());
        key(rows, "Home");
        for (let i = 0; i < 4; i++) key(rows, "ArrowDown");
        assert.strictEqual(state().lit, rowKeys()[0], "past its links, the nearest paper");
        key(rows, "Enter");
        assert.strictEqual(now().sel, rowKeys()[0] || now().sel);
        assert.isNotEmpty(now().sel);
        escape();
        assert.strictEqual(now().sel, "");
        assert.strictEqual(now().win.document.activeElement, rows, "back in the list");
    });

    it("the order of the list", async function () {
        const sort = $(".wv-conn-side-head .wv-conn-choice"), near = rowKeys();
        await choose(sort, "new");
        const years = rowKeys().map((k) => R().year(R().find(k)));
        assert.deepEqual(years, years.slice().sort((a, b) => b - a));
        await choose(sort, "cited");
        const n = rowKeys().map((k) => R().base.cited[R().find(k)]);
        assert.deepEqual(n, n.slice().sort((a, b) => b - a));
        await choose(sort, "near");
        assert.deepEqual(rowKeys(), near);
    });

    const labels = () => $$(".wv-conn-act").map((b) => b.dataset.act);
    /** The selected paper's name lies on no dot; where the map has no such place within 31 px of its own dot, at some heights of the window (GitHub's
     *  macOS, 2026-12-28), on none that it is linked to. */
    const onNoDot = (what) => {
        const m = now().map, n = $(".wv-conn-map [data-layer='now'] .wv-conn-name"), x = Number(n.getAttribute("x")), foot = Number(n.getAttribute("y")) + 2, wide = n.getComputedTextLength(), its = spot(R().find(now().sel));
        const under = (x0, foot0) => state().scene.spots.filter((s) => s.key !== now().sel && s.x + s.r > x0 && s.x - s.r < x0 + wide && s.y + s.r > foot0 - 11 && s.y - s.r < foot0);
        const on = under(x, foot), lit = state().about.lit, W = m.box.clientWidth, H = m.box.clientHeight, r = its.r + 3;
        assert.deepEqual(on.filter((s) => lit.has(s.key)).map((s) => s.name), [], what + ": dots it is linked to under " + n.textContent);
        if (!on.length) return;
        // The places the name may have, nearest first (besideAt, lib/conn-map.ts): each lies on a dot, on words, or outside.
        const free = [];
        for (let far = 1; far <= 31; far += 5) for (const [px, py] of [[-wide / 2, r + far], [-wide / 2, -r - far - 14], [r + 2 + far, -7], [-r - 2 - far - wide, -7], [r + 2, -14 - far], [-r - 2 - wide, -14 - far], [r + 2, far], [-r - 2 - wide, far]]) {
            const x0 = Math.max(2, Math.min(W - wide - 2, its.x + px)), y0 = its.y + py;
            if (y0 < 0 || y0 + 14 > H || (x0 < its.x + r && x0 + wide > its.x - r && y0 < its.y + r && y0 + 14 > its.y - r)) continue;
            if (state().scene.spots.some((s) => s.key !== now().sel && s.x + s.r + 3 > x0 && s.x - s.r - 3 < x0 + wide && s.y + s.r + 1 > y0 && s.y - s.r - 1 < y0 + 14)) continue;
            if (!m.boxes.some((b) => x0 < b.x + b.w + 3 && b.x < x0 + wide + 3 && y0 < b.y + b.h && b.y < y0 + 14)) free.push([Math.round(x0), Math.round(y0)]);
        }
        assert.deepEqual(free, [], `${what}: ${n.textContent} on ${on.length} dots, map ${W} x ${H}, and these places were free`);
    };
    it("a click selects: what it cites and what cites it, its card, the legend's name and numbers; Escape gives the center's back", async function () {
        const i = iOf(cites[0]), was = legend("lines"), at = places();
        mouse("click", spot(i));
        await still();
        now().map.cardOff();
        assert.strictEqual(now().sel, nodeAt(i).key);
        assert.isFalse($(".wv-conn-card").hidden);
        assert.isTrue($(".wv-conn-side > .wv-conn-papers").hidden, "in place of the list");
        assert.strictEqual($(".wv-conn-card-title").textContent, work(100).title);
        assert.include($(".wv-conn-card-of").textContent, "Test Journal of Drops");
        assert.deepEqual(labels(), ["open", "goto", "show", "center", "seed"]);
        const [a, b] = $$(".wv-conn-part-head").map((h) => plain(h.children[1].textContent)), two = /It cites (\d+)/.exec(a);
        assert.match(legend("lines"), new RegExp(`^(Gildenhart( \\d{4})?|It) cites ${two[1]}, Norwood( 2014)? among them`), "its own, as while it is only pointed at");
        assert.match(b, /cites? it/);
        // The center in "It cites": its arrow is the one of its line on the map, which says that this paper cites the center.
        const inList = $$(".wv-conn-part")[0].querySelector(`.wv-conn-row[data-key="${nodeAt(R().mid).key}"]`), line0 = state().lines.find((l) => l.from === nodeAt(i).key && l.to === "hub");
        assert.strictEqual(line0.kind, "citing");
        if (inList) { assert.include(plain(inList.textContent), "the center"); assert.isOk(inList.querySelector(`[data-kind="citing"]`), "in the color of that line"); }
        assert.isAbove(heads("selected"), 10);
        const [mine, mid] = [$(".wv-conn-map [data-layer='now'] .wv-conn-name"), $(".wv-conn-name[data-hub]")].map((x) => x.getBoundingClientRect());
        // Lines of text 13 px apart, or side by side.
        const line = (x) => Number(x.getAttribute("y")), gap = Math.abs(line($(".wv-conn-map [data-layer='now'] .wv-conn-name")) - line($(".wv-conn-name[data-hub]")));
        assert.isTrue(gap >= 13 || mine.right <= mid.left + 3 || mine.left >= mid.right - 3, "its name is not on the center's: " + gap);
        const dot = spot(i), edge = now().map.box.getBoundingClientRect(), [dx, dy] = [edge.left + dot.x, edge.top + dot.y];
        // Farther off where larger dots are around it (the sizes follow the papers of the map): a line then says whose name it is.
        const off = Math.hypot(Math.max(mine.left - dx, 0, dx - mine.right), Math.max(mine.top - dy, 0, dy - mine.bottom));
        assert.isBelow(off, $(".wv-conn-map [data-layer='now'] .wv-conn-lead") ? 90 : 45, "and near its dot, or tied to it by a line");
        assert.deepEqual(places(), at, "nobody moves");
        onNoDot("selected");
        assert.isAbove($$(".wv-conn-square").length, 0);
        assert.isTrue($$(".wv-conn-square, .wv-conn-tie[data-kind='links']").every((x) => x.hasAttribute("data-pale")), "my links step back, with their lines");
        assert.lengthOf($$(".wv-conn-part")[0].querySelectorAll(".wv-conn-row"), 4, "four rows of each");
        press($$(".wv-conn-part")[0].querySelector(".wv-conn-part-all"));
        assert.lengthOf($$(".wv-conn-part")[0].querySelectorAll(".wv-conn-row"), Number(two[1]), "then all");
        const high = Array.from($$(".wv-conn-part")[0].querySelectorAll(".wv-conn-row"), (r) => [plain(r.children[1].textContent), Array.from(r.children).slice(2).map((x) => plain(x.textContent)).join(" | "), r.getBoundingClientRect().height]);
        assert.isTrue(high.every(([, , h]) => h === 40), "two lines each: " + JSON.stringify(high));
        // The center says its journal, then that it is the center.
        const center = high.filter(([who]) => /^Norwood\b.* 2014 /.test(who));
        assert.deepEqual(center.map(([, where]) => where), ["Test Journal of Dropsthe center"], "the center, once");
        for (const [who, where] of high.filter((x) => !center.includes(x))) assert.match(where, /^(J\. Test Mech\. 310, 11\u201340|Test Journal of Drops)$/, "its journal, a printed one too (without one: connections-printed.spec.js): " + who);
        await shot("selected");
        escape();
        assert.strictEqual(now().sel, "");
        assert.strictEqual(legend("lines"), was);
        assert.isTrue($(".wv-conn-card").hidden);
        const back = rowOf(rowKeys()[3]);
        back.dispatchEvent(new (now().win.MouseEvent)("mouseover", { bubbles: true }));
        assert.isAbove(back.title.length, 10, "the list's rows still have their tooltips");
        $(".wv-conn-papers").dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        assert.lengthOf($$(".wv-conn-square[data-pale], .wv-conn-tie[data-kind='links'][data-pale]"), 0, "my links are back");
        // A paper in no library: its own list is not known, and none is asked for.
        const asked = asks().length;
        mouse("click", spot(byTitle(work(480).title)));
        await still();
        assert.include($(".wv-conn-part-head").textContent, "Its own references are not known.");
        assert.notMatch($(".wv-conn-part-head").textContent, /\d/, "never a zero");
        assert.match(legend("lines"), /^what .+ cites is not known.*\d+ cites? it/);
        assert.deepEqual(labels(), ["web", "add"]);
        assert.lengthOf(asks(), asked);
        onNoDot("selected-ring");
        await shot("selected-ring");
        // With its press, as a mouse does: without one, the last press is that of a case before, which closed a card.
        mouse("mousedown", { x: 3, y: 3 });
        mouse("click", { x: 3, y: 3 });
        assert.strictEqual(now().sel, "", "a click beside the dots lets it go");
    });

    it("the heads of the selected paper's two lists: the tiles filter that list alone, Clear; Show Less stays in reach, and the head in view after it", async function () {
        const part = (k) => $(`.wv-conn-part[data-kind="${k}"]`), tiles = (k) => Array.from(part(k).querySelectorAll(".wv-refs-chips [role='button']")), num = (el) => Number(el.textContent.replace(/\D/g, ""));
        const click = (el, altKey = false) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, altKey })), rested = () => until(() => !now().list.busy, "the rows are made");
        let kind = "", key0 = "";
        for (const i of R().base.order.slice(0, 80)) {
            key0 = nodeAt(i).key;
            wv._wvConnSelect(key0);
            kind = ["references", "citing"].find((k) => part(k) && tiles(k).length > 1 && part(k).querySelector(".wv-conn-part-all")) || "";
            if (kind) break;
        }
        assert.isOk(kind, "fixture: a list that is folded, of two kinds or more");
        await still();
        const other = kind === "citing" ? "references" : "citing", rows = () => Array.from(part(kind).querySelectorAll(".wv-conn-row")), head = () => part(kind).querySelector(".wv-conn-part-head"), name = () => plain(head().children[1].textContent), was = part(other).textContent;
        const n = Object.fromEntries(tiles(kind).map((t) => [t.dataset.kind, num(t)])), total = Object.values(n).reduce((x, y) => x + y, 0), body = () => $(".wv-conn-card > .wv-conn-papers"), box = (el) => el.getBoundingClientRect();
        assert.strictEqual(Number(/\d+/.exec(name())[0]), total, "the tiles are all of the list");
        assert.isNull(head().querySelector(".wv-conn-part-less"), "folded: nothing to fold");
        // Open in full: Show Less in the head, which stays while its rows scroll under it.
        click(part(kind).querySelector(".wv-conn-part-all"));
        await rested();
        assert.lengthOf(rows(), total);
        assert.strictEqual(plain(head().querySelector(".wv-conn-part-less").textContent), "Show Less");
        const low = rows()[rows().length - 1];
        body().scrollTop += box(low).top - box(body()).top - 40;
        assert.isAtMost(Math.abs(box(head()).top - box(body()).top), 1.5, "the head at the top, its last row under it");
        await shot("heads-open");
        click(head().querySelector(".wv-conn-part-less"));
        await rested();
        assert.lengthOf(rows(), 4, "short again");
        const inView = () => box(head()).top >= box(body()).top - 1.5 && box(head()).bottom <= box(body()).bottom + 1.5;
        assert.isTrue(inView(), "its head is in view");
        // One tile: these only, in this list only.
        const few = Object.keys(n).sort((x, y) => n[x] - n[y])[0], dots = () => rows().map((r) => r.querySelector(".wv-conn-dot").getAttribute("data-wv-refs-kind")), tile = (d) => tiles(kind).find((t) => t.dataset.kind === d), says = () => plain((head().querySelector(".wv-conn-part-of") || { textContent: "" }).textContent);
        tile(few).focus();
        click(tile(few));
        assert.isTrue(dots().every((d) => d === few), dots().join());
        assert.lengthOf(rows(), n[few] <= 5 ? n[few] : 4);
        assert.strictEqual(says(), n[few] + " of " + total);
        assert.strictEqual(tile(few).getAttribute("aria-pressed"), "true");
        assert.strictEqual(now().win.document.activeElement, tile(few), "the focus stays on it");
        assert.strictEqual(num(tile(few)), n[few], "its number too");
        assert.strictEqual(part(other).textContent, was, "the other list is as it was");
        assert.isTrue(inView());
        await shot("heads-filtered");
        click(head().querySelector(".wv-conn-part-clear"));
        assert.strictEqual(says(), "");
        assert.lengthOf(rows(), 4);
        // Left out.
        click(tile(few), true);
        assert.strictEqual(says(), (total - n[few]) + " of " + total);
        assert.isFalse(dots().includes(few));
        // Another paper, and back: nothing is filtered.
        wv._wvConnSelect("");
        wv._wvConnSelect(key0);
        assert.strictEqual(says(), "", "it went with the paper");
        // On a computer whose letters are wider (2 px on macOS, 2026-12-28; 4 px on another with the tiles' edges, 2026-12-31): the
        // name's, made wider here until it lacks 5 px beside the tiles. The room comes from between what the head holds.
        const widerLetters = async () => {
            const doc = now().win.document, sheet = doc.createElementNS("http://www.w3.org/1999/xhtml", "style"), el = () => head().children[1];
            const again = async () => { click(tile(few)); click(tile(few)); await rested(); }, tilesOf = () => tiles(kind).map((t) => Math.round(box(t).width)), were = tilesOf();
            head().dataset.short = "more";   // the least it said until then: the count and Clear are left out
            const spare = box(head().querySelector(".wv-conn-part-end")).left - box(head().querySelector(".wv-refs-chips")).right - 8;
            sheet.textContent = ".wv-conn-part-name { letter-spacing: " + (spare + 5) / el().textContent.length + "px; }";
            doc.documentElement.append(sheet);
            try {
                await again();
                assert.isAtMost(el().scrollWidth, el().clientWidth, "wider letters: the name is whole: " + el().textContent + ", " + head().dataset.short);
                for (const x of head().children) if (box(x).width) assert.isAtMost(box(x).right, box(head()).right + 0.5, "wider letters: " + (x.className || x.textContent));
                assert.deepEqual(tilesOf(), were, "the tiles are as they were");
                await shot("heads-wider-letters");
            }
            finally { sheet.remove(); await again(); }
        };
        // At any width nothing of a head leaves it, and what is there is whole.
        const w = now().win, size = [w.outerWidth, w.outerHeight];
        try {
            for (const wide of [1150, 900, 700]) {
                w.resizeTo(wide, size[1]);
                await wvT.sleep(400);   // fixed-wait: the window's new size.
                await still();
                click(part(kind).querySelector(".wv-conn-part-all"));
                click(tile(few));
                for (const h of $$(".wv-conn-part-head")) for (const el of h.children) if (box(el).width) assert.isAtMost(box(el).right, box(h).right + 0.5, wide + ": " + (el.className || el.textContent));
                for (const el of $$(".wv-conn-part-name")) if (box(el).width) assert.isAtMost(el.scrollWidth, el.clientWidth, wide + ": the name is whole: " + el.textContent);
                if (wide === 900) await widerLetters();
                await shot("heads-" + wide);
                // Without the room for Clear: the tile, pressed again.
                click(tile(few));
                assert.strictEqual(says(), "", wide + ": all of them again");
                wv._wvConnSelect("");
                wv._wvConnSelect(key0);
            }
        }
        // Whatever failed, the next case finds the window as wide as it was, no paper selected and no tile pressed (GitHub, 2026-12-28: 19 cases fell with this one).
        finally {
            w.resizeTo(...size);
            await wvT.sleep(400);   // fixed-wait: as above.
            wv._wvConnSelect("");
            await still();
        }
    });

    it("more papers brought into the list: Show Less in its head goes back to those of the map", async function () {
        const less = () => $(".wv-conn-side-head > .wv-conn-fold"), was = rowKeys().length;
        assert.isTrue(less().hidden, "nothing brought");
        const el = cursor(), top = el.value;
        el.value = el.min;
        el.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await still("the cursor");
        const n = rowKeys().length;
        assert.isFalse($(".wv-conn-foot").hidden, "fixture: some are left");
        press($(".wv-conn-foot > .wv-conn-press"));
        await still();
        assert.isAbove(rowKeys().length, n);
        assert.isFalse(less().hidden);
        $(".wv-conn-side > .wv-conn-papers").scrollTop = 400;
        press(less());
        await still();
        assert.strictEqual(rowKeys().length, n);
        assert.isTrue(less().hidden);
        assert.strictEqual($(".wv-conn-side > .wv-conn-papers").scrollTop, 0);
        el.value = top;
        el.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await view("matters");
        await still();
        assert.strictEqual(rowKeys().length, was, "as before");
    });

    it("a paper selected, then the cursor moved: it stays, and the legend says how many of its papers are on the map now", async function () {
        const i = R().base.order.find((k) => (R().direct.get(k) || 0) & 2 && R().ids(k).length && R().read(k)), key0 = nodeAt(i).key;
        const said = () => $$('.wv-conn-legend [data-row="lines"] .wv-conn-lines > span').map((x) => plain(x.title)).join(" | "), to = async (v) => { const el = cursor(); el.value = String(v); el.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still("the cursor"); };
        const was = cursor().value;
        wv._wvConnSelect(key0);
        await still();
        const all = said(), n = state().scene.spots.length;
        await to(cursor().min);
        assert.isBelow(state().scene.spots.length, n, "fixture: fewer papers");
        assert.isOk(state().at.get(key0), "what one looks at stays");
        assert.strictEqual(state().scene.spots.length, now().near.n, "counted");
        const few = said();
        assert.notStrictEqual(few, all, "other numbers");
        wv._wvConnSelect("");
        wv._wvConnSelect(key0);
        await still();
        assert.strictEqual(few, said(), "as when it is selected then");
        await to(was);
        assert.strictEqual(said(), all, "and back");
        wv._wvConnSelect("");
        await view("matters");
        await still();
    });

    it("a double-click in the list: its second press is for what the first one was on, never for what that one put in its place", async function () {
        const w = now().win, u = w.windowUtils, real = Object.getOwnPropertyDescriptor(wv, "_wvConnAct"), did = [], met = [], wrong = [], list = $(".wv-conn-side > .wv-conn-papers");
        const send = (t, x, y, n) => { if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, n, 0); else w.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: n }); };
        /** Two trusted presses at one place of `el`; what the second one meets there. */
        const twice = async (el, part = 0.5) => {
            const b = el.getBoundingClientRect(), x = b.left + b.width * part, y = b.top + b.height / 2;
            did.length = 0;
            send("mousedown", x, y, 1); send("mouseup", x, y, 1);
            const on = w.document.elementFromPoint(x, y), what = on ? `${on.localName}.${on.className}${on.dataset.act ? " " + on.dataset.act : ""}` : "nothing";
            met.push(what);
            send("mousedown", x, y, 2); send("mouseup", x, y, 2);
            await still();
            return what;
        };
        wv._wvConnAct = (key, id) => { did.push([key, id]); };
        try {
            for (const part of [0.3, 0.6]) for (let i = 0; i < 10; i++) {
                wv._wvConnSelect("");
                await still();
                list.scrollTop = 0;
                const k = rowKeys()[i], r = rowOf(k), b = r.getBoundingClientRect();
                if (b.bottom > list.getBoundingClientRect().bottom) break;
                const what = await twice(r, part);
                if (JSON.stringify(did) !== JSON.stringify([[k, "open"]]) || now().sel !== k) wrong.push(`row ${i} at ${part}, the second press on ${what}: ${JSON.stringify(did)}, selected ${now().sel === k ? "it" : "another"}`);
            }
            assert.isAbove(met.length, 6, "fixture: rows in view");
            // A row of the card: that paper's card comes in its place.
            wv._wvConnSelect(rowKeys()[0]);
            await still();
            const inCard = $$(".wv-conn-card .wv-conn-row").find((r) => r.dataset.key !== now().sel && R().find(r.dataset.key) >= 0 && !R().mids.includes(R().find(r.dataset.key)));
            assert.isOk(inCard, "fixture: a paper in the card");
            inCard.scrollIntoView({ block: "center" });
            const other = inCard.dataset.key, at = await twice(inCard);
            if (JSON.stringify(did) !== JSON.stringify([[other, "open"]]) || now().sel !== other) wrong.push(`a row of the card, the second press on ${at}: ${JSON.stringify(did)}`);
            // The card's ×: the list comes back under the pointer.
            const x = await twice($(".wv-conn-card-back"));
            if (did.length || now().sel) wrong.push(`the ×, the second press on ${x}: ${JSON.stringify(did)}, selected ${now().sel}`);
            await tell("double-clicks in the list, the second press on: " + Array.from(new Set(met)).join(", "));
            assert.deepEqual(wrong, []);
            // A control made anew by its own press is the same one: two quick presses on it are two. A tile of the card, on and off.
            let act = "";
            for (const k of rowKeys().slice(0, 12)) {
                wv._wvConnSelect(k);
                await still();
                const t = $$('.wv-conn-card .wv-conn-part-head [data-act][tabindex]').find((el) => /-(pdf|nopdf|web)$/.test(el.dataset.act));
                if (t) { act = t.dataset.act; break; }
            }
            assert.isOk(act, "fixture: a card with tiles");
            const tileOf = () => $(`.wv-conn-card [data-act="${act}"]`), of = () => $$(".wv-conn-card .wv-conn-part-of").length, tiled = [];
            tileOf().scrollIntoView({ block: "nearest" });
            {
                const el = tileOf(), b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
                for (const n of [1, 2]) { send("mousedown", x, y, n); send("mouseup", x, y, n); tiled.push(of()); }
                assert.notStrictEqual(tileOf(), el, "fixture: made anew");
            }
            assert.deepEqual(tiled, [1, 0], "the tile " + act + ": on, then off");
            // "Show N More", twice: a hundred at a time, so with few on the map.
            wv._wvConnSelect("");
            await still();
            const drawn = now().near.at;
            for (let i = 0; i < 80 && now().near.n > 100; i++) key(cursor(), "ArrowLeft");
            await still();
            try {
                const foot = () => $(".wv-conn-foot:not([hidden]) button"), left = () => plain(($(".wv-conn-foot > span") || { textContent: "none" }).textContent), were = [left()];
                assert.isOk(foot(), "fixture: more to show");
                const b = foot().getBoundingClientRect();
                for (const n of [1, 2]) { send("mousedown", b.left + b.width / 2, b.top + b.height / 2, n); send("mouseup", b.left + b.width / 2, b.top + b.height / 2, n); were.push(left()); }
                await tell("Show More, two quick presses: " + were.join(" / "));
                assert.strictEqual(new Set(were).size, 3, "each shows more: " + were.join(" / "));
                await still();
            }
            finally { await count(drawn); }
            // One press after another, not a double-click: each is for what it is on.
            did.length = 0;
            wv._wvConnSelect(rowKeys()[0]);
            await still();
            const open = $('.wv-conn-card [data-act]:not([data-act="back"]):not([aria-disabled])'), q = open.getBoundingClientRect();
            send("mousedown", q.left + q.width / 2, q.top + q.height / 2, 1); send("mouseup", q.left + q.width / 2, q.top + q.height / 2, 1);
            assert.deepEqual(did, [[now().sel, open.dataset.act]], "a single press on a button of the card");
        }
        finally {
            if (real) Object.defineProperty(wv, "_wvConnAct", real); else delete wv._wvConnAct;
            wvT.pointerAway(w);
            wv._wvConnSelect("");
            await still();
        }
    });

    it("macOS: Option with an arrow moves in the words of a field, it does not go back or forward", async function () {
        const Z = /** @type {any} */ (Zotero), mac = Z.isMac, real = Object.getOwnPropertyDescriptor(wv, "_wvConnMove"), field = $(".wv-conn-find > input"), moved = [];
        const alt = (el, k) => { const e = new (now().win.KeyboardEvent)("keydown", { key: k, altKey: true, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
        wv._wvConnMove = (by) => { moved.push(by); };
        try {
            Z.isMac = true;
            assert.deepEqual([alt(field, "ArrowLeft"), alt(field, "ArrowRight")], [false, false], "the field's keys");
            assert.deepEqual(moved, []);
            assert.isTrue(alt(now().map.box, "ArrowLeft"));
            assert.deepEqual(moved, [-1], "elsewhere: back");
            Z.isMac = false;
            assert.isTrue(alt(field, "ArrowRight"));
            assert.deepEqual(moved, [-1, 1], "Windows, Linux: these keys mean nothing else in a field");
        }
        finally { Z.isMac = mac; if (real) Object.defineProperty(wv, "_wvConnMove", real); else delete wv._wvConnMove; }
    });

    it("a paper dated far ahead has no year on the map, as in the filter: the years of the others keep their width", async function () {
        // In memory only: a save would have the lists read again, seconds later, in the middle of another case.
        const it = cites[3], room = () => now().placed.L.lanes.room;
        await view("time");
        const was = room(), rows = R().rowsAt.get(iOf(it));
        assert.ok(rows && rows.length, "fixture: in the center's lists, whose rows say its year");
        assert.strictEqual(R().year(iOf(it)), Number(it.getField("date")), "fixture: on the map, with its year");
        try {
            for (const r of rows) Object.defineProperty(r, "year", { value: 2999, configurable: true });
            now().places.clear();
            assert.strictEqual(R().rowsAt.get(iOf(it))[0].year, 2999, "fixture: the row says 2999");
            assert.strictEqual(R().year(iOf(it)), 0, "not known");
            await view("matters");
            await view("time");
            assert.deepEqual([room().from, room().to], [was.from, was.to]);
        }
        finally {
            for (const r of rows) delete r.year;
            now().places.clear();
            await view("matters");
        }
    });

    it("a double-click opens what its first click was on: nothing for the +N of the links or a button, whatever comes under the pointer", async function () {
        const map = now().map, S = state().scene, { open, links } = map.acts, opened = [], twice = (p) => { for (const [type, detail] of [["mousedown", 1], ["click", 1], ["mousedown", 2], ["click", 2], ["dblclick", 2]]) mouse(type, p, { detail }); };
        const of = (n, more) => Array.from({ length: n }, (_x, i) => ({ key: "wv-sq-" + i, tip: "Link " + i, out: true, more: more && i === n - 1 ? more : 0 })), put = (l) => map.draw({ ...S, squares: l }, 0);
        const at = (key) => { const p = state().squares.get(key); assert.isOk(p, "fixture: " + key); return { x: p.x, y: p.y }; };
        let asked = 0;
        try {
            map.acts.open = (key) => { opened.push(key); };
            put(of(4, 6));
            const last = at("wv-sq-3");
            // Without the +N the links stand elsewhere: as many of them as bring one of them there.
            const fits = [5, 6, 7, 8, 9, 10, 11, 12, 3, 2, 1].find((n) => { put(of(n, 0)); return Array.from(state().squares.values()).some((p) => Math.abs(p.x - last.x) <= 6 && Math.abs(p.y - last.y) <= 5); });
            assert.isOk(fits, "fixture: a link comes under the pointer");
            map.acts.links = () => { asked++; put(of(fits, 0)); };
            put(of(4, 6));
            twice(last);
            assert.strictEqual(asked, 1, "the first click asks for the links, once");
            assert.deepEqual(opened, [], "and the second opens none of them");
            put(of(4, 6));
            twice(at("wv-sq-1"));
            assert.deepEqual(opened, ["wv-sq-1"], "a link itself is opened");
            // A press on a button, then one on the paper that its press brought there.
            opened.length = 0;
            const none = map.box.appendChild(now().win.document.createElement("div")), button = none.appendChild(now().win.document.createElement("button"));
            none.className = "wv-conn-empty";
            for (const type of ["mousedown", "click"]) button.dispatchEvent(new (now().win.MouseEvent)(type, { bubbles: true, cancelable: true, button: 0, detail: 1 }));
            none.remove();
            mouse("dblclick", spot(iOf(refs[0])), { detail: 2 });
            assert.deepEqual(opened, [], "nor what a button's press brought");
        } finally { Object.assign(map.acts, { open, links }); map.draw(S, 0); wv._wvConnSelect(""); }
        await still();
    });

    it("a double-click on a paper opens it, a right-click its menu, in this window", async function () {
        const opened = [], real = Object.getOwnPropertyDescriptor(wv, "_wvRefsViewItem"), s = spot(iOf(refs[0]));
        wv._wvRefsViewItem = async (_el, ids) => { opened.push(ids[0]); return true; };
        // It brings the main window to the front, about 0.1 s later: with real windows that closes the menu asked for next.
        const focus = win.focus;
        let front = 0;
        win.focus = () => { front++; };
        try { mouse("mousedown", s, { detail: 1 }); mouse("click", s, { detail: 1 }); mouse("dblclick", s, { detail: 2 }); await until(() => opened.length, "opened"); assert.strictEqual(front, 1, "the main window to the front"); }
        finally { win.focus = focus; if (real) Object.defineProperty(wv, "_wvRefsViewItem", real); else delete wv._wvRefsViewItem; }
        assert.deepEqual(opened, [refs[0].id]);
        wv._wvConnSelect("");
        mouse("contextmenu", s, { button: 2 });
        const doc = now().win.document, menu = await until(() => Array.from(doc.querySelectorAll("menupopup")).find((m) => m.state === "open" && m.id === "wv-row-menu"), "its menu here");
        assert.isNull(menu.querySelector(".wv-refs-card"), "actions, no card");
        assert.isNull(menu.querySelector('[data-wv-refs-act="connections"]'), "not Show Connections, in its own window");
        const center = menu.querySelector('[data-wv-refs-act="center"]');
        assert.strictEqual(center && center.getAttribute("label"), "Put in the Center");
        const acts = [], act = Object.getOwnPropertyDescriptor(wv, "_wvConnAct");
        wv._wvConnAct = (key, what) => { acts.push([key, what]); };
        try { center.doCommand(); await until(() => acts.length, "it runs"); }
        finally { if (act) Object.defineProperty(wv, "_wvConnAct", act); else delete wv._wvConnAct; }
        assert.strictEqual(acts[0][1], "center");
        menu.hidePopup();
        await until(() => menu.state === "closed", "closed");
        // And of a work in none of the libraries.
        mouse("contextmenu", spot(byTitle(work(480).title)), { button: 2 });
        const web = await until(() => Array.from(doc.querySelectorAll("menupopup")).find((m) => m.state === "open"), "its menu too");
        assert.isNull(web.querySelector('[data-wv-refs-act="center"]'), "nothing to put in the center: in none of the libraries");
        assert.isOk(web.querySelector('[data-wv-refs-act="web"]'));
        web.hidePopup();
        await until(() => web.state === "closed", "closed");
        assert.strictEqual(now().sel, "");
        assert.deepEqual(errors, []);
    });

    // Each was right on its own branch; together, both opened the menu (dev.350).
    it("the same dot: a click opens the reference card, a right-click the menu of actions", async function () {
        const doc = now().win.document, i = iOf(refs[0]), rowMenu = () => { const m = doc.getElementById("wv-row-menu"); return m && m.state === "open" ? m : null; };
        await wvT.sleep(200);   // fixed-wait: a press later than the one that closed a menu.
        mouse("mousedown", spot(i));
        mouse("click", spot(i));
        await until(cardUp, "the card");
        assert.isNull(rowMenu(), "no menu of actions");
        await cardShut();
        mouse("contextmenu", spot(i), { button: 2 });
        const menu = await until(rowMenu, "the menu of actions");
        assert.isNull(menu.querySelector(".wv-refs-card"), "no card in it");
        assert.isNull(cardUp(), "nor beside it");
        menu.hidePopup();
        await until(() => menu.state === "closed", "closed");
        wv._wvConnSelect("");
        await still();
        assert.deepEqual(errors, []);
    });

    it("another distance leaves each paper in its direction, another size leaves it where it is, nearly; what was chosen before comes back as it was", async function () {
        const lay = () => { const { L } = now().placed; return new Map(L.sub.map((i, k) => [i, [L.x[k], L.y[k], Math.atan2(L.y[k] / L.Y, L.x[k] / L.X)]])); }, mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];
        const was = lay(), turn = (l) => mid(Array.from(l, ([i, p]) => Math.abs(Math.atan2(Math.sin(p[2] - was.get(i)[2]), Math.cos(p[2] - was.get(i)[2]))))), far = (l) => mid(Array.from(l, ([i, p]) => Math.hypot(p[0] - was.get(i)[0], p[1] - was.get(i)[1])));
        await until(() => !now().places.readies, "the others made ready");
        const [, dirs] = now().places.size;
        assert.isAtLeast(dirs, 4, "each position's, and those of What I Am Missing");
        for (const d of ["years", "none"]) {
            await setTo("dist", d);
            const l = lay();
            assert.isBelow(turn(l), 0.05, d + ": as they stood");
            assert.isAbove(far(l), 20, d + ": nearer or farther");
        }
        await setTo("dist", "ways");
        assert.deepEqual(Array.from(lay()), Array.from(was), "back: as it was");
        await setTo("size", "shown");
        assert.isBelow(far(lay()), 6, "size shown");
        await setTo("size", "same");
        assert.deepEqual(Array.from(lay()), Array.from(was), "all as large as each other: nobody moves");
        await setTo("size", "cited");
        assert.deepEqual(Array.from(lay()), Array.from(was));
        assert.strictEqual(now().places.size[1], dirs, "no direction was looked for again");
        await view("matters");
        assert.deepEqual(errors, []);
    });

    it("a view or a menu changed: the lists, the filters, how strong each paper is and its direction are not worked out again; one seen before, nothing is", async function () {
        // Citing Papers' pass over the PDFs has every list drawn again at its end, in the window too: not in the middle of this.
        await until(() => !wv._wvCbRunning && !wv._wvCbNewT && !wv._wvCbTgtT && !wv._wvCbLibT && (!wv._wvCbPassT || wv._wvCbPassAt > Date.now() + 120000), "no pass over the PDFs is due", 180000);
        await wvT.sleep(300);   // fixed-wait: the draw it asked for has begun.
        await until(() => !now().places.readies && !now().busy, "the others made ready");
        const n = { lists: 0, filters: 0, places: 0, drawn: 0 }, by = [], places = now().places, steps = places.steps, round = now().round, undo = [];
        for (const [o, m, k] of [[wv, "_wvConnData", "lists"], [wv, "_wvConnPass", "filters"], [now().map, "draw", "drawn"]]) {
            const f = o[m], own = Object.prototype.hasOwnProperty.call(o, m);
            o[m] = function (...a) { n[k]++; if (k === "lists") told("the lists read"); return f.apply(this, a); };
            undo.push(() => { if (own) o[m] = f; else delete o[m]; });
        }
        // Who asked for a draw, which comes by a timer, and how large the map was.
        const t0 = Date.now(), told = (what) => by.push(`${Date.now() - t0} ms, ${what}, map ${$(".wv-conn-map").clientWidth} x ${$(".wv-conn-map").clientHeight}\n${new Error().stack.split("\n").slice(2, 16).join("\n")}`), soon = wv._wvConnSoon, ownSoon = Object.prototype.hasOwnProperty.call(wv, "_wvConnSoon");
        wv._wvConnSoon = function (...a) { told("a draw asked for in " + a[0]); return soon.apply(this, a); };
        undo.push(() => { if (ownSoon) wv._wvConnSoon = soon; else delete wv._wvConnSoon; });
        for (const m of ["_wvCbSecRefreshAll", "_wvBlRefreshBodies", "_wvRefsSecRefreshFor"]) {
            const f = wv[m], own = Object.prototype.hasOwnProperty.call(wv, m);
            wv[m] = function (...a) { told(m); return f.apply(this, a); };
            undo.push(() => { if (own) wv[m] = f; else delete wv[m]; });
        }
        places.steps = function (...a) { n.places++; return steps.apply(this, a); };
        const all = async () => {
            for (const v of ["time", "missing", "worked", "matters"]) await view(v);
            for (const [m, l] of [["dist", ["years", "none", "ways"]], ["size", ["shown", "same", "cited"]]]) for (const e of l) await setTo(m, e);
            // What a change of the map's size would ask for comes a moment later.
            await wvT.sleep(400);   // fixed-wait: longer than the window waits for its size to stand still.
        };
        try {
            const at = () => { const L = now().placed.L; return [L.sub, Array.from(L.x), Array.from(L.y)]; }, ready = new Map();
            for (const v of ["time", "missing", "worked", "matters"]) { await view(v); ready.set(v, at()); }
            assert.strictEqual(n.places, 0, "the four views were made ready: a press only draws");
            // Made ready from "What I Am Missing" too, which has no band: the places a press alone would find.
            places.clear();
            await view("missing");
            await until(() => !places.readies && !now().busy, "made ready from there");
            for (const v of ["time", "worked", "matters", "missing"]) { await view(v); assert.deepEqual(at(), ready.get(v), v + ": made ready from another view"); }
            for (const v of ["time", "worked", "missing", "matters"]) { places.clear(); await view(v); assert.deepEqual(at(), ready.get(v), v + ": worked out at the press"); }
            await until(() => !places.readies && !now().busy, "the others made ready again");
            n.places = 0;
            const dirs = places.size[1];
            await all();
            assert.deepEqual([n.lists, n.filters], [0, 0], "the first time: neither the lists nor the filters " + by.join("\n--\n"));
            assert.isAtMost(n.places, 10, "each placed once");
            assert.strictEqual(now().round, round, "how strong each is: once for the paper in the center");
            assert.strictEqual(now().places.size[1], dirs, "no direction");
            Object.assign(n, { places: 0, drawn: 0 });
            await all();
            assert.deepEqual([n.lists, n.filters, n.places], [0, 0, 0], "seen before: nothing " + by.join("\n--\n"));
            assert.isAtLeast(n.drawn, 10);
            assert.isAtMost(n.drawn, 20, "drawn once each, and once more at most when words come");
        }
        finally { delete places.steps; for (const f of undo) f(); }
        await view("matters");
        assert.deepEqual(errors, []);
    });

    it("the legend's menus and the four views: every entry, no request; a menu changed by hand is no view", async function () {
        const asked = asks().length, was = places(), on = () => { const b = $('.wv-conn-views [aria-checked="true"]'); return b ? b.dataset.view : ""; };
        assert.strictEqual(on(), "matters");
        for (const s of ["shown", "notes", "same", "cited"]) {
            await setTo("size", s); same("size " + s); assert.strictEqual(on(), s === "cited" ? "matters" : "");
            assert.strictEqual(display().hasAttribute("data-own"), !on(), "Display looks chosen when none of the four is");
            assert.strictEqual(/^Own Choice\n/.test(display().title), !on());
            // The names were tried in the order of what the size says.
            const said = state().names.map((k) => (s === "cited" ? R().base.cited[R().find(k)] : s === "notes" ? R().notes(R().find(k)) : 0));
            if (new Set(state().scene.spots.map((x) => x.n)).size > 1) assert.deepEqual(said, said.slice().sort((a, b) => b - a), "names by the size " + s);
            if (s === "cited") assert.isAbove(new Set(said).size, 1, "fixture: cited unlike");
        }
        assert.include(legend("size"), "cited by my papers");
        for (const d of ["years", "none", "ways"]) { await setTo("dist", d); same("distance " + d); if (d === "years") await shot("years-apart"); }
        for (const p of ["together", "collection", "time", "linked"]) {
            await setTo("pos", p);
            same("position " + p);
            clear("position " + p);
            assert.strictEqual(on(), { time: "time", linked: "matters" }[p] || "", "the view that says all of it: " + p);
            press(display());
            const ways = await until(() => $('menupopup [data-wv-conn-choice="dist ways"]'), "its menu"), pop = ways.closest("menupopup");
            assert.strictEqual(ways.getAttribute("disabled") === "true", p === "time", "no distance to choose by the years");
            assert.lengthOf(pop.querySelectorAll("menuitem.wv-conn-heading"), 3);
            assert.deepEqual(Array.from(pop.querySelectorAll('[checked="true"]')).map((x) => x.getAttribute("data-wv-conn-choice").split(" ")[0]), ["size", "dist", "pos"], "a tick for each");
            pop.hidePopup();
            await until(() => !pop.isConnected || pop.state === "closed", "closed");
            if (p !== "linked") await shot("position-" + p);
        }
        // From the time view, no distance is left: back to all the ways by its menu.
        await setTo("dist", "ways");
        assert.deepEqual(Array.from(places()), Array.from(was), "as at first");
        await view("time");
        assert.strictEqual(on(), "time");
        const xs = state().scene.spots.filter((s) => R().year(R().find(s.key))).map((s) => [R().year(R().find(s.key)), s.x]).sort((a, b) => a[0] - b[0]);
        const floor = state().scene.lanes.years.find((y) => /^to /.test(y.text)).text.replace(/\D/g, "");
        xs.reduce((p, x) => { if (p && p[0] >= Number(floor) && x[0] > p[0] + 3) assert.isAbove(x[1], p[1], "newer, further right"); return x; }, null);
        assert.isOk($(".wv-conn-nowyear"), "the center's year");
        assert.lengthOf($$(".wv-conn-square"), 0, "the links are in the list");
        clear("time");
        // A row's name takes the lines it needs where the row has them, inside its row; no author's name lies on it.
        const { top, left } = now().map.box.getBoundingClientRect(), bands = state().scene.lanes.bands, called = $$(".wv-conn-word[data-lane]"), high = (b) => b.bottom - b.top;
        assert.isTrue(called.some((el) => el.dataset.lines), "fixture: a name of several lines");
        // As high as it would be with no limit to its lines. Its scrollHeight does not tell: letters are higher than a line.
        const lines = (el) => { const was = el.style.getPropertyValue("-webkit-line-clamp"); el.style.setProperty("-webkit-line-clamp", "none"); const h = el.offsetHeight; el.style.setProperty("-webkit-line-clamp", was); return h; };
        for (const el of called) {
            const b = bands.find((x) => x.key === el.dataset.key), q = el.getBoundingClientRect(), what = `${el.textContent}, ${el.dataset.lines || 1} lines in a row ${Math.round(high(b))} high`;
            await tell("row: " + what);
            if (high(b) >= 56 && q.width > 80 && el.textContent.includes(" ")) assert.strictEqual(lines(el), el.offsetHeight, "whole: " + what);
            if (el.textContent !== b.text) {
                assert.strictEqual(el.textContent, b.short, "by its first author: " + what);
                assert.match(b.short, /^Around \S+ \d{4}$/);
                assert.isBelow(high(b), 56, "only in a low row: " + what);
                if (high(b) >= 30 && q.width > 80) assert.strictEqual(lines(el), el.offsetHeight, "that is whole: " + what);
                assert.strictEqual(plain(now().map.acts.about(b.key).tip[0].text), b.text, "the whole name in its tooltip");
            }
            assert.deepEqual(state().scene.spots.filter((d) => !d.off && d.x - d.r < q.right - left && d.x + d.r > q.left - left && d.y - d.r < q.bottom - top && d.y + d.r > q.top - top).map((d) => d.key), [], "on no dot: " + what);
            if (high(b) >= 18) assert.isTrue(q.top - top >= b.top - 1 && q.bottom - top <= b.bottom + 1, "inside its row: " + what);
            for (const name of $$(".wv-conn-name:not([data-hub])")) { const o = name.getBoundingClientRect(); assert.isTrue(o.left >= q.right || o.right <= q.left || o.top + 2 >= q.bottom || o.bottom - 2 <= q.top, `${name.textContent} is not on ${what}`); }
        }
        assert.isTrue(called.some((el) => el.textContent !== bands.find((x) => x.key === el.dataset.key).text), "fixture: a row too low for the whole name");
        assert.lengthOf(new Set(called.map((el) => el.textContent)), called.length, "no two rows read the same");
        await shot("time");
        await view("missing");
        assert.isTrue(rowKeys().every((k) => R().dots[R().find(k)] === "ring"), "the list: what the user does not have");
        assert.match(headText(), /^(The \d+ nearest|\d+) works not in my libraries$/);
        assert.lengthOf($$(".wv-conn-papers > .wv-conn-row[data-link]"), 0);
        const n = rowKeys().map((k) => R().base.cited[R().find(k)]);
        assert.deepEqual(n, n.slice().sort((a, b) => b - a), "the most cited first");
        await shot("missing");
        // No paper here has a note: said, and nobody steps back.
        await view("worked");
        assert.strictEqual($(".wv-conn-mapnote").textContent, "You have no notes or annotations on these papers yet.");
        assert.lengthOf($$(".wv-conn-dots[data-pale]"), 0);
        assert.strictEqual($(".wv-conn-side-head .wv-conn-choice").textContent, "Most notes and annotations");
        const line = $(".wv-conn-mapnote").getBoundingClientRect(), room = now().map.box.getBoundingClientRect();
        assert.lengthOf(state().scene.spots.filter((s) => s.x + s.r > line.left - room.left && s.x - s.r < line.right - room.left && s.y + s.r > line.top - room.top && s.y - s.r < line.bottom - room.top), 0, "dots under the line");
        await shot("worked-none");
        // Notes written meanwhile: the most first, the others step back.
        await view("matters");
        for (const [i, n] of [[1, 1], [0, 2]]) for (let k = 0; k < n; k++) await note(`<p>Read, ${k}.</p>`, refs[i]);
        await view("worked");
        assert.lengthOf($$(".wv-conn-mapnote"), 0);
        assert.deepEqual(rowKeys().slice(0, 2), ["i" + refs[0].id, "i" + refs[1].id]);
        // Why they are first is on their rows; nothing on those without a note.
        const said = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").map((r) => plain((r.querySelector(".wv-conn-row-n") || { textContent: "" }).textContent));
        assert.deepEqual(said().slice(0, 3), ["2 notes and annotations", "1 note or annotation", ""]);
        // An annotation of one's own counts; one that came inside the PDF file, or by someone else, does not.
        const att = /** @type {any} */ (Zotero.Items.get(refs[0].getAttachments()[0]));
        for (const [k, set] of [[0, {}], [1, { annotationIsExternal: true }], [2, { annotationAuthorName: "Mette-Jane Thoranel" }]]) {
            const a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = att.libraryID;
            a.parentID = att.id;
            Object.assign(a, { annotationType: "highlight", annotationText: "WV-TEST " + k, annotationColor: "#ffd400", annotationSortIndex: `00000|00000${k}|00000`, annotationPosition: JSON.stringify({ pageIndex: 0, rects: [[0, 0, 9, 9]] }) }, set);
            await a.saveTx();
        }
        await view("matters");
        await view("worked");
        assert.strictEqual(R().notes(R().find("i" + refs[0].id)), 3, "two notes and one annotation");
        assert.strictEqual(said()[0], "3 notes and annotations");
        assert.deepEqual(covering(), [], "as large as the notes written since make them, none covers another");
        await shot("worked-rows");
        assert.isAbove($$(".wv-conn-dots[data-pale]").length, 0);
        await view("matters");
        assert.lengthOf($$(".wv-conn-mapnote"), 0);
        assert.strictEqual($(".wv-conn-side-head .wv-conn-choice").textContent, "Nearest first");
        assert.deepEqual(Array.from(places()), Array.from(was));
        assert.strictEqual(Zotero.Prefs.get("weavero.connectionsView"), "matters cited ways linked", "kept");
        assert.lengthOf(asks(), asked, "no request");
        assert.deepEqual(errors, []);
    });

    it("each view says in one line what it shows, as high whatever is chosen; each row the number its order or its size is about", async function () {
        const line = () => plain($(".wv-conn-view-line").textContent), high = () => $(".wv-conn-view-line").getBoundingClientRect().height, said = (k) => { const el = rowOf(k).querySelector(".wv-conn-row-n"); return el ? plain(el.textContent) : ""; };
        await view("matters");
        const h = high();
        assert.isAbove(h, 10);
        for (const [v, words] of /** @type {Array<[string, RegExp]>} */ ([["matters", /^Near the center = strongly linked; /], ["time", /^Left to right = the years; /], ["missing", /^Rings = works I do not have; /], ["worked", /^Of the papers nearest to this one: /]])) {
            await view(v);
            assert.match(line(), words);
            assert.strictEqual(high(), h, v);
            const el = $(".wv-conn-view-line"), views = $(".wv-conn-views").getBoundingClientRect();
            assert.isAtMost(el.scrollWidth, el.clientWidth, "whole: " + v);
            assert.isAtMost(Math.abs(el.getBoundingClientRect().top - views.bottom), 6, "under the views");
        }
        await view("matters");
        await setTo("size", "shown");
        assert.strictEqual(line(), "My own choice of size, distance and position");
        assert.strictEqual(high(), h);
        assert.isAbove(rowKeys().filter((k) => /^linked to \d+ of those shown$/.test(said(k))).length, 5);
        await setTo("size", "cited");
        const cited = (k) => R().base.cited[R().find(k)], says = (k) => { const n = cited(k); return n ? `cited by ${n} of my papers` : ""; };
        for (const k of rowKeys()) assert.strictEqual(said(k), says(k));
        assert.isNotEmpty(rowKeys().filter((k) => cited(k) > 1), "fixture");
        // In the row, at its end, on its second line.
        const k = rowKeys().find((x) => cited(x) > 1), n = rowOf(k).querySelector(".wv-conn-row-n").getBoundingClientRect(), r = rowOf(k).getBoundingClientRect();
        assert.isAtMost(n.right, r.right);
        assert.isAbove(n.right, r.right - 14);
        assert.isAbove(n.top, r.top + 15);
        await setTo("size", "same");
        assert.isTrue(rowKeys().every((x) => !said(x)), "all the same: no number");
        await view("matters");
        await shot("lines");
    });

    it("nothing under the map changes it: the legend says what is chosen, as high whatever that is; folded, the map has the room, the same papers, and it stays so", async function () {
        const box = $(".wv-conn-legend"), fold = () => $('.wv-conn-legend [data-menu="legend"]'), high = box.clientHeight, room = now().map.box.clientHeight, those = rowKeys(), heights = new Set();
        assert.deepEqual($$(".wv-conn-legend button").map((b) => b.dataset.menu).filter((m) => m !== "edge"), ["legend", "tile pdf", "tile nopdf", "tile web"], "to press: its folding, and what chooses papers");
        for (const [kind, l] of [["size", ["shown", "notes", "same", "cited"]], ["dist", ["years", "none", "ways"]], ["pos", ["together", "collection", "time", "linked"]]]) for (const e of l) {
            await setTo(kind, e);
            heights.add(box.clientHeight);
            for (const x of $$(".wv-conn-legend > b, .wv-conn-legend-of > span, .wv-conn-only, .wv-conn-lines > span")) assert.isAtMost(x.scrollWidth, x.clientWidth + 1, "not cut: " + x.textContent);
        }
        await setTo("dist", "ways");
        assert.deepEqual(Array.from(heights), [high], "the map does not move");
        assert.strictEqual(fold().getAttribute("aria-expanded"), "true");
        press(fold());
        await until(() => now().map.box.clientHeight > room, "more room");
        await wvT.sleep(400);   // fixed-wait: the map's new size is taken once it has stood still.
        await still();
        assert.strictEqual(fold().getAttribute("aria-expanded"), "false");
        assert.lengthOf(box.children, 1, "its name alone");
        assert.strictEqual(plain(box.textContent), "Legend");
        assert.deepEqual(rowKeys(), those, "the same papers");
        const low = box.clientHeight;
        mouse("mousemove", spot(iOf(refs[0])));
        await until(() => state().lit, "pointed at");
        assert.strictEqual(box.clientHeight, low);
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave", {}));
        await until(() => !state().lit, "gone");
        await shot("legend-folded");
        assert.strictEqual(Zotero.Prefs.get("weavero.connectionsLegend"), "folded", "remembered");
        press(fold());
        await until(() => now().map.box.clientHeight === room, "as before");
        await wvT.sleep(400);   // fixed-wait: as above.
        await still();
        assert.strictEqual(Zotero.Prefs.get("weavero.connectionsLegend"), "open");
        assert.deepEqual(rowKeys(), those);
        Zotero.Prefs.clear("weavero.connectionsLegend");
        await view("matters");
        assert.deepEqual(errors, []);
    });

    it("the four views stay in sight beside Display, in windows down to 780 px wide", async function () {
        const w = now().win, was = [w.outerWidth, w.outerHeight], fits = {};
        for (const wide of [1300, 1100, 1000, 900, 780]) {
            size(wide, 690);
            await until(() => Math.abs(w.innerWidth - wide) < 40, "its width");
            await wvT.sleep(400);   // fixed-wait: the map's new size is taken once it has stood still.
            await still();
            const row = $(".wv-conn-views"), end = row.getBoundingClientRect();
            assert.lengthOf(row.querySelectorAll("[data-view]"), 4, "at " + wide);
            for (const b of row.children) { const r = b.getBoundingClientRect(); assert.isTrue(r.width > 0 && r.left >= end.left && r.right <= end.right + 0.5 && r.top >= end.top && r.bottom <= end.bottom, `at ${wide}: ${b.textContent}`); }
            const fit = row.dataset.fit, line = $(".wv-conn-view-line"), high = line.clientHeight, low = $(".wv-conn-legend").clientHeight;
            for (const v of ["time", "missing", "worked", "matters"]) { await view(v); assert.strictEqual(row.dataset.fit, fit, "the row stays as it is"); assert.isAtMost(row.scrollWidth, row.clientWidth, `at ${wide}: ${v}`); assert.strictEqual(line.clientHeight, high, `at ${wide}: as high, ${v}`); assert.strictEqual($(".wv-conn-legend").clientHeight, low, `at ${wide}: the legend as high, ${v}`); assert.isAtMost(line.scrollWidth, line.clientWidth, `at ${wide}: whole, ${v}`); assert.isAtMost(line.scrollHeight, line.clientHeight, `at ${wide}: whole, ${v}`); const list = $(".wv-conn-side > .wv-conn-papers"), edge = list.getBoundingClientRect().left + list.clientWidth; assert.isAtMost(list.scrollWidth, list.clientWidth, `at ${wide}: the list has no width beyond its own, ${v}`); for (const n of list.querySelectorAll(".wv-conn-row-n")) { assert.isAtMost(n.getBoundingClientRect().right, edge, `at ${wide}: ${n.textContent}`); const says = (el) => { const r = el.ownerDocument.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width - el.getBoundingClientRect().width; }, two = n.parentNode, place = two.querySelector(".wv-ref-where"); assert.isAtMost(says(n), 0.05, `at ${wide}, whole: ${n.textContent}`); if (place && place.getBoundingClientRect().width > 2) for (const word of two.querySelectorAll(".wv-conn-word-of")) assert.isAtMost(says(word), 0.05, `at ${wide}, whole while the journal has room: ${word.textContent}`); } if (wide <= 900 && v === "worked") await shot("lines-worked-" + wide); }
            fits[wide] = fit;
            // Where it would take six lines, folded until it is opened.
            const folded = $('.wv-conn-legend [data-menu="legend"]').getAttribute("aria-expanded") === "false";
            assert.include(folded ? [0] : [4, 5], $$(".wv-conn-legend > .wv-conn-legend-of").length, "its lines at " + wide);
            if (wide >= 1100 || wide <= 900) assert.strictEqual(folded, wide <= 900, "folded at " + wide);
            await shot("display-" + wide);
        }
        await tell("the views' row: " + JSON.stringify(fits));
        // The map or the list alone.
        size(560, 690);
        await until(() => $(".wv-conn").dataset.size === "narrow", "narrow");
        for (const page of ["list", "map"]) { press($(`.wv-conn-pages [data-page="${page}"]`)); await wvT.sleep(400); await still(); await shot("lines-560-" + page); }   // fixed-wait: as above.
        const alone = $(".wv-conn-view-line");
        assert.isAtMost(alone.scrollHeight, alone.clientHeight, "whole in the narrowest window");
        size(780, 690);
        await until(() => $(".wv-conn").dataset.size !== "narrow", "both again");
        await wvT.sleep(400);   // fixed-wait: as above.
        await still();
        press($('.wv-conn-legend [data-menu="legend"]'));
        await wvT.sleep(400);   // fixed-wait: as above.
        await still();
        assert.isAtLeast($$(".wv-conn-legend > .wv-conn-legend-of").length, 4, "opened by hand: all of it");
        Zotero.Prefs.clear("weavero.connectionsLegend");
        size(...was);
        await until(() => Math.abs(w.outerWidth - was[0]) < 5, "back");
        await wvT.sleep(400);   // fixed-wait: as above.
        await still();
    });

    it("the four views, and Distance = years: the cursor at its least, in between and at its most: the number said = the dots drawn = the rows listed; those that stay keep their places", async function () {
        const was = now().shown.length, had = now().near.at, said = () => Number(/\d+/.exec(cursorSays())[0]);
        const put = async (t) => { const s = cursor(); s.value = String(Math.round(t * Number(s.max))); s.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still(); };
        for (const v of ["matters", "time", "missing", "worked", "years"]) {
            if (v === "years") await setTo("dist", v); else await view(v);
            assert.isOk(cursor(), v + ": a cursor");
            const lost = v === "missing", rings = R().base.order.filter((i) => R().dots[i] === "ring");
            let before = null;
            for (const t of [0, 0.5, 1]) {
                await put(t);
                const what = `${v}, ${t}`, n = said(), spots = state().scene.spots, counted = lost ? spots.filter((x) => x.dot === "ring") : spots;
                assert.strictEqual(counted.length, n, what + ": the dots");
                assert.deepEqual(rowKeys().sort(), counted.map((x) => x.key).sort(), what + ": the rows");
                assert.strictEqual(Number(headText().replace(/\D/g, "")), n, what + ": the list's head");
                if (!t) assert.strictEqual(n, 10, what);
                if (lost) {
                    // The nearest in no library, by the same closeness; a few pale ones of the libraries, always the same.
                    assert.deepEqual(counted.map((x) => R().find(x.key)).sort((a, b) => a - b), rings.slice(0, n).sort((a, b) => a - b), what);
                    const back = spots.filter((x) => x.dot !== "ring");
                    assert.strictEqual(back.length, Math.min(30, R().base.order.length - rings.length), what + ": behind");
                    assert.isTrue(back.every((x) => x.pale) && counted.every((x) => !x.pale));
                    assert.strictEqual(cursorSays(), `Show ${n} of ${rings.length} works not in my libraries${less()}`);
                    assert.strictEqual(headText(), n < rings.length ? `The ${n} nearest works not in my libraries` : `${n} works not in my libraries`);
                    assert.match($(".wv-conn-near").title, /pale dots/);
                }
                else assert.strictEqual(cursorSays(), `Show ${n} of ${ALL} papers${less()}`);
                // From the middle, one factor for all: nobody moves against another.
                if (before && v !== "time") {
                    const h = hubAt(), by = [];
                    for (const x of spots) { const p = before.get(x.key), d = p && Math.hypot(p[0], p[1]); if (d > 20) by.push([Math.hypot(x.x - h.x, x.y - h.y) / d, Math.abs(Math.atan2(p[1], p[0]) - Math.atan2(x.y - h.y, x.x - h.x))]); }
                    assert.isAbove(by.length, 5, what);
                    const f = by.map((b) => b[0]);
                    assert.isBelow(Math.max(...f) - Math.min(...f), 0.01, what + ": the same factor");
                    assert.isBelow(Math.max(...by.map((b) => Math.min(b[1], 2 * Math.PI - b[1]))), 0.01, what + ": the same direction");
                }
                const h = hubAt();
                before = new Map(spots.map((x) => [x.key, [x.x - h.x, x.y - h.y]]));
                if (lost) { await tell(`${what}: ${cursorSays()}; ${spots.length - n} behind`); await shot("missing-" + t * 10); }
            }
        }
        await view("matters");
        await count(had);
        assert.strictEqual(now().shown.length, was);
        assert.deepEqual(errors, []);
    });

    it("the words of the groups: in as many titles as they say", async function () {
        const { L, words } = now().placed, clean = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ").split(/\s+/).map((x) => x.replace(/s$/, "")).join(" ");
        let n = 0;
        for (const [g, w] of words) {
            const titles = L.sub.filter((_i, k) => L.grp[k] === g).map((i) => " " + clean(nodeAt(i).title) + " ");
            assert.strictEqual(titles.filter((t) => t.includes(" " + clean(w.word) + " ")).length, w.n, w.word);
            assert.strictEqual(titles.length, w.of);
            n++;
        }
        const box = now().map.box.getBoundingClientRect(), dots = state().scene.spots, words2 = $$(".wv-conn-word");
        for (const el of words2) {
            assert.match(plain(state().scene.words.find((w) => w.key === el.dataset.key).tip), /^(“.+”: in \d+ of the \d+ titles of this group|Around .+)$/);
            const b = el.getBoundingClientRect(), [l, t] = [b.left - box.left, b.top - box.top];
            assert.isTrue(l >= 0 && b.right <= box.right && t >= 0 && b.bottom <= box.bottom && el.scrollWidth <= el.clientWidth + 1, "whole, inside the map: " + el.textContent);
            await tell(`${el.textContent}: on ${dots.filter((d) => d.x + d.r > l && d.x - d.r < l + b.width && d.y + d.r > t && d.y - d.r < t + b.height).length} dots`);
        }
        const shine = (el) => now().win.getComputedStyle(el);
        if (words2.length && $(".wv-conn-name:not([data-hub])")) assert.isAbove(parseFloat(shine(words2[0]).fontSize), parseFloat(shine($(".wv-conn-name:not([data-hub])")).fontSize), "larger than the authors' names");
        await tell("" + n + " groups with a word");
    });

    it("a group whose titles share no word is called by the paper its papers cite most; pointing at any says why it is one", async function () {
        const c = now(), { L, why, words } = c.placed, big = Array.from(why).filter(([g]) => L.sub.filter((i, k) => L.grp[k] === g && c.shown.includes(i)).length >= 5), said = () => state().scene.words;
        const again = () => now().list.acts.less(), lines = (key) => now().map.acts.about(key).tip.map((t) => plain(t.text)), at = (g) => said().find((w) => w.key.endsWith(":" + g));
        assert.isAbove(big.length, 0, "a group of five");
        assert.deepEqual(said().map((w) => w.own.length), said().map((w) => w.own.length).sort((a, b) => b - a), "the largest first");
        const check = (named) => {
            for (const [g, w] of big) {
                const own = new Set(L.sub.filter((_i, k) => L.grp[k] === g)), cites = (i) => [...own].filter((j) => { for (let k = c.round.g.off[j]; k < c.round.g.off[j + 1]; k++) if (c.round.g.to[k] === i && c.round.g.way[k] & 1) return true; return false; }).length;
                assert.strictEqual(w.of, own.size);
                for (const [i, n] of w.cited) assert.strictEqual(cites(i), n, "cited by so many of them");
                const near = w.hub ? [w.hub] : w.cited, name = near.length ? nodeAt(near[0][0]).cite : "", word = at(g);
                if (!named && !name) { assert.isUndefined(word, "nothing is made up"); continue; }
                if (!word) continue;
                if (!named) assert.strictEqual(plain(word.text), "Around " + name);
                const l = lines(word.key);
                assert.strictEqual(l[1], own.size + " papers, linked by citations to each other more often than to the rest of the map");
                if (w.cited.length && name) assert.isTrue(l[2].startsWith(`They cite most: ${name} (${w.cited[0][1]})`), l[2]);
                if (w.hub && name) assert.strictEqual(l[2], `${name} is linked to ${w.hub[1]} of them`);
            }
        };
        check(true);
        const box = now().map;
        try {
            c.placed.words = new Map();
            again();
            check(false);
            await tell("without words: " + said().map((w) => w.text).join(" | "));
            if (said().length) { box.show(said()[0].key); await tell("pointed at: " + $(".wv-conn-tip").innerText.replace(/\n/g, " / ")); await shot("group-around"); box.show(""); }
            // Papers in no group stand around none.
            const [g] = big[0], none = L.none;
            if (none >= 0) assert.isUndefined(at(none), "no word for the papers in no group");
            try { L.none = g; again(); assert.isUndefined(at(g), "nor Around"); }
            finally { L.none = none; }
        }
        finally { c.placed.words = words; again(); }
    });

    it("papers with 5, 1 and no links; no citation known: said, the links still drawn", async function () {
        for (const [it, n] of [[lone, 5], [one, 1], [refs[8], 2]]) {
            wv._wvConnOpen(win, it);
            await until(() => now().item === it.id, "there");
            await still();
            if (it === refs[8]) { assert.isAbove(state().scene.spots.length, 0); assert.lengthOf($$(".wv-conn-square"), 2, "the two papers whose notes link to it"); continue; }
            assert.lengthOf($$(".wv-conn-square"), n);
            assert.lengthOf(state().scene.spots, 0);
            assert.strictEqual(plain($(".wv-conn-empty").textContent), "No citations known yet");
            assert.isTrue($(".wv-conn-near").hidden, "no cursor");
            for (const x of $$(".wv-conn-legend > b, .wv-conn-legend-of > span, .wv-conn-only, .wv-conn-lines > span")) assert.isAtMost(x.scrollWidth, x.clientWidth + 1, "not cut: " + x.textContent);
            if (n === 5) await shot("lone");
        }
        for (let i = 0; i < 3; i++) press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id, "back");
        await still();
        assert.deepEqual(errors, []);
    });

    // ---- the filter line, over the map and the list
    const kindBtn = (k) => $(`.wv-conn-show [data-kind="${k}"]`), value = (k) => $(`#wv-conn-pop [data-wv-conn-value="${k}"]`);
    const said = () => plain(($(".wv-conn-said .wv-chosen-n") || { textContent: "" }).textContent), passed = () => now().pass.length;
    const alt = (el, more = { altKey: true }) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, ...more }));
    const type = (text) => { const i = $(".wv-conn-find > input"); i.focus(); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); };
    const all = async () => { await until(() => passed() === ALL && !said(), "all again, " + said()); await still(); };

    it("the buttons of the kinds in forced colors: chosen, left out and at rest told apart, readable, light and dark", async function () {
        press(kindBtn("citing"));
        await until(() => kindBtn("citing").dataset.selected, "chosen");
        alt(kindBtn("links"));
        await until(() => kindBtn("links").dataset.excluded && kindBtn("citing").dataset.selected, "and one left out");
        await still();
        try { await wvT.forcedTiles(now().win, { rest: () => kindBtn("references"), on: () => kindBtn("citing"), out: () => kindBtn("links"), shot: () => shot("tiles-forced") }); }
        finally { press($(".wv-conn-let") || $(".wv-conn-clear")); }
        await all();
    });

    it("a filter: what stays keeps its direction, the center stays; Clear: the same places to the pixel", async function () {
        const was = places();
        const turned = (what) => { for (const [k, p] of places()) if (was.has(k)) assert.closeTo(angle(p), angle(was.get(k)), 1e-6, what); assert.isOk($(".wv-conn-seed")); same(what); };
        assert.deepEqual($$(".wv-conn-show [data-kind]").map((b) => plain(b.title).split("\n")[0]), ["References: Norwood and Eskelund 2014 cites 80", "Citing Papers: 300 cite Norwood and Eskelund 2014", "Item Links: 2 in Norwood and Eskelund 2014", "Backlinks: 2 to Norwood and Eskelund 2014", "Similar Papers: none to show for Norwood and Eskelund 2014"]);
        press(kindBtn("citing"));
        await until(() => passed() === CITING, "the citing papers alone");
        await still();
        turned("one kind");
        assert.strictEqual(said(), `${CITING} of ${ALL} papers`);
        assert.match(headText(), /^\d+ papers cite Norwood 2014$/);
        await shot("filter-kind");
        press(kindBtn("citing"));
        await all();
        assert.deepEqual(Array.from(places()), Array.from(was));
        press(kindBtn("links"));
        await until(() => passed() === 0, "the links alone");
        await still();
        assert.lengthOf($$(".wv-conn-square"), 2);
        assert.lengthOf($$(".wv-conn-empty"), 0);
        assert.strictEqual(headText(), "2 item links in Norwood 2014");
        press(kindBtn("links"));
        await all();
        alt(kindBtn("citing"));
        await until(() => passed() === REFS + FAR, "without them");
        await still();
        turned("without a kind");
        press($(".wv-conn-clear"));
        await all();
        assert.deepEqual(Array.from(places()), Array.from(was));
        // Words and years.
        type("wendt 1990-2005");
        await until(() => /^\d+ of/.test(said()) && passed() < 60 && !now().busy, "fewer");
        assert.isAbove(passed(), 1);
        assert.isTrue(now().shown.every((i) => R().year(i) >= 1990 && R().year(i) <= 2005 && /Wendt/.test(nodeAt(i).tip + nodeAt(i).cite)), "those only");
        assert.strictEqual(said().split(" ")[0], String(passed()));
        assert.lengthOf(now().shown, passed(), "all of them, also those further away");
        turned("words");
        await shot("filter-words");
        type("zzzz");
        await until(() => $(".wv-conn-empty") && !now().busy, "said under the center");
        assert.lengthOf(rowKeys(), 0);
        assert.isOk($(".wv-conn-seed"), "the center stays");
        assert.strictEqual($(".wv-conn-side-head .wv-conn-choice").getBoundingClientRect().width, 0, "no order to choose for no paper");
        await shot("filter-none");
        const field = $(".wv-conn-find > input");
        field.focus();
        key(field, "Escape");
        await all();
        assert.strictEqual(field.value, "");
        assert.strictEqual(now().win.document.activeElement, field, "first the words");
        key(field, "Escape");
        assert.notStrictEqual(now().win.document.activeElement, field, "then the field");
        assert.deepEqual(Array.from(places()), Array.from(was));
    });

    it("the funnel and the tiles: tags, how many cite it, years; the map and the list hold the same papers", async function () {
        press($(".wv-conn-funnel"));
        await until(() => value("tag:levitation"), "the popup, its papers known");
        await still();
        assert.includeMembers($$("#wv-conn-pop .wv-conn-group").map((g) => g.dataset.group), ["year", "author", "tag", "least"]);
        // The years as bars side by side (a class of the map's, of the same name, once took them away).
        const bars = $$("#wv-conn-pop button.wv-conn-year"), high = bars.map((b) => b.querySelector("i").getBoundingClientRect().height);
        assert.isAbove(bars.length, 5);
        assert.isAbove(Math.max(...high), 10, "bars to be seen");
        assert.isTrue(bars.every((b, i) => !i || b.getBoundingClientRect().left >= bars[i - 1].getBoundingClientRect().right - 1), "side by side");
        await shot("filter-popup");
        press(value("tag:levitation"));
        await until(() => passed() === 9 && !now().busy, "nine papers");
        assert.isTrue($(".wv-conn-funnel").classList.contains("wv-conn-funnel-on"), "the dot on the funnel");
        same("a tag");
        alt(value("tag:levitation"));
        await until(() => passed() === ALL - 9 && !now().busy, "the others, in the libraries or not");
        press(value("clear"));
        await all();
        press(value("least:5"));
        await until(() => said() && !now().busy, "cited by five at least");
        assert.isTrue(now().shown.every((i) => R().base.cited[i] >= 5));
        same("cited by at least");
        press(value("clear"));
        await all();
        const [from, to] = ["from", "to"].map((e) => value("years:" + e));
        from.value = "1990"; to.value = "2005";
        to.dispatchEvent(new (now().win.Event)("change", { bubbles: true }));
        await until(() => said() && !now().busy, "a span of years");
        assert.isTrue(now().shown.every((i) => R().year(i) >= 1990 && R().year(i) <= 2005));
        key(value("years:from"), "Escape");
        await until(() => !$("#wv-conn-pop"), "Escape closes the popup");
        assert.strictEqual(now().win.document.activeElement, $(".wv-conn-funnel"));
        // Kept with another paper in the center.
        wv._wvConnOpen(win, refs[0]);
        await until(() => now().item === refs[0].id, "another paper");
        assert.isTrue($(".wv-conn-funnel").classList.contains("wv-conn-funnel-on"));
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id && !now().busy, "back, still filtered");
        assert.isBelow(passed(), ALL);
        press($(".wv-conn-clear"));
        await all();
        assert.strictEqual(tiles().reduce((sum, t) => sum + t.n, 0), ALL, "the tiles count every paper once");
        press($(".wv-conn-filter .wv-refs-chips [data-kind='pdf']"));
        await until(() => passed() === PDF_REFS + READ && !now().busy, "green ones");
        assert.isTrue(state().scene.spots.every((s) => s.dot === "green"));
        same("the tiles");
        press($(".wv-conn-clear"));
        await all();
    });

    /** The tiles: their number, and the tooltip. */
    const tiles = () => ["pdf", "nopdf", "web"].map((kind) => {
        const t = $(`.wv-conn-filter .wv-refs-chips [data-kind="${kind}"][tabindex]`);
        return { kind, t, n: t ? Number(plain(t.querySelector(".wv-scope-count-n").textContent).replace(/\D/g, "")) : 0, tip: t ? plain(t.title) : "" };
    });

    it("a tile says how many papers there are to choose from: no press, cursor or view changes it; its tooltip says how many the map shows", async function () {
        const was = now().shown.length, had = now().near.at, dot = { pdf: "green", nopdf: "blue", web: "ring" };
        const put = async (t) => { const s = cursor(); s.value = String(Math.round(t * Number(s.max))); s.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still(); };
        const all = tiles().map((t) => t.n);
        assert.strictEqual(all.reduce((sum, n) => sum + n, 0), ALL, "every paper once");
        const look = (what) => {
            const l = tiles(), spots = state().scene.spots.filter((x) => !(now().choice.view === "missing" && x.pale));
            assert.deepEqual(l.map((t) => t.n), all, what);
            for (const t of l) { const here = spots.filter((x) => x.dot === dot[t.kind]).length; if (here < t.n && now().choice.view !== "missing") assert.include(t.tip, `: ${t.n}. ${here} of them are on the map.\n` + (t.t.dataset.selected ? "Only these are shown" : "Click: the nearest of these only"), what); }
            return l;
        };
        for (const v of ["matters", "missing", "years"]) {
            if (v === "years") await setTo("dist", v); else await view(v);
            for (const t of [0, 0.5, 1]) { await put(t); look(`${v}, ${t}`); if (t === 1) await shot("tiles-" + v); }
        }
        await view("missing");
        assert.isOk(tiles().find((t) => /: \d+\. \d+ of them are on the map, pale and not counted\./.test(t.tip)), "the pale ones are said");
        await setTo("dist", "years");
        await put(0);
        const few = tiles().find((t) => t.n > 10);
        press(few.t);
        await until(() => passed() === few.n && !now().busy, "those only");
        look("one tile pressed");
        assert.lengthOf(state().scene.spots.filter((x) => x.dot === dot[few.kind]), 10, "the nearest of them");
        press($(".wv-conn-clear"));
        await until(() => !said() && !now().busy, "all");
        await put(0.95);
        await view("matters");
        await count(had);
        assert.strictEqual(now().shown.length, was);
    });

    it("a tile with none of its papers on the map, pressed: the nearest of them come, only them, in the list too; Clear gives the map back", async function () {
        const had = now().near.at, dot = { pdf: "green", nopdf: "blue", web: "ring" }, seen = [];
        const least = async () => { key(cursor(), "Home"); await still(); }, here = (t) => state().scene.spots.filter((x) => x.dot === dot[t.kind]).length;
        const nearest = (t, n) => R().base.order.filter((i) => R().dots[i] === dot[t.kind]).slice(0, n).map((i) => nodeAt(i).key).sort(), drawn = () => state().scene.spots.map((s) => s.key).sort();
        let pressed = 0;
        for (const [of, v] of [["view", "matters"], ["dist", "none"], ["dist", "years"]]) {
            if (of === "view") await view(v); else await setTo(of, v);
            await least();
            const n = now().near.at, before = places(), none = tiles().filter((t) => t.n > 0 && !here(t));
            seen.push(`${v}, ${n} papers: ` + tiles().map((t) => `${t.kind} ${here(t)} of ${t.n}`).join(", "));
            for (const { kind } of none) {
                const get = () => tiles().find((t) => t.kind === kind), was = get(), what = `${v}, ${kind}`;
                assert.include(was.tip, `: ${was.n}. 0 of them are on the map.\nClick: the nearest of these only`, what + ": its tooltip says so");
                press(was.t);
                await until(() => passed() === was.n && !now().busy, what + ": those only");
                await still();
                assert.isTrue(get().t.hasAttribute("data-selected"), what + ": the tile is chosen");
                assert.strictEqual(get().n, was.n, what + ": its number stays");
                assert.isOk($(`.wv-conn-said [data-wv-said="tile ${kind}"]`), what + ": said after the funnel");
                assert.deepEqual(drawn(), nearest(was, n), what + ": the nearest of them");
                assert.isTrue(state().scene.spots.every((s) => !s.off && s.r > 0), what + ": drawn");
                assert.include(get().tip, `: ${was.n}. ${Math.min(n, was.n)} of them are on the map.\nOnly these are shown`, what);
                same(what);
                clear(what);
                lies(what);
                if (!pressed++) await shot("tile-none-here");
                key(cursor(), "End"); await still();
                assert.isAbove(state().scene.spots.length, n, what + ": more of them by the cursor");
                assert.isTrue(state().scene.spots.every((s) => s.dot === dot[kind]), what + ": and no other");
                await least();
                press($(".wv-conn-clear"));
                await all();
                assert.deepEqual(places(), before, what + ": the map is back");
            }
        }
        await tell("a tile with none of its papers on the map: " + seen.join("; "));
        assert.isAbove(pressed, 0, "fixture: a tile with none of its papers on the map: " + seen.join("; "));
        // What I Am Missing: the user's own papers are only pale there, and not counted.
        await view("missing");
        const own = tiles().find((t) => t.kind === "pdf");
        assert.isAbove(own.n, 0);
        press(own.t);
        await until(() => passed() === own.n && !now().busy, "missing: those only");
        await still();
        await shot("tile-missing-own");
        assert.isTrue(state().scene.spots.every((s) => s.dot === "green" && s.pale), "pale, and no other");
        await tell(`What I Am Missing, With PDF pressed: ${state().scene.spots.length} pale dots, the cursor "${cursor() ? cursorSays() : "-"}", over the list "${headText()}", under it "${plain(($(".wv-conn-foot") || { textContent: "-" }).textContent)}", the tile "${tiles()[0].tip.replace(/\n/g, " / ")}"`);
        assert.isAbove(state().scene.spots.length, 0, "missing: something is on the map");
        press($(".wv-conn-clear"));
        await all();
        await view("matters");
        await count(had);
    });

    it("What I Am Missing with a filter that leaves only papers I have: the empty list says why, and one press takes that filter off, no other", async function () {
        const why = () => $('.wv-conn-states > [data-kind="own"]:not([hidden])'), off = () => why().querySelector("button"), tile = (k) => tiles().find((t) => t.kind === k), chosen = () => $$(".wv-conn-said .wv-filter-chip").map((x) => x.dataset.wvSaid);
        const says = (text, tip, what) => { assert.strictEqual(headText(), "0 works not in my libraries", what); assert.isEmpty(rowKeys(), what); assert.strictEqual(plain(why().textContent), text, what); assert.strictEqual(plain(off().title), tip, what); };
        const rings = () => rowKeys().map((k) => R().dots[R().find(k)]), settled = async (n, what) => { await until(() => passed() === n && !now().busy, what); await still(); };
        await view("matters");
        press(tile("pdf").t);
        await settled(tile("pdf").n, "another view");
        assert.isNull(why(), "a view that lists my papers says nothing");
        press($(".wv-conn-clear"));
        await all();
        await view("missing");
        assert.isAbove(rowKeys().length, 0);
        assert.isNull(why(), "no filter: nothing to say");
        const full = rowKeys(), name = (k) => ({ pdf: "In your libraries, with a PDF or EPUB: ", nopdf: "In your libraries, without a PDF: ", web: "Not found in your libraries: " })[k] + tile(k).n;
        // One filter.
        press(tile("pdf").t);
        await settled(tile("pdf").n, "With PDF");
        says("This filter leaves only papers that are in my libraries. Remove Filter", "Shown: " + name("pdf"), "With PDF");
        await shot("missing-own-only");
        off().focus();
        press(off());
        await all();
        assert.isNull(why());
        assert.deepEqual(rowKeys(), full, "the list as before");
        assert.isTrue(now().win.document.activeElement === $(".wv-conn-side > .wv-conn-papers"), "the keyboard is on the list");
        // Two: the years leave some of both, and stay.
        const years = (dots) => new Set(R().base.order.filter((i) => dots.includes(R().dots[i])).map((i) => R().year(i))), mine = years(["green"]), both = Array.from(years(["ring"])).filter((y) => y && mine.has(y)).sort((a, b) => a - b), span = [both[0], both[Math.floor(both.length / 2)]];
        assert.isAbove(both.length, 0, "fixture: a year of both");
        type(span.join("-"));
        await until(() => passed() > 0 && passed() < ALL && !now().busy, "the years");
        await still();
        const some = passed(), listed = rowKeys(), typed = `“${span.join("-")}”`;
        assert.isAbove(listed.length, 0);
        assert.isNull(why(), "a filter that leaves works I do not have");
        press(tile("pdf").t);
        await settled(tile("pdf").n, "the years, With PDF");
        assert.deepEqual(chosen(), ["text", "tile pdf"]);
        says("The filter “in my libraries, with a PDF” leaves only papers that are in my libraries. Remove Filter", "Shown: " + name("pdf"), "two filters");
        await shot("missing-own-two");
        press(off());
        await settled(some, "the years alone again");
        assert.deepEqual(chosen(), ["text"], "the years stay");
        assert.strictEqual($(".wv-conn-find > input").value, span.join("-"));
        assert.isNull(why());
        assert.deepEqual(rowKeys(), listed, "the list fills again");
        assert.isTrue(rings().every((d) => d === "ring"));
        // Both tiles of my papers: each does it, the years stay.
        press(tile("pdf").t);
        await settled(tile("pdf").n, "With PDF");
        const mineN = tile("pdf").n + tile("nopdf").n, two = `Shown: ${name("pdf")}\nShown: ${name("nopdf")}`;
        press(tile("nopdf").t);
        await settled(mineN, "both tiles");
        says("Together, these filters leave only papers that are in my libraries. Remove Filter", two, "both tiles");
        press(off());
        await settled(some, "both off");
        assert.deepEqual(chosen(), ["text"]);
        // The works not in my libraries hidden.
        alt(tile("web").t);
        await until(() => !!why() && !now().busy, "hidden");
        says(`The filter “Hidden: ${name("web")}” leaves only papers that are in my libraries. Remove Filter`, "Hidden: " + name("web"), "hidden");
        press(off());
        await settled(some, "shown again");
        assert.deepEqual(rowKeys(), listed);
        // Only the works not in my libraries: nothing to say.
        press(tile("web").t);
        await until(() => chosen().includes("tile web") && !now().busy, "the tile");
        assert.isNull(why());
        await tell(`the years ${typed}: ${some} papers, ${listed.length} in the list`);
        press($(".wv-conn-clear"));
        await all();
        // Three, two of which leave none of them each by itself: both go at one press, the third stays.
        const both2 = async (third, two, what) => {
            await until(() => !!why() && !now().busy && chosen().length === 3, what);
            assert.sameMembers(chosen(), [third, ...two], what);
            assert.strictEqual(plain(why().textContent), "Together, these filters leave only papers that are in my libraries. Remove Filter", what);
            assert.lengthOf(off().title.split("\n"), 2, what + ": the two are named");
            press(off());
            await until(() => chosen().length === 1 && !now().busy, what + ": both off");
            await still();
            assert.deepEqual(chosen(), [third], what + ": the third stays, neither of them comes back");
            assert.isNull(why(), what);
            assert.isAbove(rowKeys().length, 0, what + ": the list fills");
        };
        type(span.join("-"));
        await settled(some, "the years");
        press($(".wv-conn-funnel"));
        for (const tag of ["levitation", "to read"]) { await until(() => value("tag:" + tag) && !now().busy, "the tag " + tag); press(value("tag:" + tag)); await until(() => chosen().includes("tag " + tag), "chosen: " + tag); }
        key(value("years:from"), "Escape");
        await until(() => !$("#wv-conn-pop"), "the popup closed");
        await both2("text", ["tag levitation", "tag to read"], "two of the funnel");
        press($(".wv-conn-clear"));
        await all();
        // The two tiles let papers of mine and others pass: of the three only the tag does it.
        type(span.join("-"));
        await settled(some, "the years");
        for (const k of ["pdf", "web"]) { press(tile(k).t); await until(() => chosen().includes("tile " + k) && !now().busy, k); }
        press($(".wv-conn-funnel"));
        await until(() => value("tag:levitation") && !now().busy, "the tag");
        press(value("tag:levitation"));
        await until(() => chosen().includes("tag levitation"), "chosen");
        key(value("years:from"), "Escape");
        await until(() => !!why() && !now().busy && !$("#wv-conn-pop"), "the tag alone does it");
        assert.strictEqual(plain(why().textContent), "The filter “levitation” leaves only papers that are in my libraries. Remove Filter");
        press(off());
        await until(() => chosen().length === 3 && !now().busy, "the tag off");
        assert.deepEqual(chosen(), ["text", "tile pdf", "tile web"], "the tiles stay");
        assert.isNull(why());
        press($(".wv-conn-clear"));
        await all();
        // A kind and a tile: around a paper that only papers of mine cite.
        wv._wvConnOpen(win, refs[0]);
        await until(() => now().item === refs[0].id && !now().busy, "in the center");
        await still();
        type("1900-" + new Date().getFullYear());
        await until(() => chosen().includes("text") && !now().busy, "the years, around it");
        press(kindBtn("citing"));
        await until(() => chosen().includes("kind citing") && !now().busy, "the kind");
        press(tile("pdf").t);
        await both2("text", ["kind citing", "tile pdf"], "a kind and a tile");
        press($(".wv-conn-clear"));
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id && !now().busy, "back");
        await all();
        await view("matters");
    });

    it("nothing before the funnel moves, whatever is pressed: the field, the kinds, the tiles, the funnel; what is chosen stands after it, each with its ×", async function () {
        const bar = $(".wv-conn-filter"), had = { w: bar.style.maxWidth }, chosen = () => $$(".wv-conn-said .wv-filter-chip"), keys = () => chosen().map((x) => x.dataset.wvSaid);
        const where = () => [...$$(".wv-conn-filter > :is(.wv-conn-find, .wv-conn-find-open, .wv-conn-funnel)"), ...$$(".wv-conn-filter .wv-scope-count")].map((el) => { const b = el.getBoundingClientRect(); return [el.dataset.kind || el.className.split(" ")[0], Math.round(b.left * 10) / 10, Math.round(b.width * 10) / 10]; });
        const tile = (k) => $(`.wv-conn-filter .wv-refs-chips [data-kind="${k}"][tabindex]`), fits = [];
        try {
            for (const w of ["", "620px", "480px"]) {
                bar.style.maxWidth = w;
                // The line hears of its size (a ResizeObserver) at the end of a frame: the second frame has it, however late they come.
                for (let i = 0; i < 2; i++) await new Promise((r) => now().win.requestAnimationFrame(r));
                await still();
                const narrow = Number(bar.dataset.fit) >= 2;
                if (!narrow) assert.isAtLeast(bar.getBoundingClientRect().right - $(".wv-conn-funnel").getBoundingClientRect().right, 150, "room for what is chosen, before anything is: " + (w || "wide"));
                const was = where(), same = async (what) => { await until(() => !now().busy, what); await still(); assert.deepEqual(where(), was, `${w || "wide"}: ${what}`); };
                fits.push(bar.dataset.fit);
                if (narrow) {
                    // No room for what is chosen: the funnel's dot says that something is, and still nothing moves.
                    const dot = () => $(".wv-conn-funnel").classList.contains("wv-conn-funnel-on"), some = /** @type {Array<[string, () => any]>} */ ([["the tile", () => tile("pdf")], ["the kind", () => kindBtn("citing")]]);
                    assert.isAbove(tile("pdf").getBoundingClientRect().width, 0, w + ": the tiles stay, fit " + bar.dataset.fit);
                    for (const [what, el] of some) {
                        assert.isFalse(dot(), what + ": none yet");
                        press(el()); await same(what); assert.isTrue(dot(), what);
                        press(el()); await same(what + " no more"); assert.isFalse(dot(), what + " no more");
                    }
                    assert.strictEqual($(".wv-conn-said").getBoundingClientRect().width, 0);
                    continue;
                }
                if (tile("nopdf").getBoundingClientRect().width) {
                    for (const k of ["nopdf", "pdf", "web"]) {
                        press(tile(k)); await same(k + " alone");
                        assert.deepEqual(keys(), ["tile " + k]);
                        const dot = chosen()[0].querySelector(".wv-refs-chip-ic > svg").getBoundingClientRect(), color = (el) => now().win.getComputedStyle(el.querySelector(".wv-refs-chip-ic")).color;
                        assert.deepEqual([dot.width, dot.height], [10, 10], "its dot is there");
                        assert.strictEqual(color(chosen()[0]), color(tile(k)), "in the tile's color");
                        press(tile(k)); await same(k + " no more");
                        alt(tile(k)); await same("without " + k);
                        assert.isTrue(chosen()[0].hasAttribute("data-excluded"));
                        press(chosen()[0].querySelector(".wv-chip-remove")); await same("its ×");
                        assert.lengthOf(chosen(), 0);
                    }
                    press(tile("nopdf")); await same("a tile");
                }
                press(kindBtn("citing")); await same("a kind too");
                type("a"); await until(() => keys().includes("text"), "words"); await same("words too");
                assert.isAtLeast(chosen().length, 2);
                assert.isAtMost(Math.round($(".wv-conn-funnel").getBoundingClientRect().right), Math.round($(".wv-conn-said").getBoundingClientRect().left), "after the funnel");
                const clear = $(".wv-conn-said .wv-conn-clear").getBoundingClientRect();
                assert.isAtMost(clear.right, bar.getBoundingClientRect().right + 0.5, "Clear is whole");
                await shot("chosen-" + (w || "wide"));
                if (!w) {
                    // The × of one lets go of it alone.
                    press(chosen().find((x) => x.dataset.wvSaid === "kind citing").querySelector(".wv-chip-remove")); await same("the kind's ×");
                    assert.sameMembers(keys(), ["text", "tile nopdf"]);
                }
                press($(".wv-conn-said .wv-conn-clear")); await all(); await same("Clear");
            }
            assert.strictEqual(fits[0], "0", "all of it in a wide window");
            assert.strictEqual(fits[2], "2", "at 480 px what is chosen has gone, the tiles have not: " + fits);
        }
        finally { bar.style.maxWidth = had.w; if ($(".wv-conn-said .wv-conn-clear")) press($(".wv-conn-said .wv-conn-clear")); await all(); }
    });

    it("the views' buttons keep their place and width, whichever is chosen", async function () {
        const where = () => $$(".wv-conn-views > .wv-conn-view").map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.view, Math.round(r.left * 10) / 10, Math.round(r.width * 10) / 10]; }), was = where();
        assert.lengthOf(was, 4);
        for (const v of ["time", "missing", "worked", "matters"]) { await view(v); assert.deepEqual(where(), was, v); }
    });

    it("the paper's name is never cut by what the cursor says: that sentence goes first, into the tooltip, then the journal, then the title", async function () {
        const w = now().win, size0 = [w.outerWidth, w.outerHeight], q = (s) => $(".wv-conn-paper > " + s), seen = (el) => !!el && el.getBoundingClientRect().width > 0, cut = (el) => el.scrollWidth > el.clientWidth, had = [];
        await view("missing");
        try {
            for (const wide of [1500, 1300, 1200, 1100, 1010]) {
                // Inside: Windows' borders take 16 px, and under 1000 the map says less, by design (LESS): no such sentence.
                assert.isTrue(await wvT.sizeInside(w, wide, 660), "its width: " + w.innerWidth + " for " + wide);
                await wvT.sleep(400);   // fixed-wait: the map's new size is taken once it has stood still.
                await still();
                const [name, title, where, more] = [q("b"), q("b + span"), q(".wv-ref-where"), $(".wv-conn-near-more")], what = `at ${wide}: ${[name, title, where, more].map((el) => (el ? Math.round(el.getBoundingClientRect().width) + " of " + el.scrollWidth : "none")).join(", ")}`;
                assert.isAbove(now().near.left, 0, "fixture: some are not drawn");
                assert.isFalse(cut(name), what + ": the name");
                assert.isOk(more, what + ": the sentence has an element of its own");
                had.push([more, where, title].filter(seen).length);
                if (seen(more)) for (const el of [title, where]) assert.isTrue(seen(el) && !cut(el), what + ": the sentence only where the rest is whole");
                if (seen(where)) assert.isFalse(cut(title), what + ": the journal only where the title is whole");
                if (seen(title)) assert.isAbove(title.clientWidth, 39, what + ": a title one can read");
                assert.match($(".wv-conn-near").title, /linked directly (is|are) not drawn/, what + ": the tooltip has it always");
                await shot("top-" + wide);
            }
            assert.strictEqual(had[0], 3, "all of it in a wide window");
            assert.isBelow(had[3], 3, "less at 1100");
        }
        finally {
            w.resizeTo(...size0);
            await wvT.sleep(400);   // fixed-wait: as above.
            await view("matters");
        }
    });

    it("Put in the Center: the map of that paper, Back to the one before", async function () {
        mouse("click", spot(iOf(refs[0])));
        await until(() => labels().includes("center"), "the card");
        press($('.wv-conn-act[data-act="center"]'));
        await until(() => now().item === refs[0].id && !now().busy, "in the middle");
        assert.strictEqual(now().sel, "");
        assert.isAbove(state().scene.spots.length, 0, "the papers that cite it");
        await shot("center");
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id && !now().busy, "back");
    });

    /** Another paper in the center, then back. */
    const thereAndBack = async () => {
        wv._wvConnOpen(win, refs[0]);
        await until(() => now().item === refs[0].id && !now().busy, "in the middle");
        await still();
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id && !now().busy, "back");
        await still();
    };
    it("the slider at its end, all that the map can show: for this center alone, another one begins with 300 again", async function () {
        assert.isAbove(now().near.most, 300, "fixture: more than 300");
        key(cursor(), "End");
        await still();
        assert.strictEqual(now().near.at, now().near.most, "all");
        await thereAndBack();
        assert.strictEqual(now().near.at, 300);
    });
    it("a number chosen with the slider stays for the next center", async function () {
        await count(40);
        await thereAndBack();
        assert.strictEqual(now().near.at, 40);
        await count(300);
    });

    // ---- several papers in the center (MJT 2026-12-26, "I want to be able to add a paper to the seeds, or recenter the graph to that paper")
    const seeds = () => state().scene.seeds, chips = () => $$(".wv-conn-chip"), acted = (act) => $(`.wv-conn-act[data-act="${act}"]`), toSeeds = async (ids) => { await until(() => now().seeds.join() === ids.join() && !now().busy, "in the center: " + ids.length); await still(); };
    const goTo = async (its) => { wv._wvConnOpen(win, its); await toSeeds((Array.isArray(its) ? its : [its]).map((it) => it.id)); };
    const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, disc = (o) => ({ x: o.x - o.r, y: o.y - o.r, w: 2 * o.r, h: 2 * o.r });
    /** For a red: how wide a line and what is in it are, in a window how wide. */
    const wide = (r, el) => `${Math.round(r.width)} px in a window of ${now().win.innerWidth}: ` + Array.from(el.children).filter((x) => x.getBoundingClientRect().width).map((x) => (x.className || x.tagName) + " " + Math.round(x.getBoundingClientRect().width)).join(", ");
    /** The papers in the center are whole: no name on another or on a circle, no dot under one, all inside the map. */
    function whole(what) {
        const { all, count } = seeds(), b = now().map.box, names = [...all.flatMap((s) => (s.box ? [s.box] : [])), ...(count ? [count.box] : [])];
        names.forEach((n, i) => {
            assert.isTrue(n.x >= 0 && n.y >= 0 && n.x + n.w <= b.clientWidth && n.y + n.h <= b.clientHeight, what + ": inside the map");
            names.forEach((m, k) => assert.isFalse(k > i && over(n, m), what + ": a name on another"));
            for (const s of all) assert.isFalse(over(n, disc(s)), what + ": a name on a circle");
        });
        all.forEach((s, i) => all.forEach((t, k) => assert.isFalse(k > i && Math.hypot(s.x - t.x, s.y - t.y) < s.r + t.r, what + ": a circle on another")));
        assert.deepEqual(state().scene.spots.filter((d) => [...all.map(disc), ...names].some((n) => d.x > n.x && d.x < n.x + n.w && d.y > n.y && d.y < n.y + n.h)).map((d) => d.name), [], what + ": dots under them");
        const line = $(".wv-conn-chips").getBoundingClientRect(), more = $(".wv-conn-chips-more");
        for (const x of $(".wv-conn-chips").children) if (!x.hidden) { const r = x.getBoundingClientRect(); assert.isTrue(r.left >= line.left - 0.5 && r.right <= line.right + 0.5 && r.width > 20, `${what}: at the top, whole: ${x.textContent}; ${wide(line, $(".wv-conn-chips"))}`); }
        assert.strictEqual(more.hidden ? 0 : Number(more.textContent.replace(/\D/g, "")), chips().filter((x) => x.hidden).length, what + ": the others are behind the button");
        assert.lengthOf($$(".wv-conn-seed-ring"), 2 * all.length, what + ": two rings around each");
        for (const x of $$(".wv-conn-map text[data-hub]")) assert.isAtMost(x.getComputedTextLength(), 111, "a name as wide as its room, or cut: " + x.textContent);
    }

    it("Add to Seeds: two papers in the center, a chip for each; Back is the map of the one, as it was; the last has no x", async function () {
        await goTo(hub);
        const was = Array.from(places()), title = $(".wv-conn-paper").textContent, a = refs[0];
        assert.isNull(seeds(), "one paper: drawn as before");
        assert.lengthOf(chips(), 0);
        mouse("click", spot(iOf(a)));
        await until(() => acted("seed"), "the card's button");
        assert.strictEqual(acted("seed").textContent, "Add to Seeds");
        assert.strictEqual(acted("seed").previousElementSibling, acted("center"), "beside Put in the Center");
        assert.strictEqual(acted("center").title, "Show the map of this paper alone");
        assert.strictEqual(acted("seed").title, "Keep the papers in the center and add this one beside them");
        press(acted("seed"));
        await toSeeds([hub.id, a.id]);
        assert.deepEqual(chips().map((x) => x.dataset.item), [String(hub.id), String(a.id)]);
        assert.isTrue(chips().every((x) => x.querySelector("button").title === "Remove from Seeds"), "each with its x");
        assert.deepEqual(chips().map((x) => x.children[1].textContent), seeds().all.map((s) => s.name), "named as on the map");
        for (const x of chips()) assert.isAtMost(x.children[1].scrollWidth, x.children[1].clientWidth + 1, "whole: " + x.textContent);
        assert.deepEqual(seeds().all.map((s) => s.key), ["hub:0", "hub:1"]);
        assert.notInclude(rowKeys(), "i" + a.id, "it is no paper of the list any more");
        assert.isUndefined(state().at.get("i" + a.id), "nor a dot around them");
        whole("two");
        same("two");
        assert.match(legend("lines"), /^the seeds cite \d+.* \| \d+ cite a seed/);
        await tell("two: " + legend("lines") + " / " + headText());
        assert.match(legend("lines"), /^the seeds cite 79 \| 300 cite a seed/, "a seed that another cites is not counted as missing");
        await shot("seeds-2");
        press($('.wv-conn-nav[data-step="-1"]'));
        await toSeeds([hub.id]);
        assert.strictEqual($(".wv-conn-paper").textContent, title);
        assert.deepEqual(Array.from(places()), was, "to the pixel");
        press($('.wv-conn-nav[data-step="1"]'));
        await toSeeds([hub.id, a.id]);
        press(chips()[0].querySelector("button"));
        await toSeeds([a.id]);
        assert.lengthOf($$(".wv-conn-paper button"), 0, "the last one stays");
        press($('.wv-conn-nav[data-step="-1"]'));
        await toSeeds([hub.id, a.id]);
        assert.deepEqual(errors, []);
    });

    it("the right-click menu: Add to Seeds on a dot; on a seed, on the map or its chip, Put in the Center and Remove from Seeds", async function () {
        const doc = now().win.document, open = () => { const m = doc.getElementById("wv-row-menu"); return m && m.state === "open" ? m : null; }, at = (m, act) => m.querySelector(`[data-wv-refs-act="${act}"]`), shut = async (m) => { m.hidePopup(); await until(() => m.state === "closed", "closed"); };
        await goTo([hub, refs[0]]);
        await wvT.sleep(200);   // fixed-wait: a press later than the one that closed a menu.
        mouse("contextmenu", spot(iOf(refs[1])), { button: 2 });
        let m = await until(open, "a dot's menu");
        assert.strictEqual(at(m, "seed").getAttribute("label"), "Add to Seeds");
        assert.isOk(at(m, "center"));
        assert.isNull(at(m, "unseed"));
        at(m, "seed").doCommand();
        await shut(m);
        await toSeeds([hub.id, refs[0].id, refs[1].id]);
        await wvT.sleep(200);   // fixed-wait: as above.
        const third = seeds().all.find((s) => chips()[2].dataset.key === s.key);
        mouse("contextmenu", third, { button: 2 });
        m = await until(open, "a seed's menu");
        assert.isNull(at(m, "seed"));
        assert.isOk(at(m, "center"));
        assert.strictEqual(at(m, "unseed").getAttribute("label"), "Remove from Seeds");
        at(m, "unseed").doCommand();
        await shut(m);
        await toSeeds([hub.id, refs[0].id]);
        await wvT.sleep(200);   // fixed-wait: as above.
        chips()[1].dispatchEvent(new (now().win.MouseEvent)("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
        m = await until(open, "its chip's");
        at(m, "center").doCommand();
        await shut(m);
        await toSeeds([refs[0].id]);
        assert.deepEqual(errors, []);
    });

    it("six seeds: named on the map; what is said of a paper covers none of them; a chip and its seed light each other", async function () {
        await goTo([hub, refs[0], refs[3], cites[0], refs[5], cites[3]]);
        whole("six");
        assert.isTrue(seeds().all.every((s) => s.box), "each with its name");
        const near = state().scene.spots.slice().sort((a, b) => Math.hypot(a.x - hubAt().x, a.y - hubAt().y) - Math.hypot(b.x - hubAt().x, b.y - hubAt().y)).slice(0, 40), box = now().map.box.getBoundingClientRect();
        const clearOf = (what) => { const t = tip().getBoundingClientRect(), o = { x: t.left - box.left, y: t.top - box.top, w: t.width, h: t.height }; for (const s of seeds().all) for (const n of [disc(s), s.box]) assert.isFalse(over(o, n), what + ": its words cover " + s.name + " " + JSON.stringify([o, n, box.width, box.height, tip().style.cssText, tip().offsetWidth, tip().offsetHeight, seeds().all.map((q) => [disc(q), q.box, !!q.off])])); };
        for (const d of near) {
            mouse("mousemove", d);
            await until(() => state().lit === d.key && !tip().hidden, "lit");
            clearOf(d.name);
            assert.deepEqual(chips().filter((x) => x.hasAttribute("data-now")).map((x) => x.dataset.key).sort(), Array.from(state().about.lit).filter((k) => k.startsWith("hub:")).sort(), "the chips of those it is linked to");
        }
        await tell("a paper near six: " + Array.from(tip().children).map((x) => plain(x.textContent)).join(" / "));
        await shot("seeds-6-hover");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        await until(() => !state().lit, "nothing lit");
        const s1 = seeds().all.find((s) => s.key === chips()[1].dataset.key);
        mouse("mousemove", s1);
        await until(() => state().lit === s1.key, "the seed lit");
        assert.isTrue(chips()[1].hasAttribute("data-now"));
        clearOf("a seed");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        await until(() => !state().lit, "nothing lit");
        chips()[2].dispatchEvent(new (now().win.MouseEvent)("mouseenter"));
        await until(() => state().lit === chips()[2].dataset.key, "from its chip");
        assert.isAbove(state().about ? state().about.ties.length : $$(".wv-conn-tie[data-now]").length, 0, "with its lines");
        chips()[2].dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        await until(() => !state().lit, "and off");
        await shot("seeds-6");
        assert.deepEqual(errors, []);
    });

    it("the map drawn anew under the pointer: the words of a paper that moved go; of one that stays they stay, beside it and inside the map", async function () {
        const m = now().map, inside = () => { const t = tip().getBoundingClientRect(), b = m.box.getBoundingClientRect(); assert.isTrue(t.left >= b.left && t.right <= b.right + 0.5 && t.top >= b.top && t.bottom <= b.bottom + 0.5, "inside the map"); };
        const point = async () => { const d = state().scene.spots.slice().sort((a, b) => Math.hypot(a.x - hubAt().x, a.y - hubAt().y) - Math.hypot(b.x - hubAt().x, b.y - hubAt().y))[0]; mouse("mousemove", d); await until(() => state().lit === d.key && !tip().hidden, "lit"); return d; };
        const d = await point(), at = tip().style.cssText, says = tipSays();
        tip().style.left = "0px";   // as if it had been put for another map
        m.draw(m.whole, 0);
        assert.strictEqual(state().lit, d.key, "at the same place: still pointed at");
        assert.isFalse(tip().hidden);
        assert.deepEqual([tip().style.cssText, tipSays()], [at, says], "its words beside it");
        inside();
        await view("time");
        assert.isTrue(tip().hidden, "it is elsewhere now: its words are gone");
        assert.isNotOk(state().lit, "and nothing is lit");
        await view("matters");
        await point();
        size(560, 520);
        await until(() => $(".wv-conn").dataset.size === "narrow", "narrow");
        press($('.wv-conn-pages [data-page="map"]'));
        await still();
        if (!tip().hidden) inside();
        size(1100, 690);
        await until(() => $(".wv-conn").clientWidth > 1000, "wide");
        await still();
        assert.deepEqual(errors, []);
    });

    it("a paper added to the center while the dots are on their way: the map ends on the new set, each name written once", async function () {
        await goTo([hub, refs[0]]);
        const m = now().map, back = await wvT.motion(m.box.ownerDocument.defaultView);
        try {
            press($('.wv-conn-views [data-view="time"]'));
            await until(() => m.move, "on their way");
            wv._wvConnAct("i" + refs[3].id, "seed", now().map.box, {});
            await toSeeds([hub.id, refs[0].id, refs[3].id]);
            await still();
            await until(() => !m.moving, "at rest, the words written");
        }
        finally { await back(); }
        whole("added on the way");
        assert.strictEqual(seeds().all.length, 3);
        const names = $$(".wv-conn-map .wv-conn-name").map((x) => plain(x.textContent));
        assert.lengthOf(names, new Set(names).size, "each once: " + names.join(" | "));
        for (const s of seeds().all) assert.lengthOf(names.filter((n) => n === plain(s.name)), 1, s.name);
        await view("matters");
        await goTo([hub, refs[0], refs[3], cites[0], refs[5], cites[3]]);
        assert.deepEqual(errors, []);
    });

    it("six seeds by the years: each at its year, one above the other; the other views and choices", async function () {
        // Its own six, also when the case before stopped half-way.
        if (seeds().all.length !== 6) await goTo([hub, refs[0], refs[3], cites[0], refs[5], cites[3]]);
        await view("time");
        const all = seeds().all;
        whole("time");
        assert.strictEqual(new Set(all.map((s) => Math.round(s.y))).size, 6, "each at its own height");
        await shot("seeds-6-time");
        for (const v of ["missing", "worked", "matters"]) { await view(v); whole(v); }
        for (const [m, l] of [["dist", ["years", "none", "ways"]], ["size", ["notes", "shown", "cited"]]]) for (const e of l) { await setTo(m, e); whole(m + " " + e); }
        size(560, 520);
        await until(() => $(".wv-conn").dataset.size === "narrow", "narrow");
        press($('.wv-conn-pages [data-page="map"]'));
        await still();
        whole("narrow");
        const line = $(".wv-conn-chips");
        assert.isAtMost(line.scrollWidth, line.clientWidth + 1, "the chips have room");
        assert.match(plain($(".wv-conn-chips-more").textContent), /^\+\d More$/, "the others behind a button");
        // The legend is folded where the map needs the room.
        assert.isNull($('.wv-conn-legend [data-row="lines"]'), "folded");
        press($('.wv-conn-legend [data-menu="legend"]'));
        await still();
        // The long words where they fit (Ubuntu: 30 px too long).
        const long = longer(/^they cite|cite them/g, (t) => (t === "cite them" ? "cite a seed" : "the seeds cite")) <= 0;
        assert.match(legend("lines"), long ? /^the seeds cite \d+ \| \d+ cite a seed(?: \(\d+ here\))? \| my links, notes$/ : /^they cite \d+ \| \d+ cite them(?: \(\d+ here\))? \| my links, notes$/);
        await shot("seeds-6-narrow");
        Zotero.Prefs.clear("weavero.connectionsLegend");
        size(1100, 690);
        await until(() => $(".wv-conn").clientWidth > 1000, "wide");
        await still();
        assert.deepEqual(errors, []);
    });

    it("six seeds, the distance without a meaning: the papers go elsewhere, as around one; by the ways again, where they were", async function () {
        const places = () => new Map(Array.from(state().at, ([k, p]) => [k, [p.x, p.y]])), far = (a, b) => Array.from(a.keys()).filter((k) => b.has(k)).map((k) => Math.hypot(a.get(k)[0] - b.get(k)[0], a.get(k)[1] - b.get(k)[1])).sort((x, y) => x - y);
        await view("matters");
        for (const pos of ["linked", "collection"]) {
            await setTo("pos", pos); await setTo("dist", "ways"); await still();
            const ways = places();
            await setTo("dist", "none"); await still();
            const moved = far(ways, places());
            await shot("seeds-6-none-" + pos);
            assert.isAbove(moved.length, 20, pos);
            assert.isAbove(moved[moved.length >> 1], 15, pos + ": half of them went further than that");
            await setTo("dist", "ways"); await still();
            assert.isBelow(far(ways, places()).pop(), 0.5, pos + ": back");
        }
        await view("matters");
        assert.deepEqual(errors, []);
    });

    it("more papers than there is room for: 20 seeds, said; one more cannot be added, and why; one erased is gone", async function () {
        const its = [hub, ...refs.slice(0, 24)];
        wv._wvConnOpen(win, its);
        await toSeeds(its.slice(0, 20).map((it) => it.id));
        whole("twenty");
        assert.isTrue(seeds().all.every((s) => !s.box), "no names");
        assert.strictEqual(seeds().count.text.replace(/[\u2066-\u2069]/g, ""), "20 seeds");
        assert.strictEqual(plain($(".wv-conn-chips-cut").textContent), "20 of 25 papers, the last added");
        const more = $(".wv-conn-chips-more"), seen = chips().filter((x) => !x.hidden).length;
        assert.strictEqual(plain(more.textContent), `+${20 - seen} More`);
        assert.deepEqual(more.title.split("\n").map(plain), chips().slice(seen).map((x) => plain(x.children[1].textContent)), "its tooltip: the names behind it, in their order");
        await shot("seeds-20");
        mouse("mousemove", seeds().all[7]);
        await until(() => state().lit === "hub:7", "a seed without a name");
        assert.isAbove(tipSays().length, 5, "says it");
        assert.isOk($(".wv-conn-box-icon"), "with the item's icon");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        mouse("click", spot(iOf(refs[24])));
        await until(() => acted("seed"), "the card");
        assert.strictEqual(acted("seed").getAttribute("aria-disabled"), "true");
        assert.strictEqual(plain(acted("seed").title), "20 seeds are the most. Remove one to add another.");
        assert.include(plain($(".wv-conn-side").textContent), "20 seeds are the most. Remove one to add another.", "to be read without pointing at it");
        press(acted("seed"));
        wv._wvConnAct("i" + refs[24].id, "seed", acted("seed"), {});
        assert.lengthOf(now().seeds, 20);
        escape();
        const gone = await article(work(601), "10.5555/wv-conn-gone"), id = await gone.saveTx();
        await goTo([hub, gone, refs[0]]);
        await gone.eraseTx();
        await toSeeds([hub.id, refs[0].id]);
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().seeds.length === 20 && !now().busy, "and never comes back");
        assert.notInclude(now().seeds, id);
        assert.deepEqual(errors, []);
    });

    it("the keyboard: one taken out, the next one's button has the focus; it stays on its seed when the chips are made again", async function () {
        const doc = now().win.document, x = (k) => chips()[k].querySelector("button"), on = () => { const e = doc.activeElement, chip = e && e.closest(".wv-conn-chip"); return chip ? Number(chip.dataset.item) : e && e.matches('.wv-conn-nav[data-step="-1"]') ? "back" : 0; };
        const its = [hub, refs[0], refs[3], cites[0], refs[5], cites[3]], id = its.map((it) => it.id), of = (...l) => l.map((k) => id[k]), got = [];
        const out = async (k, left) => { x(k).focus(); press(x(k)); await toSeeds(left); got.push(on()); };
        // Every chip in sight: the cursor beside them would leave room for three.
        $(".wv-conn-near").style.display = "none";
        await goTo(its);
        await out(2, of(0, 1, 3, 4, 5));
        await out(2, of(0, 1, 4, 5));
        wv._wvConnAct("i" + refs[1].id, "seed", now().map.box, {});
        await toSeeds([...of(0, 1, 4, 5), refs[1].id]);
        got.push(on());
        await out(4, of(0, 1, 4, 5));
        await goTo([hub, refs[0]]);
        await out(0, of(1));
        assert.deepEqual(got, [id[3], id[4], id[4], id[5], "back"], "the next one; the next one; still that one, with one more there; the one before the last; one left: Back");
        $(".wv-conn-near").style.display = "";
        assert.deepEqual(errors, []);
    });

    it("the last added of so many: said at that step of Back and Forward alone, and right after one of them is erased", async function () {
        const cut = () => plain(($(".wv-conn-chips-cut") || { textContent: "" }).textContent), got = [], gone = await article(work(795), "10.5555/wv-conn-gone-2");
        await gone.saveTx();
        const step = async (n, n_) => { press($(`.wv-conn-nav[data-step="${n}"]`)); await until(() => now().seeds.length === n_ && !now().busy, "a step: " + n_); got.push(cut()); };
        await goTo([hub, gone, refs[0]]);
        wv._wvConnOpen(win, [hub, gone, ...refs.slice(0, 24)]);
        await until(() => now().seeds.length === 20 && !now().busy, "20");
        got.push(cut());
        await step(-1, 3);
        await step(1, 20);
        press(chips()[0].querySelector("button"));
        await until(() => now().seeds.length === 19 && !now().busy, "one taken out");
        got.push(cut());
        await step(-1, 20);
        await gone.eraseTx();
        await until(() => now().seeds.length === 19 && !now().busy, "one erased");
        got.push(cut());
        await step(-1, 2);
        const all = "20 of 26 papers, the last added";
        assert.deepEqual(got, [all, "", all, "", all, "19 of 25 papers, the last added", ""]);
        assert.deepEqual(errors, []);
    });

    it("two copies of one work asked for together: one center, with its name; works are counted, not items", async function () {
        const twin = refs[0].clone(Zotero.Libraries.userLibraryID);
        await twin.saveTx();
        await wv._wvRefsFlush();
        await until(() => L.wvRefIndexGet(wv._wvRefsIx, twin.id), "the libraries' index has it");
        try {
            const there = async (its, mids) => { wv._wvConnOpen(win, its); await until(() => now().round && now().round.mids.length === mids && now().seeds[0] === its[0].id && !now().busy, mids + " works").catch((e) => { throw new Error(e.message + " " + JSON.stringify([now().seeds, now().round && now().round.mids, now().busy])); }); await still(); };
            const says = () => ({ seeds: now().seeds.length, chips: chips().length, top: $(".wv-conn-paper").textContent, name: state().scene.name, drawn: !!seeds(), lines: legend("lines") });
            await there([refs[0]], 1);
            const one = says();
            await there([refs[3]], 1);
            await there([refs[0], twin], 1);
            assert.deepEqual(says(), one, "as that paper alone");
            await there([refs[0], twin, refs[3]], 2);
            assert.deepEqual([now().seeds.length, chips().length, seeds().all.length], [2, 2, 2]);
            assert.match(cursorSays() + headText() + legend("lines"), /the seeds|a seed/);
            await there([hub, refs[0], twin, ...refs.slice(1, 24)], 20);
            assert.strictEqual(plain($(".wv-conn-chips-cut").textContent), "20 of 25 papers, the last added");
        }
        finally { await twin.eraseTx(); }
        assert.deepEqual(errors, []);
    });

    it("a second copy of a paper of the map, made while the window is open: the filter counts the copy's tag and collection too", async function () {
        const lib = Zotero.Libraries.userLibraryID, funnel = () => press($(".wv-conn-funnel")), value = (k) => $(`#wv-conn-pop [data-wv-conn-value="${k}"]`);
        // Two collections, the first paper in one, its copy in the other: a group of one value alone is not in the funnel.
        const [own, coll] = ["Rims of drops", "Wetting of rims"].map((name) => Object.assign(new Zotero.Collection(), { libraryID: lib, name })), first = refs[7];
        let twin = null;
        await own.saveTx();
        await coll.saveTx();
        try {
            first.addToCollection(own.id);
            await first.saveTx();
            await goTo(hub);
            funnel();
            await until(() => value("tag:to read") && !now().busy, "its papers are read");
            assert.isNull(value("tag:second copy"));
            twin = first.clone(lib);
            twin.addTag("second copy");
            twin.addToCollection(coll.id);
            await twin.saveTx();
            await wv._wvRefsFlush();
            // The paper in the center keeps the table it was drawn from, though the libraries moved: another paper, then back, with a table made anew (at once here).
            wv._wvConnForget();
            await goTo(refs[3]);
            await goTo(hub);
            if (!$("#wv-conn-pop")) funnel();
            const both = () => { const R = now().round; return R.base.order.some((i) => R.ids(i).includes(twin.id) && R.ids(i).includes(first.id)); };
            await until(() => !now().busy && both(), "one paper of the map, two items");
            const listed = () => $$("#wv-conn-pop [data-wv-conn-value]").map((el) => el.dataset.wvConnValue).filter((k) => /^(tag|collection):/.test(k)).join(", ");
            await until(() => value("tag:second copy"), "its tag is in the funnel").catch((e) => { throw new Error(e.message + "; listed: " + listed()); });
            await until(() => value("collection:" + coll.id) && value("collection:" + own.id), "its collection too, beside the first one's").catch((e) => { throw new Error(e.message + "; listed: " + listed()); });
            await shot("second-copy");
        }
        finally {
            if ($("#wv-conn-pop")) funnel();
            if (twin) await twin.eraseTx();
            await coll.eraseTx();
            await own.eraseTx();
            await wv._wvRefsFlush();
            wv._wvConnForget();   // nor the copy in the table of the next cases.
        }
        assert.deepEqual(errors, []);
    });

    it("a list of citing papers read in part: at least so many cite the seeds", async function () {
        const real = wv._wvConnData;
        await goTo(hub);
        wv._wvConnData = function (it, at) { const d = real.call(this, it, at); return { ...d, citing: d.citing && { ...d.citing, part: true, count: it.id === hub.id ? 5000 : 3000 } }; };
        try {
            await goTo([hub, refs[0]]);
            assert.match(legend("lines"), /\| at least 5,?000 cite a seed/);
            await shot("seeds-least");
        }
        finally { delete wv._wvConnData; }
        await goTo(refs[3]);
        await goTo([hub, refs[0]]);
        assert.match(legend("lines"), /\| 300 cite a seed/, "read in full: so many");
        assert.deepEqual(errors, []);
    });

    it("20 seeds drawn anew: what cites them is not worked out again", async function () {
        wv._wvConnOpen(win, [hub, ...refs.slice(0, 19)]);
        await until(() => now().seeds.length === 20 && !now().busy, "20");
        await still();
        const real = wv._wvCbWorksSteps;
        let n = 0;
        wv._wvCbWorksSteps = function (...a) { n++; return real.apply(this, a); };
        const t = Date.now();
        try { for (let k = 0; k < 10; k++) wv._wvConnDraw(); }
        finally { delete wv._wvCbWorksSteps; }
        await tell(`20 seeds, drawn anew 10 times in ${Date.now() - t} ms; lists of citing papers worked out again: ${n}`);
        await still();
        assert.strictEqual(n, 0);
        assert.deepEqual(errors, []);
    });

    it("how long adding one takes, beside putting it in the center", async function () {
        const ms = async (its) => { const t = Date.now(); wv._wvConnOpen(win, its); await until(() => now().seeds.length === its.length && !now().busy, "there"); return Date.now() - t; }, said = [];
        for (const n of [1, 2, 5, 20]) { await goTo(refs[30 - 5]); said.push(`${n}: ${await ms([hub, ...refs.slice(0, n - 1)])} ms, drawn in ${state().ms} ms`); }
        await tell("seeds " + said.join("; "));
        await goTo(hub);
    });

    it("Show Connections: of a selection of papers, and of a collection", async function () {
        const was = Object.getOwnPropertyDescriptor(wv, "_wvConnOpen"), got = [], coll = new Zotero.Collection({ name: "wv seeds", libraryID: Zotero.Libraries.userLibraryID });
        await coll.saveTx();
        await Zotero.DB.executeTransaction(() => coll.addItems([refs[0].id, refs[1].id, refs[2].id]));
        const pref = Zotero.Prefs.get("weavero.connectionsWindow");
        Zotero.Prefs.set("weavero.connectionsWindow", true);
        wv._wvConnOpen = (_w, its) => { got.push(its.map((it) => it.id).sort((a, b) => a - b)); };
        const by = async (id, build) => {
            const pop = win.document.getElementById(id);
            await build();
            pop.openPopupAtScreen(win.screenX + 300, win.screenY + 300, true);
            try {
                (await until(() => Array.from(pop.querySelectorAll("menuitem")).find((x) => x.getAttribute("label") === "Show Connections" && !x.hidden), "the entry in " + id)).doCommand();
                await until(() => got.length, "it runs");
            }
            finally { pop.hidePopup(); await until(() => pop.state === "closed", "closed"); }
        };
        try {
            await zp.collectionsView.selectCollection(coll.id);
            await until(() => zp.itemsView && zp.itemsView.rowCount >= 3, "its papers");
            await by("zotero-collectionmenu", () => zp.buildCollectionContextMenu());
            assert.deepEqual(got.pop(), [0, 1, 2].map((i) => refs[i].id).sort((a, b) => a - b));
            await zp.selectItems([refs[0].id, refs[2].id]);
            await by("zotero-itemmenu", () => zp.buildItemContextMenu());
            assert.deepEqual(got.pop(), [refs[0].id, refs[2].id].sort((a, b) => a - b));
        }
        finally {
            if (was) Object.defineProperty(wv, "_wvConnOpen", was); else delete wv._wvConnOpen;
            Zotero.Prefs.set("weavero.connectionsWindow", pref);
            await coll.eraseTx();
        }
        assert.deepEqual(errors, []);
    });

    it("a color chosen in the legend looks as its tile does: one filter, one look", async function () {
        const look = (el) => { const c = now().win.getComputedStyle(el); return [c.backgroundColor, c.backgroundImage, c.borderTopColor, c.borderTopWidth, c.borderTopStyle].join(" "); };
        const two = (kind) => [$(`.wv-conn-filter .wv-refs-chips [data-kind="${kind}"][tabindex]`), $(`.wv-conn-legend [data-menu="tile ${kind}"]`)];
        assert.isOk(two("pdf")[1], "fixture: the legend open");
        const place = JSON.stringify(two("pdf")[1].getBoundingClientRect());
        for (const [alt, what] of /** @type {Array<[boolean, string]>} */ ([[false, "alone"], [true, "hidden"]])) {
            two("pdf")[1].dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, altKey: alt }));
            await until(() => two("pdf")[1].hasAttribute(alt ? "data-excluded" : "data-selected") && !now().busy, what);
            await wvT.sleep(300);   // fixed-wait: a color that fades in.
            const [tile, own] = two("pdf").map(look);
            assert.strictEqual(own, tile, what);
            assert.strictEqual(JSON.stringify(two("pdf")[1].getBoundingClientRect()), place, "nothing moves");
            await shot("legend-" + what);
            press($(".wv-conn-said .wv-chosen-clear"));
            await until(() => !now().busy && !two("pdf")[1].hasAttribute("data-selected") && !two("pdf")[1].hasAttribute("data-excluded"), "let go of");
        }
    });
    it("narrower: fewer words, then the map or the list", async function () {
        const w = now().win, whole = (el, what) => assert.isAtMost(el.scrollWidth, el.clientWidth + 1, what);
        size(900, 640);
        await until(() => $(".wv-conn").dataset.size === "less", "under 1,000");
        await still();
        assert.match(cursorSays(), /^(All )?\d+( of \d+| papers)$/);
        whole($(".wv-conn-bar"), "the top line");
        whole($(".wv-conn-filter"), "the filter line");
        whole($(".wv-conn-legend"), "the legend, folded");
        await shot("less");
        size(560, 520);
        await until(() => $(".wv-conn").dataset.size === "narrow", "narrow");
        press($('.wv-conn-pages [data-page="map"]'));
        await until(() => now().map.box.clientWidth > 400 && !$(".wv-conn-side").clientHeight, "the map alone");
        await still();
        whole($(".wv-conn-bar"), "the top line");
        whole($(".wv-conn-filter"), "the filter line");
        assert.isAbove(now().map.box.clientHeight, 200, "the map has the room");
        for (const x of $$(".wv-conn-paper > b")) whole(x, "not cut: " + x.textContent);
        clear("narrow");
        await shot("narrow-map");
        // The tiles stay in the line, the only place here that shows the colors (the legend is folded); what is chosen is in the funnel's popup.
        const near = $(".wv-conn-filter"), at = () => Array.from(near.children).filter((el) => el.getBoundingClientRect().width).map((el) => Math.round(el.getBoundingClientRect().left)), stood = at(), green = near.querySelector('.wv-refs-chips [data-kind="pdf"]');
        assert.isAbove(near.querySelector(".wv-refs-chips").getBoundingClientRect().width, 60, "560 px: the tiles in the line, fit " + near.dataset.fit);
        assert.isFalse($(".wv-conn-funnel").classList.contains("wv-conn-funnel-on"), "nothing chosen: no dot");
        press(green);
        await until(() => passed() === PDF_REFS + READ && !now().busy, "the green ones, by the tile in the line");
        assert.deepEqual(at(), stood, "nothing moves on a press");
        assert.strictEqual($(".wv-conn-filter .wv-conn-said").getBoundingClientRect().width, 0, "no room kept for what is chosen");
        assert.isTrue($(".wv-conn-funnel").classList.contains("wv-conn-funnel-on"), "the funnel's dot says it");
        press($(".wv-conn-funnel"));
        await until(() => $("#wv-conn-pop .wv-chosen"), "its popup says what");
        assert.isOk($('#wv-conn-pop [data-wv-said="tile pdf"]'), "the tile, with its ×");
        await shot("narrow-chosen");
        press($("#wv-conn-pop .wv-chosen-clear"));
        await all();
        assert.isNull($("#wv-conn-pop .wv-chosen"), "nothing chosen: no line");
        press($(".wv-conn-funnel"));
        assert.deepEqual(at(), stood);
        // No room for the tiles: the funnel holds them, with its dot and its Clear.
        const bar = $(".wv-conn-filter"), tile = () => value("tile:pdf");
        bar.style.maxWidth = "230px";
        await until(() => bar.dataset.fit === "3", "the narrowest line");
        assert.strictEqual(bar.querySelector(".wv-refs-chips").getBoundingClientRect().width, 0);
        press($(".wv-conn-funnel"));
        await until(tile, "the tiles in the popup");
        press(tile());
        await until(() => passed() === PDF_REFS + READ && !now().busy, "the green ones");
        assert.isTrue($(".wv-conn-funnel").classList.contains("wv-conn-funnel-on"), "the dot on the funnel");
        await shot("narrow-tiles");
        press(value("clear"));
        await all();
        bar.style.maxWidth = "";
        size(720, 520);
        await wvT.waitFor(() => bar.dataset.fit !== "3" && !tile(), 10000, 20);
        assert.isTrue(bar.dataset.fit !== "3" && !tile(), `room again: back in the line; fit ${bar.dataset.fit}, ${bar.scrollWidth} in ${bar.clientWidth}, popup ${!!tile()}; ${wide(bar.getBoundingClientRect(), bar)}`);
        press($(".wv-conn-funnel"));
        const those = rowKeys(), says = cursorSays();
        press($('.wv-conn-legend [data-menu="legend"]'));
        await wvT.sleep(400);   // fixed-wait: the map's new size is taken once it has stood still.
        await still();
        assert.strictEqual(cursorSays(), says, "the legend open: as many papers");
        assert.deepEqual(rowKeys(), those, "and the same ones");
        clear("the legend open");
        assert.isOk($('.wv-conn-legend [data-row="distance"]'), "the whole legend");
        for (const x of $$(".wv-conn-lines > span")) whole(x, "not cut: " + x.textContent);
        assert.match(legend("lines"), /80.* \| 300 cite /, "the numbers stay");
        assert.match(plain($(".wv-conn-lines > span").title), /^Norwood( 2014)? cites 80/, "its tooltip says all of it");
        await shot("narrow-legend");
        press($('.wv-conn-legend [data-menu="legend"]'));
        await wvT.sleep(400);   // fixed-wait: as above.
        await still();
        assert.deepEqual(rowKeys(), those, "folded again too");
        Zotero.Prefs.clear("weavero.connectionsLegend");
        mouse("click", spot(iOf(refs[0])));
        await still();
        await shot("narrow-selected");
        press($('.wv-conn-pages [data-page="list"]'));
        await until(() => $(".wv-conn-side").clientHeight > 100 && !now().map.box.clientHeight, "the list alone");
        assert.isFalse($(".wv-conn-card").hidden);
        await shot("narrow-card");
        press($(".wv-conn-card-back"));
        await still();
        await shot("narrow-list");
        w.resizeTo(1100, 690);
        await until(() => $(".wv-conn").dataset.size === "wide" && now().map.box.clientWidth > 400, "side by side again");
        await still();
    });

    it("600 papers with a line each: drawn in time, no more elements", async function () {
        const map = now().map, w = map.box.clientWidth, h = map.box.clientHeight;
        const of = (n) => ({ ...state().scene, words: [], squares: [], lanes: null, empty: "", spots: Array.from({ length: n }, (_x, i) => { const a = i * 2.4, r = 0.1 + 0.9 * Math.sqrt(i / n); return { key: "x" + i, dot: i % 12 ? "ring" : i % 24 ? "blue" : "green", name: "Dunmore 2000", unsure: false, unknown: i === 5, way: 1 + i % 3, r: 3, x: w / 2 + Math.cos(a) * r * (w / 2 - 12), y: h / 2 + Math.sin(a) * r * (h / 2 - 20), pale: false, bold: false }; }) });
        const took = {};
        for (const n of [300, 600]) { took[n] = []; for (let k = 0; k < 5; k++) { map.draw(of(n), 0); took[n].push(map.state.ms); } }
        await tell("draw ms " + JSON.stringify(took) );
        assert.isAtMost($$(".wv-conn-map > svg *").length, 90);
        assert.lengthOf($$(".wv-conn-map > svg .wv-conn-edge"), 1, "one whose size is not known");
        assert.isBelow(Math.min(...took[300]), 50, "300: " + took[300]);
        assert.isBelow(Math.min(...took[600]), 100, "600: " + took[600]);
        wv._wvConnDraw();
        await still();
        assert.strictEqual(state().scene.spots.length, now().shown.length);
    });

    it("opened from a list: only its papers; from a row of it: that paper selected", async function () {
        wv._wvConnOpen(win, hub, "references");
        await until(() => passed() === REFS && !now().busy, "the references");
        assert.match(headText(), /^\d+ works Norwood 2014 cites$/);
        same("references");
        press($(".wv-conn-clear"));
        await all();
        const row = wv._wvConnData(hub, { win: now().win }).citing.rows.find((r) => r.ids[0] === cites[0].id);
        wv._wvConnOpen(win, hub, "citing", row.key);
        await until(() => now().sel === "i" + cites[0].id, "selected");
        assert.strictEqual(passed(), ALL, "nothing filtered");
        escape();
        await still();
    });

    it("the lists read in another order, as after a restart: the same places", async function () {
        const was = places(), box = () => [now().map.box.clientWidth, now().map.box.clientHeight], had = box(), n = now().near.at, ix = wv._wvCbIx, recs = Array.from(ix.recs), first = now().win;
        first.close();
        await until(() => first.closed && !now(), "closed");
        ix.recs.clear();
        for (const [k, v] of recs.reverse()) ix.recs.set(k, v);
        wv._wvConnOpen(win, hub);
        await still();
        size(1100, 690);
        await until(() => String(box()) === String(had), "as large as before");
        await until(() => now().counted && !now().busy, "the libraries' lists", 60000);
        await still();
        // Opened again, the map starts with its own number.
        await count(n);
        const is = places(), off = Array.from(was).filter(([k, p]) => String(is.get(k)) !== String(p));
        assert.equal(off.length, 0, "moved: " + off.slice(0, 3).map(([k, p]) => k + " " + p + " -> " + is.get(k)).join("; "));
        assert.deepEqual(Array.from(is.keys()), Array.from(was.keys()));
    });

    // Review of 1.4.0-dev.341 (2026-12-26): the bar pressed was made again under the pointer, by the year typed just before.
    it("a year typed, then a year bar pressed at once: both are asked for", async function () {
        const w = now().win;
        press($(".wv-conn-funnel"));
        await until(() => $$("#wv-conn-pop button.wv-conn-year").length > 1 && !now().busy, "the bars");
        const from = value("years:from"), bar = $$("#wv-conn-pop button.wv-conn-year")[0], lo = Number(bar.dataset.wvConnValue.replace("year:", ""));
        assert.isBelow(lo, 1990, "fixture: a bar outside the span typed");
        await wvT.front(w);
        from.focus();
        // As typed by hand: the field says so when it is left.
        w.document.execCommand("insertText", false, "1990");
        assert.strictEqual(from.value, "1990", "fixture: typed");
        assert.lengthOf(now().filter.years.inc, 0, "fixture: not asked for yet");
        wvT.realClick(w, bar);
        await until(() => !now().busy && now().filter.years.inc.length === 2, "both; asked for: " + JSON.stringify(now().filter.years.inc), 5000);
        const inc = now().filter.years.inc;
        assert.deepEqual(inc[0], [1990, 9999], "what was typed");
        assert.strictEqual(inc[1][0], lo, "the bar");
        press(value("clear"));
        await all();
        key(value("years:from"), "Escape");
        await until(() => !$("#wv-conn-pop"), "the popup closed");
        wvT.pointerAway(w);
    });

    it("closed while it counts, opened again with the libraries as they were: the counting goes on, and serves the new window", async function () {
        const shut = async () => { if (!now()) return; const w = now().win; w.close(); await until(() => w.closed && !now(), "gone"); };
        await shut();
        wv._wvConnForget();
        // The counting held, so that the window closes in the middle of it.
        const had = Object.prototype.hasOwnProperty.call(wv, "_wvSlWorkCounts"), counts = wv._wvSlWorkCounts, runs = [];
        let go = null;
        const gate = new Promise((res) => { go = res; });
        wv._wvSlWorkCounts = async function (run, _w, tick) { runs.push(run); if (runs.length === 1) { tick(3, 12); await gate; } return counts.apply(this, arguments); };
        try {
            wv._wvConnOpen(win, hub);
            await until(() => runs.length === 1 && now().round && now().round.base.order.length, "it counts, its own lists are there");
            assert.isFalse(now().counted);
            // No map of its own lists alone, which another would replace: what is read is said, and the list holds them.
            const w0 = now().win;
            await until(() => $(".wv-conn-empty") && rowKeys().length, "said");
            assert.strictEqual(plain($(".wv-conn-empty").textContent), "Reading the reference lists of your libraries: 3 of 12");
            assert.lengthOf(state().scene.spots, 0);
            assert.match(headText(), /^\d+ papers cited by Norwood 2014 or citing it$/);
            assert.isTrue($(".wv-conn-near").hidden, "no number of papers to choose yet");
            await shot("waiting");
            assert.strictEqual(now().win, w0);
            // Opened again at once, before the closed one's timeout.
            const w = now().win;
            w.close();
            assert.isTrue(w.closed, "closed at once");
            wv._wvConnOpen(win, hub);
            assert.notStrictEqual(now().win, w, "a new window");
            // It is every window's: long to make, it is not begun again.
            assert.isFalse(runs[0].stop, "the counting goes on");
            assert.strictEqual(wvT.lib().wvListenKeys(win).filter((k) => k.key === "lazy:connMainUnload").length, 1, "the new one goes with its main window");
            go();
            await until(() => now().counted, "counted, runs: " + runs.length);
            assert.lengthOf(runs, 1, "once for both");
        }
        finally { go(); if (had) wv._wvSlWorkCounts = counts; else delete wv._wvSlWorkCounts; }
        await still();
        assert.isAbove(R().base.cited[iOf(refs[0])], 3);
        // Once more, the libraries being the same: nothing is read again, and one map is drawn.
        await shut();
        const again = [], maps = [], t0 = Date.now(), had2 = Object.prototype.hasOwnProperty.call(wv, "_wvSlWorkCounts");
        wv._wvSlWorkCounts = async function (run) { again.push(run); return counts.apply(this, arguments); };
        try {
            wv._wvConnOpen(win, hub);
            await until(() => now().map, "built");
            const map = now().map, draw = map.draw;
            map.draw = function (sc) { if (sc.spots.length) maps.push(sc.spots.length); return draw.apply(this, arguments); };
            await until(() => maps.length, "a map");
            await tell("opened again: the map after " + (Date.now() - t0) + " ms");
            await still();
        }
        finally { if (had2) wv._wvSlWorkCounts = counts; else delete wv._wvSlWorkCounts; }
        assert.lengthOf(again, 0, "kept");
        assert.deepEqual([...new Set(maps)], [now().shown.length], "the same papers from the first map on: " + maps);
        // To another paper and back: no map but its own whole one.
        press(await (async () => { wv._wvConnSelect(nodeAt(iOf(refs[0])).key); await still(); return $$(".wv-conn-act").find((b) => b.dataset.act === "center"); })());
        await until(() => now().item === refs[0].id, "there");
        assert.lengthOf(state().scene.spots, 0, "not the former one's");
        await still();
        assert.isTrue(R().whole);
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id, "back");
        await still();
        // The lists cannot be read: the map of its own, and it is said.
        await shut();
        wv._wvConnForget();
        wv._wvSlWorkCounts = async () => null;
        try {
            wv._wvConnOpen(win, hub);
            await still("without the table");
            assert.isAbove(state().scene.spots.length, 50);
            assert.strictEqual($(".wv-conn-mapnote").textContent, "Only what this paper cites and what cites it: the other reference lists of your libraries could not be read.");
            await shot("own-only");
            await shut();
        }
        finally { delete wv._wvSlWorkCounts; wv._wvConnForget(); }
        wv._wvConnOpen(win, hub);
        await until(() => now().counted, "counted again");
        await still();
        assert.deepEqual(errors, []);
    });

    it("closed, a paper added, opened on that paper at once: the table kept does not know it, a new one is made; on another, the kept one serves", async function () {
        const shut = async () => { if (!now()) return; const w = now().win; w.close(); await until(() => w.closed && !now(), "gone"); };
        const counts = wv._wvSlWorkCounts, runs = [];
        // The table just made, whatever ran before.
        await shut();
        wv._wvConnForget();
        wv._wvConnOpen(win, hub);
        await until(() => now().counted, "counted");
        await still();
        await shut();
        // It cites works nobody else does: the map of the others stays as it is.
        const late = article({ who: "Yarrow", second: "Zell", year: 2020, title: "A paper added while the window was closed" });
        await late.saveTx();
        made.push(late);
        await pdfOf(late, [701, 702, 703].map((k) => line({ who: "Xanthe", second: "Yarrow", year: 1900 + k - 700, title: "Unheard case " + k })));
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        wv._wvSlWorkCounts = async function (run) { runs.push(run); return counts.apply(this, arguments); };
        try {
            wv._wvConnOpen(win, hub);
            await still("the center of before");
            assert.lengthOf(runs, 0, "fixture: the kept table is still good");
            await shut();
            wv._wvConnOpen(win, late);
            await until(() => now().counted, "counted for it");
            await still("the new paper");
            assert.lengthOf(runs, 1, "made at once, once");
            assert.isTrue(R().table.graph.at.has(late.id), "it is in it");
            // A number that is no paper of the map throws nothing.
            for (const i of [-1, R().g.n]) assert.deepEqual([R().ids(i), R().year(i), R().notes(i), R().away(i), R().read(i)], [[], 0, 0, false, false]);
            await shut();
            wv._wvConnOpen(win, hub);
            await still("the center of before again");
            assert.lengthOf(runs, 1, "the new one serves");
        }
        finally { delete wv._wvSlWorkCounts; }
        assert.deepEqual(errors, []);
    });

    // Found by the case below, now and then: a paper whose PDF has no list, drawn again some seconds later, was "Reading…" for good.
    it("a paper without a list, drawn again later: its PDF is looked for again, and nothing says Reading…", async function () {
        const it = refs[1];
        wv._wvConnOpen(win, it);
        await until(() => now().item === it.id && !now().busy, "there");
        const look = wv._wvRefsLibProbes.get(it.id), before = $(".wv-conn-states").textContent;
        assert.isOk(look && look.at && !look.att, "fixture: looked for, no list found");
        await until(() => !look.busy, "the look is over");
        look.at -= 6000;
        const at = look.at;
        wv._wvConnDraw();
        assert.isTrue(look.busy, "fixture: looked for again");
        assert.strictEqual(wv._wvConnData(it).references.state, "none", "the last answer stands");
        await until(() => !look.busy && look.at > at, "that look is over");
        await until(() => !now().busy, "at rest", 5000);
        assert.strictEqual($(".wv-conn-states").textContent, before);
        wv._wvConnOpen(win, hub);
        await still();
    });

    it("asked for from another main window, it goes with that one, and no more with the first", async function () {
        const listens = (w) => wvT.lib().wvListenKeys(w).filter((k) => k.key === "lazy:connMainUnload").length;
        assert.strictEqual(listens(win), 1, "fixture: with the window it was opened from");
        const second = await wvT.openMainWindow();
        assert.isOk(second, "a second main window");
        try {
            const w = now().win;
            assert.strictEqual(wv._wvConnOpen(second, refs[1]), w, "the same window");
            const there = await wvT.waitFor(() => (now().item === refs[1].id && !now().busy) || null, 30000, 50), n = now(), d = wv._wvConnData(refs[1]);
            assert.isOk(there, `there; paper ${n.item} of ${refs[1].id}, round ${!!n.round}, counted ${n.counted}, moving ${n.map.moving}, list ${n.list.busy}, references ${d.references && d.references.busy}, citing ${d.citing && d.citing.busy}, seen ${!w.document.hidden}`);
            assert.deepEqual([listens(win), listens(second)], [0, 1], "heard: the first, the second");
            await wvT.closeMainWindowsBut([win]);
            await until(() => w.closed && !now(), "closed with its main window", 10000);
            wv._wvConnOpen(win, hub);
            await until(() => now().item === hub.id && !now().busy && now().counted, "opened again from the first");
            assert.strictEqual(listens(win), 1);
        }
        finally { await wvT.closeMainWindowsBut([win]); }
        assert.deepEqual(errors, []);
    });

    it("Zotero's own error of a row that is gone passes; with a frame of Weavero's, or without the look for a file, it does not", function () {
        const Z = "chrome://zotero/content/";
        const top = ["_getRowData@" + Z + "collectionViewItemTree.js:1287:13", "_renderItem@" + Z + "itemTree.js:2213:24", "invalidateRow@" + Z + "itemTree.js:980:57"], look = "renderHasAttachmentCell/</<@" + Z + "itemTreeRow.js:443:24";
        const kept = (frames, message = "Attempting to get row data for a non-existant tree row 1") => {
            errors.length = 0;
            const e = new Error(message);
            Object.defineProperty(e, "stack", { value: frames.join("\n") + "\n" });
            Zotero.logError(e);
            return errors.splice(0).length;
        };
        assert.strictEqual(kept([...top, look]), 0, "Zotero's own");
        const W = "@jar:file:///p/weavero.xpi!/content/scripts/index.js:1:1", through = ["wvWrapBase/<" + W, "wvRedrawWatch/</<" + W, "stub2" + W], [a, b, ...rest] = top;
        assert.strictEqual(kept([a, b, ...through, ...rest, look]), 0, "Zotero's own, the row asked for through Weavero's wrap");
        assert.strictEqual(kept([a, b, ...through, ...rest]), 1, "the wrap, no look for a file");
        assert.strictEqual(kept([a, b, ...through, ...rest, "wvRedrawUnlessDrawn/<" + W, look]), 1, "the wrap, and a redraw Weavero asked for");
        assert.strictEqual(kept([a, ...through, b, ...rest, look]), 1, "the wrap's frames at another place");
        assert.strictEqual(kept([a, b, ...through.slice(1), ...rest, look]), 1, "a part of the wrap's frames");
        assert.strictEqual(kept([...top, "_wvConnPass@jar:file:///p/weavero.xpi!/content/scripts/index.js:1:1", look]), 1, "a frame of Weavero's");
        assert.strictEqual(kept(top), 1, "no look for a file");
        assert.strictEqual(kept([...top, look], "another error"), 1, "another message");
    });

    it("no dot covered another, in any view, size, distance or position asked for above", () => assert.deepEqual(covers, []));

    it("closed: nothing is held or heard; no error was logged", async function () {
        const w = now().win, other = refs[25];
        wv._wvConnOpen(win, other);
        await until(() => now().item === other.id && wv._wvCbSecShows(other.id), "on a paper nothing else shows");
        w.close();
        await until(() => w.closed && !now(), "gone");
        await until(() => !wv._wvCbSecShows(other.id), "no list of it is kept", 5000);
        assert.deepEqual(errors, []);
    });

    it("Show Connections is in the menu of one paper", async function () {
        const menu = win.document.getElementById("zotero-itemmenu");
        await zp.selectItem(hub.id);
        await wv._wvConnInit.call(wv);
        await zp.buildItemContextMenu();
        menu.openPopupAtScreen(win.screenX + 300, win.screenY + 300, true);
        try {
            const mi = await until(() => Array.from(menu.querySelectorAll("menuitem")).find((m) => m.getAttribute("label") === "Show Connections" && !m.hidden), "the entry");
            const cs = win.getComputedStyle(mi.querySelector(".menu-icon"));
            assert.isTrue(mi.classList.contains("menuitem-iconic"), "an entry with an icon");
            // On a Mac Zotero shows no icon in this menu (its scss/components/_menu.scss, macOS-hide-menu-icons).
            if (!Zotero.isMac) assert.include(cs.content + cs.listStyleImage, "data:image/svg+xml", "the section's glyph");
        }
        finally { menu.hidePopup(); }
    });

    // A map as a real one is: six subjects of different sizes, papers of none, every distance. Making its hundred PDFs takes a minute or
    // more; its checks run every time all the same, only its pictures and measures wait for WV_TEST_OUT (shot, tell).
    describe("with six groups", function () {
        this.timeout(400000);
        // Two names of a subject, its papers in the library and in none, its first year, how many the center cites.
        /** @type {Array<[string, string, number, number, number, number]>} */
        const OF = [["Droplet splashing", "Crown breakup", 30, 60, 1992, 14], ["Levitated drops", "Vapor cushion", 24, 45, 2000, 10], ["Soap film rupture", "Curtain holes", 18, 35, 1980, 7], ["Porous coatings", "Liquid imbibition", 13, 26, 2004, 4], ["Inkjet nozzles", "Satellite droplets", 9, 18, 2008, 3], ["Lake evaporation", "Water surface", 6, 12, 1972, 2]];
        const ODD = ["Honey coils", "Paint drying", "Rain on leaves", "Fog nets", "Coffee rings", "Ice needles", "Sand ripples", "Cream whipping", "Ink feathering", "Glass threads", "Dew counts", "Ship wakes", "Kettle noise", "Beer foam"];
        const TAIL = ["measured at low speed", "in a tall column", "seen from below", "with added polymer", "on warm steel", "in still air", "under vibration", "at high humidity", "between two plates", "with sound"];
        let mid, own = [], seed = 11;
        const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, some = (l) => l[Math.floor(rnd() * l.length)];
        before(async function () {
            const t0 = Date.now(), all = [], paper = (g, subject, lib, from) => { const n = all.length, year = from + Math.floor(rnd() ** 0.8 * (2025 - from)); all.push({ n, g, lib, year, who: some(NAMES), second: some(NAMES), title: `${subject} ${some(TAIL)}, series ${String.fromCharCode(65 + n % 26)}${n}`, cites: new Set() }); };
            OF.forEach(([a, b, lib, out, from], g) => { for (let i = 0; i < lib + out; i++) paper(g, rnd() < 0.7 ? a : b, i < lib, from); });
            ODD.forEach((t, i) => paper(-1, t, true, 1975 + i * 3));
            const middle = { who: "Thoranel", second: "Eskelund", year: 2012, title: "Air films under drops that spread" };
            for (const p of all) {
                const mates = all.filter((q) => q.g === p.g && q !== p), libs = mates.filter((q) => q.lib);
                if (p.g < 0) { if (p.n % 3) p.cites.add(some(all.filter((q) => q.g >= 0)).n); continue; }
                // One in no library stands in the lists of three to six of its subject.
                if (!p.lib) { const by = libs.filter((q) => q.year >= p.year), l = by.length >= 3 ? by : libs; for (let k = 3 + Math.floor(rnd() * 4), i = Math.floor(rnd() * l.length); k > 0 && l.length; k--, i++) l[i % l.length].cites.add(p.n); continue; }
                for (let k = 2 + Math.floor(rnd() * 5); k > 0; k--) { const q = libs[Math.floor(rnd() ** 2 * libs.length)]; if (q.year <= p.year) p.cites.add(q.n); }
                if (rnd() < 0.4) p.cites.add(some(all.filter((q) => q.g === (p.g + 1) % OF.length)).n);
            }
            const cited = [...OF.flatMap(([, , , , , n], g) => { const l = all.filter((p) => p.g === g && p.year <= 2012); return Array.from({ length: Math.min(n, l.length) }, (_x, i) => l[Math.floor(i * l.length / n)]); }), ...all.filter((p) => p.g < 0 && p.year <= 2012).slice(0, 7)];
            const citing = new Set(all.filter((p) => p.lib && p.year > 2012 && (p.g < 0 || rnd() < 0.45)).map((p) => p.n));
            const print = (p) => [`${p.who}, J. & ${p.second}, K. ${p.year} ${p.title}.`, "J. Test Mech. 210, 5-31."], items = new Map();
            mid = article(middle, "10.5555/wv-conn-groups");
            for (const p of all) if (p.lib) items.set(p.n, article(p, "10.5555/wv-conn-g" + p.n));
            await Zotero.DB.executeTransaction(async () => { for (const it of [mid, ...items.values()]) await it.save(); });
            own = [...items.values()];
            made.push(mid, ...own);
            await pdfOf(mid, cited.map(print));
            for (const [n, it] of items) {
                const l = [...(citing.has(n) ? [print(middle)] : []), ...Array.from(all[n].cites, (k) => print(all[k]))];
                if (l.length && n % 9) await pdfOf(it, l);
            }
            // Notes on some of them: one, two, three.
            for (let i = 0; i < 12; i++) for (let k = 0; k <= i % 3; k++) await note(`<p>Read it, ${k}.</p>`, own[i * 7]);
            await wv._wvRefsFlush();
            await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
            await wv._wvCbPass("spec");
            await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
            // Online: those in the library, and 25 more that nothing else links.
            const online = [...all.filter((p) => citing.has(p.n)), ...Array.from({ length: 25 }, (_x, i) => ({ n: 900 + i, year: 2013 + i % 12, who: some(NAMES), second: some(NAMES), title: `${some(ODD)} revisited, part ${i + 1}` }))]
                .map((p) => ({ id: "https://openalex.org/W77000" + p.n, doi: "https://doi.org/10.5555/wv-conn-g" + p.n, display_name: p.title, publication_year: p.year, primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [p.who, p.second].map((n) => ({ author: { display_name: "J. " + n } })) }));
            groups = (u) => (/doi:.*wv-conn-groups/.test(u) ? { id: "https://openalex.org/W550002", doi: "https://doi.org/10.5555/wv-conn-groups", cited_by_count: online.length } : /cites:W550002/.test(u) ? { meta: { count: online.length, next_cursor: null }, results: online } : null);
            Zotero.Prefs.set(AUTO, true);
            Zotero.Prefs.clear("weavero.connectionsView");
            await tell("six groups made in " + (Date.now() - t0) + " ms");
        });

        it("the center's name on no dot; the nearest 40 and all of them, and how they stand around it", async function () {
            wv._wvConnOpen(win, mid);
            await still();
            size(1100, 690);
            await until(() => $(".wv-conn").clientWidth > 1000, "wide");
            await wv._wvCbOnlineLoad(mid);
            await until(() => now().counted, "the libraries' lists", 60000);
            await still();
            // The parts of the circle, of 30 degrees, that hold a paper; the widest part without one.
            const around = () => { const a = Array.from(places().values()).map((p) => (angle(p) * 180 / Math.PI + 360) % 360).sort((x, y) => x - y); return `${a.length} papers, ${new Set(a.map((x) => Math.floor(x / 30))).size} of 12 parts, widest gap ${Math.round(Math.max(...a.map((x, i) => (i ? x - a[i - 1] : x + 360 - a[a.length - 1]))))} degrees, ${new Set(now().shown.map((i) => now().placed.L.grp[now().placed.L.at.get(i)])).size} groups`; };
            assert.isAbove(R().base.order.length, 200);
            assert.isAtLeast(now().placed.words.size, 4, "words of the groups");
            const direct = state().scene.spots.map(out);
            assert.isAbove(new Set(direct.map((d) => Math.round(d * 10))).size, 6, "every distance");
            clear("groups");
            same("groups");
            await tell("groups, open: " + cursorSays() + "; " + around() + "; words " + $$(".wv-conn-word").map((x) => x.textContent).join(" | ") + "; name " + JSON.stringify(now().map.mid) + " of " + JSON.stringify(hubAt()));
            await shot("groups-open");
            const words = now().placed.words, first = state().scene.words[0];
            now().map.show(first.key);
            await shot("groups-why");
            now().placed.words = new Map(Array.from(words).slice(2));
            now().list.acts.less();
            const near = state().scene.words.find((x) => x.text.startsWith("Around "));
            now().map.show(near.key);
            await shot("groups-around");
            await tell("around: " + $(".wv-conn-tip").innerText.replace(/\n/g, " / "));
            now().map.show("");
            now().placed.words = words;
            now().list.acts.less();
            await view("time");
            const s = cursor();
            s.focus();
            for (let i = 0; i < 60 && now().near.n > 40; i++) key(s, "ArrowLeft");
            await still();
            assert.strictEqual(now().near.n, 40, "those whose references are not known come besides");
            // Each press counts, also those that come while the places are being worked out, before anything is drawn.
            wv._wvConnPlaces = () => {};
            try { for (let i = 0; i < 3; i++) key(s, "ArrowRight"); } finally { delete wv._wvConnPlaces; }
            key(s, "ArrowRight");
            await still();
            assert.strictEqual(now().near.n, 80, "four presses, three of them before the map was drawn");
            for (let i = 0; i < 4; i++) key(s, "ArrowLeft");
            await still();
            assert.strictEqual(now().near.n, 40);
            clear("groups, 40");
            await shot("groups-forty");
            s.value = s.max;
            s.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
            await still();
            clear("groups, time");
            await shot("groups-time");
            await view("matters");
            await setTo("pos", "together");
            clear("groups, together");
            await tell("groups, together: " + around());
            await shot("groups-position-together");
            await view("matters");
            mouse("click", spot(iOf(own.find((it) => { const i = iOf(it); return i >= 0 && spot(i) && R().direct.get(i); }))));
            await still();
            await shot("groups-selected");
            escape();
            await still();
            assert.deepEqual(errors, []);
        });

        it("What I Have Worked On: the most notes first, the others step back", async function () {
            await view("worked");
            assert.lengthOf($$(".wv-conn-mapnote"), 0);
            assert.isAbove($$(".wv-conn-dots[data-pale]").length, 0);
            const n = rowKeys().map((k) => R().notes(R().find(k)));
            assert.isAtLeast(n[0], 2);
            assert.deepEqual(n, n.slice().sort((a, b) => b - a));
            await shot("worked");
            await view("matters");
            size(560, 520);
            await until(() => $(".wv-conn").dataset.size === "narrow", "narrow");
            press($('.wv-conn-pages [data-page="map"]'));
            await until(() => now().map.box.clientWidth > 400 && !$(".wv-conn-side").clientHeight, "the map alone");
            await still();
            clear("groups, narrow");
            await shot("groups-narrow");
            const w = now().win;
            w.close();
            await until(() => w.closed && !now(), "gone");
        });
        it("no dot covered another here either", () => assert.deepEqual(covers, []));

        // The last case of the file: a describe inside runs after the cases around it.
        it("no error was logged in a case that does not look for one", () => assert.deepEqual(unseen, []));
    });

    it("its switch off: the window closes by itself and its table goes; on again, it opens only when asked", async function () {
        const PREF = "weavero.connectionsWindow", pref = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, true);
        try {
            wv._wvConnOpen(win, [hub]);
            await still();
            const w = now().win;
            await until(() => wv._wvConnTable(), "fixture: its table is made");
            Zotero.Prefs.set(PREF, false);
            await until(() => w.closed && !now(), "closed", 5000);
            assert.isNull(wv._wvConnTable(), "its table with it");
            Zotero.Prefs.set(PREF, true);
            await wvT.sleep(500);   // fixed-wait: a window that would open by itself would come now.
            assert.isNull(now(), "none by itself");
        }
        finally { Zotero.Prefs.set(PREF, pref); }
        assert.deepEqual(errors, []);
    });
});
