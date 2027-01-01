/* global describe, it, before, after, assert, Zotero, Services, wvT, PathUtils, IOUtils */
// The citation figures on the rows of their sources in the card Identifiers and Profiles, and no table of them in the Overview any more
// (MJT 2026-12-30 23:38: "This is taking too much space. Would they fit better in the left pane [...]?"; 23:45, "Yes" to the same rows).
// Invented researchers; no request leaves this file.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/idfigs/<state>-<light|dark>-z<major>.png.
describe("Weavero — Researchers: the citation figures on their sources' rows", function () {
    this.timeout(120000);
    let wv, lib, win, saved, unroom = null;
    const undo = [], launched = [], DARK = "ui.systemUsesDarkTheme", D = "2026-12-22", GS = "wvIdfAAAAAAJ";
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\s+/g, " ").trim();
    const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = wv._wvPeopleRootOf(win); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const R = (el) => el.getBoundingClientRect(), seen = (el) => !!el && el.getClientRects().length > 0;
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 10000, 40).then((r) => assert.isOk(r, what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const card = () => q("[data-wv-pp-sec='ids']"), row = (k) => card().querySelector("[data-wv-pp-fact='" + k + "']");
    const fig = (k) => { const v = row(k), n = v && v.nextElementSibling; return n && n.classList.contains("wv-pp-idfig") ? n : null; };
    const cell = (k, c) => fig(k).querySelector("[data-wv-pp-stat='" + c + "']"), cols = () => Array.from(card().querySelectorAll("[data-wv-pp-figcol]"));
    const values = (k) => ["h", "i10", "cites"].map((c) => (cell(k, c) ? plain(cell(k, c).querySelector(".wv-pp-stat-v").textContent) : null));
    const width = (px) => { card().style.boxSizing = "border-box"; card().style.width = px ? px + "px" : ""; };
    const mine = (fact, value) => ({ fact, value, source: "me", status: "chosen", date: D });
    const works = (id) => Array.from({ length: 12 }, (_x, i) => ({ id: "W88" + (1000 * [...id].reduce((n, c) => n + c.charCodeAt(0), 0) + i),   // a number, as OpenAlex's: else the page takes it for a library item
         doi: "10.5555/wv-idf-" + id + "-" + i, title: "WV-TEST idf paper on drops, number " + (i + 1), year: 2025 - i, venue: "Annals of Small Drops", authors: ["Ada Idfig", "Ze Bee"], cited: 24 - 2 * i }));
    const oa = (id, h, i10, cites) => ({ [id]: { id: "https://openalex.org/" + id, cited_by_count: cites, summary_stats: { h_index: h, i10_index: i10 } } });
    const S2 = { id: "88370001", name: "", url: "https://www.semanticscholar.org/author/88370001", h: 36, cites: 6900, papers: 58, date: "2026-12-20" };
    /** id: [its lines, its cache]. */
    const PEOPLE = /** @type {Record<string, [any[], any]>} */ ({
        "p-idf-all": [[mine("orcid", "0000-0002-1825-0097"), mine("openalex", "A5088370001"), mine("scholar", GS), mine("name.other", "A. Idfig")],
            { raw: { openalex: oa("A5088370001", 38, 84, 7204) }, s2: S2, scholar: { user: GS, name: "Ada Idfig", h: 41, i10: 97, cites: 8120, date: "2026-12-21" } }],
        "p-idf-one": [[mine("orcid", "0000-0002-1825-0097"), mine("openalex", "A5088370002"), mine("name.other", "A. Idfig")], { raw: { openalex: oa("A5088370002", 12, 15, 640) } }],
        "p-idf-two": [[mine("openalex", "A5088370003"), mine("openalex", "A5088370004")], { raw: { openalex: { ...oa("A5088370003", 5, 6, 70), ...oa("A5088370004", 7, 8, 90) } } }],
        "p-idf-noid": [[mine("orcid", "0000-0002-1825-0097")], {}],
        "p-idf-src": [[{ ...mine("orcid", "0000-0002-1825-0097"), source: "orcid", status: "confirmed" }], {}],
        "p-idf-none": [[mine("orcid", "0000-0002-1825-0097"), mine("openalex", "A5088370005")], { bare: true }],
    });
    const open = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        let last = null, still = 0;
        await until(() => { const c = q(".wv-pp-main[data-wv-pp-record='" + id + "'][data-wv-pp-mode='view']") && card(); still = c && c === last ? still + 1 : 0; last = c; return still >= 8 && seen(q(".wv-pp-wtable .row")); }, "fixture: the page of " + id + " at rest");
        width(560);
    };
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "idfigs");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture
            for (const [name, el, scale] of [["card", card(), 2], ["page", q(".wv-pp-main"), 1]]) {
                const r = R(el), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left - 6, r.top - 6, r.width + 12, r.height + 12), scale, "white");
                const c = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((done) => c.toBlob(done));
                await IOUtils.write(PathUtils.join(dir, state + "-" + name + "-" + (dark ? "dark" : "light") + "-z" + parseInt(Zotero.version, 10) + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin(); lib = wvT.lib();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleCacheWrite", "_wvPpPopOpen", "_wvPpPopClose"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, Math.max(win.outerWidth, 1800), Math.max(win.outerHeight, 1050));
        stub("_wvPeopleGet", async () => ({}));
        stub("_launchURL", (u) => { launched.push(u); });
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        for (const [id, [lines, cache]] of Object.entries(PEOPLE)) {
            const r = lib.wvPpNewRecord(id, "Idfig", "Ada"), { bare, ...more } = cache;
            r.check = false;
            r.lines = lines;
            db.people.push(r);
            await wv._wvPeopleCacheWrite(id, { v: 1, date: D + "T07:00:00.000Z", worksCount: 12, works: works(id).map((w) => (bare ? { ...w, cited: null } : w)), ...more });
        }
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("wide: each source's on its row, in three columns lined up at the right, named once on the title's line; none in the Overview", async function () {
        await open("p-idf-all");
        assert.lengthOf(qa(".wv-pp-overview .wv-pp-stats"), 0, "none in the Overview");
        assert.deepEqual(["openalex", "s2", "scholar"].map(values), [["38", "84", "7,204"], ["36", null, "6,900"], ["41", "97", "8,120"]]);
        assert.deepEqual(cols().map((c) => plain(c.textContent)), ["h-index", "i10-index", "Citations"]);
        const title = R(card().querySelector(".wv-pp-sectitle"));
        for (const c of cols()) {
            const k = c.getAttribute("data-wv-pp-figcol"), at = R(c);
            assert.isTrue(at.top >= title.top - 2 && at.bottom <= title.bottom + 2, k + " on the title's line: " + [at.top, at.bottom, title.top, title.bottom].map(Math.round));
            for (const s of ["openalex", "s2", "scholar"]) if (cell(s, k)) assert.closeTo(R(cell(s, k)).right, at.right, 1, s + ", " + k + ": right-aligned under its name");
        }
        for (const s of ["openalex", "s2", "scholar"]) assert.closeTo(R(fig(s)).top, R(row(s)).top, 4, s + ": on the identifier's line");
        assert.strictEqual(win.getComputedStyle(fig("s2"), "::after").content, "\"–\"", "a dash for the i10-index it does not give");
        const names = Array.from(card().querySelectorAll(".wv-pp-facts > .wv-pp-flabel")).map((e) => Math.round(R(e).left));
        assert.lengthOf([...new Set(names)], 1, "the rows' names still at one x");
        await shot("wide");
    });
    it("narrow, or with a larger text: under the identifier, each with its name; no headings; nothing out of the card", async function () {
        await open("p-idf-all");
        for (const [what, set, back] of /** @type {Array<[string, () => void, () => void]>} */ ([["300 px", () => width(300), () => {}], ["larger text", () => { width(560); card().style.fontSize = "1.6em"; }, () => { card().style.fontSize = ""; }]])) {
            set();
            for (const c of cols()) assert.isFalse(seen(c), what + ": no headings");
            const box = R(card());
            for (const s of ["openalex", "s2", "scholar"]) {
                assert.isAtLeast(R(fig(s)).top, R(row(s)).bottom - 1, what + ": " + s + " under its identifier");
                for (const t of fig(s).querySelectorAll(".wv-pp-stat")) {
                    const l = t.querySelector(".wv-pp-stat-l");
                    assert.isTrue(R(l).width > 5 && R(l).right <= R(t.querySelector(".wv-pp-stat-v")).left + 1, what + ": its name before it");
                    assert.isTrue(R(t).right <= box.right + 1, what + ": inside");
                }
            }
            if (what === "300 px") await shot("narrow");
            back();
        }
    });
    it("the clicks, the tooltips and what a screen reader has", async function () {
        await open("p-idf-all");
        launched.length = 0;
        for (const s of ["openalex", "s2", "scholar"]) {
            const g = fig(s);
            assert.strictEqual(g.getAttribute("role"), "link", s);
            assert.match(plain(g.getAttribute("aria-label")), new RegExp("^" + { openalex: "OpenAlex: h-index 38 · i10-index 84 · 7,204", s2: "Semantic Scholar: h-index 36 · 6,900", scholar: "Google Scholar: h-index 41 · i10-index 97 · 8,120" }[s]), "source, name, value");
            g.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        }
        assert.deepEqual(launched.map((u) => /openalex\.org|semanticscholar\.org|scholar\.google/.exec(u)[0]), ["openalex.org", "semanticscholar.org", "scholar.google"]);
        const tip = plain(cell("openalex", "h").getAttribute("aria-description"));
        for (const w of [D, "cited at least 38 times", "Semantic Scholar: 36", "Google Scholar: 41"]) assert.include(tip, w);
        assert.include(fig("s2").title, "2026-12-20");
        assert.include(fig("scholar").title, "2026-12-21");
    });
    it("a part of the works chosen: the tooltip says the figures are of the whole career, the card does not change", async function () {
        await open("p-idf-all");
        const main = q(".wv-pp-main"), tipOf = () => { fig("s2").dispatchEvent(new win.MouseEvent("mouseenter")); return plain(fig("s2").title); };
        const was = plain(card().textContent);
        assert.notInclude(tipOf(), "Whole career");
        main.setAttribute("data-wv-pp-scoped", "true");
        try { assert.include(tipOf(), "Whole career"); assert.strictEqual(plain(card().textContent), was); }
        finally { main.removeAttribute("data-wv-pp-scoped"); }
        assert.notInclude(tipOf(), "Whole career", "and no more once all is shown");
    });
    it("one source only: its row alone has figures, the headings are there", async function () {
        await open("p-idf-one");
        assert.lengthOf(qa(".wv-pp-idfig"), 1);
        assert.deepEqual(values("openalex"), ["12", "15", "640"]);
        assert.isTrue(cols().every(seen));
        await shot("one-source");
    });
    it("several OpenAlex profiles: the figures once, on their row; the tooltip says they are of all, and how they were made", async function () {
        await open("p-idf-two");
        assert.lengthOf(qa(".wv-pp-idfig"), 1);
        assert.lengthOf(row("openalex").querySelectorAll(".wv-pp-val"), 2, "fixture: two profiles");
        const tip = plain(cell("openalex", "h").getAttribute("aria-description"));
        assert.include(tip, "2 OpenAlex profiles together");
        assert.include(tip, "Computed from the 12 publications listed");
    });
    it("figures without an identifier: a row with the source's name and no identifier, after the identity's; the card drawn again keeps one", async function () {
        await open("p-idf-noid");
        for (let i = 0; i < 2; i++) {
            assert.strictEqual(plain(row("openalex").textContent), "", "no identifier");
            assert.strictEqual(plain(row("openalex").previousElementSibling.textContent), "OpenAlex");
            assert.lengthOf(card().querySelectorAll("[data-wv-pp-flabel='openalex']"), 1);
            assert.strictEqual(values("openalex")[2], "156", "24 + 22 + ... + 2");
            assert.strictEqual(fig("openalex").getAttribute("role"), "group", "no page to open");
            assert.include(plain(cell("openalex", "h").getAttribute("aria-description")), "Computed from the 12 publications listed");
            wv._wvPeopleIdLinesDraw(win, card(), "p-idf-noid", wv._wvPeopleViewOf(win));
        }
        await shot("no-identifier");
    });
    it("the page's only source of identifiers hidden, the publications still listed: its line, and the figures under it; every source again: as before", async function () {
        await open("p-idf-src");
        assert.strictEqual(values("openalex")[2], "156", "fixture: the figures");
        const line = () => { const l = card() && card().querySelector(".wv-pp-srcf-none"); return seen(l) ? plain(l.textContent) : null; };
        try {
            wv._wvPeopleSrcfSet(win, "p-idf-src", { inc: [], exc: ["orcid"] });
            await until(() => line() && seen(q(".wv-pp-wtable .row")), "the page without ORCID, its publications listed");
            assert.strictEqual(line(), "Only from ORCID, hidden");
            await until(() => card().querySelector(".wv-pp-idfig"), "the figures, with no redraw asked");
            assert.isTrue(seen(fig("openalex")));
            assert.strictEqual(values("openalex")[2], "156");
            assert.lengthOf(qa("[data-wv-pp-sec='ids']"), 1, "one card");
            assert.isNull(row("orcid"), "no identifier of the hidden source");
        }
        finally { wv._wvPeopleSrcfSet(win, "p-idf-src", null); }
        await until(() => card() && row("orcid") && fig("openalex"), "every source again");
        assert.isNull(line());
    });
    it("only ORCID chosen, then only OpenAlex, no identifier from it: the figures in the card at once, and no line that says it gave nothing", async function () {
        await open("p-idf-src");
        try {
            // Only ORCID first: it gives no publication, and the figures go. Else the ones of the page as it was are put in the card at once.
            wv._wvPeopleSrcfSet(win, "p-idf-src", { inc: ["orcid"], exc: [] });
            await until(() => q("[data-wv-pp-srcf-empty]") && row("orcid") && !q(".wv-pp-idfig"), "fixture: the page of ORCID alone, no publication, no figure");
            wv._wvPeopleSrcfSet(win, "p-idf-src", { inc: ["openalex"], exc: [] });
            await until(() => !row("orcid") && seen(q(".wv-pp-wtable .row")), "fixture: the page of OpenAlex alone, its publications listed");
            // Google Scholar's Add button would keep the card by itself: hidden with its source.
            assert.isNull(q("[data-wv-pp-sec='ids'] [data-wv-pp-act='gs-add']"), "fixture: no button in the card");
            await wvT.waitFor(() => (q(".wv-pp-idfig") ? true : null), 5000, 40);
            assert.lengthOf(qa("[data-wv-pp-sec='ids'] .wv-pp-idfig"), 1, "the figures");
            assert.isTrue(seen(card()) && seen(fig("openalex")));
            assert.isFalse(seen(card().querySelector(".wv-pp-srcf-none")), "not \"Nothing from OpenAlex\" over its figures");
        }
        finally { wv._wvPeopleSrcfSet(win, "p-idf-src", null); }
        await until(() => card() && row("orcid"), "every source again");
    });
    it("no figure at all: no headings, no size container, the card as before", async function () {
        await open("p-idf-none");
        assert.lengthOf(qa(".wv-pp-idfig, .wv-pp-figcols"), 0);
        assert.strictEqual(win.getComputedStyle(card()).containerType, "normal");
        assert.lengthOf(win.getComputedStyle(card().querySelector(".wv-pp-facts")).gridTemplateColumns.split(" "), 2);
    });
    it("in the edit mode: under the identifiers, with their names", async function () {
        await open("p-idf-all");
        await wv._wvPeoplePageEdit(win, true);
        try {
            await until(() => q(".wv-pp-main[data-wv-pp-mode='edit']") && card() && fig("openalex"), "the figures in the edit mode");
            assert.isFalse(cols().some(seen), "no headings");
            assert.isAbove(R(cell("openalex", "h").querySelector(".wv-pp-stat-l")).width, 5);
            assert.isAtLeast(R(fig("openalex")).top, R(row("openalex")).bottom - 1);
        }
        finally { await wv._wvPeoplePageEdit(win, false, "cancel"); }
    });
});
