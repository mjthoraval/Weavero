/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The affiliations of a researcher as a history (affdates140; the master 2026-12-22 18:59, drawing B: "one list in Facts,
// newest first, in place of Institution and Country"; "a value the user kept or typed for Institution or Country must still be
// seen, editable and first in that list"). Only what a record about the person states, or the user (pplook141, MJT 2026-12-23
// 21:50: "Only show the data that you are sure of"): what OpenAlex read in papers is nowhere. Nothing more is asked than before.
// The reading and the order of the rows: test/unit/people-places.unit.ts, people-placeshown.unit.ts. Recorded shapes, invented people and places; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/places/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the affiliations as a history", function () {
    this.timeout(120000);
    let wv, win, rec, bare, old, many, post, calls = [], winSize = null;
    const undo = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097", OA = "A5000000001", OA2 = "A5000000002", OA3 = "A5000000003", ORCID4 = "0000-0000-0000-0001", ORCID5 = "0000-0000-0000-0036";
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = (r) => q(".wv-pp-main[data-wv-pp-record='" + (r || rec).id + "']");
    const field = (fact, r) => (main(r) ? main(r).querySelector("[data-wv-pp-sec='facts'] [data-wv-pp-fact='" + fact + "']") : null);
    const rows = (box) => Array.from((box || field("place")).querySelectorAll("[data-wv-pp-place]"));
    const said = (e) => Array.from(e.querySelectorAll(":scope > .wv-pp-plname, :scope > .wv-pp-plyears")).map((c) => plain(c.textContent)).join(" | ");
    const shown = (box) => rows(box).filter((e) => !e.hidden).map(said);
    // The years at the row's end, right under the name where they have no room beside it, and no range cut in two.
    const tidy = (box) => {
        for (const e of rows(box)) {
            const y = e.querySelector(":scope > .wv-pp-plyears"), what = said(e);
            if (e.hidden || !y) continue;
            const r = e.getBoundingClientRect(), a = e.querySelector(":scope > .wv-pp-plname").getBoundingClientRect(), b = y.getBoundingClientRect();
            assert.closeTo(b.right, r.right, 1, "at the end: " + what);
            if (b.top >= a.bottom - 2) assert.isAtMost(b.top - a.bottom, 2, "no gap above the years: " + what);
            for (const s of y.querySelectorAll(".wv-pp-plrun")) assert.lengthOf(Array.from(s.getClientRects()), 1, "in one piece: " + what);
        }
    };
    const more = (r) => field("place", r).querySelector("[data-wv-pp-plmore]");
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const line = (fact, value, source, status, extra) => Object.assign({ fact, value, source, status, date: "2026-12-01" }, extra || {});

    const date = (y) => (y ? { year: { value: String(y) }, month: null, day: null } : null);
    const aff = (key, name, role, from, to, country) => ({ summaries: [{ [key]: { "role-title": role, "start-date": date(from), "end-date": date(to), organization: { name, address: { city: "X", country }, "disambiguated-organization": null } } }] });
    const RECORD = { "orcid-identifier": { path: ORCID }, "activities-summary": {
        employments: { "affiliation-group": [aff("employment-summary", "Fjord University", "Lecturer", 2004, 2010, "NO"), aff("employment-summary", "Silt Institute", "Professor of Mud", 2011, null, "SE")] },
        educations: { "affiliation-group": [aff("education-summary", "Peat University", "PhD in Mud", 1999, 2003, "SE")] } } };
    const place = (id, name, country_code, years) => ({ institution: { id: "https://openalex.org/I" + id, display_name: name, ror: null, country_code }, years });
    const SEEN = [place(1, "Fjord University", "NO", [2005, 2007, 2009, 2026]), place(2, "Silt Institute", "SE", [2012, 2025]), place(3, "Gravel Laboratory of the Far North", "CA", [2015, 2016, 2018]), place(4, "Dune College", "PE", [2024]), place(5, "Reed School", "FI", [2008])];
    const author = (id) => ({ id: "https://openalex.org/" + id, display_name: "Ute Ondarra", affiliations: SEEN, last_known_institutions: [0, 1, 3].map((i) => SEEN[i].institution) });
    const by = (id, name, ...places) => ({ author: { id: "https://openalex.org/" + id, display_name: name }, institutions: places.map((i) => ({ id: "https://openalex.org/I" + i })) });
    const WORK = { id: "https://openalex.org/W40000001", doi: null, display_name: "Mud, slowly", publication_year: 2025, type: "article", authorships: [by("A5000000009", "Ivo Lind", 9), by(OA, "Ute Ondarra", 2)] };
    // A co-author's place, given to each author of the paper.
    const SHARED = { id: "https://openalex.org/W40000002", doi: "https://doi.org/10.5555/mud.2", display_name: "Mud, a review", publication_year: 2024, type: "review", authorships: [by(OA, "Ute Ondarra", 2, 4), by("A5000000009", "Ivo Lind", 4)] };
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://pub.orcid.org/")) return JSON.parse(JSON.stringify(RECORD));
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 2 }, results: [WORK, SHARED] };
        if (url.startsWith("https://api.openalex.org/awards?")) return { results: [] };
        if (url.startsWith("https://api.openalex.org/")) return author(OA);
        if (url.startsWith("https://www.idref.fr/services/")) return { sudoc: null };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as the ANR says it: an answer of another form is a failure (lib/people-answers.ts).
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const HISTORY = ["Silt Institute · Sweden | 2011–", "Fjord University · Norway | 2004–2010", "Peat University · Sweden | PhD 1999–2003"];
    const stored = (r) => r.lines.filter((l) => l.source === "openalex" && (l.fact === "institution" || l.fact === "country")).map((l) => l.value);
    // Nothing the page says of `r` has a place only papers name.
    const silent = (r) => { for (const n of ["Gravel", "Dune", "Reed", "Peru", "Canada", "in papers", "Named in"]) assert.notInclude(plain(main(r).querySelector("[data-wv-pp-sec='facts']")?.textContent) + plain(main(r).querySelector(".wv-pp-hsub")?.textContent), n); };

    const shot = async (state, el, root) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "places");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            el().scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = root().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };
    const edit = (on) => { const v = wv._wvPeopleViewOf(win); v.pageEdit = on; v.pageEditFor = on ? rec.id : null; wv._wvPeopleTabRender(win); };
    const word = (name) => rec.lines.filter((l) => l.fact === "place" && l.value === name).map((l) => l.status);
    const rowOf = (name) => rows().find((e) => plain(e.textContent).startsWith(name));

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRenderPlaces", "_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeoplePaneFill", "_wvPeopleSrcfSet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        stub("_wvPeopleGet", (url) => answer(String(url)));
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        bare = await wv._wvPeopleCreate("Fewcombe", "Rae");
        old = await wv._wvPeopleCreate("Tarnmoor", "Isolde");
        many = await wv._wvPeopleCreate("Brackwater", "Odo");
        post = await wv._wvPeopleCreate("Siltmere", "Wenna");
        for (const r of [rec, bare, old, many, post]) r.check = false;
        rec.lines = [line("orcid", ORCID, "me", "chosen"), line("openalex", OA, "me", "chosen"), line("institution", "Fjord University", "openalex", "suggested"), line("country", "NO", "openalex", "suggested")];
        // Looked up before this version: a cache, and no institution in the record.
        bare.lines = [line("openalex", OA2, "me", "chosen")];
        await wv._wvPeopleCacheWrite(bare.id, { v: 1, date: "2026-12-01T11:00:00.000Z", raw: { openalex: { [OA2]: author(OA2) } } });
        // Looked up before: OpenAlex's last known place, stored, was one paper's.
        old.lines = [line("openalex", OA3, "me", "chosen"), line("institution", "Dune College", "openalex", "suggested", { years: "2024" }), line("country", "PE", "openalex", "suggested")];
        await wv._wvPeopleCacheWrite(old.id, { v: 1, date: "2026-12-01T11:00:00.000Z", raw: { openalex: { [OA3]: author(OA3) } } });
        many.lines = [line("orcid", ORCID4, "me", "chosen")];
        await wv._wvPeopleCacheWrite(many.id, { v: 1, date: "2026-12-01T11:00:00.000Z", raw: { orcid: { "orcid-identifier": { path: ORCID4 }, "activities-summary": { employments: { "affiliation-group": [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => aff("employment-summary", "Hall " + i, "Reader", 2000 + i, 2001 + i, "NO")) } } } } });
        // INSPIRE has a post where ORCID has their PhD alone.
        post.lines = [line("orcid", ORCID5, "me", "chosen")];
        await wv._wvPeopleCacheWrite(post.id, { v: 1, date: "2026-12-01T11:00:00.000Z", raw: { orcid: { "orcid-identifier": { path: ORCID5 }, "activities-summary": { educations: RECORD["activities-summary"].educations } },
            inspire: { hits: { hits: [{ metadata: { control_number: 1000001, ids: [{ schema: "ORCID", value: ORCID5 }], positions: [{ institution: "Peat University", rank: "SENIOR", start_date: "2012", current: true }] } }] } } } });
        await wv._wvPeopleSave([rec, bare, old, many, post]);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, bare, old, many, post]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("an institution and a country only OpenAlex gives: no row, no line under the name, nothing in the list's columns; still in the file", async function () {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(main, "their page");
        await wvT.sleep(400);   // fixed-wait: the cache, empty, is read and changes nothing.
        for (const f of ["place", "institution", "country"]) assert.isNull(field(f), f);
        assert.isNull(main().querySelector(".wv-pp-hsub"));
        assert.deepEqual(stored(rec), ["Fjord University", "NO"]);
        for (const r of [rec, old]) for (const f of ["institution", "country"]) assert.deepEqual(wvT.lib().wvPpShown(r, f), []);
    });

    it("a look-up made before, with places the papers alone name: no list, nothing asked, nothing taken out of the file", async function () {
        calls = [];
        for (const r of [bare, old]) {
            const was = JSON.stringify(r.lines), when = r.modified;
            wv._wvPeopleTabOpen(win, { personID: r.id });
            await until(() => main(r), "their page");
            await wvT.sleep(400);   // fixed-wait: the cache is read.
            for (const f of ["place", "institution", "country"]) assert.isNull(field(f, r), f);
            silent(r);
            assert.strictEqual(JSON.stringify(r.lines), was);
            assert.strictEqual(r.modified, when);
        }
        assert.deepEqual(calls, []);
        await shot("page-none", () => main(old), () => main(old));
    });

    it("after a look-up: one list in place of the two fields, the newest first, ORCID's years; the papers' places nowhere; the past is no disagreement", async function () {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(main, "their page");
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        await until(() => field("place"), "the list");
        assert.deepEqual(shown(), HISTORY);
        assert.isNull(field("institution"));
        assert.isNull(field("country"));
        assert.isNull(main().querySelector("[data-wv-pp-sec='disagree']"), "no disagreement");
        silent(rec);
        assert.include(stored(rec), "Dune College", "kept in the file");
        assert.deepEqual((await wv._wvPeopleCacheRead(rec.id)).works.map((w) => w.at), [["I2"], ["I2", "I4"]], "each work keeps the places of their own line, not a co-author's");
        assert.deepEqual((await wv._wvPeopleCacheRead(rec.id)).works.map((w) => w.atAll), [undefined, ["I4"]], "and which of them every author has");
        const tip = plain(rowOf("Fjord").getAttribute("title"));
        assert.include(tip, "ORCID: Lecturer, 2004–2010");
        assert.notInclude(tip, "OpenAlex");
        await shot("page", () => field("place"), main);
    });

    it("an evidence being typed under the institution as the history is read keeps its field and its caret; the history comes with the next draw", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleCacheRead"), was = wv._wvPeopleCacheRead;
        const r = await wv._wvPeopleCreate("Siltmere", "Una");
        let open = () => {};
        try {
            r.check = false;
            r.lines = [line("orcid", ORCID4, "me", "chosen"), line("institution", "Hall 1", "me", "chosen")];
            await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-01T11:00:00.000Z", raw: { orcid: { "orcid-identifier": { path: ORCID4 }, "activities-summary": { employments: { "affiliation-group": [aff("employment-summary", "Hall 1", "Reader", 2001, 2002, "NO"), aff("employment-summary", "Hall 2", "Reader", 2002, 2003, "NO")] } } } } });
            await wv._wvPeopleSave([r]);
            const wait = new Promise((res) => { open = () => res(undefined); });
            wv._wvPeopleCacheRead = async function (id) { await wait; return was.call(this, id); };
            wv._wvPeopleTabOpen(win, { personID: r.id });
            await until(() => main(r), "their page");
            const v = wv._wvPeopleViewOf(win);
            v.pageEdit = true; v.pageEditFor = r.id;
            v.evForm = { rec: r.id, fact: "institution", value: "Hall 1", ref: undefined, link: "", quote: "", err: "" };
            wv._wvPeopleTabRender(win);
            let f = q(".wv-pp-places [data-wv-pp-evf='link']");
            assert.isOk(f, "the evidence's field, the history not read yet");
            await wvT.sleep(60);   // fixed-wait: the form's own first focus (a timer).
            // The page may have drawn itself again meanwhile (2 s after an item another file erased): the field that is there now.
            f = q(".wv-pp-places [data-wv-pp-evf='link']");
            assert.isOk(f, "the evidence's field, still there");
            f.focus();
            f.value = "https://example.org/hall";
            f.setSelectionRange(2, 4);
            f.dispatchEvent(new win.Event("input", { bubbles: true }));
            open();
            await wvT.sleep(400);   // fixed-wait: the cache is read, and what it draws.
            const g = q("[data-wv-pp-evf='link']");
            assert.strictEqual(g.value, "https://example.org/hall");
            assert.strictEqual(win.document.activeElement, g, "the keyboard");
            assert.deepEqual([g.selectionStart, g.selectionEnd], [2, 4], "the caret");
            v.evForm = null;
            wv._wvPeopleTabRender(win);
            await until(() => field("place", r), "the history");
        }
        finally {
            open();
            if (own) wv._wvPeopleCacheRead = was; else delete wv._wvPeopleCacheRead;
            const v = wv._wvPeopleViewOf(win);
            if (v) { v.evForm = null; v.pageEdit = false; v.pageEditFor = null; }
            await wv._wvPeopleRemove(r.id);
        }
    });

    it("past six places, \"+N\"", async function () {
        wv._wvPeopleTabOpen(win, { personID: many.id });
        await until(() => field("place", many), "the list");
        assert.lengthOf(shown(field("place", many)), 6);
        assert.strictEqual(more(many).textContent, "+3");
        assert.strictEqual(plain(more(many).getAttribute("title")), "3 more");
        more(many).click();
        assert.lengthOf(shown(field("place", many)), 9);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => field("place"), "back");
    });

    it("the page filtered by source: the places that source names; none, one line says it; then the whole history again", async function () {
        const by = async (inc, exc) => { const was = main(); wv._wvPeopleSrcfSet(win, rec.id, { inc, exc }); await until(() => main() && main() !== was, "drawn again"); };
        try {
            await by(["orcid"], []);
            assert.deepEqual(shown(), HISTORY);
            for (const [inc, exc] of [[["openalex"], []], [[], ["orcid"]], [["wikidata"], []]]) {
                await by(inc, exc);
                assert.isNull(field("place"), inc + " / " + exc);
            }
            assert.strictEqual(plain(main().querySelector("[data-wv-pp-sec='facts'] .wv-pp-srcf-none").textContent), "Nothing from Wikidata");
        }
        finally { await by([], []); }
        assert.deepEqual(shown(), HISTORY);
    });

    it("at the card's narrowest, nothing runs over its edge", async function () {
        const card = () => main().querySelector("[data-wv-pp-sec='facts']");
        const width = async (px) => { wvT.pageWidth(win, px); await wvT.sleep(250); };   // fixed-wait: the container queries' relayout.
        try {
            await width(480);
            const edge = card().getBoundingClientRect().right;
            for (const e of field("place").querySelectorAll("*")) if (e.getClientRects().length) assert.isAtMost(e.getBoundingClientRect().right, edge + 0.5, e.className);
            tidy();
            await shot("page-narrow", () => field("place"), main);
            await width(560);
            await shot("page-560", () => field("place"), main);
        }
        finally { await width(0); }
    });

    it("what the user typed is first, with its country; its right click edits it: the two fields come back, the history under them", async function () {
        rec.lines.push(line("institution", "Moss Academy", "me", "chosen", { years: "2025–" }), line("country", "FI", "me", "chosen"));
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && rows()[0].getAttribute("data-wv-pp-place") === "own", "drawn");
        assert.deepEqual(shown().slice(0, 2), ["Moss Academy · Finland | 2025–", HISTORY[0]]);
        await shot("page-own", () => field("place"), main);
        rows()[0].dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
        const pop = await wvT.waitFor(() => win.document.getElementById("wv-pp-row-menu"), 3000, 30);
        assert.isOk(pop, "the menu");
        const items = Array.from(pop.querySelectorAll("menuitem"));
        assert.deepEqual(items.map((m) => m.getAttribute("data-wv-pp-do")), ["reject", "edit"]);
        items[1].doCommand();
        try { pop.hidePopup(); } catch (e) {}
        await until(() => field("institution") && field("institution").querySelector("input, textarea"), "its field, to type in");
        assert.strictEqual(field("institution").querySelector("input, textarea").value, "Moss Academy (2025–)", "with its years, as every dated value");
        assert.isOk(field("place"), "the history still there");
        wv._wvPeopleViewOf(win).editing = null;
        wv._wvPeopleTabRender(win);
        await until(() => field("place") && !field("institution"), "folded again");
    });

    it("Edit: the two fields with their buttons, the history under them with Keep, Reject and Restore; the user's word is kept by the next look-up", async function () {
        edit(true);
        await until(() => field("institution") && field("country") && field("place"), "both");
        assert.isOk(field("country").compareDocumentPosition(field("place")) & 4, "under them");
        assert.isOk(field("institution").querySelector("[data-wv-pp-do='edit']"), "its value has its buttons");
        const b = (name, act) => rowOf(name).querySelector("[data-wv-pp-do='" + act + "']");
        await shot("edit", () => field("place"), main);
        b("Fjord", "reject").click();
        await until(() => word("Fjord University").join() === "rejected" && b("Fjord", "restore"), "removed, with Restore");
        edit(false);
        await until(() => field("place") && !field("institution"), "view mode");
        const names = () => shown().map((s) => s.split(" · ")[0]);
        assert.deepEqual(names(), ["Moss Academy", "Silt Institute", "Peat University"], "removed: gone");
        await wv._wvPeopleRefresh(rec.id);
        await until(() => field("place"), "drawn again");
        assert.deepEqual(names(), ["Moss Academy", "Silt Institute", "Peat University"]);
        edit(true);
        await until(() => field("place") && rowOf("Fjord"), "in the edit mode");
        b("Fjord", "restore").click();
        await until(() => !word("Fjord University").length, "restored");
        edit(false);
        await until(() => field("place") && rowOf("Fjord"), "back in the list");
    });

    it("a place the user kept from the papers stays, as their word: its years paler, and what they are in its tooltip; rejected, it is gone", async function () {
        rec.lines.push(line("place", "Gravel Laboratory of the Far North", "openalex", "chosen"));
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && rowOf("Gravel"), "drawn");
        assert.strictEqual(said(rowOf("Gravel")), "Gravel Laboratory of the Far North · Canada | 2015–2018");
        const ink = (e) => win.getComputedStyle(e.querySelector(".wv-pp-plyears")).color;
        assert.notStrictEqual(ink(rowOf("Gravel")), ink(rowOf("Silt")));
        const tip = plain(rowOf("Gravel").getAttribute("title"));
        for (const t of ["The first and last year of the papers that name this institution (2015–2018), not the dates of a post.", "OpenAlex", new Date().getFullYear() + "-"]) assert.include(tip, t);
        const years = rowOf("Gravel").querySelector("[data-wv-pp-papers]");
        assert.deepEqual([years.tabIndex, years.getAttribute("role")], [0, "note"], "the keyboard reaches the tooltip");
        assert.include(plain(years.getAttribute("title")), "OpenAlex");
        await shot("page-kept", () => field("place"), main);
        await wv._wvPeoplePlaceAct(rec.id, { name: "Gravel Laboratory of the Far North", ror: "", source: "openalex" }, "restore");
        await until(() => field("place") && !rowOf("Gravel"), "gone");
    });

    // The institution and the country as before the user typed theirs: a look-up made the sources' others "alternative".
    const bySourcesAlone = () => {
        const job = (l) => ["institution", "country"].includes(l.fact);
        rec.lines = rec.lines.filter((l) => l.source !== "me" || !job(l));
        for (const l of rec.lines) if (job(l) && l.status === "alternative") l.status = l.source === "orcid" ? "confirmed" : "suggested";
    };

    // facts141 (the review of 2026-12-24): the list alone obeyed.
    it("a place removed is nowhere: not under the name, nor its country; the next one is; restored, it is back", async function () {
        const was = JSON.parse(JSON.stringify(rec.lines)), under = () => plain((main().querySelector(".wv-pp-hsub") || { textContent: "" }).textContent), P = { ror: "", source: "orcid", phd: false };
        const first = (f) => (wvT.lib().wvPpShown(rec, f)[0] || { value: "" }).value;
        bySourcesAlone();
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && under().includes("Silt Institute"), "under the name");
        await shot("facts-place-there", () => main().querySelector(".wv-pp-hsub"), main);
        await wv._wvPeoplePlaceAct(rec.id, { name: "Silt Institute", ...P }, "reject");
        await until(() => field("place") && !rowOf("Silt"), "out of the list");
        assert.strictEqual(under(), "", "nor the title they had there");
        assert.deepEqual(wvT.lib().wvPpShown(rec, "position"), []);
        assert.notStrictEqual(first("institution"), "Silt Institute");
        assert.notStrictEqual(first("country"), "SE");
        await shot("facts-place-removed", () => main().querySelector(".wv-pp-hsub") || field("place"), main);
        await wv._wvPeoplePlaceAct(rec.id, { name: "Silt Institute", ...P }, "restore");
        await until(() => field("place") && rowOf("Silt") && under().includes("Silt Institute"), "back");
        rec.lines = was;
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && rows()[0].getAttribute("data-wv-pp-place") === "own", "as before");
    });

    it("the years of an institution: Keep leaves ORCID's, never the papers'; the user's own win, and are not said to be of papers", async function () {
        const was = JSON.parse(JSON.stringify(rec.lines)), lib = wvT.lib(), PAPERS = "2012–2025";
        bySourcesAlone();
        // A look-up may add OpenAlex's lines before ORCID's.
        const silt = rec.lines.filter((l) => l.fact === "institution" && l.value === "Silt Institute");
        rec.lines = [line("institution", "Silt Institute", "openalex", "suggested", { years: PAPERS }), ...rec.lines.filter((l) => !(silt.includes(l) && l.source === "openalex"))];
        lib.wvPpAct(rec, "institution", "Silt Institute", "keep");
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && rows()[0].getAttribute("data-wv-pp-place") === "own", "kept");
        assert.strictEqual(said(rows()[0]), HISTORY[0]);
        lib.wvPpEdit(rec, "institution", "Silt Institute", "2026-12-24", { years: "2013–", replace: "Silt Institute" });
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && said(rows()[0]).endsWith("2013–"), "typed: " + said(rows()[0]));
        assert.isNull(rows()[0].querySelector("[data-wv-pp-papers]"));
        await shot("facts-years-typed", () => field("place"), main);
        rec.lines = was;
        await wv._wvPeopleSave([rec]);
        await until(() => field("place") && rowOf("Moss"), "as before");
    });

    it("a post INSPIRE gives where ORCID has the PhD alone: a line of its own, before the PhD's; one removed, the other stays", async function () {
        wv._wvPeopleTabOpen(win, { personID: post.id });
        await until(() => field("place", post), "the list");
        const its = () => shown(field("place", post)), BOTH = ["Peat University · Sweden | 2012–", "Peat University · Sweden | PhD 1999–2003"];
        assert.deepEqual(its(), BOTH);
        await shot("facts-post-and-phd", () => field("place", post), () => main(post));
        await wv._wvPeoplePlaceAct(post.id, { name: "Peat University", ror: "", source: "inspire", phd: false }, "reject");
        await until(() => field("place", post) && its().length === 1, "removed");
        assert.deepEqual(its(), [BOTH[1]]);
        await wv._wvPeoplePlaceAct(post.id, { name: "Peat University", ror: "", source: "inspire", phd: false }, "restore");
        await until(() => field("place", post) && its().length === 2, "back");
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => field("place"), "back on their page");
    });

    it("the right pane has the same list", async function () {
        q("[data-wv-pp-act='back']").click();
        await until(() => q(".wv-pp-table"), "the list of researchers");
        wv._wvPeopleViewOf(win).paneSel = rec.id;
        wv._wvPeoplePaneFill(win);
        const pane = () => q(".wv-pp-pane"), box = () => (pane() ? pane().querySelector("[data-wv-pp-fact='place']") : null);
        await until(box, "the list");
        assert.deepEqual(shown(box()).slice(0, 2), ["Moss Academy · Finland | 2025–", HISTORY[0]]);
        assert.isNull(pane().querySelector("[data-wv-pp-fact='institution']"));
        const edge = pane().getBoundingClientRect().right;
        for (const e of box().querySelectorAll("*")) if (e.getClientRects().length) assert.isAtMost(e.getBoundingClientRect().right, edge + 0.5, e.className);
        tidy(box());
        await shot("pane", box, pane);
    });
});
