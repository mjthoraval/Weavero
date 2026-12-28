/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// Europe PMC as a source of the Researchers (srcmore140; the Weavero master 2026-12-22 18:33 to 18:35, MJT accepting its terms
// 18:34): one request at a look-up the user clicked, by the ORCID iD, never in a Build; its publications joined to OpenAlex's
// when the page is drawn -- a preprint of a listed paper said inside it, one OpenAlex lacks in a row of its own --; abstracts
// only from Look Up What Is Missing, for the works without one, kept in the cache and never in an item. The rule itself:
// test/unit/people-epmc.unit.ts. Recorded shapes, invented people and works; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/europepmc/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: Europe PMC", function () {
    this.timeout(90000);
    let wv, win, rec, item, calls = [], mode = "found", list = [];
    const launched = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097";
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, what));
    const ep = () => calls.filter((u) => /ebi\.ac\.uk/.test(u));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const work = (n, title, year, more) => Object.assign({ id: "https://openalex.org/W" + n, doi: "https://doi.org/10.5555/oa." + n, display_name: title, publication_year: year, type: "article", cited_by_count: 3,
        authorships: [{ author: { id: "https://openalex.org/A5000000001", display_name: "Ute Ondarra" } }, { author: { display_name: "Rae Marsh" } }], primary_location: { source: { display_name: "Journal of Invented Flows", type: "journal" } }, biblio: {} }, more);
    const WORKS = [
        work(1, "Drops that never land on a heated plate", 2021, { ids: { pmid: "https://pubmed.ncbi.nlm.nih.gov/40000001" } }),
        work(2, "A slow lens under a fast drop", 2020),
        work(3, "Foams that remember the way they were poured", 2019, { abstract_inverted_index: { Foams: [0], "remember.": [1] } }),
    ];
    const row = (o) => Object.assign({ source: "MED", authorString: "Ondarra U, Marsh R.", journalTitle: "J Invented Flows", pubType: "journal article" }, o);
    const LIST = [
        row({ id: "40000001", pmid: "40000001", doi: "10.5555/oa.1", title: "Drops that never land on a heated plate.", pubYear: "2021" }),
        row({ id: "40000002", pmid: "40000002", doi: "10.5555/OA.2", title: "A slow lens under a fast drop.", pubYear: "2020" }),
        row({ id: "PPR9", source: "PPR", doi: "10.5555/pre.9", title: "Drops that never land on a heated plate", pubYear: "2020", journalTitle: undefined, bookOrReportDetails: { publisher: "bioRxiv" }, pubType: "preprint" }),
        row({ id: "40000004", pmid: "40000004", doi: "10.5555/ep.4", title: "Sweat drops on a cold &lt;i&gt;Quercus&lt;/i&gt; leaf.", pubYear: "2018" }),
        row({ id: "40000005", pmid: "40000005", doi: "10.5555/ep.5", title: "How a leaf sheds its rain.", pubYear: "2017" }),
    ];
    const TEXT = "A drop on a hot plate rides on its own vapour. We measure how thin that vapour gets before the drop lands, and find that it does not.";
    const http = (n) => Object.assign(new Error("HTTP " + n), { status: n });
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) {
            if (mode === "down") throw http(500);
            if (mode === "odd") return { version: "6.9" };
            if (mode === "nobody") return { hitCount: 0, resultList: { result: [] } };
            if (url.includes("resultType=core")) {
                const ids = [...decodeURIComponent(url).matchAll(/EXT_ID:(\w+)/g)].map((m) => m[1]);
                return { resultList: { result: ids.map((id) => (id === "40000004" ? { id, source: "MED" } : { id, source: "MED", abstractText: "<h4>Aim</h4>" + TEXT })) } };
            }
            return { hitCount: list.length, resultList: { result: list } };
        }
        if (url.startsWith("https://api.zbmath.org/")) throw http(404);
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        if (url.startsWith("https://api.openalex.org/works")) return { meta: { count: WORKS.length }, results: JSON.parse(JSON.stringify(WORKS)) };
        if (url.startsWith("https://api.openalex.org/awards")) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/A5000000001", display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID, meta: { count: 0 }, results: [] };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const cache = () => wv._wvPeopleCacheRead(rec.id);
    const show = async () => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(main, "their page");
        await until(() => wv._wvPeopleWtProbe(win) && wv._wvPeopleWtProbe(win).ids.length, "the Publications");
    };
    const rows = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids : []; };
    // The list draws the rows in view only: scrolled down until `id`'s is.
    const drawn = async (id) => {
        const body = () => q("[data-wv-pp-works] .wv-pp-wtable .virtualized-table-body");
        await until(body, "the list's body"); // a redraw takes it away for a moment
        for (let top = 0; top <= (body() ? body().scrollHeight : 400); top += 40) {
            if (body()) body().scrollTop = top;
            const r = await wvT.waitFor(() => q(".wv-pp-wtable .row[data-wv-pp-work='" + id + "']"), 300, 20);
            if (r) return r;
        }
        throw new Error("no row of " + id);
    };
    const pick = async (id) => {
        const r = await drawn(id), o = { bubbles: true, cancelable: true, button: 0, view: win };
        for (const t of ["mousedown", "mouseup", "click"]) r.dispatchEvent(new win.MouseEvent(t, o));
        await until(() => q(".wv-pp-ip[data-wv-pp-ip-work='" + id + "']"), "its item pane");
        return q(".wv-pp-ip");
    };
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "europepmc");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const r = q(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1500), Math.min(r.height, 1000)), 1, "white");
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
        for (const m of ["_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleWtProbe", "_wvPeopleEpmcRows", "_wvPeopleEpmcAbsRead", "_wvPeopleSourcesComplete", "_wvPeopleSrcfSet", "_wvPeopleSrcfClose", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_wvPeoplePost", async () => { throw http(429); });
        stub("_wvPeopleS2FromTab", async () => ({ ok: false, why: "busyNoKey", abs: { asked: 0, got: 0 } }));
        stub("_launchURL", (url) => { launched.push(url); });
        await wv._wvPeopleLoad();
        // One of the works OpenAlex lacks is in the library too.
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", "How a leaf sheds its rain");
        item.setField("DOI", "10.5555/ep.5");
        item.setField("date", "2017");
        item.setCreators([{ firstName: "Ute", lastName: "Ondarra", creatorType: "author" }]);
        await item.saveTx();
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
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
        try { if (item) await item.eraseTx(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    beforeEach(function () { calls = []; mode = "found"; list = LIST; launched.length = 0; });

    it("building the list never asks it", async function () {
        const r = await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        assert.isAbove(calls.length, 0, "the others are asked");
        assert.deepEqual(ep(), []);
        assert.notProperty(r.asked, "epmc");
    });

    it("no publication there is an answer; a failure, or another answer, is said under its name and loses nothing", async function () {
        mode = "nobody";
        let r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual([r.errors, r.asked.epmc.found], [[], false]);
        for (mode of ["down", "odd"]) {
            r = await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(r.errors.map((e) => e.source), ["Europe PMC"], mode);
            assert.notProperty(r.asked, "epmc");
        }
        assert.deepEqual((await cache()).epmc.works, []);
    });

    it("a look-up asks it once, by the ORCID iD alone, and for no abstract", async function () {
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.deepEqual(ep(), ["https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=AUTHORID%3A%22" + ORCID + "%22&resultType=lite&pageSize=1000&sort=P_PDATE_D%20desc&format=json"], "the newest first");
        assert.isTrue(r.asked.epmc.found);
        const c = await cache();
        assert.lengthOf(c.epmc.works, 5);
        assert.deepEqual(c.works.map((w) => w.pmid), ["40000001", undefined, undefined]);
    });

    it("the Publications: OpenAlex's, then the ones it lacks, each once; the user's own copy is the same row", async function () {
        await show();
        assert.sameMembers(rows(), ["W1", "W2", "W3", "epmc-MED-40000004", "epmc-MED-40000005"], "the preprint has no row, the library's copy no second one");
        assert.sameMembers(wv._wvPeopleWtProbe(win).noOa, ["epmc-MED-40000004", "epmc-MED-40000005"]);
        const n = main().querySelector("[data-wv-pp-epmc]");
        assert.strictEqual(n.textContent.replace(/[⁨⁩]/g, ""), "+ 2 not in OpenAlex");
        assert.include(n.getAttribute("title"), "Europe PMC", "where they are from: in the tooltip");
        assert.strictEqual(n.tabIndex, 0, "which the keyboard reaches");
        assert.strictEqual(n.getAttribute("data-wv-pp-nooa"), "2", "all the list has besides OpenAlex's");
        assert.deepEqual(n.getAttribute("title").replace(/[\u2068\u2069]/g, "").split("\n").slice(0, 2), ["From Europe PMC and in your libraries: 1", "Only from Europe PMC: 1"], "none left by the author's name alone");
        const p = wv._wvPeopleWtProbe(win);
        assert.deepEqual(p.items[p.ids.indexOf("epmc-MED-40000005")], [item.id]);
        // The choice over the overview counts the row in no library, and does not call it OpenAlex's.
        await until(() => q(".wv-pp-scope [data-wv-pp-part='oa'] .wv-pp-scword"), "the choice of papers");
        assert.deepEqual(["all", "lib", "oa"].map((k) => q(".wv-pp-scope [data-wv-pp-part='" + k + "'] .wv-scope-count-n").textContent), ["5", "1", "4"]);
        assert.strictEqual(q(".wv-pp-scope [data-wv-pp-part='oa'] .wv-pp-scword").textContent, "Only Online");
        const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
        assert.include(plain(q(".wv-pp-scope [data-wv-pp-part='oa']").getAttribute("title")), "Only online: 4", "its tooltip");
        assert.include(plain(q(".wv-pp-scope [data-wv-pp-part='oa']").getAttribute("title")), "3 from OpenAlex, 1 from Europe PMC", "and where they come from");
        assert.lengthOf(Array.from(main().querySelectorAll("[data-wv-pp-part='oa']")), 1, "said once: no legend beside the chart");
        const r = await drawn("epmc-MED-40000004");
        assert.include(r.textContent, "Sweat drops on a cold Quercus leaf", "its markup gone");
        assert.isOk(r.querySelector(".wv-pp-wnooa"), "marked");
        await shot("list");
    });

    it("the item pane: the PubMed number, and the preprint inside its paper, each a link; the source in the tooltip", async function () {
        await show();
        let ip = await pick("W1");
        const pre = ip.querySelector("[data-wv-pp-ip='preprint']");
        assert.isOk(pre, "the preprint's line");
        assert.include(pre.textContent, "10.5555/pre.9");
        assert.include(pre.textContent, "same title and authors");
        assert.notInclude(pre.textContent, "Europe PMC");
        assert.include(pre.querySelector("[role='link']").getAttribute("title"), "Europe PMC");
        pre.querySelector("[role='link']").click();
        ip.querySelector("[data-wv-pp-ip-link='pubmed']").click();
        assert.deepEqual(launched, ["https://doi.org/10.5555/pre.9", "https://pubmed.ncbi.nlm.nih.gov/40000001/"]);
        assert.include(ip.querySelector("[data-wv-pp-ip-link='pubmed']").getAttribute("title"), "OpenAlex", "the number OpenAlex gives too");
        await shot("pane-preprint");
        ip = await pick("W2");
        assert.include(ip.querySelector("[data-wv-pp-ip-link='pubmed']").getAttribute("title"), "Europe PMC");
        assert.isNull(ip.querySelector("[data-wv-pp-ip='preprint']"));
    });

    it("a work the user said is not theirs gets no row from here either", async function () {
        rec.hiddenWorks = [{ id: "W77", doi: "10.5555/EP.4" }];
        try {
            wv._wvPeopleWorksForget(rec.id);
            wv._wvPeopleRenderAll();
            await until(() => rows().length === 4, "one row less");
            assert.notInclude(rows(), "epmc-MED-40000004");
        }
        finally { delete rec.hiddenWorks; wv._wvPeopleWorksForget(rec.id); wv._wvPeopleRenderAll(); }
        await until(() => rows().length === 5, "back");
    });

    it("one of its own saved while the page is open is yours at once, on the same row", async function () {
        await show();
        const at = () => { const p = wv._wvPeopleWtProbe(win), i = p ? p.ids.indexOf("epmc-MED-40000004") : -1; return i < 0 ? undefined : p.items[i]; };
        await until(() => rows().length === 5, "the five rows");
        assert.isEmpty(at() || [], "fixture: not yours yet");
        const it2 = new Zotero.Item("journalArticle");
        it2.libraryID = Zotero.Libraries.userLibraryID;
        it2.setField("title", "Sweat drops on a cold Quercus leaf");
        it2.setField("DOI", "10.5555/ep.4");
        it2.setField("date", "2018");
        it2.setCreators([{ firstName: "Ute", lastName: "Ondarra", creatorType: "author" }]);
        await it2.saveTx();
        try {
            await wvT.waitFor(() => (String(at()) === String(it2.id) ? true : null), 20000, 50);
            assert.deepEqual(at(), [it2.id], "matched");
            assert.lengthOf(rows(), 5, "no second row by the author's name");
        }
        finally {
            await it2.eraseTx();
            await wvT.waitFor(() => (rows().length === 5 && !(at() || []).length ? true : null), 20000, 50);
        }
    });

    it("the page filtered by source: every paper it lists is its own, as its line counts them; hidden, the ones it alone gave go", async function () {
        await show();
        const E4 = "epmc-MED-40000004", E5 = "epmc-MED-40000005", said = () => { const n = main().querySelector("[data-wv-pp-epmc]"); return n ? n.getAttribute("data-wv-pp-epmc") : null; };
        const by = async (inc, exc, ids, line) => {
            wv._wvPeopleSrcfSet(win, rec.id, { inc, exc });
            await until(() => String(rows().slice().sort()) === String(ids), JSON.stringify([inc, exc]) + ": " + rows());
            assert.strictEqual(said(), line, JSON.stringify([inc, exc]));
        };
        try {
            await by(["epmc"], [], ["W1", "W2", E4, E5], "2");
            await shot("filter");
            q(".wv-pp-main > .wv-pp-head [data-wv-pp-act='srcfilter']").click();
            const line = () => win.document.querySelector("#wv-pp-srcf-popup [data-wv-pp-srcf-src='epmc'] .wv-pp-fn");
            await until(line, "its line in the funnel's popup");
            assert.strictEqual(line().textContent.replace(/[⁨⁩]/g, "").trim(), "4 publications");
            wv._wvPeopleSrcfClose(win);
            await by(["openalex"], [], ["W1", "W2", "W3"], null);
            // In the library too: still there by the user's own copy.
            // Listed by it and by Europe PMC, not by OpenAlex: counted, so that the numbers add up (pubsfrom142).
            await by([], ["epmc"], ["W1", "W2", "W3", E5], "1");
            await by([], ["epmc", "items"], ["W1", "W2", "W3"], null);
        }
        finally { wv._wvPeopleSrcfClose(win); wv._wvPeopleSrcfSet(win, rec.id, null); }
        await until(() => rows().length === 5 && said() === "2", "every source again");
    });

    it("the Data Sources page: what it gave, what it may still give, its terms", async function () {
        await show();
        q(".wv-pp-actions [data-wv-pp-act='sources']").click();
        await until(() => q("[data-wv-pp-ds-card='epmc']") && q("[data-wv-pp-ds-epmc]"), "the page");
        // Without an abstract anywhere and listed there: W1, W2, 40000004 and 40000005.
        assert.strictEqual(q("[data-wv-pp-ds-epmc]").getAttribute("data-wv-pp-ds-epmc"), "4");
        const card = q("[data-wv-pp-ds-card='epmc']");
        const lic = card.querySelector("[data-wv-pp-ds-field='licence']");
        assert.include(lic.textContent, "copyright");
        lic.querySelector("[role='link']").click();
        assert.deepEqual(launched, ["https://europepmc.org/copyright"]);
        card.scrollIntoView({ block: "center" });
        await shot("sources-card");
        q("[data-wv-pp-ds-epmc]").scrollIntoView({ block: "center" });
        await shot("sources-gap");
    });

    // Zotero's own errors are no Error of the plugin's: `e instanceof Error` is false there (updlog141).
    it("an abstract request refused is said as such, not as a failure: with the error Zotero gives", async function () {
        const H = /** @type {any} */ (Zotero).HTTP, real = wv._wvPeopleGet, why = {};
        try {
            for (const n of [429, 503, 500]) {
                wv._wvHostHold = {};   // A refusal leaves Europe PMC alone for a minute (netset141): each case from the start.
                wv._wvPeopleGet = async (url) => { throw new H.UnexpectedStatusException({ status: n, channel: null }, String(url), "HTTP GET " + url + " failed with status code " + n); };
                why[n] = (await wv._wvPeopleEpmcAbsRead(rec.id, ["MED/40000001"], new Map(), () => false)).why;
            }
        }
        finally { wv._wvPeopleGet = real; wv._wvHostHold = {}; }
        assert.deepEqual(why, { 429: "busy", 503: "busy", 500: "failed" });
    });

    // G42 (2026-12-27): every asking put today's day on all of them, and half a year never came.
    it("a work it had no abstract of keeps the day it was asked for, when another is asked for later", async function () {
        const real = wv._wvPeopleGet, was = await cache();
        const ago = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10), old = ago(170);
        try {
            await wv._wvPeopleCacheWrite(rec.id, { ...was, epmcabs: { date: old, none: ["MED/40000009"] } });
            wv._wvHostHold = {};
            wv._wvPeopleGet = async () => ({ resultList: { result: [] } });
            assert.deepEqual(await wv._wvPeopleEpmcAbsRead(rec.id, ["MED/40000004"], new Map(), () => false), { asked: 1, got: 0, left: 0, why: "" });
            const kept = (await cache()).epmcabs;
            assert.sameMembers(kept.none, ["MED/40000009", "MED/40000004"]);
            assert.deepEqual(kept.days, { "MED/40000009": old }, "ten days later it is asked for again");
        }
        finally { wv._wvPeopleGet = real; wv._wvHostHold = {}; await wv._wvPeopleCacheWrite(rec.id, was); }
    });

    it("Look Up What Is Missing: the abstracts in one request, for the works without one, shown with their source", async function () {
        this.timeout(120000);
        await wv._wvPeopleSourcesComplete(win, rec.id);
        const core = ep().filter((u) => u.includes("resultType=core"));
        assert.lengthOf(core, 1, "one request");
        assert.sameMembers([...decodeURIComponent(core[0]).matchAll(/EXT_ID:(\w+)/g)].map((m) => m[1]), ["40000001", "40000002", "40000004", "40000005"], "not the one OpenAlex gives, not the preprint");
        const c = await cache();
        assert.deepEqual(c.works.map((w) => w.absSrc), ["epmc", "epmc", undefined]);
        assert.strictEqual(c.works[0].abstract, "Aim " + TEXT);
        assert.deepEqual(c.epmc.works.filter((e) => e.abs).map((e) => e.id), ["40000005"], "a joined work's is kept once");
        assert.deepEqual(c.epmcabs.none, ["MED/40000004"]);
        assert.strictEqual(String(item.getField("abstractNote")), "", "never written to the item");
        await until(() => q("[data-wv-pp-ds-gave-src='epmc'][data-wv-pp-ds-gave-what='abstracts']"), "said on the page");
        await shot("sources-gave");
        await show();
        const ip = await pick("W1");
        const from = ip.querySelector("[data-wv-pp-ip='abstract-src']");
        assert.match(from.textContent.replace(/[⁨⁩]/g, ""), /^From Europe PMC · \d{4}-\d\d-\d\d$/);
        await shot("pane-abstract");
        // Not asked for again; a look-up keeps them.
        calls = [];
        await wv._wvPeopleRefresh(rec.id);
        await wv._wvPeopleSourcesComplete(win, rec.id);
        assert.deepEqual(ep().filter((u) => u.includes("resultType=core")), []);
        const now = await cache();
        assert.deepEqual([now.works.map((w) => w.absSrc), now.epmc.works.filter((e) => e.abs).length], [["epmc", "epmc", undefined], 1]);
    });

    // Review 2026-12-27: a "<" of a comparison cost an abstract all up to the next ">"; the ones kept so stay cut in the caches.
    it("an abstract kept before it was kept whole: shown until the next Look Up What Is Missing, which asks for it once more; the rest of the cache as it was", async function () {
        this.timeout(120000);
        const before = JSON.parse(JSON.stringify(await cache())), PART = "Aim A drop on a hot 3 mm.";
        const cut = JSON.parse(JSON.stringify(before));
        for (const w of cut.works) if (w.id === "W1") { w.abstract = PART; delete w.absWhole; }
        for (const e of cut.epmc.works) if (e.id === "40000005") { e.abs = PART; delete e.absWhole; }
        assert.notDeepEqual(cut, before, "two kept as an earlier Weavero kept them");
        await wv._wvPeopleCacheWrite(rec.id, cut);
        wv._wvPeopleWorksForget(rec.id);
        calls = [];
        await show();
        const ip = await pick("W1");
        assert.include(ip.textContent, PART, "still shown");
        assert.deepEqual(calls, [], "opening the page asks nothing");
        await wv._wvPeopleSourcesComplete(win, rec.id);
        const core = ep().filter((u) => u.includes("resultType=core"));
        assert.lengthOf(core, 1, "one request");
        assert.sameMembers([...decodeURIComponent(core[0]).matchAll(/EXT_ID:(\w+)/g)].map((m) => m[1]), ["40000001", "40000005"], "the two, no other");
        const now = JSON.parse(JSON.stringify(await cache()));
        assert.deepEqual([now.works, now.epmc, now.epmcabs.none], [before.works, before.epmc, before.epmcabs.none], "whole again, nothing else changed");
        calls = [];
        await wv._wvPeopleSourcesComplete(win, rec.id);
        assert.deepEqual(ep().filter((u) => u.includes("resultType=core")), [], "once");
    });

    // The review of 2026-12-23 (r3-lineage.md, 2): a list stays theirs only while the id it was asked by is.
    const act = async (fact, value, what) => { await wv._wvPeopleFactAct(win, rec.id, fact, value, what); wv._wvPeopleRenderAll(); };
    const epmcRows = () => rows().filter((x) => x.startsWith("epmc-"));
    const oaRows = () => rows().filter((x) => /^W\d/.test(x));

    // OpenAlex's works are read newest first, 600 at most (safe140): an older one of here may be among the rest.
    it("OpenAlex's list read in part: an older paper of here is not said to be missing from it, a newer one is", async function () {
        await wv._wvPeopleRefresh(rec.id);
        const c = await cache(), plain = (x) => String(x || "").replace(/[\u2068\u2069]/g, "");
        const tagOf = async (id) => { const t = (await drawn(id)).querySelector(".wv-pp-wnooa"); return t && [t.textContent, plain(t.title)]; };
        const showing = async (n) => {
            await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, c, { worksCount: n, worksFrom: n > c.works.length ? 2019 : 0, epmc: Object.assign({}, c.epmc, { works: c.epmc.works.concat(Object.assign({}, c.epmc.works.find((e) => e.id === "40000004"), { id: "40000006", pmid: "40000006", doi: "10.5555/ep.6", title: "Rain on a warm stonnel", year: 2022 })) }) }));
            wv._wvPeopleTabRender(win);
            await until(() => rows().includes("epmc-MED-40000006") && main().querySelector("[data-wv-pp-epmc]"), "drawn: " + rows());
        };
        const says = async (id, words) => { let t = await tagOf(id); for (const b = wvT.budget(5000); (!t || t[0] !== words) && !b.over(); t = await tagOf(id)) await wvT.sleep(100); return t; };   // fixed-wait: between two looks.
        try {
            await show();
            await showing(700);
            for (const id of ["epmc-MED-40000004", "epmc-MED-40000005"]) {
                const t = await says(id, "Not compared with OpenAlex");
                assert.strictEqual(t[0], "Not compared with OpenAlex", id + ": older than the oldest read (2019)");
                assert.include(t[1], "Europe PMC", "where it is from");
                assert.include(t[1], "Of OpenAlex’s 700 works by this researcher, the 3 newest were read");
                assert.notInclude(t[1], "author’s name", "not found by the name");
            }
            assert.strictEqual((await tagOf("epmc-MED-40000006"))[0], "Not in OpenAlex", "2022: newer than the oldest read, so truly not there");
            assert.strictEqual(plain(main().querySelector("[data-wv-pp-epmc]").textContent), "+ 3 beside the 3 newest works read");
            assert.include(plain(main().querySelector("[data-wv-pp-epmc]").getAttribute("title")), "From Europe PMC", "where from: in the tooltip");
            await showing(3);
            assert.strictEqual((await says("epmc-MED-40000004", "Not in OpenAlex"))[0], "Not in OpenAlex", "every work read: it is not there");
            assert.strictEqual(plain(main().querySelector("[data-wv-pp-epmc]").textContent), "+ 3 not in OpenAlex");
        }
        finally { await wv._wvPeopleCacheWrite(rec.id, c); wv._wvPeopleTabRender(win); }
    });

    it("the ORCID iD rejected: the publications it brought go, stay away at the next look-up, and are back with it", async function () {
        await wv._wvPeopleRefresh(rec.id);
        await show();
        await until(() => epmcRows().length === 2, "fixture: two of its own");
        try {
            await act("orcid", ORCID, "reject");
            await until(() => rows().length && !epmcRows().length, "gone: " + rows());
            assert.isNull(main().querySelector("[data-wv-pp-epmc]"), "nor counted");
            calls = [];
            await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(ep(), [], "no iD to ask by");
            await until(() => oaRows().length === 3, "OpenAlex's");
            assert.deepEqual(epmcRows(), [], "still away");
        }
        finally { await act("orcid", ORCID, "restore"); }
        await until(() => epmcRows().length === 2, "back");
    });

    it("another ORCID iD, and Europe PMC not answering: the first one's publications are not shown as theirs", async function () {
        const was = rec.lines.slice();
        try {
            rec.lines = rec.lines.filter((l) => l.fact !== "orcid").concat({ fact: "orcid", value: "0000-0001-2345-6789", source: "me", status: "chosen", date: "2026-12-02" });
            mode = "down";
            const r = await wv._wvPeopleRefresh(rec.id);
            assert.deepEqual(r.errors.map((e) => e.source), ["Europe PMC"]);
            await show();
            await until(() => oaRows().length === 3, "OpenAlex's");
            await wvT.waitFor(() => (epmcRows().length ? null : true), 3000, 40);
            assert.deepEqual(epmcRows(), []);
        }
        finally { rec.lines = was; mode = "found"; await wv._wvPeopleSave([rec]); }
        await wv._wvPeopleRefresh(rec.id);
        await until(() => epmcRows().length === 2, "the first iD again");
    });

    it("the OpenAlex profile rejected: its works go, the next look-up does not read it again, and they are back with it", async function () {
        const ids = [...new Set(rec.lines.filter((l) => l.fact === "openalex").map((l) => l.value))];
        assert.deepEqual(ids, ["A5000000001"], "fixture");
        await show();
        await until(() => oaRows().length === 3, "fixture: its three works");
        try {
            await act("openalex", ids[0], "reject");
            await until(() => rows().length && !oaRows().length, "gone: " + rows());
            assert.include(rows(), "epmc-MED-40000001", "Europe PMC's by the iD have rows of their own");
            calls = [];
            await wv._wvPeopleRefresh(rec.id);
            const oa = calls.filter((u) => /api\.openalex\.org\/(works|awards)/.test(u));
            assert.deepEqual(oa.filter((u) => u.includes(ids[0])), [], "the rejected profile's works and grants");
            // The grants by the ORCID iD itself are asked all the same (grantrev141): the iD is still theirs.
            assert.deepEqual(oa.map((u) => [u.includes("/awards"), u.includes("0000-0002-1825-0097")]), [[true, true]], "the grants by the iD, nothing else: " + oa);
            await until(() => rows().length, "drawn again");
            assert.deepEqual(oaRows(), [], "still away");
        }
        finally { await act("openalex", ids[0], "restore"); }
        await until(() => oaRows().length === 3, "back");
    });
});
