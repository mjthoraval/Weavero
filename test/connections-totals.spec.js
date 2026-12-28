/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// OpenAlex's total number of citations in the Connections window (src/modules/work-totals.ts, lib/work-totals.ts, lib/conn-scale.ts;
// MJT 2026-12-26): a size of the map's dots and an order of the list. Asked for only when it is chosen, 100 papers in a request; shown all
// at once; "not known" is not 0; when OpenAlex does not answer, the size or the order it was.
//
// The fixture, all invented: HUB prints 24 references: 6 are in the library (4 with a DOI), 10 others print a DOI, 8 have none; OpenAlex,
// a stub (wv._wvPeopleGet), lists 120 papers citing it, one of them without a DOI. TWO, THREE and FOUR print 12 references with a DOI each:
// papers nobody asked for yet, for the failure, OpenAlex turned off, and the automatic question turned off.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/totals/<state>-<light|dark>-z<major>.png.

describe("Weavero — OpenAlex's number of citations in the Connections window", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", TICK = "weavero.sources.openalex", VIEW = "weavero.connectionsView", auto = Zotero.Prefs.get(AUTO), tick = Zotero.Prefs.get(TICK);
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Gildenhart", "Hollis", "Jorvik", "Lindqvist", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Dimples", "Slow jets", "Thin rims", "Sliding films", "Vapor layers"], HOW = ["on a curved wall", "at small speed", "near rupture", "in a narrow gap", "without gravity"];
    const made = [], errors = [], REFS = 24, CITING = 120, NODOI = 119, ZERO = 7, ABSENT = 3;
    let wv, win, hub, two, three, four, mine = [], calls = [], during = [], real, fail = false, log;
    /** The answers wait for it. */
    let gate = null;

    const work = (i) => ({ who: NAMES[i % 12], second: NAMES[(i * 5 + 3) % 12], year: 1980 + (i * 7) % 40, title: `${WHAT[i % 7]} ${HOW[Math.floor(i / 7) % 5]} in case ${i + 1}` });
    const doiOf = (i) => "10.5555/wv-tot-" + i;
    /** OpenAlex's number for work i: from 1 to 40,000 as citations are; the printed one ZERO is never cited, ABSENT is not there. */
    const total = (i) => (i === ZERO ? 0 : Math.round(Math.pow(10, 0.3 + ((i * 37) % 100) / 100 * 3.4)));
    /** Which of HUB's references print a DOI; those of the library have it in Zotero, or not at all. */
    const printed = (i) => i % 4 !== 0 && i % 5 !== 1 || i === ZERO || i === ABSENT;
    const LIB = [0, 4, 8, 12, 16, 20], HAS = LIB.slice(0, 4);
    const record = (i) => {
        const w = work(i);
        return { id: "https://openalex.org/W" + (880000 + i), doi: i === NODOI + 100 ? null : "https://doi.org/" + doiOf(i), display_name: w.title, publication_year: w.year, is_retracted: false,
            primary_location: { source: { display_name: "Annals of Test Mechanics" } }, authorships: [w.who, w.second].map((n) => ({ author: { display_name: "J. " + n } })), abstract_inverted_index: null };
    };

    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)"), put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + ["We study drops and films, as others did before us.", "Our results agree with the literature cited below."].map((t, i) => put(72, 700 - 14 * i, 10, t)).join("")];
        let p = put(72, 740, 12, "References"), y = 715;
        entries.forEach(([a, b], i) => { p += put(72, y, 9, "[" + (i + 1) + "]") + put(94, y, 9, a); y -= 11; p += put(94, y, 9, b); y -= 15; });
        pages.push(p);
        const n = pages.length, font = 3 + 2 * n;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + n + i) + " 0 R >>"),
            ...pages.map((q) => "<< /Length " + q.length + " >>\nstream\n" + q + "endstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    function article(w, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", w.title);
        it.setField("date", String(w.year));
        it.setField("publicationTitle", "Test Journal of Drops");
        if (doi) it.setField("DOI", doi);
        it.setCreators([w.who, w.second].filter((n) => !!n).map((lastName) => ({ creatorType: "author", lastName, firstName: "J." })));
        return it;
    }
    async function withPDF(it, list) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-tot-" + it.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(it.getField("title"), list.map(([i, doi]) => { const w = work(i); return [`${w.who}, J. & ${w.second}, K. ${w.year} ${w.title}.`, "J. Test Mech. 310, 11-40." + (doi ? " https://doi.org/" + doiOf(i) : "")]; })));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel));
    const still = (what = "at rest") => until(() => { const n = now(); return n && n.map && !n.busy; }, what, 60000);
    const bare = (t) => t.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    async function choose(button, entry, wait = true) {
        press(button);
        const mi = await until(() => $(`menupopup [data-wv-conn-choice="${entry}"]`), "the entry " + entry), pop = mi.closest("menupopup");
        mi.doCommand();
        pop.hidePopup();
        await until(() => !pop.isConnected || pop.state === "closed", "the menu closed");
        if (wait) await still(entry);
    }
    const display = () => $('.wv-conn-views > [data-menu="display"]'), sizeTo = (s) => choose(display(), "size " + s), sortMenu = () => $(".wv-conn-side-head .wv-conn-choice");
    const R = () => now().round, spots = () => now().map.state.scene.spots, radii = () => new Set(spots().map((s) => s.r.toFixed(3)));
    const byTitle = (i) => { const t = work(i).title, k = R().base.order.find((n) => [R().node(n).title, R().node(n).tip].some((x) => x && x.includes(t))); assert.isDefined(k, t); return k; };
    const spotOf = (i) => spots().find((s) => s.key === R().node(byTitle(i)).key);
    const tipOf = async (i) => { const w = now().win, box = now().map.box, b = box.getBoundingClientRect(), s = spotOf(i); box.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, cancelable: true, clientX: b.left + s.x, clientY: b.top + s.y })); await until(() => !$(".wv-conn-tip").hidden && bare($(".wv-conn-tip").getAttribute("aria-label") || "").includes(work(i).title), "its words"); return bare($(".wv-conn-tip").getAttribute("aria-label") || ""); };
    const samples = () => $$('.wv-conn-legend [data-row="size"] > .wv-conn-sample').map((s) => bare(s.textContent)), number = (t) => Number(t.replace(/[^\d]/g, ""));
    const note = () => { const n = $(".wv-conn-mapnote"); return n ? bare(n.textContent) : ""; }, line = () => $('.wv-conn-states > [data-kind="total"]'), said = () => { const l = line(); return l && !l.hidden ? bare(l.textContent) : ""; };
    const asked = () => calls.filter((u) => /cited_by_count/.test(u) && /filter=(doi|ids\.openalex):/.test(u)), values = (u) => /filter=[a-z.]+:([^&]*)/.exec(decodeURIComponent(u))[1].split("|");
    const rows = () => $$(".wv-conn-side > .wv-conn-papers > .wv-conn-row:not([data-link])").map((r) => r.dataset.key), nums = () => rows().map((k) => numberOf(R().find(k)));
    /** The number the stand-in has for paper n of the map: -1 without one. */
    const numberOf = (n) => { const m = /in case (\d+)/.exec(R().node(n).title + " " + R().node(n).tip), i = m ? Number(m[1]) - 1 : -1; return i < 0 || i === ABSENT || (i < REFS && (LIB.includes(i) ? !HAS.includes(i) : !printed(i))) ? -1 : total(i); };
    async function open(it) { assert.isOk(wv._wvConnOpen(win, it), "a window"); await until(() => now().item === it.id, "on the paper"); await still(); }
    /** The window has the size asked for, or the one a small screen lets it have: there it can come later than the call. */
    async function sized(w, h) {
        const o = now().win, end = Date.now() + 1500;
        while (Date.now() < end && (o.outerWidth !== w || o.outerHeight !== h)) await wvT.sleep(50);
        for (let was = "", is = "-"; was !== is;) { was = is; await wvT.sleep(200); is = [o.outerWidth, o.outerHeight, now().map.box.clientWidth, now().map.box.clientHeight].join(" "); }   // fixed-wait: the same twice.
    }
    async function wide(w = 1100, h = 690, is = "wide") { now().win.resizeTo(w, h); await sized(w, h); await until(() => $(".wv-conn").dataset.size === is, is); await still(is); }

    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const w = now().win, dir = PathUtils.join(out, "totals");
        // The legend opened: the map is drawn for the room that is left a moment later.
        await until(() => { const m = $(".wv-conn-map"); return m.querySelector("svg").getAttribute("viewBox") === `0 0 ${m.clientWidth} ${m.clientHeight}`; }, "drawn for its size");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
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

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { wvT.lib().wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        hub = article({ who: "Norwood", second: "Eskelund", year: 2014, title: "Drops that float on their own air film" }, "10.5555/wv-tot-hub");
        two = article({ who: "Oldfield", second: "", year: 2011, title: "Films that nobody asked about" });
        three = article({ who: "Eastlake", second: "", year: 2012, title: "Jets that nobody asked about" });
        four = article({ who: "Farrow", second: "", year: 2013, title: "Rims that nobody asked about" });
        mine = LIB.map((i) => article(work(i), HAS.includes(i) ? doiOf(i) : ""));
        const items = [hub, two, three, four, ...mine];
        await Zotero.DB.executeTransaction(async () => { for (const it of items) await it.save(); });
        made.push(...items);
        const twelve = (from) => Array.from({ length: 12 }, (_x, k) => [from + k, true]);
        await withPDF(hub, Array.from({ length: REFS }, (_x, i) => [i, !LIB.includes(i) && printed(i)]));
        await withPDF(two, twelve(300));
        await withPDF(three, twelve(320));
        await withPDF(four, twelve(340));
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        const online = Array.from({ length: CITING }, (_x, i) => record(100 + i));
        real = Object.getOwnPropertyDescriptor(wv, "_wvPeopleGet");
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(60);   // fixed-wait: a network answer's delay
            const u = decodeURIComponent(url), list = /filter=(?:doi|ids\.openalex):([^&]*)/.exec(u);
            if (/cited_by_count/.test(u) && list) {
                // The sizes there were stay until the places are worked out anew, however long that takes: the first answer waits for it.
                // Nor are names written while the dots move.
                await wvT.waitFor(() => (during.length || radii().size === 1) && !now().map.moving, 20000, 20);
                during.push({ radii: radii().size, unknown: spots().filter((s) => s.unknown).length, note: note(), size: now().choice.size, names: now().map.state.names.slice() });
                if (gate) await gate;
                if (fail) throw new Error("HTTP 500");
                const res = list[1].split("|").map((k) => (k[0] === "W" ? Number(k.slice(1)) - 880000 : Number(k.replace(/^.*wv-tot-/, "")))).filter((i) => i !== ABSENT)
                    .map((i) => ({ id: "https://openalex.org/W" + (880000 + i), doi: i === NODOI + 100 ? null : "https://doi.org/" + doiOf(i), cited_by_count: total(i) }));
                return { meta: { count: res.length }, results: res.reverse() };
            }
            if (/doi:.*wv-tot-hub/.test(u)) return { id: "https://openalex.org/W880999", cited_by_count: CITING, related_works: [] };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            return { meta: { count: /cites:W880999/.test(u) ? CITING : 0, next_cursor: null }, results: /cites:W880999/.test(u) ? online : [] };
        };
        log = Zotero.logError;
        Zotero.logError = (e) => { errors.push(String(e && e.message) + "\n" + String(e && e.stack).split("\n").slice(0, 4).join("\n")); return log.call(Zotero, e); };
        Zotero.Prefs.clear(VIEW);
        Zotero.Prefs.clear("weavero.connectionsLegend");
        Zotero.Prefs.set(AUTO, true);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        if (log) Zotero.logError = log;
        Zotero.Prefs.set(AUTO, auto);
        if (tick === undefined) Zotero.Prefs.clear(TICK); else Zotero.Prefs.set(TICK, tick);
        Zotero.Prefs.clear(VIEW);
        try { if (now()) now().win.close(); } catch (e) {}
        try { if (real) Object.defineProperty(wv, "_wvPeopleGet", real); else delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    it("nothing is asked for until it is chosen; the menu has it after one's own papers", async function () {
        await open(hub);
        await wide();
        await until(() => now().map.state.at.size === REFS + CITING, "every paper on the map");
        assert.lengthOf(asked(), 0);
        press(display());
        const pop = await until(() => { const p = $("menupopup [data-wv-conn-choice]"); return p && p.closest("menupopup").state === "open" && p.closest("menupopup"); }, "the menu");
        const l = Array.from(pop.querySelectorAll('[data-wv-conn-choice^="size "]'));
        assert.deepEqual(l.map((m) => m.dataset.wvConnChoice.slice(5)), ["cited", "total", "shown", "notes", "same"]);
        assert.strictEqual(l[1].getAttribute("label"), "Cited in all (OpenAlex)");
        pop.hidePopup();
        await until(() => !pop.isConnected, "closed");
        await shot("before");
    });

    it("chosen: 100 papers in a request, each once, by its DOI or OpenAlex's id; one size for all until the last answer", async function () {
        const named = now().map.state.names.slice();
        assert.isAtLeast(named.length, 5, "fixture: names on the map");
        await sizeTo("total");
        const l = asked(), dois = l.filter((u) => /filter=doi:/.test(u)), ids = l.filter((u) => /ids\.openalex:/.test(u)), all = dois.flatMap(values);
        assert.isAtMost(Math.max(...l.map((u) => values(u).length)), 100);
        const want = [...HAS, ...Array.from({ length: REFS }, (_x, i) => i).filter((i) => !LIB.includes(i) && printed(i)), ...Array.from({ length: CITING }, (_x, i) => 100 + i).filter((i) => i !== NODOI + 100)].map(doiOf);
        assert.sameMembers(all, want, "those with a DOI, each once");
        assert.lengthOf(dois, Math.ceil(want.length / 100));
        assert.deepEqual(ids.map(values), [["W" + (880100 + NODOI)]], "the one without: by the id OpenAlex's own list gave");
        assert.isFalse(calls.some((u) => /mailto|api_key|@/.test(u)), "no address, no key");
        assert.isAtLeast(during.length, 3);
        for (const d of during) assert.deepEqual([d.radii, d.unknown, d.size], [1, 0, "total"], "neutral, and no jump at a group");
        for (const d of during) assert.include(d.note, "Asking OpenAlex");
        // Nobody's number is known yet: names for the one size, then the same until the last answer, which chooses them again once.
        assert.isAtMost(during.filter((d, i) => i && d.names.join() !== during[i - 1].names.join()).length, 1, "drawn once meanwhile");
        for (const d of during) assert.isAtLeast(d.names.length, 5, "the map has its names");
        const first = now().map.state.names.map((k) => numberOf(R().find(k)));
        assert.strictEqual(first[0], Math.max(...first), "then the most cited first");
        assert.isAtLeast(first[0], Math.max(...spots().map((s) => numberOf(R().find(s.key)))) / 10, "of all of them");
        assert.isAbove(radii().size, 30, "then every dot its size");
        assert.strictEqual(note(), "");
        for (const s of spots()) for (const t of spots().slice(0, 20)) { const a = numberOf(R().find(s.key)), b = numberOf(R().find(t.key)); if (a > b && b >= 0) assert.isAtLeast(s.r, t.r, a + " > " + b); }
        await shot("map");
    });

    it("not known is not 0: another mark, in the legend and on hover, with the reason", async function () {
        const zero = spotOf(ZERO), absent = spotOf(ABSENT), nodoi = spotOf(LIB[5]);
        assert.isFalse(zero.unknown);
        assert.isTrue(absent.unknown);
        assert.isTrue(nodoi.unknown);
        assert.strictEqual(spots().filter((s) => s.unknown).length, spots().filter((s) => numberOf(R().find(s.key)) < 0).length);
        assert.isAbove(nodoi.r, zero.r, "nor as small");
        assert.match(await tipOf(ZERO), /Cited 0 times \(OpenAlex, [A-Z][a-z]+ \d+\)/);
        assert.include(await tipOf(ABSENT), "not known, OpenAlex does not have it");
        assert.include(await tipOf(LIB[5]), "not known, it has no DOI");
        const most = Array.from({ length: CITING }, (_x, i) => 100 + i).sort((a, b) => total(b) - total(a))[0];
        assert.include(await tipOf(most), "Cited " + total(most).toLocaleString("en-US") + " times (OpenAlex, ");
        assert.include(bare($('.wv-conn-box-row[data-sign="size"]').textContent), "cited " + total(most).toLocaleString("en-US") + " times (OpenAlex, ");
        await shot("hover");
        now().map.box.dispatchEvent(new (now().win.MouseEvent)("mouseleave"));
        assert.strictEqual(samples().pop(), "not known");
        assert.isOk($(".wv-conn-sample > i[data-unknown]"));
    });

    it("one scale: few papers reach the largest dot, the legend says its number, and the cursor, the zoom and a filter change nothing", async function () {
        const top = now().placed.scale.top, l = samples(), all = spots().map((s) => numberOf(R().find(s.key))).filter((n) => n > 0);
        assert.deepEqual([l[0], number(l[2])], ["0", top]);
        assert.match(l[2], /\+$/);
        assert.match(bare($('.wv-conn-legend [data-row="size"]').title), /Ten times more citations/);
        assert.isAtMost(all.filter((n) => n >= top).length / all.length, 0.05);
        const ratio = () => { const on = spots().filter((s) => !s.unknown), big = on.reduce((a, b) => (b.r > a.r ? b : a)); return numberOf(R().find(big.key)) >= top ? big.r / parseFloat($$(".wv-conn-sample > i")[2].style.width) : 0.5; };
        assert.closeTo(ratio(), 0.5, 0.02, "the largest dot is the legend's");
        const was = asked().length, views = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await until(() => now().choice.view === v, v); await still(); };
        // The zoom: nobody comes or goes.
        const all_ = now().shown.length;
        press($('.wv-conn-zoom > [data-act="in"]'));
        await until(() => now().map.zoom.view.zoom > 1, "zoomed");
        await still();
        assert.deepEqual([now().placed.scale.top, samples(), now().shown.length], [top, l, all_], "the zoom");
        press($('.wv-conn-zoom > [data-act="fit"]'));
        await until(() => now().map.zoom.view.zoom === 1, "whole");
        await still();
        assert.closeTo(ratio(), 0.5, 0.02);
        // The cursor.
        await views("time");
        await sizeTo("total");
        const cursor = $(".wv-conn-near > input"), before = [now().placed.scale.top, samples()], many = now().shown.length;
        cursor.value = "300";
        cursor.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await until(() => now().shown.length < many, "fewer");
        await still();
        assert.deepEqual([now().placed.scale.top, samples()], before, "the cursor");
        cursor.value = cursor.max;
        cursor.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await still();
        // A view brings its own size.
        await views("matters");
        await sizeTo("total");
        assert.deepEqual([now().placed.scale.top, samples()], [top, l], "back");
        const input = $(".wv-conn-find > input");
        for (const text of ["2010-2020", ""]) {
            input.value = text;
            input.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
            await until(() => now().filter.text === text, "asked");
            await still();
            assert.deepEqual([now().placed.scale.top, samples()], [top, l], "the filter: " + text);
        }
        assert.lengthOf(asked(), was, "and nothing is asked twice");
        for (const s of ["cited", "shown", "notes"]) { await sizeTo(s); assert.strictEqual(number(samples()[2]), now().placed.scale.top, s); }
        await sizeTo("same");
        assert.lengthOf(samples(), 0);
        await sizeTo("total");
        assert.lengthOf(asked(), was);
        assert.deepEqual(samples(), l);
    });

    it("the list in that order, what is not known last; the card says it; in What I Am Missing too", async function () {
        await choose(sortMenu(), "total");
        const n = nums();
        assert.isAbove(n.length, 100);
        assert.deepEqual(n, n.slice().sort((a, b) => b - a));
        await shot("list");
        press($(`.wv-conn-side .wv-conn-row[data-key="${rows()[0]}"]`));
        await until(() => $(".wv-conn-card-title"), "a card");
        assert.isTrue($$(".wv-conn-card-note").some((x) => bare(x.textContent).startsWith("Cited " + n[0].toLocaleString("en-US") + " times (OpenAlex, ")));
        press($(".wv-conn-card-back"));
        await still();
        press($('.wv-conn-views [data-view="missing"]'));
        await still();
        await choose(sortMenu(), "total");
        const m = nums();
        assert.deepEqual(m, m.slice().sort((a, b) => b - a));
        assert.isTrue(rows().every((k) => R().node(R().find(k)).dot === "ring"), "papers of none of the libraries");
        await shot("missing");
        await sizeTo("total");
        await wide(560, 560, "narrow");
        press($('.wv-conn-legend [data-menu="legend"]'));
        await still();
        await shot("narrow");
        await wide();
        press($('.wv-conn-views [data-view="matters"]'));
        await still();
    });

    it("kept on the disk: the window closed and opened again asks nothing", async function () {
        const was = asked().length, file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "totals.jsonlz4");
        await sizeTo("total");
        await wvT.waitFor(() => false, 1000, 500);   // fixed-wait: the file is written a moment after the answer.
        assert.isTrue(await IOUtils.exists(file));
        now().win.close();
        await until(() => !now(), "closed");
        await open(hub);
        assert.strictEqual(now().choice.size, "total", "the choice is kept too");
        assert.isAbove(radii().size, 30);
        assert.lengthOf(asked(), was);
    });

    it("while the numbers come in: the names stay; after a zoom or a filter they are chosen once for what is in sight, and stay again", async function () {
        await sizeTo("cited");
        now().win.close();
        await until(() => !now(), "closed");
        await wv._wvCbKeptForget();
        // The numbers of the cases before are kept, in memory and on the disk: they would be there at once, and nothing asked.
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "totals.jsonlz4"), { ignoreAbsent: true });
        wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1;
        const was = asked().length;
        await open(hub);
        await wide();
        let go = /** @type {(v?: any) => void} */ (() => {});
        gate = new Promise((res) => { go = res; });
        const names = () => now().map.state.names.slice(), zoom = () => now().map.zoom.view.zoom, waits = () => assert.include(note(), "Asking OpenAlex", "fixture: still asked");
        // Some of the dot is enough: a name goes with its dot.
        const sight = () => { const b = now().map.box; return new Set(spots().filter((s) => !s.off && s.x + s.r > 0 && s.x - s.r < b.clientWidth && s.y + s.r > 0 && s.y - s.r < b.clientHeight).map((s) => s.key)); };
        const rest = () => wvT.sleep(700);   // fixed-wait: the way of a zoom, and what a draw may do after it.
        const stays = async (what) => { const l = names(); wv._wvConnDraw(); await rest(); assert.deepEqual(names(), l, what + ": they stay"); };
        try {
            const size = () => now().map.box.clientWidth + " x " + now().map.box.clientHeight, before = names(), wide_ = new Map(now().map.namesAt.map((n) => [n.key, n.w])), at = size();
            await choose(display(), "size total", false);
            await until(() => asked().length > was && radii().size === 1, "asked");
            await rest();
            waits();
            const first = names();
            assert.isAtLeast(first.length, 5, "fixture: names");
            // Those there were go first: one of them is gone only where the dots, now of one size, the groups' words and the others of them leave it no place.
            // How many that leaves is the size of the map's: from one to seven on 98 sizes and letters, none on GitHub's macOS (2026-12-28).
            const map = now().map, kept = first.filter((k) => before.includes(k)), stand = map.namesAt.filter((n) => kept.includes(n.key));
            const free = (k) => {
                const s = map.state.at.get(k), w = wide_.get(k), W = map.box.clientWidth, H = map.box.clientHeight, on = (b, x, y) => x < b.x + b.w + 3 && b.x < x + w + 3 && y < b.y + b.h && b.y < y + 14;
                return [[-w / 2, s.r + 1], [-w / 2, -s.r - 15], [s.r + 3, -7], [-s.r - 3 - w, -7], [-w / 4, s.r + 1], [-w * 3 / 4, s.r + 1], [-w / 4, -s.r - 15], [-w * 3 / 4, -s.r - 15]].map(([x, y]) => [s.x + x, s.y + y]).some(([x, y]) => x >= 2 && x + w <= W - 2 && y >= 0 && y + 14 <= H
                    && ![...map.boxes, ...stand.map((n) => ({ ...n, h: 14 }))].some((b) => on(b, x, y))
                    && !map.state.spots.some((o) => o.key !== k && (o.own || o.big) && o.x + o.r >= x && o.x - o.r <= x + w && o.y + o.r >= y && o.y - o.r <= y + 14)
                    && map.state.spots.filter((o) => o.key !== k && o.x + o.r >= x && o.x - o.r <= x + w && o.y + o.r >= y && o.y - o.r <= y + 14).length <= 1);
            };
            assert.deepEqual(before.filter((k) => !kept.includes(k) && free(k)), [], `of those there were, ${kept.length} of ${before.length} stay, and none that has a place is gone; the map ${at}, then ${size()}`);
            await stays("nothing done");
            // Zoomed: those in sight.
            for (let i = 0; i < 3; i++) { const z = zoom(); press($('.wv-conn-zoom > [data-act="in"]')); await until(() => zoom() > z, "zoomed"); await rest(); }
            const near = names(), seen = sight();
            assert.isBelow(seen.size, spots().length, "fixture: some are out of sight");
            assert.isTrue(near.every((k) => seen.has(k)), "of those in sight");
            await stays("zoomed");
            // Moved to the border: those named before are out of sight.
            for (let i = 0; i < 20; i++) now().map.box.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
            await until(() => !now().map.moving, "moved");
            await rest();
            const far = names(), there = sight();
            assert.isNotEmpty(far, "names there too");
            assert.isTrue(far.every((k) => there.has(k)), "of those in sight there");
            assert.isNotEmpty(far.filter((k) => !near.includes(k)), "others");
            await stays("moved");
            press($('.wv-conn-zoom > [data-act="fit"]'));
            await until(() => zoom() === 1, "whole");
            await rest();
            // A filter that none of those named passes.
            const had = names(), other = spots().find((s) => !had.includes(s.key) && /in case \d{3}/.test(R().node(R().find(s.key)).title)), text = /in case \d{3}/.exec(R().node(R().find(other.key)).title)[0], input = $(".wv-conn-find > input");
            const type = async (t) => { input.value = t; input.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await until(() => now().filter.text === t, "asked: " + t); };
            await type(text);
            await until(() => spots().some((s) => s.key === other.key) && !spots().some((s) => had.includes(s.key)), "fixture: none of them passes");
            await rest();
            assert.include(names(), other.key, "it has its name");
            await stays("filtered");
            await type("");
            await until(() => spots().length > 100, "all again");
            await rest();
            assert.isAtLeast(names().length, 5);
            waits();
        }
        finally { gate = null; go(); }
        await still();
        const all = names().map((k) => numberOf(R().find(k)));
        assert.strictEqual(all[0], Math.max(...all), "the numbers are in: the most cited first");
        assert.isAbove(radii().size, 30);
    });

    it("OpenAlex does not answer: one line, and the size and the order they were; asked again only when chosen again", async function () {
        await sizeTo("cited");
        await open(two);
        const sort = bare(sortMenu().textContent);
        fail = true;
        try {
            await sizeTo("total");
            assert.strictEqual(now().choice.size, "cited");
            assert.notInclude(String(Zotero.Prefs.get(VIEW)), "total");
            assert.match(note(), /^OpenAlex .*The size stays as it was\.$/);
            await shot("failed");
            const n = asked().length;
            wv._wvConnDraw();
            await still();
            assert.lengthOf(asked(), n, "not by itself");
            await choose(sortMenu(), "total");
            assert.strictEqual(bare(sortMenu().textContent), sort);
            assert.match(said(), /The order stays as it was\.$/);
            assert.isAbove(asked().length, n);
        }
        finally { fail = false; }
        await sizeTo("total");
        assert.strictEqual(now().choice.size, "total");
        assert.isAbove(radii().size, 5);
        assert.strictEqual(note() + said(), "");
    });

    it("OpenAlex turned off in Settings: said, nothing asked, the size it was", async function () {
        await sizeTo("cited");
        await open(three);
        const was = calls.length;
        Zotero.Prefs.set(TICK, false);
        try {
            await sizeTo("total");
            assert.strictEqual(now().choice.size, "cited");
            assert.match(note(), /turned off in Weavero’s settings\. The size stays as it was\./);
            assert.lengthOf(calls, was);
        }
        finally { if (tick === undefined) Zotero.Prefs.clear(TICK); else Zotero.Prefs.set(TICK, tick); }
    });

    it("the automatic question turned off, the size kept from before: one line with a button, asked when it is pressed", async function () {
        await open(two);
        await sizeTo("total");
        Zotero.Prefs.set(AUTO, false);
        try {
            const was = asked().length;
            await open(four);
            assert.strictEqual(now().choice.size, "total");
            assert.lengthOf(asked(), was, "not by itself");
            // Another window, as after a restart: the choice alone is kept.
            now().win.close();
            await until(() => !now(), "closed");
            await open(four);
            await wide();
            assert.strictEqual(now().choice.size, "total");
            assert.lengthOf(asked(), was, "not by itself in a new window");
            assert.strictEqual(radii().size, 1);
            assert.lengthOf(samples(), 1, "no number, no sample: not known alone");
            assert.strictEqual(note(), "", "said once, where its button is");
            assert.match(said(), /has not been asked/);
            const b = line().querySelector("button");
            assert.strictEqual(bare(b.textContent), "Ask OpenAlex");
            await shot("offer");
            press(b);
            await until(() => radii().size > 5, "the sizes");
            await still();
            assert.lengthOf(asked(), was + 1);
            assert.strictEqual(said(), "");
        }
        finally { Zotero.Prefs.set(AUTO, true); }
    });

    it("closed: no error was logged", async function () {
        now().win.close();
        await until(() => !now(), "gone");
        assert.deepEqual(errors, []);
    });
});
