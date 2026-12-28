/* global describe, it, before, beforeEach, after, assert, Zotero, wvT, PathUtils, IOUtils */

// What a look-up, a removal and a merge do to a researcher's record (pplrev141, 2026-12-23; from a reading of 1.4.0-dev.163):
//   - after a move, the institution ORCID has ended stayed the one shown, and the new one was behind "1 more";
//   - a profile the user had rejected came back through their ORCID iD, with its institution, works and students;
//   - a researcher removed or merged while people.json could not be written lost their files, and was back after a restart;
//   - merging the record that is "This Is Me" into another lost what was seen of Citing my work.
// Every person, id and answer is invented; nothing leaves the machine.

describe("Weavero — Researchers: a record through a look-up, a removal, a merge", function () {
    this.timeout(90000);
    const ORCID = "0000-0002-1825-0097", OA = "A5000000001", QID = "Q99999999";
    let wv, rec, jobs, oaInst, calls;
    const undo = [];
    const stub = (k, f) => { const own = Object.prototype.hasOwnProperty.call(wv, k), was = wv[k]; wv[k] = f; const back = () => { if (own) wv[k] = was; else delete wv[k]; }; undo.push(back); return back; };
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const job = (name, country, role, from, to) => ({ summaries: [{ "employment-summary": { "role-title": role, "start-date": { year: { value: String(from) } }, "end-date": to ? { year: { value: String(to) } } : null, organization: { name, address: { country } } } }] });
    const work = { id: "https://openalex.org/W1", display_name: "On invented drops", publication_year: 2020, type: "article", cited_by_count: 3, authorships: [{ author: { id: "https://openalex.org/" + OA } }] };
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://pub.orcid.org/")) return { "orcid-identifier": { path: ORCID }, person: {}, "activities-summary": { employments: { "affiliation-group": jobs } } };
        if (url.startsWith("https://api.openalex.org/authors/")) {
            return { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", works_count: 1, cited_by_count: 3, summary_stats: { h_index: 1, i10_index: 0 }, affiliations: [],
                last_known_institutions: oaInst.map(([n, c]) => ({ display_name: n, country_code: c })) };
        }
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 1 }, results: [work] };
        if (url.startsWith("https://api.openalex.org/awards?")) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.semanticscholar.org/graph/v1/author/123")) return { authorId: "123", name: "Ute Ondarra", url: "https://www.semanticscholar.org/author/123", hIndex: 41, citationCount: 9000, paperCount: 300 };
        if (/wikidata/.test(url)) {
            const u = (v) => ({ type: "uri", value: v });
            return { results: { bindings: [{ p: u("http://www.wikidata.org/entity/" + QID), pBirth: { type: "literal", value: "1901-01-01T00:00:00Z" } },
                { p: u("http://www.wikidata.org/entity/" + QID), rel: u("http://www.wikidata.org/prop/direct/P185"), o: u("http://www.wikidata.org/entity/Q88888888"), oLabel: { type: "literal", value: "Nemo Nobodi" } }] } };
        }
        // Nothing there, as the ANR says it: an answer of another form is a failure (lib/people-answers.ts).
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const shown = (fact) => { const s = wvT.lib().wvPpShown(rec, fact)[0]; return s ? s.value : null; };
    const L = (fact, value, source, status) => ({ fact, value, source, status, date: "2026-12-01" });

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleRemove", "_wvPeopleMerge", "_wvPeopleCacheRead", "_wvCitingStoreWrite"]) wvT.method(m);
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        stub("_wvPeopleGet", (url) => answer(String(url)));
    });

    beforeEach(async function () {
        calls = []; oaInst = [];
        wv._wvHostHold = {}; // a refusal in one case (ORCID, 503) held the host for the next ones: ORCID was not read in them
        jobs = [job("University of Nowhere", "FR", "Reader", 2018)];
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.lines.push(L("orcid", ORCID, "me", "chosen"));
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        wv._wvHostHold = {}; // no refusal of these cases holds a host for the specs after
        try { wv._wvPeopleDB.readOnly = false; for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
    });

    it("after a move, the new institution, position and country are shown, not the ones ORCID has ended", async function () {
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual([shown("institution"), shown("position"), shown("country")], ["University of Nowhere", "Reader", "FR"]);
        jobs = [job("University of Nowhere", "FR", "Reader", 2018, 2025), job("Imaginary Institute for Flows", "NL", "Professor", 2025)];
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual([shown("institution"), shown("position"), shown("country")], ["Imaginary Institute for Flows", "Professor", "NL"]);
    });

    it("a move away from the institution the user kept is said: theirs stays, and is listed as a disagreement", async function () {
        await wv._wvPeopleRefresh(rec.id);
        wvT.lib().wvPpAct(rec, "institution", "University of Nowhere", "keep");
        jobs = [job("University of Nowhere", "FR", "Reader", 2018, 2025), job("Imaginary Institute for Flows", "NL", "Professor", 2025)];
        await wv._wvPeopleRefresh(rec.id);
        const s = wvT.lib().wvPpShown(rec, "institution")[0];
        assert.strictEqual(s.value, "University of Nowhere");
        assert.isTrue(s.conflict);
    });

    it("a second look-up that says the same changes nothing; one that ORCID does not answer ends nothing", async function () {
        await wv._wvPeopleRefresh(rec.id);
        const was = JSON.stringify(rec.lines);
        await wv._wvPeopleRefresh(rec.id);
        assert.strictEqual(JSON.stringify(rec.lines), was);
        const back = stub("_wvPeopleGet", async (url) => { if (String(url).startsWith("https://pub.orcid.org/")) throw Object.assign(new Error("HTTP 503"), { status: 503 }); return answer(String(url)); });
        try { await wv._wvPeopleRefresh(rec.id); } finally { back(); }
        assert.strictEqual(shown("institution"), "University of Nowhere");
    });

    it("an OpenAlex profile the user rejected gives nothing at the next look-up, and its works go with it", async function () {
        oaInst = [["Wrong Person University", "DE"]];
        await wv._wvPeopleRefresh(rec.id);
        assert.lengthOf((await wv._wvPeopleCacheRead(rec.id)).works, 1, "its works were read");
        rec.lines = rec.lines.filter((l) => l.source === "me").concat(L("openalex", OA, "openalex", "rejected"));
        calls = [];
        await wv._wvPeopleRefresh(rec.id);
        assert.isFalse(calls.some((u) => /openalex\.org\/works\?/.test(u)), "its works are not asked for");
        assert.isFalse(rec.lines.some((l) => l.value === "Wrong Person University"), "nor its institution taken");
        assert.lengthOf(rec.lines.filter((l) => l.fact === "openalex" && l.status !== "rejected"), 0);
        assert.lengthOf((await wv._wvCitingWorks(rec)) || [], 0, "its works are not theirs");
        rec.lines.find((l) => l.fact === "openalex").status = "chosen";
        assert.lengthOf(await wv._wvCitingWorks(rec), 1, "the profile restored: they are back, without a request");
    });

    // pplrev141d: the works of a rejected profile went; the h-index of the record those works had chosen stayed on the page.
    it("Semantic Scholar's figures go with the rejected profile whose works chose them, also after a look-up; restored, they are back", async function () {
        const own = L("openalex", OA, "openalex", "suggested"), other = "A5000000002";
        const works = [1, 2].map((n) => ({ id: "W" + n, doi: "10.5555/wv-s2-" + n, title: "On invented drops " + n, year: 2020, venue: "", authors: ["Ute Ondarra"], nAuthors: 1, type: "article", aids: OA.slice(1) }));
        const said = async () => { const c = await wv._wvPeopleCacheRead(rec.id); return [wv._wvPeopleMetricsSources(rec, c), wv._wvPeopleDataSources(rec, c)].map((l) => l.some((x) => x.key === "s2")); };
        const back = stub("_wvPeoplePost", async (_url, body) => body.ids.map(() => ({ authors: [{ authorId: "123", name: "Ute Ondarra" }] })));
        try {
            // Asked with this version, then figures read before it, which do not say by whose works.
            for (const old of [false, true]) {
                own.status = "suggested";
                rec.lines = rec.lines.filter((l) => l.source === "me" && l.fact === "orcid").concat(own);
                await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-01T10:00:00.000Z", raw: {}, works, worksCount: 2, worksBy: [OA] });
                assert.isTrue((await wv._wvPeopleS2Fetch(rec.id)).ok, "Semantic Scholar answers");
                if (old) { const c = await wv._wvPeopleCacheRead(rec.id); delete c.s2.by; await wv._wvPeopleCacheWrite(rec.id, c); }
                assert.deepEqual(await said(), [true, true], "shown");
                own.status = "rejected";
                assert.deepEqual(await said(), [false, false], "another person's: not shown, nor named as a source");
                rec.lines.push(L("openalex", other, "me", "chosen"));
                await wv._wvPeopleRefresh(rec.id);
                assert.deepEqual((await wv._wvPeopleCacheRead(rec.id)).worksBy, [other], "the works are the right profile's");
                assert.deepEqual(await said(), [false, false], "still not, after a look-up by the right profile");
                own.status = "suggested";
                assert.deepEqual(await said(), [true, true], "restored: back without a request");
            }
        }
        finally { back(); }
    });

    it("a Wikidata item the user rejected gives neither students nor a birth year", async function () {
        rec.lines.push(L("wikidata", QID, "wikidata", "rejected"));
        await wv._wvPeopleRefresh(rec.id);
        assert.isTrue(calls.some((u) => /wikidata/.test(u)), "asked by the ORCID iD");
        assert.lengthOf(rec.lines.filter((l) => l.source === "wikidata" && l.status !== "rejected"), 0);
    });

    for (const how of ["read-only", "refused by the system"]) {
        const shut = () => { if (how === "read-only") { wv._wvPeopleDB.readOnly = true; return () => { wv._wvPeopleDB.readOnly = false; }; } return stub("_wvPeopleWrite", async () => ({ ok: false })); };
        const files = async (r) => [await IOUtils.exists(wv._wvPeopleCachePath(r.id)), await IOUtils.exists(wv._wvCitingStorePath(r.id))];
        const fill = async (r) => {
            const t = new Date().toISOString();
            await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-01", works: [] });
            await wv._wvCitingStoreWrite(r.id, { v: 1, base: t, cited: [5], diffs: [], citers: { "L1/ABCD2345": { first: t, seen: true } } });
        };

        it("people.json " + how + ": Remove removes neither the researcher nor their files", async function () {
            await fill(rec);
            const open = shut();
            try { assert.isFalse(await wv._wvPeopleRemove(rec.id)); } finally { open(); }
            assert.isOk(wv._wvPeopleGetRec(rec.id), "still listed");
            assert.deepEqual(await files(rec), [true, true]);
        });

        it("people.json " + how + ": Merge changes neither record, and keeps the files", async function () {
            const other = await wv._wvPeopleCreate("Ondarra", "U.");
            other.lines.push(L("position", "Reader", "me", "chosen"));
            await wv._wvPeopleSave([other]);
            await fill(other);
            const was = JSON.stringify(rec);
            const open = shut();
            try { assert.isFalse(await wv._wvPeopleMerge(rec.id, other.id)); } finally { open(); }
            assert.isOk(wv._wvPeopleGetRec(other.id), "still listed");
            const now = JSON.parse(JSON.stringify(rec)); now.modified = JSON.parse(was).modified;
            assert.deepEqual(now, JSON.parse(was));
            assert.deepEqual(await files(other), [true, true]);
        });
    }

    // pplrev141b (2026-12-23): refused, both put everything back and said nothing.
    const toast = () => Zotero.getMainWindow().document.getElementById("wv-pp-notdone-toast");
    const says = (title, id, args) => {
        const t = toast();
        assert.isOk(t, "a notice");
        assert.include(t.textContent, wvT.lib().wvStr(title, null, null));
        assert.include(t.textContent, wvT.lib().wvStr(id, args || null, null));
    };
    it("a merge or a removal not done says why; the next one done takes the notice away", async function () {
        const win = Zotero.getMainWindow();
        const other = await wv._wvPeopleCreate("Ondarra", "U.");
        const R = "weavero-people-remove-title", M = "weavero-people-dupe-confirm-title";
        const back = stub("_wvPeopleWrite", async () => ({ ok: false }));
        try {
            await wv._wvPeopleRemoveDo(win, other.id);
            says(R, "weavero-unsaved-undone");
            await wv._wvPeopleMergeDo(win, rec.id, other.id);
            says(M, "weavero-unsaved-undone");
        }
        finally { back(); }
        const db = wv._wvPeopleDB, roWhy = db.roWhy;
        try {
            db.readOnly = true;
            for (const [why, id] of [["newer", "weavero-people-store-newer"], ["io-error", "weavero-people-store-unreadable"]]) {
                db.roWhy = why;
                await wv._wvPeopleMergeDo(win, rec.id, other.id);
                says(M, id);
                await wv._wvPeopleRemoveDo(win, other.id);
                says(R, id);
            }
        }
        finally { db.readOnly = false; db.roWhy = roWhy; }
        await wv._wvPeopleRemoveDo(win, other.id);
        assert.isNotOk(wv._wvPeopleGetRec(other.id));
        assert.isNotOk(toast(), "done: nothing more to say");
    });

    // pplrev141c (2026-12-23): between its look at the records and its write a merge reads files; a second one confirmed in
    // that time took the LAST researcher of the list away, whoever it was.
    it("a merge confirmed twice, or with a removal, while the first waits: only the one it is about goes", async function () {
        const t = "2026-01-02T03:04:05.000Z";
        for (const second of ["merge", "remove"]) {
            const me = await wv._wvPeopleCreate("Ondarra", "U.");
            await wv._wvPeopleSetFlag(me.id, "self", true);
            await wv._wvCitingStoreWrite(me.id, { v: 1, base: t, cited: [5], diffs: [], citers: {} });
            const last = await wv._wvPeopleCreate("Bystander", "Una " + second);
            const n = wv._wvPeopleAllSync().length;
            wv._wvCitingMem = null;
            const did = await Promise.all([wv._wvPeopleMerge(rec.id, me.id), second === "merge" ? wv._wvPeopleMerge(rec.id, me.id) : wv._wvPeopleRemove(me.id)]);
            assert.isOk(wv._wvPeopleGetRec(last.id), second + ": the last of the list is still there");
            assert.isOk(wv._wvPeopleGetRec(rec.id));
            assert.isNotOk(wv._wvPeopleGetRec(me.id));
            assert.lengthOf(wv._wvPeopleAllSync(), n - 1);
            assert.deepEqual(did, [true, false]);
            await wv._wvPeopleSetFlag(rec.id, "self", false);
        }
    });

    it("the marks of Citing my work that cannot be written to the kept record: no merge, both files as they were", async function () {
        const me = await wv._wvPeopleCreate("Ondarra", "U."), t = "2026-01-02T03:04:05.000Z";
        await wv._wvPeopleSetFlag(me.id, "self", true);
        await wv._wvCitingStoreWrite(me.id, { v: 1, base: t, cited: [5], diffs: [], citers: { "L1/ABCD2345": { first: t, seen: true } } });
        // A folder in the place of the file it writes first: the write fails for good.
        const tmp = wv._wvCitingStorePath(rec.id) + ".tmp";
        await IOUtils.makeDirectory(PathUtils.join(tmp, "x"), { createAncestors: true });
        try {
            assert.isFalse(await wv._wvPeopleMerge(rec.id, me.id));
            await wv._wvPeopleMergeDo(Zotero.getMainWindow(), rec.id, me.id);
            says("weavero-people-dupe-confirm-title", "weavero-unsaved-undone");
            toast().click();
        }
        finally { await IOUtils.remove(tmp, { recursive: true }); }
        assert.isOk(wv._wvPeopleGetRec(me.id), "still listed");
        assert.isNotOk(rec.self);
        assert.isFalse(await IOUtils.exists(wv._wvCitingStorePath(rec.id)));
        wv._wvCitingMem = null;
        assert.isTrue((await wv._wvCitingStoreRead(me.id)).citers["L1/ABCD2345"].seen);
        assert.isTrue(await wv._wvPeopleMerge(rec.id, me.id), "and at the next try it is done");
        await wv._wvPeopleSetFlag(rec.id, "self", false);
    });

    it("who has just moved: one year of papers at the new place is kept and never shown, INSPIRE's place is", async function () {
        const NEW = "Imaginary Institute for Flows", at = (name, years) => ({ institution: { id: "https://openalex.org/I" + name.length, display_name: name, ror: null, country_code: "NL" }, years });
        const theirs = () => rec.lines.filter((l) => l.fact === "institution").map((l) => l.value + " " + l.source);
        const seen = () => wvT.lib().wvPpShown(rec, "institution").map((s) => s.value);
        let last = NEW, hep = null;
        const back = stub("_wvPeopleGet", async (url) => {
            url = String(url);
            if (url.startsWith("https://inspirehep.net/")) return { hits: { total: hep ? 1 : 0, hits: hep ? [{ metadata: hep }] : [] } };
            if (!url.startsWith("https://api.openalex.org/authors/")) return answer(url);
            return { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", works_count: 1, last_known_institutions: [{ display_name: last, country_code: "NL" }],
                affiliations: [at(NEW, [2026]), at("University of Nowhere", [2018, 2020, 2024]), at("Gravel Laboratory", [2010, 2011, 2012])] };
        });
        try {
            await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(seen(), ["University of Nowhere"], "the post still held");
            jobs = [job("University of Nowhere", "FR", "Reader", 2018, 2025)];
            for (const n of [1, 2]) {
                await wv._wvPeopleRefresh(rec.id);
                assert.deepEqual(theirs(), [NEW + " openalex"], "look-up " + n);
                assert.deepEqual(seen(), [], "the post ended, only papers say where: nothing shown, look-up " + n);
            }
            // OpenAlex still at the old place, INSPIRE at the new one.
            last = "University of Nowhere";
            hep = { name: { value: "Ondarra, Ute" }, control_number: 1000001, ids: [{ schema: "ORCID", value: ORCID }], positions: [{ institution: "Imaginary Inst.", start_date: "2025", current: true }] };
            for (const n of [1, 2]) {
                await wv._wvPeopleRefresh(rec.id);
                assert.deepEqual(seen(), ["Imaginary Inst."], "INSPIRE, look-up " + n);
            }
        }
        finally { back(); }
    });

    it("the record that is This Is Me merged into another: what was seen of Citing my work goes with it", async function () {
        const me = await wv._wvPeopleCreate("Ondarra", "U.");
        await wv._wvPeopleSetFlag(me.id, "self", true);
        const t = "2026-01-02T03:04:05.000Z";
        await wv._wvCitingStoreWrite(me.id, { v: 1, base: t, cited: [5], diffs: [], citers: { "L1/ABCD2345": { first: t, seen: true }, "L1/ABCD2346": { first: t, seen: false } } });
        assert.isTrue(await wv._wvPeopleMerge(rec.id, me.id));
        assert.isTrue(rec.self);
        wv._wvCitingMem = null;
        const st = await wv._wvCitingStoreRead(rec.id);
        assert.strictEqual(st.base, t);
        assert.isTrue(st.citers["L1/ABCD2345"].seen);
        assert.isFalse(st.citers["L1/ABCD2346"].seen);
        assert.isFalse(await IOUtils.exists(wv._wvCitingStorePath(me.id)), "one file, the kept record's");
        await wv._wvPeopleSetFlag(rec.id, "self", false);
    });

    it("a look-up OpenAlex refuses keeps its profile and figures, with the day they were read; the next one that answers renews them", async function () {
        const lib = wvT.lib(), author = (h) => ({ id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", works_count: 1, cited_by_count: 3, summary_stats: { h_index: h, i10_index: 0 }, last_known_institutions: [] });
        const figures = async () => {
            const c = await wv._wvPeopleCacheRead(rec.id), mx = lib.wvPpMetrics([c.raw.openalex[OA]], c.works);
            return [mx.h, mx.from, String(c.profilesDate || c.date).slice(0, 10)];
        };
        let h = 7;
        const back = stub("_wvPeopleGet", async (url) => {
            if (!/openalex\.org/.test(url)) return answer(String(url));
            if (h === null) throw new Error("no answer");
            return /\/authors\//.test(url) ? author(h) : answer(String(url));
        });
        try {
            await wv._wvPeopleRefresh(rec.id);
            const today = lib.wvPpToday();
            assert.deepEqual(await figures(), [7, "openalex", today]);
            await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, await wv._wvPeopleCacheRead(rec.id), { date: "2026-12-01" }));
            h = null;
            await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(await figures(), [7, "openalex", "2026-12-01"]);
            await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(await figures(), [7, "openalex", "2026-12-01"], "a second refusal keeps that day");
            h = 8;
            await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(await figures(), [8, "openalex", today]);
        }
        finally { back(); }
    });

    it("This Is Me is not merged while what was seen of Citing my work cannot be read: its file stays", async function () {
        const me = await wv._wvPeopleCreate("Ondarra", "U.");
        await wv._wvPeopleSetFlag(me.id, "self", true);
        const path = wv._wvCitingStorePath(me.id);
        await IOUtils.makeDirectory(PathUtils.parent(path), { ignoreExisting: true, createAncestors: true });
        await IOUtils.writeJSON(path, { v: 99, base: "2026-01-02T03:04:05.000Z", citers: {} });
        wv._wvCitingMem = null;
        assert.isFalse(await wv._wvPeopleMerge(rec.id, me.id));
        await wv._wvPeopleMergeDo(Zotero.getMainWindow(), rec.id, me.id);
        says("weavero-people-dupe-confirm-title", "weavero-people-merge-held", { why: "newer" });
        toast().click();
        assert.isOk(wv._wvPeopleGetRec(me.id), "still listed");
        assert.isTrue(await IOUtils.exists(path));
        await wv._wvPeopleSetFlag(me.id, "self", false);
    });

    it("Use This on a Google Scholar profile, then Undo: what its page gave goes, what was there and its check are back", async function () {
        const win = Zotero.getMainWindow(), A = "AAAAAAAAAAAJ", B = "BBBBBBBBBBBJ", page = (u) => "https://scholar.google.com/citations?user=" + u;
        const about = { line: "Reader, Elsewhere University", before: "Reader", org: "Elsewhere University", after: "", web: "https://a.example", topics: ["Foams"] };
        const check = { user: A, date: "2026-12-01", name: "Someone Else", position: "Reader", fits: false, shared: 0, listed: 3, known: 3, titles: ["On invented foams"], about };
        rec.lines.push(L("scholar", A, "wikidata", "suggested"), L("scholar", B, "openalex", "suggested"),
            { ...L("topics", "Jets", "scholar", "suggested"), url: page(B) }, { ...L("topics", "Drops", "scholar", "chosen"), url: page(B) });
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-01", works: [], scholarChecks: { [A]: check } });
        const lines = () => rec.lines.map((l) => [l.fact, l.value, l.source, l.status].join("|")).sort();
        const was = lines(), values = (f) => rec.lines.filter((l) => l.fact === f).map((l) => l.value).sort();
        try {
            await wv._wvPpDecide(win, rec.id, "scholar", { value: A });
            assert.deepEqual(values("topics"), ["Drops", "Foams"], "the profile's topics came, the other's went, the user's own stayed");
            assert.include(values("institution"), "Elsewhere University");
            await wv._wvPpDecide(win, rec.id, "scholar", null);
            assert.deepEqual(lines(), was);
            assert.deepEqual((await wv._wvPeopleCacheRead(rec.id)).scholarChecks, { [A]: check }, "its page is not read again");
        }
        finally { wv._wvPpDecideLeave(win); }
    });
});
