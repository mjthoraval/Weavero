/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The grants of a researcher, from a look-up to the Grants tab of their page (srcmore140; the master 2026-12-22 18:30: "in groups: it
// shows how sure each grant is"; a tab since grantstab141): the user's, those listed on ORCID, those OpenAlex gives them, those the
// papers name -- the last never worded as theirs. The rows and groups: test/unit/people-grants.unit.ts, people-gtable.unit.ts; the
// tab itself: people-gtable.spec.js. Recorded shapes, invented people and grants; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/grants/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the grants looked up", function () {
    this.timeout(120000);
    let wv, win, rec, calls = [], held = true, awards = "found", winSize = null;
    const launched = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", FOLDED = "weavero.people.cards.folded";
    const ORCID = "0000-0002-1825-0097", OA = "A5000000001";
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const card = () => (main() ? main().querySelector(".wv-pp-bpane > .wv-pp-grantpane") : null);
    // The table's lines: a group with its number, or a grant.
    const lines = () => { const p = wv._wvPpGtProbe(win); return p ? p.lines : []; };
    const groups = () => (lines().length && !card().querySelector(".wv-pp-gtable").hidden ? lines().filter((l) => l.startsWith("[")) : []);
    const rows = (key) => (card() ? Array.from(card().querySelectorAll(".row[data-wv-pp-grant='" + key + "']")) : []);
    const cell = (e, col) => plain((e.querySelector("[data-wv-pp-col='" + col + "']") || {}).textContent);
    // A grant without a title goes by its number.
    const nameOf = (e) => { const t = cell(e, "title"); return t === "No title" ? cell(e, "no") : t; };
    const dbl = (e) => e.querySelector(".cell.title .cell-text").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, view: win, detail: 2 }));
    const titles = (key) => rows(key).map(nameOf);
    const tip = (e) => { const c = e.querySelector(".cell.title"); c.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, view: win })); return plain(c.getAttribute("title")); };
    const shown = (key) => rows(key).map((e) => ["title", "by", "no", "years", "conn"].map((k) => cell(e, k)).join(" | "));
    const asks = () => calls.filter((u) => u.startsWith("https://api.openalex.org/awards?filter=investigators"));
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, typeof what === "function" ? what() : what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };

    const funding = (title, by, no, from, to, url) => ({ "funding-summary": [{ title: { title: { value: title } }, type: "grant", organization: { name: by }, "start-date": { year: { value: String(from) } }, "end-date": { year: { value: String(to) } },
        "external-ids": { "external-id": [{ "external-id-type": "grant_number", "external-id-value": no, "external-id-relationship": "self" }] }, url: { value: url } }] });
    const FUNDINGS = { "activities-summary": { fundings: { group: [funding("Drops that never land", "Invented Research Council", "IRC-0042", 2019, 2023, "https://grants.example.org/0042")] } } };
    const award = (id, name, no, by, from, to, type) => ({ id: "https://openalex.org/G" + id, display_name: name, funder: { display_name: by }, funder_award_id: no, start_year: from, end_year: to, landing_page_url: null, funding_type: type || "grant" });
    const HELD = [award(1, "Splashing on imaginary surfaces", "FF 77", "Foundation for Fluids", 2015, 2018), award(2, "Drops that never land", "irc 0042", "Invented Research Council", 2019, 2023), award(3, "Medal of Rain", "", "Rain Society", 2020, 2020, "prize")];
    // Seven grants the papers name, one of them the one listed on ORCID.
    const NAMED = [[11, "A very long title of a grant about the impact of drops of an invented liquid on a heated and textured surface under reduced pressure", "XX-2020-11"], [12, "Rain on roofs", "XX-12"], [13, "", "XX-13"], [14, "Bubbles in tea", "XX-14"], [15, "Wet sand", "XX-15"], [16, "Fog nets", "XX-16"], [17, "Drops that never land", "IRC 0042"]];
    const named = ([id, name, no]) => ({ id: "https://openalex.org/G" + id, display_name: name || null, funder_award_id: no, funder_id: "https://openalex.org/F1", funder_display_name: id === 17 ? "Invented Research Council" : "National Fund of Nowhere" });
    const work = (n, list) => ({ id: "https://openalex.org/W" + n, doi: "https://doi.org/10.5555/gr." + n, display_name: "WV-TEST grants work " + n, publication_year: 2010 + n, type: "article", authorships: [{ author: { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra" } }],
        primary_location: null, biblio: {}, cited_by_count: 0, abstract_inverted_index: null, awards: list.map(named) });
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://pub.orcid.org/")) return held ? JSON.parse(JSON.stringify(FUNDINGS)) : { person: {}, "activities-summary": {} };
        // By their iD: the grants it leads, none here.
        if (url.startsWith("https://api.openalex.org/awards?filter=lead_investigator.orcid:")) return { results: [] };
        if (url.startsWith("https://api.openalex.org/awards?")) {
            if (awards === "down") throw Object.assign(new Error("HTTP 500"), { status: 500 });
            return { results: held ? HELD : [] };
        }
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 2 }, results: [work(1, NAMED), work(2, [NAMED[1]])] };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as the ANR says it: an answer of another form is a failure (lib/people-answers.ts).
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "grants");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            el().scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = main().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };
    /** The page's Grants tab shown, its last group (the papers' ones) opened. */
    const toTab = async () => {
        wv._wvPeoplePtabSet(win, "grants");
        await until(() => card() && card().hasAttribute("data-wv-pp-gtdrawn"), "the Grants tab");
        wv._wvPpGtView(win, rec.id).open.papers = true;
        wv._wvPpGtAgain(win);
    };
    const show = async () => { wv._wvPeopleTabOpen(win, { personID: rec.id }); await until(main, "their page"); await toTab(); };
    const fresh = () => { calls = []; launched.length = 0; held = true; awards = "found"; rec.lines = [{ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" }, { fact: "openalex", value: OA, source: "me", status: "chosen", date: "2026-12-01" }]; };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRenderGrants", "_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeoplePtabSet", "_wvPpGtProbe", "_wvPeopleSrcfSet", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        Zotero.Prefs.clear(FOLDED);
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_launchURL", (url) => { launched.push(url); });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
        fresh();
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); Zotero.Prefs.clear(FOLDED); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("nothing known: the tab says so; building the list never asks for the grants they hold", async function () {
        await show();
        assert.isEmpty(groups());
        assert.isFalse(card().querySelector(".wv-pp-gtnone").hidden, "said");
        await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        assert.isAbove(calls.length, 0, "the others are asked");
        assert.deepEqual(asks(), []);
    });

    it("only the papers' grants: one group, the most named first, never worded as theirs, and none in the tab's number", async function () {
        fresh(); held = false;
        await wv._wvPeopleRefresh(rec.id);
        await until(() => groups()[0] === "[papers 7]" && rows("papers").length === 7, () => lines().join(" / "));
        assert.deepEqual(groups(), ["[papers 7]"]);
        assert.strictEqual(shown("papers")[0], "Rain on roofs | National Fund of Nowhere | XX-12 |  | in 2 papers");
        assert.include(shown("papers"), "No title | National Fund of Nowhere | XX-13 |  | in 1 paper");
        assert.isNull(q("[data-wv-pp-ptabof='grants'] .wv-pp-ptabn"), "not counted");
        const was = main();
        wv._wvPeopleTabRender(win);
        await until(() => main() && main() !== was && rows("papers").length === 7, "drawn again, still open");
    });

    it("a look-up asks once for the grants they hold; three groups; one said by two sources stands once, a prize nowhere", async function () {
        fresh();
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.lengthOf(asks(), 1);
        assert.include(asks()[0], "investigators.author.id:" + OA);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "grant").map((l) => [l.value, l.source, l.status]), [["Drops that never land", "orcid", "confirmed"], ["Splashing on imaginary surfaces", "openalex", "suggested"]]);
        await until(() => groups().length === 3 && rows("papers").length, () => lines().join(" / "));
        assert.deepEqual(groups(), ["[sure 1]", "[probable 1]", "[papers 6]"]);
        assert.deepEqual(shown("sure"), ["Drops that never land | Invented Research Council | IRC-0042 | 2019–2023 | listed by them"]);
        // OpenAlex's list holds every investigator's grants: one that does not name them as its lead is to be checked.
        assert.deepEqual(shown("probable"), ["Splashing on imaginary surfaces | Foundation for Fluids | FF 77 | 2015–2018 | one of its investigators"]);
        assert.isFalse(titles("papers").some((e) => /never land/.test(e)), "the one listed above is not said again");
    });

    it("OpenAlex names them as the grant's lead: it is theirs", async function () {
        const was = rec.lines.slice();
        HELD[0].lead_investigator = { id: "https://openalex.org/" + OA, family_name: "Ondarra", given_name: "Ute", orcid: null };
        try {
            fresh();
            await wv._wvPeopleRefresh(rec.id);
            await until(() => titles("sure").length === 2, () => lines().join(" / "));
            assert.strictEqual(cell(rows("sure")[titles("sure").indexOf("Splashing on imaginary surfaces")], "conn"), "leads it");
        }
        finally { delete HELD[0].lead_investigator; rec.lines = was; }
        await wv._wvPeopleRefresh(rec.id);
        await until(() => titles("probable").length === 1, () => lines().join(" / "));
    });

    it("a double-click opens the grant's page; the tooltip has the whole text and the source", async function () {
        launched.length = 0;
        for (const key of ["sure", "probable", "papers"]) dbl(rows(key)[0]);
        assert.deepEqual(launched, ["https://grants.example.org/0042", "https://openalex.org/G1", "https://openalex.org/G12"]);
        for (const x of ["Foundation for Fluids", "FF 77", "OpenAlex"]) assert.include(tip(rows("probable")[0]), x);
    });

    it("the page filtered by source: each source's grants alone, the papers' ones with OpenAlex's; what a source leaves empty says it", async function () {
        const by = async (inc, exc) => { const was = main(); wv._wvPeopleSrcfSet(win, rec.id, { inc, exc }); await until(() => main() && main() !== was && card().hasAttribute("data-wv-pp-gtdrawn"), "drawn again"); };
        const none = () => { const e = card().querySelector(".wv-pp-gtnone"); return e && !e.hidden ? plain(e.textContent) : ""; };
        const is = async (g, n, what) => { await until(() => JSON.stringify([groups(), none()]) === JSON.stringify([g, n]), () => (what || "") + " " + JSON.stringify([groups(), none()])); };
        try {
            await by(["orcid"], []);
            await is(["[sure 1]"], "");
            await by(["openalex"], []);
            await is(["[probable 1]", "[papers 7]"], "", "the one ORCID lists is named in a paper too");
            await by([], ["openalex"]);
            await is(["[sure 1]"], "");
            await by(["wikidata"], []);
            await is([], "Nothing from Wikidata");
        }
        finally { await by([], []); }
        await is(["[sure 1]", "[probable 1]", "[papers 6]"], "");
    });

    it("the edit mode, which has no lower part: a card with the grants held, not the papers'; kept, it is among theirs; rejected, gone and not taken again", async function () {
        const v = wv._wvPeopleViewOf(win), sec = () => main().querySelector(".wv-pp-sec[data-wv-pp-sec='grants']");
        v.pageEdit = true; v.pageEditFor = rec.id;
        wv._wvPeopleTabRender(win);
        await until(() => sec() && sec().querySelector("[data-wv-pp-fact='grant'] .wv-pp-val"), "the fact's rows");
        assert.deepEqual(Array.from(sec().querySelectorAll("[data-wv-pp-fact='grant'] .wv-pp-val")).map((e) => e.getAttribute("data-value")).sort(), ["Drops that never land", "Splashing on imaginary surfaces"]);
        assert.notInclude(sec().textContent, "Rain on roofs");
        await shot("edit", sec);
        v.pageEdit = false;
        const l = rec.lines.find((x) => x.value === "Splashing on imaginary surfaces");
        l.status = "chosen";
        wv._wvPeopleTabRender(win);
        await until(() => titles("sure").length === 2, () => "kept: " + lines().join(" / "));
        assert.isNull(sec(), "the page has no card of them");
        l.status = "rejected";
        await wv._wvPeopleRefresh(rec.id);
        await until(() => titles("sure").length === 1 && !lines().some((x) => /Splashing/.test(x)), () => "gone: " + lines().join(" / "));
        assert.deepEqual(rec.lines.filter((x) => x.value === l.value).map((x) => x.status), ["rejected"]);
    });

    // joinrev141 (2026-12-23): the Publications of a rejected profile went, the grants they name stayed on the page.
    it("their OpenAlex profile rejected: the grants its papers name go with its publications; restored, they are back", async function () {
        const left = () => rec.lines.filter((x) => x.fact === "openalex" && x.status !== "rejected").length;
        assert.isAbove(rows("papers").length, 0, "before");
        // The page's own Reject: every line of the profile, whichever source gave it.
        await wv._wvPeopleFactAct(win, rec.id, "openalex", OA, "reject");
        assert.strictEqual(left(), 0, "fixture: no line of the profile left");
        wv._wvPeopleTabRender(win);
        await until(() => card() && rows("sure").length && !rows("papers").length, "gone");
        assert.deepEqual(groups(), ["[sure 1]"], "ORCID's stay");
        const asked = calls.length;
        await wv._wvPeopleFactAct(win, rec.id, "openalex", OA, "restore");
        assert.isAbove(left(), 0, "fixture: restored");
        wv._wvPeopleTabRender(win);
        await until(() => card() && rows("papers").length, "back");
        assert.strictEqual(calls.length, asked, "with no request");
    });

    it("the grants not answered: said under OpenAlex's name, what was known stays", async function () {
        fresh();
        await wv._wvPeopleRefresh(rec.id);
        awards = "down";
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors.map((e) => e.source), ["OpenAlex"]);
        assert.isOk(rec.lines.find((l) => l.fact === "grant" && l.source === "openalex"), "kept");
    });
});
