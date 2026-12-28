/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// IdRef by the ORCID iD (srcmore140; MJT 2026-12-22 17:11, more sources, "such as the ones for France"): the person's number
// is asked for by their ORCID iD, never found by their name; then their notice, whose ids are IdRef's own (confirmed) and
// whose year of birth and newest dated post are suggested. Building the list asks for the number alone; two requests to
// IdRef start 5 s apart (its robots.txt). The parser: test/unit/people-idref.unit.ts. Recorded shapes, invented people; no
// request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/idref/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: IdRef by the ORCID iD", function () {
    this.timeout(90000);
    let wv, win, rec, calls = [], known = true, notice = true, says = "";
    const undo = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097", PPN = "12345678X";
    const BY = "https://www.idref.fr/services/id2idref/" + ORCID + "&format=text/json", NOTICE = "https://www.idref.fr/" + PPN + ".json";
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const row = (fact) => (main() ? main().querySelector("[data-wv-pp-fact='" + fact + "']") : null);
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 6000, 40).then((r) => assert.isOk(r, what));
    const to = (h) => calls.filter((u) => u.startsWith("https://" + h + "/"));
    const lines = (fact) => rec.lines.filter((l) => l.fact === fact && l.source === "idref").map((l) => [l.value, l.status, ...(l.years ? [l.years] : [])]);
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const field = (tag, ...subs) => ({ tag, subfield: subs.map(([code, content]) => ({ code, content })) });
    const RECORD = { record: { datafield: [field("035", ["a", ORCID], [2, "ORCID"]), field("035", ["a", "https://www.wikidata.org/wiki/Q999"], [2, "WIKIDATA"]), field("035", ["a", 36500000000], [2, "SCOPUSID"]),
        { tag: "103", subfield: { code: "a", content: 1963 } }, field("340", [7, "ba0yba0y"], ["a", "Directrice de thèse à l'Université de Nulle-Part en 2013"]), field("810", ["a", "Gouttes / U. Ondarra, 2002"], ["b", "Directrice de recherche au CNRS (en 2002)"])] } };
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://www.idref.fr/services/")) return known ? { sudoc: { query: { identifiant: ORCID, result: { ppn: PPN } } } } : { sudoc: null };
        if (url.startsWith("https://www.idref.fr/")) { if (!notice) throw Object.assign(new Error("HTTP 404"), { status: 404 }); const n = JSON.parse(JSON.stringify(RECORD)); if (says !== ORCID) n.record.datafield.splice(0, 1, ...(says ? [field("035", ["a", says], [2, "ORCID"])] : [])); return n; }
        // A profile without works, and lists without anything.
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/A5000000001", display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID, works_count: 0, meta: { count: 0 }, results: [] };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [{ id: "09999999X", has_idref: true, nom: "Ondarra", prenom: "Ute" }], theses: {} };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "idref");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            const at = el();
            at.scrollIntoView({ block: "center" });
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

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stub("_wvPeopleGet", (url) => answer(String(url)));
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
    });

    beforeEach(function () {
        calls = []; known = true; notice = true; says = ORCID;
        rec.lines = [{ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" }];
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a look-up asks the number by the ORCID iD, then the notice; theses.fr by the number; nothing by the name", async function () {
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.deepEqual(to("www.idref.fr"), [BY, NOTICE]);
        assert.deepEqual(to("theses.fr"), ["https://theses.fr/api/v1/personnes/personne/" + PPN]);
        assert.isFalse(calls.some((u) => /Ondarra/i.test(decodeURIComponent(u)) && /idref|theses/.test(u)), "the name goes to neither");
        assert.deepEqual([lines("idref"), lines("orcid"), lines("wikidata"), lines("scopus")], [[[PPN, "confirmed"]], [[ORCID, "confirmed"]], [["Q999", "confirmed"]], [["36500000000", "confirmed"]]]);
        assert.deepEqual([lines("birth.year"), lines("position")], [[["1963", "suggested"]], [["Directrice de recherche au CNRS", "suggested", "2002"]]]);
        assert.include(decodeURIComponent(to("query.wikidata.org")[0]), "wd:Q999", "Wikidata by the item the notice names");
        assert.isTrue(r.asked.idref.found);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => row("birth.year") && row("position"), "on the page");
        assert.include(row("position").textContent.replace(/[⁨⁩]/g, ""), "2002", "the year beside the post");
        await shot("page", () => row("position"));
    });

    it("the user's own values stand before the notice's", async function () {
        rec.lines.push({ fact: "position", value: "Drop catcher", source: "me", status: "chosen", date: "2026-12-01" }, { fact: "birth.year", value: "1964", source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(["position", "birth.year"].map((f) => rec.lines.filter((l) => l.fact === f && l.status === "chosen").map((l) => l.value)), [["Drop catcher"], ["1964"]]);
    });

    it("building the list asks for the number alone", async function () {
        await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        assert.deepEqual(to("www.idref.fr"), [BY]);
        assert.deepEqual(lines("idref"), [[PPN, "confirmed"]]);
        assert.deepEqual(lines("birth.year"), []);
    });

    it("nobody with that ORCID iD: said; somebody of that name on theses.fr is never taken for them", async function () {
        known = false;
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(to("www.idref.fr"), [BY]);
        assert.deepEqual([r.errors, r.notes, r.asked.idref.found, r.asked.thesesfr.found], [[], ["theses-none"], false, false]);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "idref"), []);
    });

    it("the number the user removed is not taken again; one they gave is asked by; a notice gone is no error", async function () {
        rec.lines.push({ fact: "idref", value: PPN, source: "idref", status: "rejected", date: "2026-12-01" });
        let r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(to("www.idref.fr"), [BY]);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "idref").map((l) => l.status), ["rejected"]);
        rec.lines = [{ fact: "idref", value: PPN, source: "me", status: "chosen", date: "2026-12-01" }];
        calls = [];
        r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(to("www.idref.fr"), [NOTICE]);
        calls = []; notice = false;
        r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual([r.errors, r.asked.idref.found], [[], false]);
    });

    // The review of 2026-12-23 (r3-lineage.md, 5): a number another source only suggests.
    const hinted = () => rec.lines.push({ fact: "idref", value: PPN, source: "hal", status: "suggested", date: "2026-12-01" });
    const byThem = () => rec.lines.filter((l) => l.source === "idref" || l.source === "thesesfr");

    it("a number another source only suggests stays a suggestion, with all its notice brings, at every look-up", async function () {
        known = false; says = "";
        hinted();
        for (const n of [1, 2]) {
            await wv._wvPeopleRefresh(rec.id);
            assert.include(byThem().map((l) => l.fact), "wikidata", "look-up " + n + ": the notice is read");
            assert.deepEqual(byThem().filter((l) => l.status !== "suggested").map((l) => [l.fact, l.status]), [], "look-up " + n);
        }
        await wv._wvPeopleFactAct(win, rec.id, "idref", PPN, "keep");
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(lines("wikidata"), [["Q999", "confirmed"]], "kept by the user: the notice is theirs");
    });

    it("the notice of a suggested number carries another ORCID iD: nothing of it is taken, nor of theses.fr", async function () {
        known = false; says = "0000-0001-2345-6789";
        hinted();
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.deepEqual(byThem(), []);
        assert.deepEqual(to("theses.fr").filter((u) => u.includes(PPN)), []);
    });

    it("the notice of a suggested number carries their ORCID iD: it is theirs", async function () {
        known = false;
        hinted();
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual([lines("idref"), lines("wikidata")], [[[PPN, "confirmed"]], [["Q999", "confirmed"]]]);
    });

    it("two requests to IdRef start 5 s apart; another host's does not wait", async function () {
        const http = /** @type {any} */ (Zotero.HTTP), real = http.request, at = [];
        undo.pop()();
        http.request = async (_m, url) => { at.push([url, Date.now()]); return { response: {} }; };
        try { await Promise.all([wv._wvPeopleGet(BY), wv._wvPeopleGet(NOTICE), wv._wvPeopleGet("https://theses.fr/x")]); }
        finally { http.request = real; stub("_wvPeopleGet", (url) => answer(String(url))); }
        const t = Object.fromEntries(at);
        assert.isAtLeast(t[NOTICE] - t[BY], 4900);
        assert.isBelow(t["https://theses.fr/x"] - t[BY], 1500);
    });

    // netgate140 (2026-12-23): theses.fr's robots.txt says "Crawl-delay: 5"; the requests followed each other at once.
    /** `fn` with the real request path over a stubbed Zotero.HTTP: [url, when] of each request. */
    const sent = async (fn) => {
        const http = /** @type {any} */ (Zotero.HTTP), real = http.request, at = [];
        undo.pop()();
        http.request = async (_m, url) => { at.push([String(url), Date.now()]); return { response: await answer(String(url)) }; };
        try { await fn(at); }
        finally { http.request = real; stub("_wvPeopleGet", (url) => answer(String(url))); }
        return at;
    };
    const PERSON = "https://theses.fr/api/v1/personnes/personne/" + PPN;

    it("two requests to theses.fr leave 5 s apart, whoever asks; another host's does not wait", async function () {
        const ORC = "https://pub.orcid.org/v3.0/" + ORCID + "/record";
        const at = await sent(() => Promise.all([wv._wvPeopleGet(PERSON), wv._wvPeopleGet("https://theses.fr/x"), wv._wvPeopleGet(ORC)]));
        const t = Object.fromEntries(at);
        assert.isAtLeast(t["https://theses.fr/x"] - t[PERSON], 5000);
        assert.isAtMost(at.findIndex((a) => a[0] === ORC), 1, "ORCID's before the second");
    });

    it("look-ups in a row, one person's and a Build's: theses.fr named while it waits, asked 5 s after the last time", async function () {
        // The number kept by the user: one request to theses.fr for each look-up.
        const kept = () => { rec.lines = [{ fact: "idref", value: PPN, source: "me", status: "chosen", date: "2026-12-01" }]; };
        const seen = [];
        const at = await sent(async () => {
            for (const o of [{ on: (s) => seen.push([s, Date.now()]) }, { on: (s) => seen.push([s, Date.now()]) }, { stop: { stop: false } }]) {
                kept();
                assert.deepEqual((await wv._wvPeopleRefresh(rec.id, o)).errors, []);
            }
        });
        const th = at.filter((a) => a[0] === PERSON).map((a) => a[1]);
        assert.lengthOf(th, 3, "one for each look-up");
        for (const i of [1, 2]) assert.isAtLeast(th[i] - th[i - 1], 5000, "look-up " + i);
        const named = seen.filter((s) => s[0] === "thesesfr").map((s) => s[1]);
        assert.lengthOf(named, 2);
        for (const i of [0, 1]) assert.isAtMost(named[i], th[i], "the page names theses.fr before its request leaves");
    });
});
