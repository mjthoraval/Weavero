/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The reference lists got online of the user's papers without a PDF, for the map of the Connections window (src/modules/online-lists.ts,
// lib/online-lists.ts; MJT 2026-12-26). Asked for only while the window is open and OpenAlex may be asked by itself; for these papers alone;
// the PDF's list, then the one got from Crossref by a click, then OpenAlex's; no question asked twice, nothing while OpenAlex refuses.
//
// The fixture, all invented: HUB has a PDF and prints six references: BARE, HOLLOW and NAMELESS, items without a PDF (NAMELESS has no DOI),
// OLD and PLAIN, items too (PLAIN has no DOI), and SHARED, in no library. OpenAlex, a stub (wv._wvPeopleGet), says that BARE cites OLD,
// PLAIN (which only its title tells), SHARED and one more work, and has no list for HOLLOW. HUB2 prints LATE and LOST, for the refusals, besides two works in no library. (A DOI has a
// digit after the slash: without one Weavero takes it as cut off.)

// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/lists/<state>-<light|dark>-z<major>.png.

describe("Weavero — the reference lists got online, on the Connections window's map", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", VIEW = "weavero.connectionsView", auto = Zotero.Prefs.get(AUTO), made = [], errors = [];
    const W = (who, second, year, title, doi) => ({ who, second, year, title, doi: doi ? "10.5555/wv.2026." + doi : "" });
    const WORK = {
        hub: W("Norwood", "Eskelund", 2014, "Drops that float on their own air film", "hub"), hub2: W("Oldfield", "Hollis", 2015, "Films that two papers wait for", "hub2"),
        bare: W("Aldermoor", "Brissac", 2008, "Falling drops without a file at hand", "bare"), hollow: W("Dunmore", "Tamsin", 2005, "Foam edges that nobody has a list for", "hollow"),
        nameless: W("Gildenhart", "Yarrow", 1996, "Dimples that never had a number", ""), old: W("Jorvik", "Quennell", 1991, "Slow jets on a wall that is curved", "old"),
        plain: W("Lindqvist", "Sandoval", 1987, "Thin rims known by their title alone", ""), shared: W("Ulverton", "Hollis", 1999, "Vapor layers that two papers cite", "shared"),
        more: W("Tamsin", "Jorvik", 2001, "Sliding films that one paper cites", "more"), late: W("Yarrow", "Brissac", 2003, "Rims that wait for the next day", "late"), lost: W("Quennell", "Dunmore", 2002, "Jets that no answer came for", "lost"),
        pad: W("Tamsin", "Hollis", 1994, "Bubbles that one paper alone prints", "pad"), pad2: W("Dunmore", "Yarrow", 1979, "Ripples that one paper alone prints", "pad2"),
    };
    const NAMES = Object.keys(WORK), idOf = (n) => 770000 + NAMES.indexOf(n), CITES = { bare: ["old", "plain", "shared", "more"], late: ["old"], lost: ["old"] };
    let wv, win, items = {}, calls = [], real, held, hold = null, fail = false, log;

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
    function article(w) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", w.title);
        it.setField("date", String(w.year));
        it.setField("publicationTitle", "Test Journal of Drops");
        if (w.doi) it.setField("DOI", w.doi);
        it.setCreators([w.who, w.second].filter((n) => !!n).map((lastName) => ({ creatorType: "author", lastName, firstName: "J." })));
        return it;
    }
    async function withPDF(it, list) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-lst-" + it.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(it.getField("title"), list.map((n) => { const w = WORK[n]; return [`${w.who}, J. & ${w.second}, K. ${w.year} ${w.title}.`, "J. Test Mech. 310, 11-40." + (w.doi ? " https://doi.org/" + w.doi : "")]; })));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
        return att;
    }
    async function pass() {
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
    }
    const until = (f, what, ms = 40000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), R = () => now().round, bare = (t) => t.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    const still = (what = "at rest") => until(() => { const n = now(); return n && n.map && n.round && n.round.whole && !n.busy; }, what, 60000);
    async function open(it) { assert.isOk(wv._wvConnOpen(win, it), "a window"); await until(() => now().item === it.id, "on the paper"); await still(); }
    async function close() { if (now()) now().win.close(); await until(() => !now(), "closed"); }
    const at = (n) => { const id = items[n] && items[n].id; const k = [R().mid, ...R().base.order].find((i) => (id ? R().g.ids[i].includes(id) : [R().node(i).title, R().node(i).tip].some((x) => x && x.includes(WORK[n].title)))); assert.isDefined(k, n); return k; };
    /** What paper `n` cites, of those of the fixture. */
    const cites = (n) => { const g = R().g, i = at(n), out = []; for (const m of NAMES) { let k; try { k = at(m); } catch (e) { continue; } for (let j = g.off[i]; j < g.off[i + 1]; j++) if (g.to[j] === k && g.way[j] & 1) out.push(m); } return out; };
    const tipOf = async (n) => { const w = now().win, box = now().map.box, b = box.getBoundingClientRect(), key = R().node(at(n)).key, s = now().map.state.scene.spots.find((x) => x.key === key); assert.isOk(s, n + " on the map"); box.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, cancelable: true, clientX: b.left + s.x, clientY: b.top + s.y })); await until(() => !$(".wv-conn-tip").hidden && bare($(".wv-conn-tip").getAttribute("aria-label") || "").includes(WORK[n].title), "its words"); return bare($(".wv-conn-tip").getAttribute("aria-label") || ""); };
    const lists = () => calls.filter((u) => /referenced_works/.test(u)), names = () => calls.filter((u) => /select=id,doi,display_name,publication_year,authorships$/.test(u)), values = (u) => /filter=[a-z.]+:([^&]*)/.exec(decodeURIComponent(u))[1].split("|");
    const forget = async () => { wvT.lib(); wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1; await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "lists.jsonlz4"), { ignoreAbsent: true }); };

    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const w = now().win, dir = PathUtils.join(out, "lists");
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
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget", "_wvOaHoldNow", "_wvRefsOnlineKeep", "_wvRefsOnlineForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { wvT.lib().wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        for (const n of NAMES) if (!["shared", "more", "pad", "pad2"].includes(n)) items[n] = article(WORK[n]);
        await Zotero.DB.executeTransaction(async () => { for (const it of Object.values(items)) await it.save(); });
        made.push(...Object.values(items));
        await withPDF(items.hub, ["bare", "hollow", "nameless", "old", "plain", "shared"]);
        await withPDF(items.hub2, ["late", "lost", "pad", "pad2"]);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await pass();
        await wv._wvCbKeptForget();
        await wv._wvRefsOnlineForget();
        wv._wvOaHold = null;
        real = Object.getOwnPropertyDescriptor(wv, "_wvPeopleGet");
        held = Object.getOwnPropertyDescriptor(wv, "_wvOaHoldNow");
        wv._wvOaHoldNow = () => hold;
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(40);   // fixed-wait: a network answer's delay
            const u = decodeURIComponent(url), id = (n) => "https://openalex.org/W" + idOf(n);
            if (/referenced_works/.test(u)) {
                if (fail) throw new Error("HTTP 500");
                return { meta: {}, results: values(u).map((d) => NAMES.find((n) => WORK[n].doi === d)).filter((n) => !!n).map((n) => ({ id: id(n), doi: "https://doi.org/" + WORK[n].doi, referenced_works: (CITES[n] || []).map(id) })) };
            }
            if (/ids\.openalex:/.test(u) && /authorships/.test(u)) return { meta: {}, results: values(u).map((w) => NAMES[Number(w.slice(1)) - 770000]).map((n) => { const w = WORK[n]; return { id: id(n), doi: w.doi ? "https://doi.org/" + w.doi : null, display_name: w.title, publication_year: w.year, authorships: [w.who, w.second].map((x) => ({ author: { display_name: "J. " + x } })) }; }) };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            return { meta: { count: 0, next_cursor: null }, results: [] };
        };
        log = Zotero.logError;
        Zotero.logError = (e) => { errors.push(String(e && e.message) + "\n" + String(e && e.stack).split("\n").slice(0, 4).join("\n")); return log.call(Zotero, e); };
        Zotero.Prefs.clear(VIEW);
    });

    after(async function () {
        if (log) Zotero.logError = log;
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear(VIEW);
        try { if (now()) now().win.close(); } catch (e) {}
        try {
            if (real) Object.defineProperty(wv, "_wvPeopleGet", real); else delete wv._wvPeopleGet;
            if (held) Object.defineProperty(wv, "_wvOaHoldNow", held); else delete wv._wvOaHoldNow;
            await wv._wvCbKeptForget();
            await wv._wvRefsOnlineForget();
            await forget();
        } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    it("the automatic question turned off: nothing is asked, and such a paper's references are not known", async function () {
        Zotero.Prefs.set(AUTO, false);
        await open(items.hub);
        assert.deepEqual(calls, []);
        assert.isFalse(R().read(at("bare")));
        assert.include(await tipOf("bare"), "Its own references are not known.");
        await shot("off");
        await close();
    });

    it("turned on: one request for the papers without a list, by their DOIs alone, and one for what they cite", async function () {
        Zotero.Prefs.set(AUTO, true);
        await open(items.hub);
        await until(() => R().read(at("bare")), "the list counts, without a wait of half a minute", 20000);
        await still();
        assert.deepEqual(lists().map((u) => values(u).sort()), [[WORK.bare.doi, WORK.hollow.doi, WORK.old.doi].sort()], "not the one with a PDF, nor those without a DOI");
        assert.deepEqual(names().map((u) => values(u).sort()), [CITES.bare.map((n) => "W" + idOf(n)).sort()]);
        assert.isFalse(calls.some((u) => /mailto|api_key|@/.test(u)), "no address, no key");
        assert.strictEqual(R().from(at("bare")), "openalex");
        assert.strictEqual(R().from(at("hub")), "", "a PDF's");
    });

    it("what it cites: an item by its DOI, one by its title, the work another paper prints; the hover says who gave the list", async function () {
        await until(() => cites("bare").length > 2, "its works have their words");
        assert.sameMembers(cites("bare"), ["old", "plain", "shared", "more"].filter((n) => { try { at(n); return true; } catch (e) { return false; } }));
        assert.includeMembers(cites("bare"), ["old", "plain", "shared"]);
        assert.include(await tipOf("bare"), "References from OpenAlex (may be incomplete)");
        assert.match(bare($('.wv-conn-box-row[data-sign="works"]').textContent), /^cites \d+, from OpenAlex \(may be incomplete\)$/);
        await shot("openalex");
    });

    it("the others say why: OpenAlex has no list, or there is no DOI", async function () {
        assert.isFalse(R().read(at("hollow")));
        assert.include(await tipOf("hollow"), "OpenAlex has no references for this paper.");
        assert.isNull($('.wv-conn-box-row[data-sign="works"]'), "never that it cites nothing");
        await shot("none");
        assert.include(await tipOf("nameless"), "It has no DOI: its references are not known.");
    });

    it("no item is changed", async function () {
        for (const n of ["bare", "hollow", "old"]) assert.lengthOf(items[n].getAttachments().concat(items[n].getNotes()), 0, n);
        assert.strictEqual(items.bare.getField("extra"), "");
    });

    it("kept: the window opened again asks nothing, and the paper has its place at once", async function () {
        const was = calls.filter((u) => /referenced_works|authorships$/.test(u)).length;
        await close();
        await open(items.hub);
        assert.strictEqual(calls.filter((u) => /referenced_works|authorships$/.test(u)).length, was);
        assert.isTrue(R().read(at("bare")));
    });

    it("a list got from Crossref by a click comes before OpenAlex's", async function () {
        const w = WORK.old, day = new Date().toISOString().slice(0, 10);
        wv._wvRefsOnlineKeep({ doi: WORK.bare.doi, at: Date.now(), date: day, unknown: false, short: false, unsure: false, refs: [{ doi: w.doi, author: w.who, year: String(w.year), title: w.title, journal: "", volume: "", page: "", raw: "", label: "", guess: false }] });
        await close();
        await wv._wvRefsOnlineLook(WORK.bare.doi);
        await open(items.hub);
        await until(() => R().from(at("bare")) === "crossref", "Crossref's");
        assert.deepEqual(cites("bare"), ["old"]);
        assert.include(await tipOf("bare"), "References from Crossref");
    });

    it("the PDF comes: its list alone", async function () {
        await close();
        await withPDF(items.bare, ["shared", "plain", "more", "nameless"]);
        await wv._wvRefsFlush();
        await pass();
        const old = wv._wvConnTable();
        await open(items.hub);
        // The table there is serves at once; the next opening has the one made behind it, half a minute after the last at the soonest.
        await until(() => wv._wvConnTable() && wv._wvConnTable() !== old, "the libraries' own, made behind it", 90000);
        await close();
        await open(items.hub);
        await until(() => R().read(at("bare")) && R().from(at("bare")) === "", "the PDF's");
        await until(() => cites("bare").length > 2, "its works have their words: " + cites("bare"));
        assert.includeMembers(cites("bare"), ["shared", "plain", "nameless"]);
        assert.notInclude(cites("bare"), "old", "OpenAlex's and Crossref's alone");
    });

    it("OpenAlex refuses for the day: nothing is asked, the hover says later; asked once it no longer does", async function () {
        await close();
        hold = { kind: "budget", keyed: false, until: Date.now() + 3600000 };
        calls = [];
        await open(items.hub2);
        assert.lengthOf(lists(), 0);
        assert.include(await tipOf("late"), "OpenAlex will be asked for them later");
        await shot("later");
        hold = null;
        fail = true;
        wv._wvConnDraw();
        await until(() => lists().length === 1, "asked");
        await still();
    });

    it("no answer: not asked again while the window is open, whatever is drawn; the next time it is", async function () {
        for (let i = 0; i < 4; i++) { wv._wvConnDraw(); await still(); }
        assert.lengthOf(lists(), 1);
        assert.include(await tipOf("lost"), "OpenAlex will be asked for them later");
        fail = false;
        await close();
        await open(items.hub2);
        await until(() => R().read(at("late")) && R().read(at("lost")), "there");
        assert.lengthOf(lists(), 2);
        assert.deepEqual(values(lists()[1]).sort(), [WORK.late.doi, WORK.lost.doi].sort());
        await close();
    });

    it("closed: no error was logged", function () { assert.deepEqual(errors.filter((e) => /connections|online-lists|set-lists|wv-conn/i.test(e)), []); });
});
