/* global describe, it, before, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils */

// Look Up What Is Missing, on a researcher's Data Sources page (srcauto140; MJT 2026-12-22 13:04, pointing at "Nothing yet
// from: theses.fr, IdRef, Semantic Scholar, Google Scholar": "Are there tools that could get data automatically from
// them"). One click asks every source that can answer for the gaps shown and says what each gave:
//   - opening the page asks nothing; the sources that gave nothing are "asked" (with the day) or "not asked yet";
//   - Semantic Scholar: one batch request with their DOIs, the record that shares the most works (not a small one split
//     off, not a co-author), the abstracts OpenAlex does not have -- in the cache, with their source's name; a busy
//     answer (429) is waited for and asked again a few times, then said, and offered again; without a key it is asked last
//     and once more only, and the link to add one is there;
//   - a Google Scholar profile that Wikidata gives is compared with their publications, its page read once, and asked about when
//     that is not sure (people-scholar-check.spec.js); ORCID's stands by itself (ids140);
//   - no tie to France: no IdRef gap.
// The answers are recorded shapes with made-up people and papers; no request leaves this file. The choices themselves:
// test/unit/people-complete.unit.ts and people-srcstat.unit.ts.

describe("Weavero — Researchers: Look Up What Is Missing", function () {
    this.timeout(90000);
    let wv, win, doc, Ada, asked = [], answers = {};
    const GS = "AbCdEfGhIjKl", ORCID = "0000-0002-1825-0097", OA = "A5000000001";
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const throttled = (after = "0") => Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { getResponseHeader: (n) => (n === "Retry-After" ? after : null) } });
    const ds = () => q(".wv-pp-main[data-wv-pp-ds='" + Ada.id + "']");
    const button = () => ds() && ds().querySelector("[data-wv-pp-act='complete']");
    /** For a message: what the page and the lookup are at. */
    const state = () => { const b = button(), a = wv._wvPpDsAuto && wv._wvPpDsAuto.get(Ada.id); return JSON.stringify({ button: b ? b.getAttribute("aria-busy") : "none", focus: !!b && doc.activeElement === b, lookup: a ? [a.busy, a.source, a.gave.length] : null, refresh: !!(wv._wvPeopleBusy && wv._wvPeopleBusy.has(Ada.id)), ready: !!(ds() && ds().querySelector("[data-wv-pp-ds-ready]")), asked }); };
    const done = () => wvT.waitFor(() => { const d = ds(); return d && d.querySelector("[data-wv-pp-ds-gave='done']") && d.querySelector("[data-wv-pp-ds-ready]") ? d : null; }, 20000, 30);
    const gave = (d) => Object.fromEntries(Array.from(d.querySelectorAll("[data-wv-pp-ds-gave-src]")).map((e) => [e.getAttribute("data-wv-pp-ds-gave-src"), e.getAttribute("data-wv-pp-ds-gave-what")]));
    const gap = (k) => ds().querySelector("[data-wv-pp-ds-gap='" + k + "']");
    const cache = () => wv._wvPeopleCacheRead(Ada.id);
    /** While set, no source answers (`press`). */
    let hold = null;
    /** A click on Look Up What Is Missing, its busy state seen. The answers are held until then: these come at once, and the
     *  page draws its button after reading its file, so the look-up could be over first (GitHub's macOS, 24 Dec 2026). */
    const press = async () => {
        let go; hold = new Promise((res) => { go = res; });
        try {
            button().click();
            assert.isOk(await wvT.waitFor(() => (button() && button().getAttribute("aria-busy") ? true : null), 3000, 20), "asking: " + state());
        }
        finally { hold = null; go(); }
    };
    /** No look-up going on: one that an attempt which failed left behind is let end. */
    const idle = () => wvT.waitFor(() => { const a = wv._wvPpDsAuto && wv._wvPpDsAuto.get(Ada.id); return a && a.busy ? null : true; }, 20000, 30);

    // Six works: 1 with OpenAlex's abstract, 2 to 5 without one, 6 without a DOI.
    const oaWork = (n, more) => Object.assign({ id: "https://openalex.org/W90" + n, doi: "https://doi.org/10.5555/sa." + n, display_name: "Drops on a made-up surface, part " + n, publication_year: 2010 + n,
        type: "article", primary_location: { source: { display_name: "Journal of Examples", type: "journal" } }, authorships: [{ author: { display_name: "Ines Marlow" } }], cited_by_count: n, abstract_inverted_index: null }, more || {});
    const RECORDED = {
        author: () => ({ id: "https://openalex.org/" + OA, display_name: "Ines Marlow", orcid: "https://orcid.org/" + ORCID, works_count: 6, cited_by_count: 21, summary_stats: { h_index: 3, i10_index: 0 },
            last_known_institutions: [{ id: "https://openalex.org/I1", display_name: "Northfield University", country_code: "NL" }], affiliations: [] }),
        works: () => ({ meta: { count: 6 }, results: [oaWork(1, { abstract_inverted_index: { Drops: [0], "spread.": [1] } }), oaWork(2), oaWork(3), oaWork(4), oaWork(5), oaWork(6, { doi: null })] }),
        orcid: () => ({ person: { name: { "given-names": { value: "Ines" }, "family-name": { value: "Marlow" } },
            "researcher-urls": { "researcher-url": [] } },
        "activities-summary": { employments: { "affiliation-group": [{ summaries: [{ "employment-summary": { "role-title": "Professor", "start-date": { year: { value: "2015" } }, organization: { name: "Northfield University", address: { country: "NL" } } } }] }] } } }),
        hal: () => ({ response: { numFound: 0, docs: [] } }),
        awards: () => ({ results: [] }),
        epmc: () => ({ hitCount: 0, resultList: { result: [] } }),
        inspire: () => ({ hits: { total: 0, hits: [] } }),
        anr: () => ({ data: [], meta: { total: 0 } }),
        // Nobody by that iD: its answer is an HTTP 404.
        zbmath: () => { throw Object.assign(new Error("HTTP 404"), { status: 404 }); },
        idref: () => ({ sudoc: null }),
        theses: () => ({ personnes: [] }),
        wikidata: () => ({ results: { bindings: [{ p: { value: "http://www.wikidata.org/entity/Q99000001" }, idp: { value: "http://www.wikidata.org/prop/direct/P1960" }, idv: { value: GS }, pBirth: { value: "1975-01-01T00:00:00Z" } }] } }),
        // Their main record, 11, is on four of the five papers; 12, a small one split off, on the first; 77 is a
        // co-author on all of them. 5 is not known there.
        batch: (ids) => ids.map((id) => {
            const n = Number(id.split(".").pop());
            if (n === 5) return null;
            return { paperId: "p" + n, externalIds: { DOI: id.replace(/^DOI:/, "") }, abstract: n === 2 ? "What Semantic Scholar has of part two." : null,
                authors: [{ authorId: "77", name: "Bo Lime" }, n === 1 ? { authorId: "12", name: "I. Marlow" } : { authorId: "11", name: "Ines Marlow" }] };
        }),
        // Their name, two of their six papers among the twenty it lists.
        scholar: () => { const cell = (n) => '<td class="gsc_rsb_std">' + n + "</td>"; return '<div id="gsc_prf_in">Ines Marlow</div><table id="gsc_rsb_st">' + [120, 80, 6, 5, 4, 3].map(cell).join("") + "</table>"
            + Array.from({ length: 20 }, (_x, i) => '<a class="gsc_a_at">' + (i < 2 ? "Drops on a made-up surface, part " + (i + 1) : "Unrelated invented study number " + i) + "</a>").join(""); },
        s2author: () => ({ authorId: "11", name: "Ines Marlow", url: "https://www.semanticscholar.org/author/11", hIndex: 4, citationCount: 40, paperCount: 9 }),
    };
    const route = (url) => {
        if (url.startsWith("https://api.openalex.org/authors/")) return "author";
        if (url.startsWith("https://api.openalex.org/works?")) return "works";
        if (url.startsWith("https://api.openalex.org/awards?")) return "awards";
        if (url.startsWith("https://pub.orcid.org/")) return "orcid";
        if (url.startsWith("https://api.archives-ouvertes.fr/ref/author/")) return "hal";
        if (url.startsWith("https://api.zbmath.org/v1/author/_search?")) return "zbmath";
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/webservices/rest/search?")) return "epmc";
        if (url.startsWith("https://inspirehep.net/api/authors?")) return "inspire";
        if (url.startsWith("https://tabular-api.data.gouv.fr/api/resources/")) return "anr";
        if (url.startsWith("https://www.idref.fr/services/id2idref/")) return "idref";
        if (url.startsWith("https://theses.fr/api/v1/personnes/recherche/")) return "theses";
        if (url.startsWith("https://query.wikidata.org/")) return "wikidata";
        if (url.startsWith("https://api.semanticscholar.org/graph/v1/author/")) return "s2author";
        if (url.startsWith("https://api.semanticscholar.org/graph/v1/paper/batch?")) return "batch";
        if (url.startsWith("https://scholar.google.com/citations?user=")) return "scholar";
        return "?" + url;
    };
    /** Their page as opened from their own page's info button. */
    const open = async () => {
        await idle();
        wv._wvPeopleSourcesClose(win); // the Data Sources page of the case before
        wv._wvPeopleTableOpen(win, Ada.id, false);
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + Ada.id + "']"), 5000, 30), "their page");
        q(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const d = await wvT.waitFor(() => (ds() && ds().querySelector("[data-wv-pp-ds-ready]") ? ds() : null), 8000, 30);
        assert.isOk(d, "the Data Sources page");
        return d;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleSourcesOpen", "_wvPeopleSourcesComplete", "_wvPeopleScholarSay", "_wvPeopleGet", "_wvPeoplePost", "_wvPeopleGetText", "_wvPeopleCacheRead"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        Ada = await wv._wvPeopleCreate("Marlow", "Ines");
        Ada.check = false;
        Ada.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([Ada]);
        const answer = async (key, url, body) => {
            asked.push(key);
            if (hold) await hold;
            const a = answers[key] || RECORDED[key];
            if (!a) throw new Error("not recorded: " + url);
            return a(body);
        };
        wv._wvPeopleGet = (url) => answer(route(String(url)), url);
        wv._wvPeoplePost = (url, body) => answer(route(String(url)), url, body && body.ids);
        wv._wvPeopleGetText = (url) => answer(route(String(url)), url);
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-table .row[data-wv-pp-person='" + Ada.id + "']"), 8000, 40), "the table");
    });

    after(async function () {
        for (const m of ["_wvPeopleGet", "_wvPeoplePost", "_wvPeopleGetText"]) delete wv[m];
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    afterEach(function () { answers = {}; asked = []; });

    it("one click: the lookup, then Semantic Scholar once for figures and abstracts; which source it is asking, then what each gave", async function () {
        await open();
        assert.deepEqual(asked, [], "opening it asks nothing");
        assert.strictEqual(txt(button()), "Look Up What Is Missing");
        const progress = [];
        // Each source holds its answer until its name has been seen on the page.
        const seen = (key, name) => { answers[key] = async (b) => { progress.push(txt(await wvT.waitFor(() => { const e = ds() && ds().querySelector("[data-wv-pp-ds-gave='busy'] [data-wv-pp-ds-asking]"); return e && txt(e).includes(name) ? e : null; }, 4000, 20))); return RECORDED[key](b); }; };
        seen("orcid", "ORCID"); seen("hal", "HAL"); seen("epmc", "Europe PMC"); seen("zbmath", "zbMATH Open"); seen("idref", "IdRef"); seen("theses", "theses.fr"); seen("wikidata", "Wikidata"); seen("anr", "ANR"); seen("inspire", "INSPIRE-HEP"); seen("batch", "Semantic Scholar");
        button().focus();
        button().click();
        button().click();
        // What was there at each look, for the failure's line: it failed on two of GitHub's machines (24 Dec 2026), not here.
        const looks = [], look = () => {
            const b = button(), e = doc.activeElement, busy = !!b && b.getAttribute("aria-busy") === "true";
            const l = (b ? (busy ? "busy" : "button") : "no button") + ", focus on " + (e ? e.localName + " " + (e.getAttribute("data-wv-pp-focus") || e.id || e.className || "") : "nothing") + (doc.hasFocus() ? "" : ", window not in front");
            if (looks[looks.length - 1] !== l) looks.push(l);
            return busy && e === b ? b : null;
        };
        const held = await wvT.waitFor(look, 3000, 20);
        assert.isOk(held, "busy, the keyboard still on it: " + looks.join(" | "));
        const d = await done();
        assert.isOk(d, "the end said");
        assert.isOk(button(), "fixture: something can still be asked");
        assert.strictEqual(doc.activeElement, button(), "what came is shown, the keyboard still on the button");
        assert.deepEqual(progress, ["Asking ORCID…", "Asking HAL…", "Asking Europe PMC…", "Asking zbMATH Open…", "Asking IdRef…", "Asking theses.fr…", "Asking Wikidata…", ...Array(4).fill("Asking ANR…"), "Asking INSPIRE-HEP…", "Asking Semantic Scholar…"]);
        assert.deepEqual(asked, ["author", "works", "orcid", "hal", "epmc", "awards", "awards", "zbmath", "idref", "theses", "wikidata", "anr", "anr", "anr", "anr", "inspire", "scholar", "batch", "s2author"],
            "each source once (OpenAlex's grants by the profile, then by the iD; the ANR's two tables by the iD, then by the name), the second click nothing");
        assert.deepEqual(gave(d), { openalex: "values,works", orcid: "values", hal: "none", epmc: "none", zbmath: "none", thesesfr: "none", idref: "none", wikidata: "values", inspire: "none", anr: "none", scholar: "profile", s2: "figures,abstracts" });
        const line = (k) => txt(d.querySelector("[data-wv-pp-ds-gave-src='" + k + "']"));
        assert.strictEqual(line("thesesfr"), "theses.fr – nothing found", "said too");
        assert.strictEqual(line("s2"), "Semantic Scholar – citation figures read, 1 abstract, of the 4 asked for");
        assert.include(line("openalex"), "6 new publications");
        assert.notInclude(txt(d), "weavero-people", "no message missing");
        const c = await cache();
        assert.include(c.s2, { id: "11", h: 4 }, "the main record: not the one split off, not the co-author on every paper");
        assert.deepInclude(c.works.find((w) => w.doi === "10.5555/sa.2"), { abstract: "What Semantic Scholar has of part two.", absSrc: "s2", absDate: today() });
        assert.notProperty(c.works.find((w) => w.doi === "10.5555/sa.1"), "absSrc", "OpenAlex's own stays its own");
        assert.deepEqual(c.s2abs.none.slice().sort(), ["10.5555/sa.3", "10.5555/sa.4", "10.5555/sa.5"]);
    });

    it("the abstracts no source has are counted; IdRef and theses.fr are no gap without a tie to France, only asked in vain", async function () {
        const d = await open();
        assert.include(txt(gap("abstracts")), "4 publications without an abstract");
        assert.include(txt(gap("abstracts")), "No source has one for 3 of them");
        assert.include(txt(gap("abstracts")), today());
        assert.isNull(gap("abstracts").querySelector("button"), "nothing left to ask");
        assert.isNull(gap("idref"));
        assert.isNull(gap("s2Figures"));
        assert.strictEqual(txt(d.querySelector("[data-wv-pp-ds-empty]")), "Asked on " + today() + ", nothing found: HAL, zbMATH Open, theses.fr, IdRef, Europe PMC, INSPIRE-HEP, ANR");
        assert.include(d.querySelector("[data-wv-pp-ds-silent]").getAttribute("data-wv-pp-ds-silent"), "scholar", "not asked yet");
        assert.include(txt(d.querySelector("[data-wv-pp-ds-silent]")), "Not asked yet: ");
        assert.include(txt(d.querySelector("[data-wv-pp-ds-src='s2'] .wv-pp-ds-kinds")), "1 abstract", "credited to the source that gave it");
    });

    it("the abstract is shown with its source's name", async function () {
        const w = (await cache()).works.find((x) => x.absSrc === "s2");
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(box);
        try {
            wv._wvPeopleIpAbsWeb(win, box, w);
            assert.strictEqual(box.querySelector("[data-wv-pp-ip='abstract']").getAttribute("data-wv-pp-ip-abs-src"), "s2");
            assert.strictEqual(txt(box.querySelector("[data-wv-pp-ip='abstract-src']")), "From Semantic Scholar · " + today());
        }
        finally { box.remove(); }
    });

    it("a second click asks again only what can still be missing: not the abstracts Semantic Scholar has none of; the ones it gave stay", async function () {
        await open();
        await press();
        const d = await done();
        assert.notInclude(asked, "batch");
        assert.strictEqual(gave(d).openalex, "same", "nothing new, said");
        assert.strictEqual((await cache()).works.find((x) => x.doi === "10.5555/sa.2").absSrc, "s2", "a lookup keeps it while OpenAlex has none");
    });

    it("a change while the page is being read is shown: the reading of the page it replaced does not hide it", async function () {
        const d = await open();
        const line = { fact: "scholar", value: "wvTestLateAAA", source: "wikidata", status: "suggested" };
        const rec = () => wv._wvPeopleGetRec(Ada.id);
        const input = wv._wvPeopleSourcesInput;
        const readings = [];
        // The first reading waits for the change, the second for the first, as when both wait for the same file.
        let go; const changed = new Promise((r) => { go = r; });
        wv._wvPeopleSourcesInput = function (...a) { const r = (readings.length ? readings[readings.length - 1] : changed).then(() => input.apply(this, a)); readings.push(r); return r; };
        try {
            wv._wvPeopleRenderAll();
            assert.isOk(await wvT.waitFor(() => (readings.length === 1 && ds() !== d ? true : null), 3000, 1), "drawn again, being read");
            rec().lines.push(line);
            wv._wvPeopleRenderAll();
            assert.isOk(await wvT.waitFor(() => (readings.length === 2 ? true : null), 3000, 5), "drawn once more");
            go();
            assert.isOk(await wvT.waitFor(() => (ds().querySelector("[data-wv-pp-ds-ready]") ? true : null), 5000, 20), "read");
            assert.isOk(ds().querySelector("[data-wv-pp-gsq='wvTestLateAAA']"), "the profile given meanwhile");
        }
        finally {
            go();
            delete wv._wvPeopleSourcesInput;
            const l = rec().lines, i = l.indexOf(line); if (i >= 0) l.splice(i, 1);
        }
    });

    let start = null;   // What the next case starts from, each time it is tried: its "no" is kept, and then nothing is asked.
    it("a Google Scholar profile that only Wikidata gives, with few of their publications: asked about; its page is read once", async function () {
        const rec = () => wv._wvPeopleGetRec(Ada.id);
        await idle();
        if (!start) start = JSON.stringify({ lines: rec().lines, cache: await cache() });
        else {
            const b = JSON.parse(start), r = rec();
            r.lines = b.lines;
            await wv._wvPeopleSave([r]);
            await wv._wvPeopleCacheWrite(Ada.id, b.cache);
            if (wv._wvPpDsAuto) wv._wvPpDsAuto.delete(Ada.id);
            asked = [];
        }
        const gs = () => rec().lines.filter((l) => l.fact === "scholar").map((l) => l.source + " " + l.status);
        const box = () => gap("scholarCheck") && gap("scholarCheck").querySelector("[data-wv-pp-gsq='" + GS + "']");
        const say = (act) => box().querySelector("[data-wv-pp-gsa='" + act + "']").click();
        wv._wvPeopleSourcesClose(win); // the Data Sources page of the case before
        wv._wvPeopleTableOpen(win, Ada.id, false);
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + Ada.id + "'] [data-wv-pp-gsq='" + GS + "']"), 5000, 30), "asked on its line of the identifiers too");
        assert.isNull(q("[data-wv-pp-act='gs-read']"));
        assert.isNull(q(".wv-pp-gs"), "its figures not shown");
        assert.isFalse(await wv._wvPeopleScholarRead(Ada.id), "not read, whoever asks");
        assert.deepEqual(asked, []);
        await open();
        assert.deepEqual(gs(), ["wikidata suggested"], "never confirmed silently");
        assert.isNull(gap("scholarFigures"));
        assert.include(txt(gap("scholarCheck")), "Google Scholar profile not confirmed");
        assert.strictEqual(txt(box().querySelector("[data-wv-pp-gsq-line]")), "Publications known here: 2 of the 20 listed. Given by Wikidata.");
        assert.strictEqual(box().querySelector("[data-wv-pp-gsa='open']").getAttribute("data-wv-url"), "https://scholar.google.com/citations?user=" + GS);
        await press();
        assert.isOk(await done());
        assert.notInclude(asked, "scholar", "read once: compared again from what it said");
        assert.isUndefined((await cache()).scholar, "its figures not taken for theirs");
        asked = [];
        say("yes");
        assert.isOk(await wvT.waitFor(() => (!gap("scholarCheck") ? true : null), 5000, 30), "theirs");
        assert.isNull(gap("scholarFigures"), "its figures came with the page");
        assert.deepEqual(gs(), ["wikidata chosen"]);
        assert.deepEqual(asked, [], "confirming it asks nothing");
        assert.include((await cache()).scholar, { user: GS, h: 6 });
        // Not theirs: no later lookup offers it again.
        rec().lines.find((l) => l.fact === "scholar").status = "suggested";
        wv._wvPeopleRenderAll();
        assert.isOk(await wvT.waitFor(() => box(), 5000, 30), "asked about again");
        say("no");
        assert.isOk(await wvT.waitFor(() => (gap("scholar") && gap("scholar").querySelector("[data-wv-pp-ds-act='scholar']") ? true : null), 5000, 30), "its address is the user's to give");
        await press();
        assert.isOk(await done());
        assert.deepEqual(gs(), ["wikidata rejected"]);
        assert.isNull(gap("scholarCheck"));
    });

    /** One click with Semantic Scholar refusing and a Google Scholar page to read: what was asked, the waits said, the end. */
    const refused = async () => {
        await wv._wvPeopleCacheWrite(Ada.id, Object.assign({}, await cache(), { s2: undefined, s2abs: undefined, scholar: undefined, asked: {} }));
        wv._wvPeopleGetRec(Ada.id).lines.find((l) => l.fact === "scholar").status = "chosen";
        for (const v of [wv._wvPeopleViewOf(win)]) v.src = null;
        await open();
        const waits = [], cell = (n) => '<td class="gsc_rsb_std">' + n + "</td>";
        answers.scholar = () => '<table id="gsc_rsb_st">' + cell(120) + cell(80) + cell(6) + cell(5) + cell(4) + cell(3) + "</table>";
        answers.batch = () => { throw throttled(); };
        const MO = new win.MutationObserver(() => { const e = ds() && ds().querySelector("[data-wv-pp-ds-gave='busy'] [data-wv-pp-ds-asking]"); if (e && / s…$/.test(txt(e))) waits.push(txt(e)); });
        MO.observe(doc.getElementById("tabs-deck"), { childList: true, subtree: true, characterData: true });
        try {
            await press();
            const d = await done();
            assert.isOk(d, "the end said");
            assert.include(gave(d).orcid, "same", "the others' answers stand");
            assert.strictEqual(gave(d).scholar, "figures", "and the page read in the same click");
            assert.include((await cache()).scholar, { user: GS, h: 6 }, "kept");
            assert.isOk(gap("s2Figures").querySelector("[data-wv-pp-ds-act='s2']"), "offered again");
            assert.isOk(button(), "the one button too");
            assert.include(txt(gap("abstracts")), "3 have a DOI to ask by");
            return { d, waits, asked: asked.slice(), line: txt(d.querySelector("[data-wv-pp-ds-gave-src='s2']")) };
        }
        finally { MO.disconnect(); }
    };

    // MJT 2026-12-22 14:58: "Add Semantic Scholar has never worked for me. Why?" -- without a key it refuses most requests.
    it("Semantic Scholar refusing, no key: asked last, twice at the most; said with a link that opens Settings at the key", async function () {
        const r = await refused();
        assert.deepEqual(r.asked.slice(-3), ["scholar", "batch", "batch"], "last, once more: " + r.asked);
        assert.include(r.waits, "Semantic Scholar refused: asking once more in 1 s…");
        assert.strictEqual(gave(r.d).s2, "busyNoKey");
        assert.strictEqual(r.line, "Semantic Scholar – no answer: it refuses most requests made without a key. Add your own free key in Settings.");
        assert.include(txt(gap("s2Figures")), "Semantic Scholar refuses most requests made without a key. Add your own free key in Settings.");
        const I = Zotero.Utilities.Internal, orig = I.openPreferences, opened = [];
        I.openPreferences = (pane, /** @type {any} */ o) => { opened.push([/weavero@mjthoraval/.test(pane), o && o.scrollTo]); return null; };
        try {
            const links = r.d.querySelectorAll("[data-wv-pp-s2key]");
            assert.lengthOf(links, 2, "in the list of what each gave, and by the button that asks it");
            for (const a of links) {
                assert.deepEqual([txt(a), a.getAttribute("role"), a.getAttribute("tabindex")], ["Add your own free key in Settings.", "link", "0"]);
                assert.notStrictEqual(win.getComputedStyle(a).color, win.getComputedStyle(a.parentNode).color, "looks like a link");
            }
            links[0].click();
            links[1].dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        }
        finally { I.openPreferences = orig; }
        assert.deepEqual(opened, [[true, "#wv-s2-key"], [true, "#wv-s2-key"]]);
    });

    it("Semantic Scholar busy, with a key: the wait is said, asked five times, then said busy and offered again; the rest is kept", async function () {
        Zotero.Prefs.set(wvT.lib().WV_S2_KEY_PREF, "wvFAKEkey0000");
        try {
            const r = await refused();
            assert.lengthOf(r.asked.filter((k) => k === "batch"), 5);
            assert.isBelow(r.asked.lastIndexOf("batch"), r.asked.indexOf("scholar"), "in its place: " + r.asked);
            assert.include(r.waits, "Semantic Scholar is busy: asking again in 1 s…");
            assert.strictEqual(gave(r.d).s2, "busy");
            assert.strictEqual(r.line, "Semantic Scholar – busy, try again in a minute");
            assert.include(txt(gap("s2Figures")), "Semantic Scholar is busy. Try again in a minute.");
            assert.isNull(r.d.querySelector("[data-wv-pp-s2key]"), "no word of a key");
        }
        finally { Zotero.Prefs.set(wvT.lib().WV_S2_KEY_PREF, ""); }
    });

    it("600 px wide, the list of what each gave and the button inside the page", async function () {
        await open();
        const m = ds();
        m.style.flex = "none"; m.style.boxSizing = "border-box"; m.style.width = "600px";
        await new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));
        assert.isAtMost(m.scrollWidth, m.clientWidth + 1, "no sideways scroll");
        assert.isOk(m.querySelector("[data-wv-pp-ds-gave='done']"));
        for (const el of m.querySelectorAll("[data-wv-pp-act='complete'], .wv-pp-ds-gave > div, [data-wv-pp-ds-gap] button")) assert.isAtMost(el.getBoundingClientRect().right, m.getBoundingClientRect().right + 1, txt(el).slice(0, 50));
        const b = button().getBoundingClientRect(), first = m.querySelector("[data-wv-pp-ds-gap]").getBoundingClientRect();
        assert.isAtMost(b.bottom, first.top + 1, "at the head of the part");
    });

    // j5 finding 4 (2026-12-23): Stop was told as "could not be reached", or the reading began again.
    it("Stop while the older publications are read: read once, and said stopped, not failed", async function () {
        const OFF = ["orcid", "hal", "epmc", "zbmath", "idref", "thesesfr", "wikidata", "inspire", "anr", "scholar", "s2", "aps"].map((k) => "weavero.sources." + k);
        const get = wv._wvPeopleGet, all = RECORDED.works();
        let older = 0;
        wv._wvPeopleGet = (url) => { if (/publication_year:</.test(decodeURIComponent(String(url)))) { older++; return new Promise(() => {}); } return get(url); };
        answers.works = () => ({ meta: { count: 1006 }, results: all.results });
        const stop = () => { const b = ds() && ds().querySelector("[data-wv-pp-act='talks-stop']"); return b && !b.hidden && older ? b : null; };
        try {
            for (const k of OFF) Zotero.Prefs.set(k, false);
            const kept = await cache(), faults = [];
            for (const round of ["alone", "after a look-up"]) {
                // Read in part (no worksFrom: 0, "a whole list"); the second time so long ago that a look-up comes first.
                const old = round === "alone" ? {} : { date: "2024-01-01T10:00:00.000Z", worksDate: "2024-01-01T10:00:00.000Z" };
                await wv._wvPeopleCacheWrite(Ada.id, Object.assign({}, kept, { worksCount: 1006, worksFrom: undefined }, old));
                await open();
                assert.isOk(button(), round + ": something to ask");
                asked = []; older = 0;
                button().click();
                assert.isOk(await wvT.waitFor(() => older, 15000, 20), round + ": the older ones are asked for, " + asked);
                const b = await wvT.waitFor(stop, 3000, 20);
                if (b) b.click(); else { faults.push(round + ": no Stop"); wv._wvPeopleRestStop(Ada.id); }
                const d = await done();
                if (older !== 1) faults.push(round + ": " + older + " readings begun");
                if (!d) { faults.push(round + ": not ended by one Stop"); break; }
                assert.strictEqual(asked.includes("author"), round !== "alone", round + ": " + asked);
                const line = txt(d.querySelector("[data-wv-pp-ds-gave-src='openalex']"));
                const n = d.querySelectorAll("[data-wv-pp-ds-gave-src='openalex']").length;
                if (n !== 1 || !/(^|,)reststopped$/.test(gave(d).openalex) || !/( – |, )stopped before the end; what was read is kept$/.test(line)) faults.push(round + ": told as " + gave(d).openalex + ", " + line);
            }
            assert.isEmpty(faults, faults.join("; "));
        }
        finally {
            for (let i = 0; i < 5 && !(ds() && ds().querySelector("[data-wv-pp-ds-gave='done']")); i++) { wv._wvPeopleRestStop(Ada.id); await wvT.sleep(300); }   // fixed-wait: a reading begun again.
            for (const k of OFF) Zotero.Prefs.clear(k);
            wv._wvPeopleGet = get;
        }
    });

    // The Weavero master, 2026-12-23 17:08: a reading that ended well with nothing new was told as "could not be reached".
    describe("how the reading of the older publications ended", function () {
        const OFF = ["orcid", "hal", "epmc", "zbmath", "idref", "thesesfr", "wikidata", "inspire", "anr", "scholar", "s2", "aps"].map((k) => "weavero.sources." + k);
        const OA2 = "A5000000002", COUNT = 1006;
        let kept, get, read, pages, rest;
        /** `n` works of before 2011 that the list has not. */
        const older = (n) => Array.from({ length: n }, (_x, i) => oaWork(1000 + i, { publication_year: 2010 - (i % 20) }));
        const down = () => { throw new Error("HTTP 400"); };
        before(async function () {
            for (const k of OFF) Zotero.Prefs.set(k, false);
            kept = await cache(); get = wv._wvPeopleGet; read = wvT.method("_wvPeopleRestRead");
            // Held as the answers are: a reading may end without asking anything.
            wv._wvPeopleRestRead = async function (...a) { if (hold) await hold; return read.apply(this, a); };
            // `rest`: OpenAlex's answer to the page `n` of the rest, whichever reading asks for it.
            wv._wvPeopleGet = async (url) => {
                const u = decodeURIComponent(String(url));
                if (!rest || !u.startsWith("https://api.openalex.org/works?") || !(/publication_year:</.test(u) || (u.includes(OA2) && !u.includes(OA)))) return get(url);
                return rest(pages.push(u));
            };
        });
        afterEach(function () { rest = null; Zotero.Prefs.clear("weavero.sources.openalex"); });
        after(async function () {
            wv._wvPeopleGet = get;
            delete wv._wvPeopleRestRead;
            for (const k of OFF) Zotero.Prefs.clear(k);
            await wv._wvPeopleCacheWrite(Ada.id, kept);
        });
        /** One click, the list kept as `cached` says: the lines on OpenAlex, each its words' names and its text. */
        const click = async (cached, answer, before) => {
            answers.works = () => ({ meta: { count: COUNT }, results: RECORDED.works().results });
            await wv._wvPeopleCacheWrite(Ada.id, Object.assign({}, kept, { worksCount: COUNT, worksFrom: undefined }, cached));
            await open();
            assert.isOk(button(), "something to ask");
            asked = []; pages = []; rest = answer;
            if (before) await before();
            await press();
            const d = await done();
            assert.isOk(d, "the end said");
            return Array.from(d.querySelectorAll("[data-wv-pp-ds-gave-src='openalex']")).map((e) => [e.getAttribute("data-wv-pp-ds-gave-what"), txt(e)]);
        };
        const LONG_AGO = { date: "2024-01-01T10:00:00.000Z", worksDate: "2024-01-01T10:00:00.000Z" };

        it("read to its end, every one of them listed already: nothing new", async function () {
            assert.deepEqual(await click({}, () => ({ meta: { count: 1 }, results: [oaWork(1)] })), [["same", "OpenAlex – nothing new"]]);
            assert.lengthOf(pages, 1);
        });

        it("OpenAlex's count too high, no more comes: nothing new", async function () {
            assert.deepEqual(await click({}, () => ({ meta: { count: COUNT }, results: [] })), [["same", "OpenAlex – nothing new"]]);
        });

        it("a profile added whose publications are all listed: nothing new, and nothing left to read", async function () {
            const line = { fact: "openalex", value: OA2, source: "me", status: "chosen", date: "2026-12-02" }, rec = wv._wvPeopleGetRec(Ada.id);
            rec.lines.push(line);
            try {
                assert.deepEqual(await click({ worksCount: 6, worksFrom: 0, worksBy: [OA] }, () => ({ meta: { count: 6 }, results: RECORDED.works().results })), [["same", "OpenAlex – nothing new"]]);
                assert.isAtLeast(pages.length, 1, "it was read");
                assert.isNull(ds().querySelector("[data-wv-pp-ds-act='rest']"));
            }
            finally { rec.lines.splice(rec.lines.indexOf(line), 1); await wv._wvPeopleSave([rec]); }
        });

        it("a failure: said; the publications that came before it are counted too", async function () {
            assert.deepEqual(await click({}, down), [["failed", "OpenAlex – could not be reached"]]);
            assert.deepEqual(await click({}, (n) => (n === 1 ? { meta: { count: 400 }, results: older(200) } : down())), [["works,failed", "OpenAlex – 200 new publications, could not be reached"]]);
        });

        it("OpenAlex's daily limit spent: said, with when to go on, not as a failure; the publications that came first are counted", async function () {
            const spent = () => { throw Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { status: 429, response: { error: "Rate limit exceeded", reason: "daily_budget" }, getResponseHeader: (n) => (n === "Retry-After" ? "7200" : null) } }); };
            const tip = () => Array.from(ds().querySelectorAll("[data-wv-pp-ds-gave-src='openalex']")).pop().getAttribute("title");
            try {
                const [first] = await click({}, spent);
                assert.strictEqual(first[0], "limit", first[1]);
                assert.match(first[1], /^OpenAlex – daily limit reached, try again after .*\d/);
                assert.match(tip(), /^OpenAlex daily limit reached\. Add your own free key/);
                wv._wvOaHold = null;
                const [some] = await click({}, (n) => (n === 1 ? { meta: { count: 400 }, results: older(200) } : spent()));
                assert.strictEqual(some[0], "works,limit", some[1]);
                assert.match(some[1], /^OpenAlex – 200 new publications, daily limit reached, try again after .*\d/);
                wv._wvOaHold = null;
                const late = await click(LONG_AGO, spent);
                assert.include(asked, "author", "a look-up came first");
                assert.strictEqual(late[late.length - 1][0], "limit", JSON.stringify(late));
            }
            finally { wv._wvOaHold = null; }
        });

        it("the source turned off meanwhile: stopped, no failure", async function () {
            const lines = await click({}, () => { Zotero.Prefs.set("weavero.sources.openalex", false); return { meta: { count: 400 }, results: older(200) }; });
            assert.deepEqual(lines.map((l) => l[0]), ["reststopped"]);
        });

        it("after a look-up: a failure is said; a reading that ended well is not begun again", async function () {
            const failed = await click(LONG_AGO, down);
            assert.include(asked, "author", "a look-up came first");
            assert.strictEqual(failed[failed.length - 1][0], "failed", JSON.stringify(failed));
            const well = await click(LONG_AGO, () => ({ meta: { count: COUNT }, results: [] }));
            assert.include(asked, "author", "a look-up came first");
            assert.deepEqual([pages.length, well.length, well[0][0].includes("failed")], [1, 1, false], JSON.stringify(well));
        });

        // The review of 2026-12-23 (j6-people-pane.md 3): "could not be reached" though nothing had failed.
        it("a reading already under way: waited for, and what it gave is said", async function () {
            let go, run; const held = new Promise((r) => { go = r; });
            const letGo = wvT.waitFor(() => { const e = pages && pages.length && ds() && ds().querySelector("[data-wv-pp-ds-gave='busy'] [data-wv-pp-ds-asking]"); return e && txt(e).includes("OpenAlex") ? e : null; }, 8000, 20).then(() => wvT.waitFor(() => (hold ? null : true), 8000, 20)).then(() => wvT.sleep(200)).then(() => go());   // fixed-wait: the click's own reading would have ended by then.
            const all = RECORDED.works().results.concat(older(100));   // Those listed already too: one not named again would leave the list.
            const lines = await click({}, async () => { await held; return { meta: { count: all.length }, results: all }; }, async () => {
                run = wv._wvPeopleRestRead(Ada.id, { page: true });
                assert.isOk(await wvT.waitFor(() => (pages.length ? true : null), 3000, 20), "under way");
            });
            await letGo; await run;
            assert.deepEqual(lines, [["works", "OpenAlex – 100 new publications"]]);
            assert.lengthOf(pages, 1, "read once");
        });

        it("the page left before the reading began: nothing is said of it", async function () {
            // As when another researcher is opened meanwhile; the page stays here, to be read.
            wv._wvPeopleRestShown = () => false;
            try {
                assert.deepEqual(await click({}, down), []);
                assert.strictEqual(txt(ds().querySelector("[data-wv-pp-ds-gave='done']")), "", "no head over an empty list");
                const lines = await click(LONG_AGO, down);
                assert.include(asked, "author", "a look-up came first");
                assert.deepEqual([lines.length, lines[0][0].includes("failed"), pages.length], [1, false, 0], JSON.stringify(lines));
            }
            finally { delete wv._wvPeopleRestShown; }
        });
    });
});
