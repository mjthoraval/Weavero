/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// INSPIRE-HEP as a source of the Researchers (srcmore140; the Weavero master 2026-12-22 18:34 and 19:33): one request at a
// look-up the user clicked, for that one researcher -- by the ORCID iD, or by the INSPIRE id once they kept it --, never in a
// Build; the request names its fields and no e-mail address is among them; its values are suggested, with its name; its career
// is the history of who lists no post on ORCID. The parser: test/unit/people-inspire.unit.ts. A recorded shape, invented
// people; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/inspire/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: INSPIRE-HEP", function () {
    this.timeout(90000);
    let wv, win, rec, calls = [], mode = "found";
    const launched = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097";
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const row = (fact) => (main() ? main().querySelector("[data-wv-pp-fact='" + fact + "']") : null);
    const values = (fact) => (row(fact) ? Array.from(row(fact).querySelectorAll(".wv-pp-val")).map((e) => e.getAttribute("data-value")) : []);
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 6000, 40).then((r) => assert.isOk(r, what));
    const hep = () => calls.filter((u) => /inspirehep/.test(u));
    const line = (fact) => rec.lines.filter((l) => l.fact === fact && l.source === "inspire").map((l) => [l.value, l.status]);
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const AUTHOR = { name: { value: "Ondarra, Ute", preferred_name: "Ute Ondarra", native_names: ["翁達拉"] }, control_number: 1000001,
        ids: [{ schema: "ORCID", value: ORCID }, { schema: "INSPIRE BAI", value: "U.Ondarra.1" }, { schema: "INSPIRE ID", value: "INSPIRE-00000001" }],
        positions: [{ institution: "Example U.", rank: "SENIOR", start_date: "2011", current: true }, { institution: "Sample Inst.", rank: "POSTDOC", start_date: "2007", end_date: "2011", current: false },
            { institution: "Old Town U.", rank: "PHD", start_date: "2003", end_date: "2007", current: false }],
        advisors: [{ name: "Vale, Otto", degree_type: "phd", record: { $ref: "https://inspirehep.net/api/authors/1000002" } }], urls: [{ value: "https://ondarra.example.org/" }] };
    const http = (n) => Object.assign(new Error("HTTP " + n), { status: n });
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://inspirehep.net/api/authors?")) {
            if (mode === "down") throw http(500);
            if (mode === "busy") throw Object.assign(http(429), { xmlhttp: { status: 429, getResponseHeader: (h) => (/^retry-after$/i.test(h) ? "1" : null) } });
            return { hits: mode === "nobody" ? { total: 0, hits: [] } : { total: 1, hits: [{ metadata: JSON.parse(JSON.stringify(AUTHOR)) }] } };
        }
        if (url.startsWith("https://api.zbmath.org/")) return { result: [] };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/A5000000001", display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID, meta: { count: 0 }, results: [] };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const show = async () => { wv._wvPeopleTabOpen(win, { personID: rec.id }); await until(main, "their page"); };
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "inspire");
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
        for (const m of ["_wvPeopleRefresh", "_wvPeopleBuildRun", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleSourcesOpen", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_launchURL", (url) => { launched.push(url); });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
        rec.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    beforeEach(function () { calls = []; mode = "found"; launched.length = 0; });

    it("building the list never asks it, with an ORCID iD too", async function () {
        const r = await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        assert.isAbove(calls.length, 0, "the others are asked");
        assert.deepEqual(hep(), []);
        assert.notProperty(r.asked, "inspire");
    });

    it("nobody there: an answer that found nothing, no error; a failure is said under its name", async function () {
        mode = "nobody";
        let r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.strictEqual(r.asked.inspire.found, false);
        mode = "down";
        r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors.map((e) => e.source), ["INSPIRE-HEP"]);
        assert.notProperty(r.asked, "inspire");
    });

    it("a look-up asks it once, by the ORCID iD alone, for named fields; its values are suggested, under its name", async function () {
        await show();
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.lengthOf(hep(), 1);
        const u = new win.URL(hep()[0]);
        assert.deepEqual([u.pathname, u.searchParams.get("q"), u.searchParams.get("size")], ["/api/authors", "ids.value:" + ORCID, "2"]);
        assert.notMatch(u.searchParams.get("fields"), /mail|birth|death|(^|,)(positions|advisors)(,|$)/);
        assert.isTrue(r.asked.inspire.found);
        assert.deepEqual(line("inspire"), [["U.Ondarra.1", "suggested"]]);
        assert.deepEqual([line("phd.institution"), line("phd.year"), line("link.advisor")], [[["Old Town U.", "suggested"]], [["2007", "suggested"]], [["Otto Vale", "suggested"]]]);
        assert.deepEqual(line("name.other"), [["翁達拉", "suggested"]]);
        await until(() => values("inspire").length, "on the page");
        assert.strictEqual(main().querySelector("[data-wv-pp-flabel='inspire']").textContent, "INSPIRE-HEP");
        row("inspire").querySelector("[role='link']").click();
        assert.deepEqual(launched, ["https://inspirehep.net/authors?q=ids.value%3AU.Ondarra.1"]);
    });

    it("who lists no post on ORCID has INSPIRE's career as their affiliations, each with its source", async function () {
        const names = () => Array.from(main().querySelectorAll("[data-wv-pp-fact='place'] .wv-pp-place:not([hidden])")).map((e) => [e.querySelector(".wv-pp-vtext").textContent, (e.querySelector(".wv-pp-plyears") || { textContent: "" }).textContent]);
        await until(() => names().length >= 3, "the career");
        assert.deepEqual(names(), [["Example U.", "2011–"], ["Sample Inst.", "2007–2011"], ["Old Town U.", "PhD 2003–2007"]]);
        const tip = main().querySelector("[data-wv-pp-fact='place'] .wv-pp-place:nth-child(2)").getAttribute("title");
        assert.include(tip, "INSPIRE-HEP: Postdoc, 2007–2011");
        await shot("page", () => row("place"));
        await shot("ids", () => row("inspire"));
    });

    it("another source names an institution: INSPIRE's short name is not beside it", async function () {
        rec.lines.push({ fact: "institution", value: "Example University", source: "wikidata", status: "confirmed", date: "2026-12-01" });
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(line("institution"), []);
        // One that ORCID says no more goes at this look-up: INSPIRE's is there at once, not at the next one (pplrev141c).
        for (const l of rec.lines) if (l.fact === "institution" && l.source === "wikidata") Object.assign(l, { source: "orcid", value: "Sample Institute" });
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "institution").map((l) => [l.value, l.source, l.status]), [["Example U.", "inspire", "suggested"]]);
    });

    it("its id kept: asked by that id; removed: what the record gives is not taken again", async function () {
        const own = rec.lines.find((l) => l.fact === "inspire");
        own.status = "chosen";
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(hep().map((x) => new win.URL(x).searchParams.get("q")), ["ids.value:U.Ondarra.1"]);
        own.status = "rejected";
        rec.lines = rec.lines.filter((l) => l.source !== "inspire" || l === own);
        // Its career is not theirs either, before any look-up (pplrev141c).
        wv._wvPeopleRenderAll();
        await until(() => !/Sample Inst\./.test(row("place") ? row("place").textContent : ""), "the career is gone from the affiliations");
        // The id restored: the career is back, without a request (pplrev141d); then removed again.
        calls = [];
        own.status = "suggested";
        wv._wvPeopleRenderAll();
        await until(() => /Sample Inst\./.test(row("place") ? row("place").textContent : ""), "the career is back with the id");
        assert.lengthOf(calls, 0, "nothing asked");
        own.status = "rejected";
        calls = [];
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.lengthOf(hep(), 1);
        assert.strictEqual(r.asked.inspire.found, false);
        assert.deepEqual(rec.lines.filter((l) => l.source === "inspire").map((l) => [l.fact, l.status]), [["inspire", "rejected"]]);
        rec.lines = rec.lines.filter((l) => l !== own);
        await wv._wvPeopleRefresh(rec.id);
        assert.isNotEmpty(line("phd.year"), "asked for again once it is not removed");
    });

    it("a record that brings an e-mail address all the same: not shown, not kept in their folder", async function () {
        const was = AUTHOR.urls, at = "ute" + "@" + "example.org";
        AUTHOR.urls = [...was, { value: "mailto:" + at }];
        AUTHOR.email_addresses = [{ value: at }];
        try { await wv._wvPeopleRefresh(rec.id); }
        finally { AUTHOR.urls = was; delete AUTHOR.email_addresses; }
        assert.lengthOf(hep(), 1);
        const kept = await wv._wvPeopleCacheRead(rec.id);
        assert.isOk(kept.raw.inspire.hits.hits[0].metadata.name, "the answer is kept");
        assert.notInclude(JSON.stringify(kept) + JSON.stringify(rec) + main().textContent, at);
        assert.notProperty(kept.raw.inspire.hits.hits[0].metadata, "email_addresses");
    });

    it("it refuses (429): said with the time, and left alone for 5 s even when it asks for one", async function () {
        mode = "busy";
        const t = Date.now(), r = await wv._wvPeopleRefresh(rec.id);
        try {
            assert.deepEqual(r.errors.map((e) => e.source), ["INSPIRE-HEP"]);
            assert.isAtLeast(wv._wvHostHold["inspirehep.net"].until, t + 5000);
            mode = "found";
            const again = await wv._wvPeopleRefresh(rec.id);
            if (Date.now() < t + 5000) { assert.lengthOf(hep(), 1, "not asked again yet"); assert.deepEqual(again.errors.map((e) => e.source), ["INSPIRE-HEP"]); }
        }
        finally { delete wv._wvHostHold["inspirehep.net"]; }
    });

    it("the Data Sources page: what is asked, no e-mail address, its licence, a link to its terms", async function () {
        await show();
        q(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const card = () => q("[data-wv-pp-ds-card='inspire']");
        await until(card, "its card");
        const field = (k) => card().querySelector("[data-wv-pp-ds-field='" + k + "']");
        for (const k of ["takes", "when", "sent", "trust", "limits"]) assert.isAbove(field(k).textContent.length, 10, k);
        assert.include(field("sent").textContent, "no e-mail address");
        assert.include(field("licence").textContent, "CC0");
        field("licence").querySelector("[role='link']").click();
        assert.deepEqual(launched, ["https://help.inspirehep.net/knowledge-base/terms-of-use/"]);
        await shot("sources", card);
        wv._wvPeopleSourcesClose(win);
    });
});
