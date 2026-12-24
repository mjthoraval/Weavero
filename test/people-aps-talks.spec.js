/* global describe, it, before, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils */

// The abstracts of the talks given at the American Physical Society's meetings (aps140; MJT 2026-12-22 13:18). OpenAlex
// lists these talks without a DOI and without an abstract; their own link is the talk's page, on one of two sites.
// Guards:
//   - only on Look Up What Is Missing; only the works without an abstract whose own link is on one of the two sites; one
//     request at a time, a pause between two; the talk's number shown, and Stop;
//   - a redirect is followed to these two sites only; 403 and 429 stop it;
//   - the page's abstract as text, only when the page's title is the talk's; kept in the cache with its source and day,
//     through a later lookup too; a page without one is not asked again;
//   - the request: Zotero's own client, no cookies, nothing of the user in it.
// The pages are the sites' shapes (read 2026-12-22) with made-up people and text; no request leaves this file. What is
// asked, what an answer means, whose title it is: test/unit/aps-talk.unit.ts.

describe("Weavero — Researchers: the abstracts of the APS talks", function () {
    this.timeout(90000);
    let wv, win, doc, Ines, asked = [], others = [], held = null, answer = null;
    const OA = "A5000000002", GAP = 150;
    const OLD = "https://meetings.aps.org/Meeting/EXA01/Session/X1.", NEW = "https://meetings-archive.aps.org/exa/2001/x1/";
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const ds = () => q(".wv-pp-main[data-wv-pp-ds='" + Ines.id + "']");
    const button = () => ds() && ds().querySelector("[data-wv-pp-act='complete']");
    const done = () => wvT.waitFor(() => { const d = ds(); return d && d.querySelector("[data-wv-pp-ds-gave='done']") && d.querySelector("[data-wv-pp-ds-ready]") ? d : null; }, 20000, 30);
    const line = (d) => { const e = d.querySelector("[data-wv-pp-ds-gave-src='aps']"); return e ? [e.getAttribute("data-wv-pp-ds-gave-what"), txt(e)] : null; };
    const cache = () => wv._wvPeopleCacheRead(Ines.id);
    const abs = async () => Object.fromEntries((await cache()).works.map((w) => [w.id, w.abstract || ""]));
    const urls = () => asked.map((a) => a.url);

    /** A talk's page as the sites write it: schema.org's Event in <article>. */
    const page = (title, abstract) => "<!DOCTYPE html><html lang=\"en\"><head><title>" + title + "</title><meta name=\"citation_title\" content=\"" + title + "\"></head><body>"
        + "<nav><ol><li itemprop=\"itemListElement\"><span itemprop=\"name\">Session X1</span></li></ol></nav>"
        + "<article itemscope itemtype=\"https://schema.org/Event\"><header><h1 itemprop=\"name\">" + title + "</h1><p><data value=\"ORAL\">ORAL</data></p>"
        + "<section itemprop=\"workPerformed\" itemscope itemtype=\"https://schema.org/ScholarlyArticle\"><meta itemprop=\"name\" content=\"" + title + "\">"
        + (abstract === null ? "" : "<h2>Abstract</h2> <div itemprop=\"abstract\">" + abstract + "</div>") + "</section></header>"
        + "<section><h2>Authors</h2><ul id=\"tpl-author-list\"><li itemprop=\"contributor\"><p itemprop=\"name\">Ines Marlow</p></li></ul></section></article>"
        + "<script>document.documentElement.setAttribute('data-ran', '1');</" + "script></body></html>";
    const ok = (html) => ({ status: 200, location: "", html });
    const to = (location) => ({ status: 301, location, html: "" });
    /** The talks: 1 through a redirect; 2 another talk's page; 3 a page without an abstract; 4 sent elsewhere; 5 gone. */
    const PAGES = {
        [OLD + "1"]: () => to(NEW + "1"),
        [NEW + "1"]: () => ok(page("Drops on a made-up surface", "Drops of a made-up\n   liquid at Re $\\sim $ 600 <i>spread</i>.")),
        [OLD + "2"]: () => ok(page("Bubbles in another tank", "Not this talk's.")),
        [NEW + "3"]: () => ok(page("Rings under a falling drop", null)),
        [OLD + "4"]: () => to("https://example.com/exa/4"),
        [OLD + "5"]: () => ({ status: 404, location: "", html: "" }),
    };
    const LINKS = { 1: ["Drops on a Made-Up Surface", OLD + "1"], 2: ["Jets from a made-up nozzle", OLD + "2"], 3: ["Rings under a falling drop", NEW + "3"], 4: ["A film that breaks", OLD + "4"], 5: ["Waves on a shallow layer", OLD + "5"],
        6: ["A talk at another meeting", "https://example.org/talks/6"], 7: ["A talk OpenAlex has the abstract of", OLD + "7"] };
    const oaWork = (n) => ({ id: "https://openalex.org/W91" + n, doi: null, display_name: LINKS[n][0], publication_year: 2010 + n, type: "article", cited_by_count: 0,
        primary_location: { landing_page_url: LINKS[n][1], source: { display_name: "Meeting of Examples", type: "conference" } }, authorships: [{ author: { display_name: "Ines Marlow" } }],
        abstract_inverted_index: n === 7 ? { "OpenAlex's": [0], "own.": [1] } : null });
    const get = async (url) => {
        others.push(url);
        if (url.startsWith("https://api.openalex.org/authors/")) return { id: "https://openalex.org/" + OA, display_name: "Ines Marlow", works_count: 7, cited_by_count: 0, summary_stats: { h_index: 0, i10_index: 0 }, last_known_institutions: [], affiliations: [] };
        if (url.startsWith("https://api.openalex.org/awards?")) return { results: [] };
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 7 }, results: [1, 2, 3, 4, 5, 6, 7].map(oaWork) };
        if (url.startsWith("https://api.archives-ouvertes.fr/")) return { response: { numFound: 0, docs: [] } };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://www.idref.fr/services/id2idref/")) return { sudoc: null };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        throw new Error("not recorded: " + url);
    };
    const open = async () => {
        wv._wvPeopleSourcesClose(win); // the Data Sources page of the case before
        wv._wvPeopleTableOpen(win, Ines.id, false);
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + Ines.id + "']"), 5000, 30), "their page");
        q(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const d = await wvT.waitFor(() => (ds() && ds().querySelector("[data-wv-pp-ds-ready]") ? ds() : null), 8000, 30);
        assert.isOk(d, "the Data Sources page");
        return d;
    };
    const press = async () => {
        button().click();
        assert.isOk(await wvT.waitFor(() => (button() && button().getAttribute("aria-busy") ? true : null), 3000, 20), "asking");
    };
    /** As before any talk page was read. */
    const forget = async () => {
        const c = await cache();
        delete c.aps;
        if (c.asked) delete c.asked.aps;
        for (const w of c.works) if (w.absSrc === "aps") { delete w.abstract; delete w.absSrc; delete w.absDate; }
        await wv._wvPeopleCacheWrite(Ines.id, c);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleApsGet", "_wvPeopleApsGap", "_wvPeopleTalksRead", "_wvPeopleSourcesComplete", "_wvPeopleGet", "_wvPeopleCacheRead"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        Ines = await wv._wvPeopleCreate("Marlow", "Ines");
        Ines.check = false;
        Ines.lines.push({ fact: "openalex", value: OA, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([Ines]);
        wv._wvPeopleGet = (url) => get(String(url));
        wv._wvPeoplePost = async (url) => { others.push(String(url)); return []; };
        wv._wvPeopleGetText = async (url) => { throw new Error("not recorded: " + url); };
        wv._wvPeopleApsGap = () => GAP;
        wv._wvPeopleApsGet = async (url) => {
            const a = { url: String(url), at: Date.now(), end: 0 };
            asked.push(a);
            // Another request started meanwhile would be seen here.
            await wvT.sleep(20);
            if (held) await held(url);
            a.end = Date.now();
            const f = answer || PAGES[url];
            if (!f) throw new Error("not recorded: " + url);
            return f(url);
        };
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-table .row[data-wv-pp-person='" + Ines.id + "']"), 8000, 40), "the table");
    });

    after(async function () {
        for (const m of ["_wvPeopleGet", "_wvPeoplePost", "_wvPeopleGetText", "_wvPeopleApsGet", "_wvPeopleApsGap"]) delete wv[m];
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    afterEach(function () { asked = []; others = []; held = null; answer = null; });

    it("one click reads the talks' pages one at a time, a pause between two, their number shown; the abstract kept as text with its source and day", async function () {
        await open();
        assert.deepEqual([asked, others], [[], []], "opening it asks nothing");
        const said = [];
        held = async () => { said.push(txt(await wvT.waitFor(() => { const e = ds() && ds().querySelector("[data-wv-pp-ds-gave='busy'] [data-wv-pp-ds-asking]"); return e && txt(e).includes("APS Meetings") ? e : null; }, 4000, 20))); };
        await press();
        const d = await done();
        assert.isOk(d, "the end said");
        // Not 6 (another site) nor 7 (OpenAlex has its abstract); 4's redirect leaves the two sites: not followed.
        assert.deepEqual(urls(), [OLD + "1", NEW + "1", OLD + "2", NEW + "3", OLD + "4", OLD + "5"]);
        for (let i = 1; i < asked.length; i++) assert.isAtLeast(asked[i].at - asked[i - 1].end, GAP - 1, "the pause before request " + (i + 1));
        assert.deepEqual(said, [1, 1, 2, 3, 4, 5].map((k) => "Asking APS Meetings: talk " + k + " of 5…"));
        assert.deepEqual(line(d), ["abstracts", "APS Meetings – 1 abstract, of the 5 asked for"]);
        assert.notInclude(txt(d), "weavero-people", "no message missing");
        const c = await cache();
        assert.deepInclude(c.works.find((w) => w.id === "W911"), { abstract: "Drops of a made-up liquid at Re $\\sim $ 600 spread.", absSrc: "aps", absDate: today() });
        assert.deepEqual(c.works.filter((w) => w.abstract).map((w) => w.id).sort(), ["W911", "W917"], "not another talk's");
        assert.deepEqual(c.aps, { date: today(), none: ["W912", "W913", "W915"] }, "the one that could not be read is asked again");
        assert.isNull(doc.documentElement.getAttribute("data-ran"), "no script of the page");
    });

    it("the pane shows it with where it is from and the talk's link; Data Sources names the two sites and when they are asked", async function () {
        const w = (await cache()).works.find((x) => x.id === "W911");
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(box);
        try {
            wv._wvPeopleIpAbsWeb(win, box, w);
            const src = box.querySelector("[data-wv-pp-ip='abstract-src']");
            assert.strictEqual(txt(src), "From the APS meeting page · " + today());
            assert.strictEqual(src.getAttribute("title"), OLD + "1");
        }
        finally { box.remove(); }
        const d = await open();
        const card = d.querySelector("[data-wv-pp-ds-card='aps']");
        assert.isOk(card, "its card");
        for (const s of ["meetings.aps.org", "meetings-archive.aps.org", "Look Up What Is Missing"]) assert.include(txt(card), s);
        assert.include(txt(d.querySelector("[data-wv-pp-ds-src='aps'] .wv-pp-ds-kinds")), "1 abstract", "credited");
        // The talk's link stays where no abstract could be had.
        wv._wvPeopleSourcesClose(win); // the Data Sources page of the case before
        wv._wvPeopleTableOpen(win, Ines.id, false);
        const shown = () => (wv._wvPeopleWtProbe(win) || { ids: [] }).ids;
        assert.isOk(await wvT.waitFor(() => (shown().includes("W913") && q("[data-wv-pp-sec='works'] .wv-pp-ip") ? true : null), 10000, 40), "their publications: " + shown() + "; " + !!q("[data-wv-pp-sec='works'] .wv-pp-ip"));
        const none = (await cache()).works.find((x) => x.id === "W913");
        const ip = q("[data-wv-pp-sec='works'] .wv-pp-ip");
        wv._wvPeopleIpFill(win, ip, { r: { w: none, ids: null, kind: "web", type: "", venue: "", volume: "", issue: "", pages: "", url: NEW + "3" } });
        const a = ip.querySelector("[data-wv-pp-ip-link='aps']");
        assert.isOk(a, "the talk's own link");
        assert.deepEqual([txt(a.closest(".wv-pp-ip-row").querySelector(".wv-pp-ip-lab")), a.textContent, a.getAttribute("data-wv-url")], ["APS Meetings", NEW + "3", NEW + "3"]);
        assert.isNull(ip.querySelector("[data-wv-pp-ip='abstract']"));
        assert.deepEqual(asked, [], "showing them asks nothing");
    });

    it("a second click asks only for the one that could not be read; the abstract found stays through the lookup", async function () {
        await open();
        await press();
        const d = await done();
        assert.deepEqual(urls(), [OLD + "4"]);
        assert.deepEqual(line(d)[0], "noabstracts");
        assert.include((await abs()).W911, "Drops of a made-up liquid");
    });

    it("403 and 429 stop it at once, said, with how many pages are left", async function () {
        for (const status of [403, 429]) {
            await forget();
            asked = [];
            answer = (u) => (u.endsWith("X1.1") ? ok(page("Drops on a made-up surface", "Kept.")) : { status, location: "", html: "" });
            await open();
            await press();
            const d = await done();
            assert.deepEqual(urls(), [OLD + "1", OLD + "2"], String(status));
            assert.deepEqual(line(d), ["abstracts,talksrefused", "APS Meetings – 1 abstract, of the 1 asked for, the site refused: 4 pages not read, try again later"]);
            assert.strictEqual((await abs()).W911, "Kept.", "what was read before is kept");
            assert.deepEqual((await cache()).aps.none, [], "the refused one is not taken for a page without an abstract");
        }
    });

    it("Stop ends it after the page being read; closing the Researchers tab ends it too", async function () {
        await forget();
        await open();
        let let1 = () => {};
        held = () => new Promise((r) => { let1 = () => r(undefined); });
        await press();
        const stop = await wvT.waitFor(() => { const b = ds() && ds().querySelector("[data-wv-pp-act='talks-stop']"); return b && !b.hidden && asked.length ? b : null; }, 10000, 20);
        assert.isOk(stop, "Stop, while the talks are read");
        stop.click();
        assert.strictEqual(doc.activeElement, button(), "the keyboard on the page's button");
        held = null; let1();
        const d = await done();
        assert.isAtMost(asked.length, 1);
        assert.match(line(d)[0], /stopped$/);
        await forget();
        asked = [];
        held = () => new Promise((r) => { let1 = () => r(undefined); });
        await open();
        await press();
        assert.isOk(await wvT.waitFor(() => (asked.length ? true : null), 10000, 20), "reading");
        wv._wvPeopleTabClose(win);
        held = null; let1();
        assert.isOk(await wvT.waitFor(() => { const a = wv._wvPpDsAuto.get(Ines.id); return a && !a.busy ? true : null; }, 10000, 30), "ended");
        assert.lengthOf(asked, 1, "nothing asked once the tab is closed");
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-table .row[data-wv-pp-person='" + Ines.id + "']"), 8000, 40), "the table again");
    });

    it("the request: Zotero's own client, no cookies, no redirect followed by itself, no header of ours", async function () {
        const H = Zotero.HTTP, orig = H.request, calls = [];
        const mine = wv._wvPeopleApsGet;
        delete wv._wvPeopleApsGet;
        H.request = /** @type {any} */ (async (method, url, o) => { calls.push([method, String(url), Object.assign({}, o)]); return { status: 301, getResponseHeader: (n) => (n === "Location" ? NEW + "1" : null), response: "moved" }; });
        try { assert.deepEqual(await wv._wvPeopleApsGet(OLD + "1"), { status: 301, location: NEW + "1", html: "" }); }
        finally { H.request = orig; wv._wvPeopleApsGet = mine; }
        assert.lengthOf(calls, 1);
        assert.deepEqual(calls[0].slice(0, 2), ["GET", OLD + "1"]);
        assert.include(calls[0][2], { anon: true, followRedirects: false, successCodes: false });
        assert.notProperty(calls[0][2], "headers");
        assert.notProperty(calls[0][2], "body");
    });
});
