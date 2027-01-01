/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The similar papers of the Connections window (src/modules/connections-similar.ts, lib/similar.ts; MJT 2026-12-26): OpenAlex's
// `related_works`, an estimate, so apart from the citations: a group of their own in the list, a line under a narrow map, a button
// of their own; those in none of the user's libraries are shown, the others counted.
//
// The fixture, all invented: HUB, whose PDF prints 24 references, 6 of them in the library; OpenAlex, a stub (wv._wvPeopleGet),
// lists 30 papers citing it and 11 similar to it: 6 in no library and linked to nothing (one of 2024 and one of 2023 without a journal),
// 1 in the library, 1 of its references in the library, 1 that it prints and is in no library, 1 of its citing papers, 1 retracted.
// PLAIN has no DOI. OLD's answer was kept before the similar papers were asked for.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/similar/<state>-<light|dark>-z<major>.png.

describe("Weavero — similar papers in the Connections window", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", TICK = "weavero.sources.openalex", auto = Zotero.Prefs.get(AUTO), tick = Zotero.Prefs.get(TICK);
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Gildenhart", "Hollis", "Jorvik", "Lindqvist", "Quennell", "Sandoval", "Tamsin", "Ulverton", "Yarrow"];
    const WHAT = ["Falling drops", "Foam edges", "Dimples", "Slow jets", "Thin rims", "Sliding films", "Vapor layers"], HOW = ["on a curved wall", "at small speed", "near rupture", "in a narrow gap", "without gravity"];
    const made = [], errors = [], REFS = 24, CITING = 30;
    let wv, win, hub, plain0, old, refs = [], mine, calls = [], real, fail = "", log;

    const work = (i) => ({ who: NAMES[i % 12], second: NAMES[(i * 5 + 3) % 12], year: 1980 + (i * 7) % 30, title: `${WHAT[i % 7]} ${HOW[Math.floor(i / 7) % 5]} in case ${i + 1}` });
    /** The similar papers, in OpenAlex's order, which means nothing. */
    const SIMILAR = [
        { id: 7001, who: ["Bo Kessling"], year: 2016, title: "Why levitated drops last" },
        { id: 7002, who: ["Ada Halvard", "Ulf Ostrander"], year: 2024, title: "Drops kept apart by air", abs: "We measure how long an air film holds." },
        { id: 7003, who: ["Finn Corrigan"], year: 2019, title: "How long a drop can float before it touches" },
        { id: 7004, who: ["Ines Penhallow"], year: 2023, title: "Air layers under drops at rest", pub: "" },
        { id: 7005, who: ["Per Marchetti", "Lou Duval"], year: 2018, title: "Bounce or merge" },
        { id: 7006, who: ["Ona Tolliver"], year: 2018, title: "A film of air that lasts" },
        { id: 7007, who: ["Sam Vale"], year: 2015, title: "Drops I own" },
        { id: 7010, of: 0 }, { id: 7011, of: 1 }, { id: 66105, of: 105 },
        { id: 7099, who: ["Nil Retract"], year: 2020, title: "Taken back", gone: true },
    ];
    const OTHERS = ["W7002", "W7004", "W7003", "W7006", "W7005", "W7001"];   // the newest first, those of 2018 by their titles
    const record = (s) => {
        const w = s.of === undefined ? { who: s.who, year: s.year, title: s.title } : { ...work(s.of), who: ["J. " + work(s.of).who, "K. " + work(s.of).second] };
        return { id: "https://openalex.org/W" + s.id, doi: "https://doi.org/10.5555/wv-sim-" + (s.of === undefined ? s.id : "w" + s.of), display_name: w.title, publication_year: w.year, is_retracted: !!s.gone,
            primary_location: { source: { display_name: s.pub === undefined ? "Annals of Test Mechanics" : s.pub } }, authorships: w.who.map((n) => ({ author: { display_name: n } })),
            abstract_inverted_index: s.abs ? Object.fromEntries(s.abs.split(" ").map((x, i) => [x, [i]])) : null };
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
    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel));
    const still = (what = "at rest") => until(() => { const n = now(); return n && n.map && !n.busy; }, what, 60000);
    const bare = (t) => t.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim(), text = (sel) => { const el = $(sel); return el ? bare(el.textContent) : null; };
    const press = (el, more = {}) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, ...more }));
    const group = () => $(".wv-conn-papers > .wv-conn-same"), rowsOf = () => (group() ? Array.from(group().querySelectorAll(".wv-conn-row")).map((r) => r.dataset.key) : []), rowOf = (key) => $$(".wv-conn-side .wv-conn-row").find((r) => r.dataset.key === key) || null;
    const kind = (k) => $(`.wv-conn-show [data-kind="${k}"]`), said = () => bare($$(".wv-conn-states > div").filter((d) => !d.hidden).map((d) => d.textContent).join(" "));
    const tabs = () => $$(".wv-conn-tabs:not([hidden]) > .wv-conn-tab"), tab = (k) => tabs().find((b) => b.dataset.tab === k) || null, tabN = (k) => { const n = tab(k).querySelector(".wv-conn-tab-n"); return n.hidden ? null : bare(n.textContent); };
    const openTab = async (k) => { press(await until(() => tab(k), "its tab")); await still(); assert.strictEqual(now().tab, k); assert.deepEqual(tabs().map((b) => b.getAttribute("aria-selected")), k === "map" ? ["true", "false"] : ["false", "true"]); };
    const listed = () => calls.filter((u) => /ids\.openalex:/.test(u)), looked = (doi) => calls.filter((u) => u.includes("works/doi:" + doi));
    async function open(it) { assert.isOk(wv._wvConnOpen(win, it), "a window"); await until(() => now().item === it.id, "on the paper"); await still(); }
    async function wide(w = 1100, h = 690, is = "wide") { now().win.resizeTo(w, h); await until(() => $(".wv-conn").dataset.size === is, is); await still(is); }

    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const w = now().win, dir = PathUtils.join(out, "similar");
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
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget", "_wvCbOnlineState"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { wvT.lib().wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        hub = article({ who: "Norwood", second: "Eskelund", year: 2014, title: "Drops that float on their own air film" }, "10.5555/wv-sim-hub");
        plain0 = article({ who: "Oldfield", second: "", year: 1961, title: "Paper without a number" });
        old = article({ who: "Eastlake", second: "", year: 2001, title: "Paper asked for before" }, "10.5555/wv-sim-old");
        refs = [0, 4, 8, 12, 16, 20].map((i) => article(work(i)));
        mine = article({ who: "Vale", second: "", year: 2015, title: "Drops I own" }, "10.5555/wv-sim-7007");
        await Zotero.DB.executeTransaction(async () => { for (const it of [hub, plain0, old, mine, ...refs]) await it.save(); });
        made.push(hub, plain0, old, mine, ...refs);
        const path = PathUtils.join(PathUtils.tempDir, "wv-sim-" + hub.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(hub.getField("title"), Array.from({ length: REFS }, (_x, i) => { const w = work(i); return [`${w.who}, J. & ${w.second}, K. ${w.year} ${w.title}.`, "J. Test Mech. 310, 11-40."]; })));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: hub.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        const online = Array.from({ length: CITING }, (_x, i) => record({ id: 66100 + i, of: 100 + i }));
        real = Object.getOwnPropertyDescriptor(wv, "_wvPeopleGet");
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(10);   // fixed-wait: a network answer's delay
            const u = decodeURIComponent(url);
            if (fail && u.includes(fail)) throw new Error("HTTP 500");
            if (/doi:.*wv-sim-hub/.test(u)) return { id: "https://openalex.org/W550011", cited_by_count: CITING, related_works: SIMILAR.map((s) => "https://openalex.org/W" + s.id) };
            if (/doi:.*wv-sim-old/.test(u)) return { id: "https://openalex.org/W550012", cited_by_count: 0, related_works: ["https://openalex.org/W7001"] };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            const ids = /ids\.openalex:([W\d|]+)/.exec(u);
            if (ids) { const l = SIMILAR.filter((s) => ids[1].split("|").includes("W" + s.id)); return { meta: { count: l.length }, results: l.map(record) }; }
            return { meta: { count: /cites:W550011/.test(u) ? CITING : 0, next_cursor: null }, results: /cites:W550011/.test(u) ? online : [] };
        };
        log = Zotero.logError;
        Zotero.logError = (e) => { errors.push(String(e && e.message) + "\n" + String(e && e.stack).split("\n").slice(0, 4).join("\n")); return log.call(Zotero, e); };
        Zotero.Prefs.set(AUTO, true);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        if (log) Zotero.logError = log;
        Zotero.Prefs.set(AUTO, auto);
        if (tick === undefined) Zotero.Prefs.clear(TICK); else Zotero.Prefs.set(TICK, tick);
        Zotero.Prefs.clear("weavero.connectionsView");
        try { if (now()) now().win.close(); } catch (e) {}
        try { if (real) Object.defineProperty(wv, "_wvPeopleGet", real); else delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    it("one more request than the citing papers need; two tabs: the map's papers, and those in no library, the newest first, the others counted", async function () {
        await open(hub);
        await wide();
        await until(() => tab("similar") && tabN("similar") === "6", "they are counted");
        await still();
        assert.lengthOf(looked("10.5555/wv-sim-hub"), 1, "the paper's own record, once");
        assert.include(looked("10.5555/wv-sim-hub")[0], "related_works");
        assert.lengthOf(listed(), 1, "all of them in one request");
        assert.lengthOf(calls, 3, calls.join("\n"));
        assert.isFalse(calls.some((u) => /mailto|api_key|@/.test(u)), "no address, no key");
        assert.deepEqual(tabs().map((b) => bare(b.firstElementChild.textContent)), ["On the Map", "Suggested"]);
        assert.strictEqual(now().tab, "map", "the map's papers first");
        assert.strictEqual(tabN("map"), String(now().shown.length), "as many as the map shows");
        assert.isNull(group(), "the similar papers have left this list");
        assert.isAtLeast($$(".wv-conn-papers .wv-conn-row").length, now().shown.length);
        assert.isAtMost($(".wv-conn-side-head > .wv-conn-n").getBoundingClientRect().width, 1, "the number is not said twice");
        assert.isAtMost(tab("similar").getBoundingClientRect().right, $(".wv-conn-side").getBoundingClientRect().right, "both fit");
        const foot = $(".wv-conn-states").getBoundingClientRect(), rows = $(".wv-conn-papers").getBoundingClientRect();
        assert.isAtLeast(foot.top, rows.bottom - 0.5, "what can be asked for is at the foot");
        await shot("tab-map");
        await openTab("similar");
        assert.strictEqual(bare($(".wv-conn-same-head > button").textContent), "1 more in my libraries");
        assert.deepEqual(rowsOf(), OTHERS.map((k) => "s" + k), "all of them, no button to press");
        assert.lengthOf($$(".wv-conn-papers .wv-conn-row"), 6, "and no other");
        assert.strictEqual(text(".wv-conn-n"), "6 papers similar to Norwood 2014");
        const tip = bare(tab("similar").title);
        assert.match(tip, /OpenAlex/);
        assert.match(tip, /newest come first/);
        assert.match(tip, /Of 10 found: 6 in none of my libraries, 1 in my libraries, 3 that cite/, "every one of them is counted once");
        assert.notInclude($(".wv-conn-same").textContent, "OpenAlex", "the source is in the tooltip");
        assert.notInclude($(".wv-conn-side").textContent, "Taken back", "a retracted paper is not offered");
        await shot("tab-suggested");
    });

    it("the rows: author, title, journal; no word in each, no line and no dot on the map", async function () {
        const r = rowOf("sW7002");
        assert.strictEqual(bare(r.querySelector("div").textContent), "Halvard and Ostrander 2024 Drops kept apart by air");
        assert.strictEqual(bare(r.querySelectorAll("div")[1].textContent), "Annals of Test Mechanics");
        assert.isOk(r.querySelector('.wv-conn-dot[data-wv-refs-kind="web"]'), "the ring of a paper in no library");
        assert.isFalse(Array.from(now().map.state.at.keys()).some((k) => k[0] === "s"), "none is a dot");
        assert.notInclude($(".wv-conn-legend").textContent, "imilar", "nor in the legend of the lines");
        const mid = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
        const b = kind("similar"), icon = b.querySelector(".wv-conn-ic"), off = mid(b).map((x, i) => x - mid(icon)[i]);
        assert.isAtMost(Math.max(Math.abs(off[0]), Math.abs(off[1])), 0.5, "in the middle of its button: " + off);
        assert.strictEqual(Math.round(b.getBoundingClientRect().width), Math.round(kind("backlinks").getBoundingClientRect().width), "as wide as the others");
        press($(".wv-conn-same-head > button"));
        await still();
        assert.deepEqual(rowsOf(), [...OTHERS, "W7007"].map((k) => "s" + k), "the one in the library after them");
        assert.isOk(rowOf("sW7007").querySelector('.wv-conn-dot[data-wv-refs-kind="nopdf"]'));
        press($(".wv-conn-same-head > button"));
        await still();
        assert.lengthOf(rowsOf(), 6);
    });

    it("a similar paper that is a citation is one first: it stays there, its row and its card say it", async function () {
        await openTab("map");
        const marked = $$(".wv-conn-side .wv-conn-row").filter((r) => !r.closest(".wv-conn-same") && r.querySelector(".wv-conn-diamond"));
        assert.lengthOf(marked, 3, "the reference in the library, the printed one, the citing paper: " + marked.map((r) => r.textContent).join(" | "));
        assert.sameMembers(marked.map((r) => bare(r.querySelector(".wv-ref-title").textContent)), [work(0).title, work(1).title, work(105).title]);
        for (const r of marked) assert.match(bare(r.querySelector(".wv-conn-diamond").parentNode.title), /^Also among the similar papers\..*OpenAlex/);
        press(marked[0]);
        await still();
        assert.include($$(".wv-conn-card-note").map((n) => bare(n.textContent)), "Also among the similar papers.");
        assert.isEmpty(tabs(), "its panel covers both tabs");
        press($(".wv-conn-card-back"));
        await still();
        assert.strictEqual(now().tab, "map", "back where one was");
    });

    it("the card: what it is, that it is an estimate, its abstract, the Add button; its menu", async function () {
        await openTab("similar");
        press(rowOf("sW7002"));
        await until(() => $(".wv-conn-card-title") && now().sel === "sW7002", "its card");
        assert.strictEqual(text(".wv-conn-card-title"), "Drops kept apart by air");
        assert.strictEqual(text(".wv-conn-card-of"), "Halvard and Ostrander · 2024 · Annals of Test Mechanics");
        assert.include($$(".wv-conn-card-note").map((n) => bare(n.textContent)), "Similar to the center, by an estimate. No citation between the two is known.");
        assert.strictEqual(text(".wv-conn-card-text"), "We measure how long an air film holds.");
        assert.deepEqual($$(".wv-conn-act").map((b) => b.dataset.act), ["web", "add"], "as any paper in no library");
        assert.lengthOf($$(".wv-conn-map [data-pale]"), 0, "the map does not step back for a paper that is not on it");
        await shot("card");
        assert.isEmpty(tabs(), "its panel covers both tabs");
        press($(".wv-conn-card-back"));
        await still();
        assert.strictEqual(now().tab, "similar", "back where one was");
        assert.lengthOf(rowsOf(), 6);
        const r = rowOf("sW7003"), doc = now().win.document;
        r.dispatchEvent(new (now().win.MouseEvent)("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: now().win.screenX + 200, screenY: now().win.screenY + 200 }));
        const menu = await until(() => Array.from(doc.querySelectorAll("menupopup")).find((m) => m.state === "open"), "its menu");
        menu.hidePopup();
        await until(() => menu.state === "closed", "closed");
        const went = [], launch = Object.getOwnPropertyDescriptor(wv, "_launchURL");
        wv._launchURL = (u) => { went.push(u); };
        try { r.dispatchEvent(new (now().win.MouseEvent)("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2 })); }
        finally { if (launch) Object.defineProperty(wv, "_launchURL", launch); else delete wv._launchURL; }
        assert.deepEqual(went, ["https://doi.org/10.5555/wv-sim-7003"], "a double-click: its page");
    });

    it("the diamond of the filter line and the tab are one switch; the kinds stay the map's; the other filters are theirs too", async function () {
        const lit = () => kind("similar").getAttribute("aria-pressed") === "true", dots = () => now().map.state.at.size, all = dots();
        assert.deepEqual($$(".wv-conn-show [data-kind]").map((b) => b.dataset.kind), ["references", "citing", "links", "backlinks", "similar"]);
        assert.match(bare(kind("similar").title), /^Similar Papers: 6 in none of my libraries .*OpenAlex/);
        assert.notMatch(bare(kind("similar").title), /Alt/, "it hides nothing");
        assert.isTrue(lit(), "their tab is open");
        assert.isAbove(all, 0, "the map is not emptied by it");
        for (const more of [{}, { altKey: true }]) {
            press(kind("similar"), more);
            await still();
            assert.strictEqual(now().tab, "map");
            assert.isFalse(lit());
            assert.isNull(group());
            press(kind("similar"));
            await still();
            assert.strictEqual(now().tab, "similar");
            assert.isTrue(lit());
            assert.lengthOf(rowsOf(), 6);
        }
        assert.isFalse($$(".wv-conn-clear").some((b) => !b.hidden && b.clientWidth > 0), "a tab is no filter to clear");
        press(kind("citing"));
        await still();
        assert.strictEqual(now().tab, "similar", "another kind filters the map and leaves the tab");
        assert.isBelow(dots(), all);
        assert.lengthOf(rowsOf(), 6);
        assert.strictEqual(tabN("map"), String(now().shown.length));
        press(kind("citing"));
        await still();
        assert.strictEqual(dots(), all);
        // By the keyboard.
        const key = (k) => now().win.document.activeElement.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true }));
        tab("similar").focus();
        key("ArrowLeft");
        await still();
        assert.strictEqual(now().tab, "map");
        assert.strictEqual(now().win.document.activeElement.dataset.tab, "map");
        key("ArrowRight");
        await still();
        assert.strictEqual(now().tab, "similar");
        const input = $(".wv-conn-find > input");
        input.value = "2018-2020";
        input.dispatchEvent(new (now().win.Event)("input", { bubbles: true }));
        await until(() => now().filter.text === "2018-2020", "asked");
        await still();
        assert.deepEqual(rowsOf(), ["sW7003", "sW7006", "sW7005"], "the years");
        press($(".wv-conn-clear"));
        await still();
        press($('.wv-conn-filter .wv-refs-chips [data-kind="web"]'), { altKey: true });
        await still();
        assert.isNull(rowOf("sW7003"), "papers in no library hidden: these too");
        press($(".wv-conn-clear"));
        await still();
    });

    it("a narrow window: the diamond brings the list's side in view, on the same two tabs", async function () {
        await openTab("map");
        await wide(560, 560, "narrow");
        press($('.wv-conn-pages [data-page="map"]'));
        await still();
        assert.strictEqual($(".wv-conn-side").clientWidth, 0, "the map alone");
        press(kind("similar"));
        await still();
        assert.strictEqual($(".wv-conn").dataset.page, "list");
        assert.lengthOf(rowsOf(), 6);
        assert.lengthOf(tabs(), 2);
        assert.isAbove(tab("similar").clientHeight, 0);
        await shot("narrow-suggested");
        await openTab("map");
        assert.strictEqual($(".wv-conn").dataset.page, "list");
        await shot("narrow-map-list");
        await openTab("similar");
        await wide();
    });

    it("kept with the answer of the citing papers: read again from the disk, no request", async function () {
        await wvT.waitFor(() => false, 1500, 500);   // fixed-wait: the answer is written with the relevance a moment after.
        const was = calls.length;
        now().win.close();
        await until(() => !now(), "closed");
        wv._wvCbOnlineForget();
        await open(hub);
        await until(() => tab("similar") && tabN("similar") === "6", "they are counted");
        await openTab("similar");
        press(rowOf("sW7002"));
        await until(() => $(".wv-conn-card-text"), "its abstract");
        assert.lengthOf(calls, was);
        press($(".wv-conn-card-back"));
        await still();
    });

    it("one added to the library is counted there, and leaves the others", async function () {
        const it = article({ who: "Corrigan", second: "", year: 2019, title: "How long a drop can float before it touches" }, "10.5555/wv-sim-7003");
        await it.saveTx();
        made.push(it);
        await until(() => !rowOf("sW7003") && tab("similar") && tabN("similar") === "5", "gone from them");
        assert.strictEqual(text(".wv-conn-same-head > button"), "2 more in my libraries");
    });

    it("OpenAlex turned off: no tab, no button, no word, no request", async function () {
        const was = calls.length;
        Zotero.Prefs.set(TICK, false);
        try {
            wv._wvConnDraw();
            await still();
            assert.isEmpty(tabs());
            assert.isNull(group());
            assert.match(text(".wv-conn-n"), /papers on the map$/);
            assert.isAbove($(".wv-conn-n").getBoundingClientRect().width, 20, "without tabs the head says the number");
            assert.isNull(kind("similar"));
            assert.lengthOf($$(".wv-conn-side .wv-conn-diamond"), 0);
            assert.notInclude($(".wv-conn").textContent, "imilar");
            assert.lengthOf(calls, was);
        }
        finally { if (tick === undefined) Zotero.Prefs.clear(TICK); else Zotero.Prefs.set(TICK, tick); }
        wv._wvConnDraw();
        await until(() => group(), "back");
    });

    it("a paper without a DOI: nothing of it, one quiet line when its button is pressed", async function () {
        const was = calls.length;
        await open(plain0);
        await openTab("map");
        assert.isTrue(kind("similar").hasAttribute("data-none"), "a dimmed button");
        assert.notInclude(said(), "imilar");
        assert.isNull(tabN("similar"), "no number, none is known");
        press(kind("similar"));
        await still();
        assert.strictEqual(said(), "This paper has no DOI, by which its similar papers are asked for.");
        assert.lengthOf($$(".wv-conn-papers > *"), 0);
        assert.strictEqual($(".wv-conn-papers").clientHeight, 0, "no empty box over it");
        await openTab("map");
        assert.lengthOf(calls, was);
    });

    it("an answer kept before, the automatic question off: asked for by a press alone; a failure is said, not asked again by itself", async function () {
        Zotero.Prefs.set(AUTO, false);
        try {
            await open(old);
            wv._wvCbOnlineGo(old.id);
            await until(() => { const st = wv._wvCbOnlineState(old.id); return st && st.started && st.state === "done"; }, "its answer");
            delete wv._wvCbOnlineState(old.id).sim;
            calls = [];
            wv._wvConnDraw();
            await still();
            assert.notInclude(said(), "imilar", "not said under the map's papers");
            await openTab("similar");
            const ask = await until(() => $$(".wv-conn-press").find((b) => bare(b.textContent) === "Show Similar Papers" && b.clientHeight), "a button for them");
            assert.lengthOf(calls, 0);
            fail = "ids.openalex";
            press(ask);
            await until(() => /OpenAlex did not answer/.test(said()), "said");
            const n = calls.length;
            wv._wvConnDraw();
            await still();
            wv._wvConnDraw();
            await still();
            assert.lengthOf(calls, n, "not asked again");
            fail = "";
            press($$(".wv-conn-press").find((b) => bare(b.textContent) === "Show Similar Papers" && b.clientHeight));
            await until(() => rowsOf().length === 1, "there");
            assert.deepEqual(rowsOf(), ["sW7001"]);
            assert.notInclude(said(), "imilar");
        }
        finally { fail = ""; Zotero.Prefs.set(AUTO, true); }
    });

    // Rolling review of 2026-12-27 (847-3, I3): the list was drawn as if it were of both.
    it("two papers in the center, and OpenAlex does not answer for one: said by its name under the other's, with the button", async function () {
        now().win.close();
        await until(() => !now(), "closed");
        delete wv._wvCbOnlineState(old.id).sim;
        fail = "ids.openalex";
        try {
            assert.isOk(wv._wvConnOpen(win, [hub, old]), "a window");
            await until(() => now().seeds.length === 2 && now().map, "both");
            await still();
            await openTab("similar");
            const all = await until(() => rowsOf().length && rowsOf(), "the first one's");
            await until(() => said() === "Eastlake 2001 – OpenAlex did not answer Show Similar Papers", "said of the second").catch((e) => { throw new Error(e.message + ", not: " + said()); });
            const n = calls.length;
            wv._wvConnDraw();
            await still();
            assert.lengthOf(calls, n, "not asked again by itself");
            fail = "";
            press($$(".wv-conn-press").find((b) => bare(b.textContent) === "Show Similar Papers" && b.clientHeight));
            await until(() => !/OpenAlex|Show Similar/.test(said()), "nothing is missing");
            await still();
            assert.includeMembers(rowsOf(), all);
            assert.lengthOf(calls.slice(n).filter((u) => /wv-sim-hub/.test(decodeURIComponent(u))), 0, "the first one is not asked for again");
        }
        finally { fail = ""; }
    });

    it("closed: no error was logged", async function () {
        now().win.close();
        await until(() => !now(), "gone");
        assert.deepEqual(errors, []);
    });
});
