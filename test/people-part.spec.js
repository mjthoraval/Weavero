/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The two other lists a look-up reads in part say so on the researcher's page (awardscut141; the master 2026-12-23 12:51: "in the
// same words and with the same button where more can be read"): the grants OpenAlex says they hold (200 a page), on the Grants
// card, and Europe PMC's publications (1,000 an answer), beside the line of OpenAlex's. An invented researcher, invented grants
// and works; no request leaves this file. The rules: test/unit/people-part.unit.ts. OpenAlex's own list: people-rest.spec.js.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/part/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: grants and Europe PMC's publications read in part", function () {
    this.timeout(120000);
    let wv, win, rec, calls = [], gate = null, broken = null, odd = false, nGrants = 0, nEpmc = 0, winSize = null;
    const undo = [], DARK = "ui.systemUsesDarkTheme", OFF = "weavero.sources.openalex";
    const ORCID = "0000-0002-1825-0097", OA = "A5000000003";
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\s+/g, " ").trim();
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const until = async (f, what, ms = 15000) => { let v; const ok = await wvT.waitFor(() => { v = f(); return v ? true : null; }, ms, 30); assert.isOk(ok, typeof what === "function" ? what() : what); return v; };
    const line = (kind) => (main() ? main().querySelector("[data-wv-pp-readof='" + rec.id + " " + kind + "']") : null);
    const said = (kind) => { const l = line(kind); return l && !l.hidden ? plain(l.querySelector(".wv-pp-wread-text").textContent) : ""; };
    const act = (kind, k) => { const l = line(kind); return l ? l.querySelector("button[data-wv-pp-readact='" + k + "']") : null; };
    const held = () => rec.lines.filter((l) => l.fact === "grant" && l.source === "openalex").length;
    const awards = () => calls.filter((u) => u.startsWith("https://api.openalex.org/awards?filter=investigators"));
    const epmc = () => calls.filter((u) => u.startsWith("https://www.ebi.ac.uk/europepmc/")).map((u) => new URL(u).searchParams.get("query"));
    const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.length : 0; };
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const refusal = (status) => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { response: null, getResponseHeader: () => null } });

    const award = (i) => ({ id: "https://openalex.org/G77" + (1000 + i), display_name: "Invented grant " + (i + 1) + " on drops and films", funder: { display_name: i % 2 ? "Foundation for Fluids" : "Invented Research Council" }, funder_award_id: "WVP-" + (1000 + i),
        start_year: 2026 - Math.floor(i / 20), end_year: 2028 - Math.floor(i / 20), landing_page_url: null, funding_type: "grant" });
    const yearOf = (i) => 2026 - Math.floor(i / 40);
    const PLACES = "attics bakeries caves deserts estuaries forests gardens harbours inns jungles".split(" ");
    const paper = (i) => ({ id: String(45000000 + i), source: "MED", pmid: String(45000000 + i), doi: "10.5555/wv-part." + i, title: "Invented study number " + i + " of " + PLACES[i % 10], authorString: "Thoranel MJ, Bellamy I.", pubYear: String(yearOf(i)), journalTitle: "J Invented Flows", pubType: "journal article" });
    const answer = async (url) => {
        calls.push(url);
        if (gate) await gate(url);
        if (broken) { const e = broken(url); if (e) throw e; }
        if (url.startsWith("https://api.openalex.org/awards?filter=investigators")) {
            const u = new URL(url), page = Number(u.searchParams.get("page") || 1);
            return { ...(odd ? {} : { meta: { count: nGrants } }), results: Array.from({ length: nGrants }, (_, i) => award(i)).slice((page - 1) * 200, page * 200) };
        }
        if (url.startsWith("https://api.openalex.org/awards")) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 1 }, results: [{ id: "https://openalex.org/W661", doi: "https://doi.org/10.5555/wv-part.oa", display_name: "The one work of theirs that is indexed twice", publication_year: 2024, type: "article", biblio: {}, primary_location: null, cited_by_count: 3, authorships: [{ author: { id: "https://openalex.org/" + OA, display_name: "Mette-Jane Thoranel" } }] }] };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/" + OA, display_name: "Mette-Jane Thoranel", orcid: "https://orcid.org/" + ORCID, works_count: 1, summary_stats: { h_index: 1, i10_index: 0 }, cited_by_count: 3 };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) {
            const upto = /PUB_YEAR:\[1000 TO (\d+)\]/.exec(new URL(url).searchParams.get("query")), all = Array.from({ length: nEpmc }, (_, i) => i).filter((i) => !upto || yearOf(i) <= Number(upto[1]));
            return { hitCount: all.length, resultList: { result: all.slice(0, 1000).map(paper) } };
        }
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const show = async () => { wv._wvPeopleTabOpen(win, { personID: rec.id }); await until(main, "their page"); wv._wvPeoplePtabSet(win, "works"); };
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "part");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            el().scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = main().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1200), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };
    /** A new researcher as far as the cache and the grants go, looked up once. */
    const lookedUp = async (grants, papers) => {
        nGrants = grants; nEpmc = papers;
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "", raw: {} });
        rec.lines = rec.lines.filter((l) => l.fact !== "grant");
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        await show();
        wv._wvPeopleTabRender(win);
        await until(() => listed() >= 1 + Math.min(papers, 1000), () => "the list: " + listed());
        if (grants && !papers) wv._wvPeoplePtabSet(win, "grants");
        calls = [];
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleWtProbe", "_wvPeopleRestLine", "_wvPeopleRestStop"]) wvT.method(m);
        win = Zotero.getMainWindow();
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        stub("_wvPeopleGet", (url) => answer(String(url)));
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Thoranel", "Mette-Jane");
        rec.check = false;
        rec.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" }, { fact: "openalex", value: OA, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        gate = null; broken = null;
        try { wv._wvPeopleRestStop(rec.id); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); Zotero.Prefs.clear(OFF); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    beforeEach(function () { calls = []; gate = null; broken = null; odd = false; wv._wvOaHold = null; wv._wvHostHold = {}; });

    it("lists read whole say nothing", async function () {
        await lookedUp(3, 5);
        assert.strictEqual(held(), 3);
        assert.strictEqual(said("epmc"), "");
        wv._wvPeoplePtabSet(win, "grants");
        await until(() => main().querySelector(".wv-pp-grantpane[data-wv-pp-gtdrawn]"), "the Grants tab");
        assert.strictEqual(said("grants"), "");
    });

    it("200 of 320 grants: the Grants tab says so; Read the Rest reads the others, and the line goes", async function () {
        await lookedUp(320, 0);
        assert.strictEqual(held(), 200);
        await until(() => said("grants"), "the line");
        assert.strictEqual(said("grants"), "200 of 320 grants read from OpenAlex, back to 2017");
        assert.isOk(line("grants").closest(".wv-pp-bpane[data-wv-pp-ptab='grants'] [data-wv-pp-toolsof='grants']"), "on the Grants tab");
        assert.include(plain(line("grants").getAttribute("title")), "The older ones are missing here. Of 2017, some may be missing too.");
        assert.strictEqual(plain(act("grants", "rest").textContent), "Read the Rest");
        await shot("grants-cut", () => line("grants"));
        act("grants", "rest").click();
        await until(() => held() === 320 && !said("grants"), () => held() + " grants, the line: " + said("grants"));
        assert.deepEqual(awards().map((u) => new URL(u).searchParams.get("page")), [null, "2"], "by page number");
        assert.isEmpty(calls.filter((u) => /cursor/.test(u)));
        await shot("grants-whole", () => main().querySelector(".wv-pp-grantpane"));
    });

    it("the next look-up reads the first page alone, and what was read further stays", async function () {
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.lengthOf(awards(), 1);
        assert.strictEqual(held(), 320);
        assert.strictEqual(said("grants"), "");
    });

    it("a refusal in the middle: what came is kept, the line says how far", async function () {
        await lookedUp(700, 0);
        broken = (url) => (/&page=3/.test(url) ? refusal(500) : null);
        (await until(() => act("grants", "rest"), "the button")).click();
        await until(() => said("grants").startsWith("400 of 700"), () => "the line: " + said("grants"));
        assert.strictEqual(said("grants"), "400 of 700 grants read from OpenAlex, back to 2007 · the reading was interrupted by an error");
        assert.strictEqual(held(), 400);
        broken = null;
        act("grants", "rest").click();
        await until(() => held() === 700 && !said("grants"), () => held() + " grants, the line: " + said("grants"));
    });

    it("Stop, and Escape, end it; the button comes back", async function () {
        await lookedUp(700, 0);
        for (const how of ["button", "Escape"]) {
            gate = (url) => (/&page=2/.test(url) ? new Promise(() => {}) : null);
            (await until(() => act("grants", "rest"), "the button")).click();
            const stop = await until(() => act("grants", "stop"), "Stop");
            assert.match(said("grants"), /^Reading OpenAlex: 200 of 700 grants…$/);
            await until(() => calls.some((u) => /&page=2/.test(u)), "the second page asked");
            if (how === "button") stop.click();
            else main().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            await until(() => act("grants", "rest") && said("grants").startsWith("200 of 700"), () => how + ": " + said("grants"));
            assert.strictEqual(held(), 200);
            gate = null; calls = [];
        }
    });

    // The review of 2026-12-23 (j5-people-data.md 1, "a second way in"): the pages in hand were merged into the record all the same.
    it("a profile rejected, or the iD, while the rest is read: nothing of what came is kept", async function () {
        const OB = "A5000000005";
        for (const [fact, value] of [["openalex", OB], ["orcid", ORCID]]) {
            if (fact === "openalex") rec.lines.push({ fact, value, source: "me", status: "chosen", date: "2026-12-02" });
            await lookedUp(700, 0);
            const was = JSON.stringify((await wv._wvPeopleCacheRead(rec.id)).awards), had = held();
            let go = null;
            gate = (url) => (/awards\?filter=investigators.*&page=3/.test(url) ? new Promise((r) => { go = r; }) : null);
            (await until(() => act("grants", "rest"), "the button")).click();
            await until(() => go, "the third page asked");
            // Every source's line of it, as the user's Reject.
            const ls = rec.lines.filter((x) => x.fact === fact && x.value === value);
            for (const l of ls) l.status = "rejected";
            await wv._wvPeopleSave([rec]);
            go();
            await until(() => !wv._wvPeopleRestOf(rec.id, "grants").busy, "ended");
            assert.strictEqual(held(), had, fact + ": the second page's grants are not merged");
            assert.strictEqual(JSON.stringify((await wv._wvPeopleCacheRead(rec.id)).awards), was, fact + ": nor counted as read");
            gate = null;
            if (fact === "openalex") rec.lines = rec.lines.filter((x) => !ls.includes(x)); else for (const l of ls) l.status = "chosen";
            await wv._wvPeopleSave([rec]);
        }
    });

    it("grants answered without their count: a full page is not all of them", async function () {
        odd = true;
        await lookedUp(320, 0);
        await until(() => said("grants"), "the line");
        assert.strictEqual(said("grants"), "200 grants read from OpenAlex: there may be more");
        act("grants", "rest").click();
        await until(() => held() === 320 && !said("grants"), () => held() + " grants, the line: " + said("grants"));
    });

    it("OpenAlex turned off: said, and no button", async function () {
        await lookedUp(320, 0);
        Zotero.Prefs.set(OFF, false);
        try {
            wv._wvPeopleTabRender(win);
            await until(() => /turned off in Weavero’s settings$/.test(said("grants")), () => "the line: " + said("grants"));
            assert.isNull(line("grants").querySelector("button"));
        }
        finally { Zotero.Prefs.clear(OFF); }
    });

    it("1,000 of Europe PMC's 1,400 publications: the same line above the list; the rest comes by year, in place", async function () {
        await lookedUp(0, 1400);
        assert.strictEqual(listed(), 1001);
        await until(() => said("epmc"), "the line");
        assert.strictEqual(said("epmc"), "1,000 of 1,400 publications read from Europe PMC, back to 2002");
        assert.isNotNull(line("epmc").closest("[data-wv-pp-works], .wv-pp-sectitle, .wv-pp-sec"), "with the Publications");
        // In the toolbar beside the figures, or under them, never over them: they do not wrap, so the line is not among them.
        const mine = Array.from(line("epmc").children).map((e) => e.getBoundingClientRect());
        const stats = Array.from(line("epmc").closest(".wv-pp-tinfo").querySelectorAll(".wv-pp-stats > *")).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
        assert.isAbove(stats.length, 0, "the figures are there");
        for (const x of mine) for (const y of stats) {
            assert.isFalse(x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5, "over the figures: " + JSON.stringify([x, y]));
        }
        await shot("epmc-cut", () => line("epmc"));
        const table = main().querySelector(".wv-pp-wtable");
        act("epmc", "rest").click();
        await until(() => listed() === 1401 && !said("epmc"), () => listed() + " listed, the line: " + said("epmc"));
        assert.deepEqual(epmc(), ['AUTHORID:"' + ORCID + '" AND PUB_YEAR:[1000 TO 2003]']);
        assert.strictEqual(main().querySelector(".wv-pp-wtable"), table, "the list grew where it stands");
        await shot("epmc-whole", () => main().querySelector(".wv-pp-wtable"));
        calls = [];
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.lengthOf(epmc(), 1, "the next look-up asks once");
        assert.lengthOf((await wv._wvPeopleCacheRead(rec.id)).epmc.works, 1400, "and loses nothing");
    });
});
