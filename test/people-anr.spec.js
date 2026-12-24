/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The ANR (the French National Research Agency) as a source of grants (anr141; MJT 2026-12-23 06:40, "Yes, in 1.4.0": "asked only
// when you look a researcher up, and what it finds would be a suggestion to keep or reject"): by the ORCID iD, then, apart and
// weaker, by the name, and that one only with a second sign. A grant that ORCID, OpenAlex, a paper and the ANR give is one row.
// The reading of its tables: test/unit/people-anr.unit.ts. Its columns as read on 2026-12-23; people, projects and numbers are
// invented; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/anr/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the ANR's grants", function () {
    this.timeout(120000);
    let wv, win, rec, calls = [], mode = "found";
    const launched = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", TICK = "weavero.sources.anr", ORCID = "0000-0002-1825-0097", OA = "A5000000001", HOST = "tabular-api.data.gouv.fr";
    const P = "Projet.Partenaire.", R = P + "Responsable_scientifique.", CODE = "Projet.Code_Decision", BY = "Agence Nationale de la Recherche";
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const card = () => (main() ? main().querySelector(".wv-pp-bpane > .wv-pp-grantpane") : null);
    // The table's lines: a group with its number, or a grant.
    const drawn = () => { const p = wv._wvPpGtProbe(win); return p ? p.lines : []; };
    const rows = (key) => (card() ? Array.from(card().querySelectorAll(".row[data-wv-pp-grant='" + key + "']")) : []);
    const cell = (e, col) => plain((e.querySelector("[data-wv-pp-col='" + col + "']") || {}).textContent);
    // A grant without a title goes by its number.
    const nameOf = (e) => { const t = cell(e, "title"); return t === "No title" ? cell(e, "no") : t; };
    const dbl = (e) => e.querySelector(".cell.title .cell-text").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, view: win, detail: 2 }));
    const titles = (key) => rows(key).map(nameOf);
    const tip = (e) => { const c = e.querySelector(".cell.title"); c.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, view: win })); return plain(c.getAttribute("title")); };
    const anr = () => calls.filter((u) => u.includes("data.gouv.fr"));
    const lines = () => rec.lines.filter((l) => l.source === "anr").map((l) => l.grant.no + " " + l.status + (l.grant.sign ? " " + l.grant.sign : "")).sort();
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, typeof what === "function" ? what() : what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };

    const lead = (code, last, first, orcid, org) => ({ [CODE]: code, "Projet.Acronyme": "WVT", [P + "Est_coordinateur"]: false, [P + "Nom_organisme"]: org, [P + "Code_RNSR"]: null, [R + "Nom"]: last, [R + "Prenom"]: first, [R + "ORCID"]: orcid });
    const LEADS = [lead("ANR-19-CE99-0001", "ONDARRA", "Ute", ORCID, "Laboratoire des Gouttes"), lead("ANR-21-CE99-0002", "ONDARRA", "Ute", ORCID, "Laboratoire des Gouttes"),
        lead("ANR-20-CE99-0007", "ONDARRA", "Ute", "0000-0000-0007-1010", "Université de Wold"),
        lead("ANR-07-JCJC-0046", "ONDARRA", "UTE", null, "Université de Wold - UMR 0"), lead("ANR-08-BLAN-0099", "ONDARRA", "UTE", null, "Institut des Nuages"), lead("ANR-06-BLAN-0011", "ONDARRA", "Ulrich", null, "Université de Wold")];
    const TITLES = { "ANR-19-CE99-0001": ["Gouttes", "Drops that never land", "2020-01-01"], "ANR-21-CE99-0002": ["La pluie sur les toits", "Rain on imaginary roofs", "2022-03-01"], "ANR-07-JCJC-0046": ["Bulles de thé", null, "2007"] };
    // The tables as the site answers: every filter of the request, contains without regard to case.
    const table = (url) => {
        const u = new win.URL(url), f = [...u.searchParams].filter(([k]) => /__(exact|contains|in)$/.test(k));
        assert.isNotEmpty(f, "a request names whom it is about: " + url);
        const all = [...LEADS, ...Object.entries(TITLES).map(([c, t]) => ({ [CODE]: c, "Projet.Titre.Francais": t[0], "Projet.Titre.Anglais": t[1], "Projet.T0 scientifique": t[2] }))];
        const old = /0d691519|74a59cc0/.test(url), leads = /4b576f41|0d691519/.test(url);
        const data = all.filter((r) => (P + "Est_coordinateur" in r) === leads && /^ANR-0/.test(r[CODE]) === old).filter((r) => f.every(([k, v]) => {
            const [col, op] = k.split(/__(?=[a-z]+$)/), x = String(r[col] || "");
            return op === "exact" ? x === v : op === "in" ? v.split(",").includes(x) : x.toLowerCase().includes(v.toLowerCase());
        }));
        return { data, links: {}, meta: { page: 1, page_size: 200, total: data.length } };
    };
    const FUNDINGS = { "activities-summary": { fundings: { group: [{ "funding-summary": [{ title: { title: { value: "Drops that never land (listed)" } }, type: "grant", organization: { name: BY }, "start-date": { year: { value: "2020" } },
        "external-ids": { "external-id": [{ "external-id-type": "grant_number", "external-id-value": "19-CE99-0001", "external-id-relationship": "self" }] } }] }] } } };
    const WORK = { id: "https://openalex.org/W1", doi: "https://doi.org/10.5555/anr.1", display_name: "WV-TEST anr work", publication_year: 2021, type: "article", authorships: [{ author: { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra" } }],
        primary_location: null, biblio: {}, cited_by_count: 0, abstract_inverted_index: null, awards: [{ id: "https://openalex.org/G1", display_name: null, funder_award_id: "ANR-19-CE99-0001-02", funder_id: "https://openalex.org/F1", funder_display_name: BY }] };
    const http = (n) => Object.assign(new Error("HTTP " + n), { status: n });
    const answer = async (url) => {
        calls.push(url);
        if (url.includes("data.gouv.fr")) {
            if (mode === "down") throw http(500);
            if (mode === "busy") throw Object.assign(http(429), { xmlhttp: { status: 429, getResponseHeader: () => null } });
            return table(url);
        }
        if (url.startsWith("https://pub.orcid.org/")) return JSON.parse(JSON.stringify(FUNDINGS));
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 1 }, results: [WORK] };
        if (/^https:\/\/api\.openalex\.org\/(awards|works)/.test(url)) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID,
            // "Institut des Nuages": one paper's, a co-author's place; the ANR has a grant there under the same name.
            last_known_institutions: [{ id: "https://openalex.org/I2", display_name: "Institut des Nuages", country_code: "FR" }],
            affiliations: [["I1", "Clay University", [2015, 2018, 2021]], ["I2", "Institut des Nuages", [2021]]].map(([id, display_name, years]) => ({ institution: { id: "https://openalex.org/" + id, display_name, country_code: "FR" }, years })) };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        return {};
    };
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "anr");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            el().scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = q(".wv-pp-main").getBoundingClientRect();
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

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeoplePtabSet", "_wvPpGtProbe", "_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleSourcesOpen", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_launchURL", (url) => { launched.push(url); });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
        rec.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" }, { fact: "openalex", value: OA, source: "me", status: "chosen", date: "2026-12-01" },
            { fact: "institution", value: "Université de Wold", source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); Zotero.Prefs.clear(TICK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    beforeEach(function () { calls = []; mode = "found"; launched.length = 0; Zotero.Prefs.clear(TICK); });

    it("building the list never asks it, nor does its page opened", async function () {
        await show();
        const r = await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        assert.isAbove(calls.length, 0, "the others are asked");
        assert.deepEqual([anr(), "anr" in r.asked], [[], false]);
    });

    it("it does not answer: said under its name, and nothing of it is taken", async function () {
        mode = "down";
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors.map((e) => e.source), ["ANR"]);
        assert.lengthOf(anr(), 1, "not asked again by another way");
        assert.deepEqual([lines(), "anr" in r.asked], [[], false]);
    });

    it("a look-up: by the ORCID iD, then the name, to its own site alone; what it finds is suggested, a name alone never, nor a name at a place that one paper gives them", async function () {
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.isTrue(r.asked.anr.found);
        const us = anr().map((u) => new win.URL(u));
        assert.isAtMost(us.length, 8);
        for (const u of us) assert.deepEqual([u.protocol, u.host], ["https:", HOST]);
        assert.strictEqual(us[0].searchParams.get(R + "ORCID__exact"), ORCID, "the iD first");
        assert.deepEqual(lines(), ["ANR-07-JCJC-0046 suggested place", "ANR-19-CE99-0001 suggested", "ANR-21-CE99-0002 suggested"]);
    });

    it("the grant that ORCID lists, a paper names and the ANR has is one row with all three; the others stand apart by how sure they are", async function () {
        await until(() => rows("sure").length === 2 && rows("probable").length, () => drawn().join(" / "));
        assert.deepEqual([titles("sure"), titles("probable"), titles("papers")], [["Rain on imaginary roofs", "Drops that never land (listed)"], ["Bulles de thé"], []]);
        assert.deepEqual(rows("sure").map((e) => cell(e, "conn")), ["leads a part of it", "leads a part of it"]);
        const all = tip(rows("sure")[1]);
        for (const w of ["ORCID", "ANR", "1 paper of theirs"]) assert.include(all, w);
        assert.include(cell(rows("probable")[0], "conn"), "at an institution of theirs");
        assert.include(tip(rows("probable")[0]), "somebody else of the same name");
        for (const no of ["0099", "0011", "0007"]) assert.notInclude(JSON.stringify(rec), no);
        // The same institution known from their papers alone: the page shows it nowhere, and no row says it is theirs.
        const inst = rec.lines.find((l) => l.fact === "institution" && l.source === "me"), was = { ...inst };
        try {
            Object.assign(inst, { source: "openalex", status: "suggested" });
            wv._wvPeopleTabRender(win);
            await until(() => rows("probable").length && cell(rows("probable")[0], "conn").includes("at an institution that their papers name"), () => rows("probable").map((e) => cell(e, "conn")).join(" / "));
            assert.include(tip(rows("probable")[0]), "at an institution that their papers name");
            assert.notInclude(tip(rows("probable")[0]), "institution of theirs");
        }
        finally { Object.assign(inst, was); wv._wvPeopleTabRender(win); }
        await until(() => rows("probable").length && cell(rows("probable")[0], "conn").includes("at an institution of theirs"), "theirs again");
        dbl(rows("sure")[0]);
        assert.deepEqual(launched, ["https://anr.fr/Project-ANR-21-CE99-0002"]);
        await shot("tab", card);
    });

    it("turned off in Settings: the tooltips of the ANR's grants say so, at once; on again, no more", async function () {
        const marks = () => [...rows("sure"), ...rows("probable")].map((e) => /ANR[^\n]*\boff\b/.test(tip(e)));
        assert.deepEqual(marks(), [false, false, false], "on");
        try {
            Zotero.Prefs.set(TICK, false);
            await until(() => marks().every(Boolean), () => rows("sure").map(tip).join(" // "));
        }
        finally { Zotero.Prefs.clear(TICK); }
        await until(() => !marks().some(Boolean), "on again");
    });

    it("looked up again: the same lines; one rejected stays so, one kept is among theirs", async function () {
        const by = (no) => rec.lines.find((l) => l.source === "anr" && l.grant.no === no);
        by("ANR-07-JCJC-0046").status = "rejected";
        by("ANR-21-CE99-0002").status = "chosen";
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(lines(), ["ANR-07-JCJC-0046 rejected place", "ANR-19-CE99-0001 suggested", "ANR-21-CE99-0002 chosen"]);
        await until(() => rows("sure").length === 2 && !rows("probable").length, () => drawn().join(" / "));
        assert.strictEqual(cell(rows("sure")[titles("sure").indexOf("Rain on imaginary roofs")], "conn"), "leads a part of it");
    });

    it("off in Settings: not asked, and what it gave stays", async function () {
        const was = lines();
        Zotero.Prefs.set(TICK, false);
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual([anr(), r.errors, lines()], [[], [], was]);
        assert.isAbove(calls.length, 0);
    });

    it("it refuses (429): said, and left alone for a while", async function () {
        mode = "busy";
        try {
            const r = await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(r.errors.map((e) => e.source), ["ANR"]);
            mode = "found"; calls = [];
            await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(anr(), []);
        }
        finally { delete wv._wvHostHold[HOST]; }
    });

    it("the Data Sources page: what is sent and where, the name and the iD apart, its licence with a link", async function () {
        await show();
        q(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const ds = () => q("[data-wv-pp-ds-card='anr']");
        await until(ds, "its card");
        const field = (k) => ds().querySelector("[data-wv-pp-ds-field='" + k + "']");
        for (const k of ["takes", "when", "sent", "trust", "limits"]) assert.isAbove(field(k).textContent.length, 10, k);
        assert.include(field("sent").textContent, "data.gouv.fr");
        assert.include(field("limits").textContent, "their name alone is shown apart");
        assert.lengthOf(ds().querySelectorAll("[data-wv-pp-ds-field='licence']"), 1, "one licence line");
        assert.include(field("licence").textContent, "Agence Nationale de la Recherche, ODbL");
        field("licence").querySelector("[role='link']").click();
        assert.deepEqual(launched, ["https://opendatacommons.org/licenses/odbl/1-0/"]);
        await shot("sources", ds);
        wv._wvPeopleSourcesClose(win);
    });
});
