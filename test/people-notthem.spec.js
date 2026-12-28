/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// An identifier the user rejects says "this is another person" (pplrej141, 2026-12-23): what that person's record gave leaves
// the page, the pane, Genealogy, the table, the search, the filters and the Data Sources, a look-up made meanwhile does not
// bring it back, and it is back with the identifier, without a request. INSPIRE-HEP's record stands for every source here;
// the rule itself, source by source: test/unit/people-notthem.unit.ts. Every person, id and answer is invented.

describe("Weavero — Researchers: a rejected identifier takes what its record gave with it", function () {
    this.timeout(120000);
    const ORCID = "0000-0002-1825-0097", BAI = "U.Ondarra.1";
    let wv, win, rec, calls = [];
    const undo = [];
    const stub = (k, f) => { const own = Object.prototype.hasOwnProperty.call(wv, k), was = wv[k]; wv[k] = f; undo.push(() => { if (own) wv[k] = was; else delete wv[k]; }); };
    const root = () => wv._wvPeopleRootOf(win), main = () => (root() ? root().querySelector(".wv-pp-main") : null);
    const until = async (f, what) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), 8000, 40), typeof what === "function" ? what() : what);
    const AUTHOR = { name: { value: "Ondarra, Ute", preferred_name: "Ute Ondarra" }, control_number: 1000001,
        ids: [{ schema: "ORCID", value: ORCID }, { schema: "INSPIRE BAI", value: BAI }],
        positions: [{ institution: "Example U.", rank: "SENIOR", start_date: "2011", current: true }, { institution: "Old Town U.", rank: "PHD", start_date: "2003", end_date: "2007", current: false }],
        advisors: [{ name: "Vale, Otto", degree_type: "phd", record: { $ref: "https://inspirehep.net/api/authors/1000002" } }] };
    const answer = (url) => {
        calls.push(url);
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 1, hits: [{ metadata: JSON.parse(JSON.stringify(AUTHOR)) }] } };
        if (url.startsWith("https://pub.orcid.org/")) return { "orcid-identifier": { path: ORCID }, person: {}, "activities-summary": {} };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        if (url.startsWith("https://api.zbmath.org/")) return { result: [] };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://api.openalex.org/")) return { meta: { count: 0 }, results: [] };
        // Nothing there, as the ANR says it: an answer of another form is a failure (lib/people-answers.ts).
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    // Where the values of the record are read, each by its own way in.
    const seen = () => {
        const v = wv._wvPeopleViewOf(win), q = v.q, text = main() ? main().textContent : "", info = wv._wvPeopleInfos().get(rec.id);
        const g = wv._wvLtContext();
        v.q = "vale";
        const found = wv._wvPeopleTableIds(win).includes(rec.id);
        v.q = q;
        return { page: [/Old Town U\./.test(text), /Vale/.test(text), /Example U\./.test(text)], genealogy: g.graph.mentorsOf(g.canon("r:" + rec.id)).length > 0,
            advisorColumn: (wv._wvPeopleAdvisorNames().get(rec.id) || []).length > 0, search: found, table: /Example U\./.test(JSON.stringify(info)),
            sources: wv._wvPeopleDataSources(rec, null).some((s) => s.key === "inspire") };
    };
    const ALL = { page: [true, true, true], genealogy: true, advisorColumn: true, search: true, table: true, sources: true };
    const NONE = { page: [false, false, false], genealogy: false, advisorColumn: false, search: false, table: false, sources: false };
    const are = async (want, what) => { let got; await until(() => { got = seen(); return JSON.stringify(got) === JSON.stringify(want); }, () => what + ": " + JSON.stringify(got)); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleFactAct", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleInfos", "_wvPeopleTableIds", "_wvPeopleAdvisorNames", "_wvPeopleDataSources", "_wvLtContext"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stub("_wvPeopleGet", async (url) => answer(String(url)));
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(main, "their page");
        await wv._wvPeopleRefresh(rec.id);
    });
    after(async function () {
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        wv._wvHostHold = {};
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
    });

    it("rejected: gone from every place that reads the record; restored: back in each, nothing asked", async function () {
        await are(ALL, "what INSPIRE gave");
        const n = rec.lines.length;
        calls = [];
        await wv._wvPeopleFactAct(win, rec.id, "inspire", BAI, "reject");
        await are(NONE, "after the rejection");
        assert.lengthOf(rec.lines, n, "nothing erased");
        await wv._wvPeopleFactAct(win, rec.id, "inspire", BAI, "restore");
        await are(ALL, "after the restoration");
        assert.lengthOf(calls, 0, "no request");
    });

    it("a look-up made meanwhile does not bring it back; a value the user kept stays all along", async function () {
        await wv._wvPeopleFactAct(win, rec.id, "phd.institution", "Old Town U.", "keep");
        await wv._wvPeopleFactAct(win, rec.id, "inspire", BAI, "reject");
        await wv._wvPeopleRefresh(rec.id);
        await are({ ...NONE, page: [true, false, false], sources: true }, "after the look-up, but for the kept one");
        await wv._wvPeopleFactAct(win, rec.id, "inspire", BAI, "restore");
        await are(ALL, "restored");
    });

    it("written and read again: the same", async function () {
        await wv._wvPeopleFactAct(win, rec.id, "phd.institution", "Old Town U.", "restore");
        await wv._wvPeopleFactAct(win, rec.id, "inspire", BAI, "reject");
        const kept = JSON.parse(await IOUtils.readUTF8(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json"))).people.find((p) => p.id === rec.id);
        const lib = wvT.lib(), back = lib.wvPpNormalizeRecord(kept);
        assert.lengthOf(back.lines, rec.lines.length);
        assert.deepEqual(lib.wvPpShown(back, "link.advisor"), []);
        await wv._wvPeopleFactAct(win, rec.id, "inspire", BAI, "restore");
    });

    // Two OpenAlex profiles, both read; what both give, and what each holds (pplrev141e).
    it("one of two OpenAlex profiles rejected: what the other gives too stays, the grants only the rejected one holds go; of an older record too", async function () {
        const A = "A5000000001", B = "A5000000002", O = "https://openalex.org/", lib = wvT.lib();
        const prof = (id, ...names) => ({ id: O + id, display_name: "Tove Reedmoss", display_name_alternatives: ["T. Reedmoss-Both"], last_known_institutions: names.map((n) => ({ display_name: n, country_code: "NO" })) });
        const held = (n, ...by) => ({ id: O + "G" + n, display_name: "Grant " + n, funder: { display_name: "Foundation for Gravel" }, funder_award_id: "GRAVEL-" + n, start_year: 2015, end_year: 2018, funding_type: "grant", landing_page_url: "https://grants.example.org/" + n,
            lead_investigator: { author: { id: O + by[0] } }, investigators: by.slice(1).map((a) => ({ author: { id: O + a } })) });
        const GRANTS = [{ g: held(1, A), of: A }, { g: held(2, B), of: B }, { g: held(3, "A9", A, B), of: A + B }];
        const r = await wv._wvPeopleCreate("Reedmoss", "Tove"), was = wv._wvPeopleGet;
        wv._wvPeopleGet = async (url) => {
            const u = String(url);
            if (u.includes("/authors/" + A)) return prof(A, "Both U.");
            if (u.includes("/authors/" + B)) return prof(B, "Both U.");
            if (u.startsWith("https://api.openalex.org/awards?filter=investigators.author.id:")) { const rs = GRANTS.filter((x) => [A, B].some((y) => x.of.includes(y) && u.includes(y))).map((x) => x.g); return { meta: { count: rs.length }, results: rs }; }
            return answer(u);
        };
        // What only OpenAlex says of the place and the name is kept to recognise them, and not shown (pplook141).
        const live = (f) => f === "grant" ? lib.wvPpShown(r, f).map((s) => s.value).sort()
            : Array.from(new Set(lib.wvPpMatchLines(r).filter((l) => l.fact === f && l.status !== "rejected").map((l) => l.value))).sort();
        const all = () => ["institution", "country", "name.other", "grant"].map((f) => live(f).join("|"));
        const BOTH = ["Both U.", "NO", "T. Reedmoss-Both"], old = () => { for (const l of r.lines) delete l.of; };
        try {
            r.lines = [A, B].map((value) => ({ fact: "openalex", value, source: "openalex", url: O + value, status: "suggested", date: "2026-12-01" }));
            await wv._wvPeopleRefresh(r.id);
            assert.deepEqual(all(), [...BOTH, "Grant 1|Grant 2|Grant 3"]);
            for (const [no, left] of [[A, "Grant 2|Grant 3"], [B, "Grant 1|Grant 3"]]) {
                await wv._wvPeopleFactAct(win, r.id, "openalex", no, "reject");
                assert.deepEqual(all(), [...BOTH, left], no + " rejected");
                await wv._wvPeopleFactAct(win, r.id, "openalex", no, "restore");
                assert.deepEqual(all(), [...BOTH, "Grant 1|Grant 2|Grant 3"], no + " restored");
            }
            // As an older version left it: what the look-up kept tells of the values; of the grants, the next look-up.
            old();
            await wv._wvPeopleFactAct(win, r.id, "openalex", B, "reject");
            assert.deepEqual(all(), [...BOTH, "Grant 1|Grant 2|Grant 3"], "an older record");
            await wv._wvPeopleRefresh(r.id);
            assert.deepEqual(all(), [...BOTH, "Grant 1|Grant 3"], "looked up again");
            await wv._wvPeopleFactAct(win, r.id, "openalex", B, "restore");
            assert.deepEqual(all(), [...BOTH, "Grant 1|Grant 2|Grant 3"], "restored");
        }
        finally { wv._wvPeopleGet = was; await wv._wvPeopleRemove(r.id); }
    });

    // Their last known places have one paper each: the last sure place of either history stands for them (pplrev141f).
    it("two OpenAlex profiles, a place from one's history: one rejected, the page and the list say what a new look-up without it does; of an older record too", async function () {
        const A = "A5000000001", B = "A5000000002", O = "https://openalex.org/", lib = wvT.lib(), was = wv._wvPeopleGet, made = [];
        const at = (n, name, c, years) => ({ institution: { id: O + "I" + n, display_name: name, country_code: c }, years });
        const prof = (id, last, ...past) => ({ id: O + id, display_name: "Tove Reedmoss", last_known_institutions: [last.institution], affiliations: [last, ...past] });
        let PROF = {};
        wv._wvPeopleGet = async (url) => { const u = String(url), id = [A, B].find((x) => u.includes("/authors/" + x)); return id ? PROF[id] : answer(u); };
        const make = async (...ids) => {
            const r = await wv._wvPeopleCreate("Reedmoss", "Tove");
            made.push(r.id);
            r.lines = ids.map((value) => ({ fact: "openalex", value, source: "openalex", url: O + value, status: "suggested", date: "2026-12-01" }));
            await wv._wvPeopleRefresh(r.id);
            return r;
        };
        const said = (r) => ["institution", "country"].map((f) => lib.wvPpShown(r, f).map((s) => s.value + (s.isNew ? " new" : "")).sort().join("|")).join(" / ");
        const page = async () => { await until(() => main() && !main().querySelector(".wv-pp-busy"), "drawn"); return ["Fjord University", "Dune College", "Reed School"].filter((n) => main().querySelector("[data-wv-pp-sec='facts']")?.textContent.includes(n)).join("|"); };
        const same = async (r, want, what) => {
            assert.strictEqual(said(r), said(want), what);
            const text = async (x) => { wv._wvPeopleTabOpen(win, { personID: x.id }); await wvT.sleep(150); return page(); };   // fixed-wait: the history is read from the cache.
            assert.strictEqual(await text(r), await text(want), what + ", the page");
            const of = (x) => { const i = { ...wv._wvPeopleInfos().get(x.id) }; return [i.institution, i.country].map((v) => JSON.stringify(v)).join(); };
            assert.strictEqual(of(r), of(want), what + ", the list");
        };
        try {
            const FJORD = at(1, "Fjord University", "NO", [2004, 2006, 2020]), one = (y) => at(1, "Fjord University", "NO", [y]);
            for (const { whose, a, b } of [{ whose: "A's", a: [FJORD], b: [] }, { whose: "B's", a: [], b: [FJORD] }, { whose: "both by halves", a: [one(2004)], b: [one(2020)] }]) {
                PROF = { [A]: prof(A, at(2, "Dune College", "PE", [2025]), ...a), [B]: prof(B, at(3, "Reed School", "SE", [2024]), ...b) };
                const only = { [A]: await make(A), [B]: await make(B) }, all = await make(A, B);
                assert.strictEqual(said(all), " / ", whose + ": only papers name these places, none is shown");
                for (const old of [false, true]) for (const no of [A, B]) {
                    const r = await make(A, B), what = [whose, no, old ? "older" : ""].join(" "), n = calls.length;
                    if (old) for (const l of r.lines) if (l.fact !== "openalex") { delete l.of; l.url = O + (l.url === O + A ? B : A); }
                    await wv._wvPeopleFactAct(win, r.id, "openalex", no, "reject");
                    await same(r, only[no === A ? B : A], what + " rejected");
                    await wv._wvPeopleFactAct(win, r.id, "openalex", no, "restore");
                    await same(r, all, what + " restored");
                    assert.lengthOf(calls, n, "no request");
                }
            }
            // One rejected before pplrev141e: which profile gave each value is taken over when the tab opens, once, its modified date kept.
            PROF = { [A]: prof(A, at(2, "Dune College", "PE", [2025]), FJORD), [B]: prof(B, at(3, "Reed School", "SE", [2024])) };
            const r = await make(A, B), day = r.modified;
            for (const l of r.lines) if (l.fact !== "openalex") { delete l.of; l.url = O + B; }
            r.lines.find((l) => l.value === A).status = "rejected";
            wv._wvPpPlacesSwept = false;
            await wv._wvPeoplePlacesSweep();
            assert.include(r.lines.find((l) => l.value === "Dune College").of, O + A);
            assert.strictEqual(r.modified, day);
            wv._wvPpPlacesSwept = false;
            assert.strictEqual(await wv._wvPeoplePlacesSweep(), 0, "nothing left to set right");
        }
        finally { wv._wvPeopleGet = was; wv._wvPeopleTabOpen(win, { personID: rec.id }); for (const x of made) await wv._wvPeopleRemove(x); }
    });

    it("a grant the profile and the ORCID iD gave stays with the iD, though the iD's grants did not come this time", async function () {
        const A = "A5000000001", O = "https://openalex.org/", iD = ORCID, lib = wvT.lib(), was = wv._wvPeopleGet;
        const g = { id: O + "G1", display_name: "Grant 1", funder: { display_name: "Foundation for Gravel" }, funder_award_id: "GRAVEL-1", start_year: 2015, end_year: 2018, funding_type: "grant", lead_investigator: { author: { id: O + A } } };
        let down = false;
        const r = await wv._wvPeopleCreate("Reedmoss", "Tove");
        wv._wvPeopleGet = async (url) => {
            const u = String(url);
            if (u.includes("/authors/" + A)) return { id: O + A, display_name: "Tove Reedmoss" };
            if (u.startsWith("https://pub.orcid.org/")) return { "orcid-identifier": { path: iD }, person: {}, "activities-summary": {} };
            if (u.startsWith("https://inspirehep.net/")) return { hits: { total: 0, hits: [] } };
            if (u.includes("lead_investigator.orcid:") && down) throw new Error("HTTP 503");
            if (u.startsWith("https://api.openalex.org/awards?filter=investigators.author.id:") || u.includes("lead_investigator.orcid:")) return { meta: { count: 1 }, results: [g] };
            return answer(u);
        };
        const grants = () => lib.wvPpShown(r, "grant").map((s) => s.value);
        try {
            r.lines = [{ fact: "openalex", value: A, source: "openalex", url: O + A, status: "suggested" }, { fact: "orcid", value: iD, source: "me", status: "chosen" }];
            await wv._wvPeopleRefresh(r.id);
            down = true;
            await wv._wvPeopleRefresh(r.id);
            assert.deepEqual(grants(), ["Grant 1"]);
            await wv._wvPeopleFactAct(win, r.id, "openalex", A, "reject");
            assert.deepEqual(grants(), ["Grant 1"], "the iD's too");
            await wv._wvPeopleFactAct(win, r.id, "orcid", iD, "reject");
            assert.deepEqual(grants(), [], "nobody's left");
        }
        finally { wv._wvPeopleGet = was; await wv._wvPeopleRemove(r.id); }
    });
});
