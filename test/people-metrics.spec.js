/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Researchers: citation counts and h-index (MJT 2026-11-25: "Would it be easy to
// add some citation counts from different sources, for papers and also H-index for
// researchers"; approved as proposed, survey work/plugin-surveys/2026-11-25-
// citation-counts.md). OpenAlex first, on the requests a Refresh already makes:
//  - the works' `cited_by_count`, the author's `cited_by_count` and
//    `summary_stats` (h_index, i10_index) are asked for;
//  - one profile: OpenAlex's own figures; several (an h-index does not add up)
//    or none: computed from the works listed, each work once;
//  - shown with the source and the date: the figures in the Publications
//    title, "Cited N times" on each publication, a "Most cited" sort;
//  - a work with no count (a cache from before) shows none and sorts last.
// No network: the cache a Refresh writes is written here.

describe("Weavero — Researchers: citation counts and h-index", function () {
    this.timeout(60000);
    let wv, lib, win, rec;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    /** Zotero.HTTP's refusal as it throws it: UnexpectedStatusException's status and request (its Retry-After). */
    const throttled = (status, after = "0") => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { getResponseHeader: (n) => (n === "Retry-After" ? after : null) } });
    const work = (id, cited, year) => ({ id, doi: "10.9999/wv-metrics-" + id.toLowerCase(), title: "WV-TEST metrics " + id, year, venue: "J. Test", authors: ["A. Author"], nAuthors: 1, type: "journalArticle", cited });

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!lib || typeof lib.wvPpMetrics !== "function") wvT.absent("wvPpMetrics");
        for (const m of ["_wvPeopleCreate", "_wvPeopleCacheWrite", "_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleTabRender", "_wvPeopleMetricsSource"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the Refresh asks OpenAlex for the counts: the works' and the author's", function () {
        assert.include(lib.WV_PP_API.openalexWorks(["A1"]), "cited_by_count");
        const a = lib.WV_PP_API.openalexAuthor("A1");
        assert.include(a, "cited_by_count");
        assert.include(a, "summary_stats");
    });

    it("a work's count is read; a missing or null one stays unknown, never 0", function () {
        const ws = lib.wvPpWorks({ results: [
            { id: "https://openalex.org/W1", display_name: "a", cited_by_count: 12 },
            { id: "https://openalex.org/W2", display_name: "b", cited_by_count: 0 },
            { id: "https://openalex.org/W3", display_name: "c" },
            { id: "https://openalex.org/W4", display_name: "d", cited_by_count: null },
        ] });
        assert.deepEqual(ws.map((w) => w.cited), [12, 0, undefined, undefined]);
    });

    it("one profile: OpenAlex's own figures; several: computed from the works, each once", function () {
        const one = lib.wvPpMetrics([{ id: "A1", cited_by_count: 3120, summary_stats: { h_index: 24, i10_index: 52 } }], [work("W1", 5, 2020)]);
        assert.deepEqual(one, { h: 24, i10: 52, cites: 3120, from: "openalex", profiles: 1, works: 0 });
        const ws = [work("W1", 50, 2020), work("W2", 20, 2019), work("W3", 12, 2018), work("W4", 3, 2017), work("W5", 3, 2016), work("W6", 1, 2015), work("W1", 50, 2020), work("W7", undefined, 2014)];
        const two = lib.wvPpMetrics([{ id: "A1", summary_stats: { h_index: 9 } }, { id: "A2" }], ws);
        // 50 + 20 + 12 + 3 + 3 + 1 = 89; three works with at least 3 citations, not four with 4.
        assert.deepEqual(two, { h: 3, i10: 3, cites: 89, from: "works", profiles: 2, works: 6 });
        assert.isNull(lib.wvPpMetrics([], [work("W1", undefined, 2020)]), "nothing to go by");
    });

    describe("on the researcher's page", function () {
        before(async function () {
            rec = await wv._wvPeopleCreate("Metrics", "Wv");
            rec.lines.push({ fact: "openalex", value: "A9990001", source: "openalex", status: "confirmed" });
            await wv._wvPeopleSave([rec]);
            await wv._wvPeopleCacheWrite(rec.id, {
                v: 1, date: "2026-11-26T01:00:00.000Z",
                raw: { openalex: { A9990001: { id: "https://openalex.org/A9990001", cited_by_count: 89, summary_stats: { h_index: 3, i10_index: 3 } } } },
                works: [work("W1", 50, 2020), work("W2", 20, 2023), work("W3", 12, 2018), work("W7", undefined, 2024)],
                worksCount: 4,
            });
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            assert.isOk(await wvT.waitFor(() => q(".wv-pp-metrics"), 10000), "the figures");
        });

        it("the figures in the Publications title, their source and date in the tooltip", function () {
            const m = q(".wv-pp-metrics");
            assert.strictEqual(m.getAttribute("data-wv-pp-metrics"), "openalex");
            assert.strictEqual(m.getAttribute("data-h"), "3");
            assert.match(m.textContent, /3.*3.*89/);
            // psplit140 (MJT 2026-12-20 22:00): stat tiles -- a value, its label, the meaning in its tooltip; the source
            // line says where from, with a link to the record; the same as the page's Data Sources get.
            const tiles = Array.from(m.querySelectorAll(".wv-pp-stat"));
            assert.deepEqual(tiles.map((t) => t.getAttribute("data-wv-pp-stat")), ["h", "i10", "cites"]);
            assert.deepEqual(tiles.map((t) => t.querySelector(".wv-pp-stat-v").textContent), ["3", "3", "89"]);
            assert.deepEqual(tiles.map((t) => t.querySelector(".wv-pp-stat-l").textContent), ["h-index", "i10-index", "Citations"]);
            assert.include(tiles[0].getAttribute("aria-description"), "cited at least 3 times");
            assert.include(tiles[1].getAttribute("aria-description"), "10 times");
            const src = m.querySelector(".wv-pp-stat-src");
            assert.include(src.textContent, "OpenAlex");
            assert.include(src.textContent, "2026-11-26");
            assert.include(src.getAttribute("title"), "OpenAlex");
            assert.strictEqual(src.getAttribute("role"), "link");
            assert.match(src.getAttribute("data-wv-pp-href"), /^https:\/\/openalex\.org\/A/);
            const fw = parseFloat(win.getComputedStyle(tiles[0].querySelector(".wv-pp-stat-v")).fontWeight);
            assert.isAtLeast(fw, 600, "the value semibold");
        });

        it("where the figures come from, for the page's Data Sources: _wvPeopleMetricsSource", async function () {
            const src = await wv._wvPeopleMetricsSource(rec.id);
            assert.strictEqual(src.source, "openalex");
            assert.match(src.url, /^https:\/\/openalex\.org\/A/);
            assert.include(src.fetchedAt, "2026-11-26");
            assert.isNull(await wv._wvPeopleMetricsSource("no-such-id"));
        });

        it("each publication's count, with its date; none for a work without one", function () {
            const byId = (id) => q("[data-wv-pp-work='" + id + "'] .wv-pp-wcited");
            assert.strictEqual(byId("W1").getAttribute("data-wv-pp-cited"), "50");
            assert.match(byId("W1").textContent, /50/);
            assert.include(byId("W1").getAttribute("title"), "2026-11-26");
            assert.isNull(byId("W7"), "no count shown for an unknown one");
        });

        /** Semantic Scholar's batch answer (srcauto140): these authors on every paper asked for. */
        const batchOf = (authors) => async (url, body) => { if (!String(url).startsWith("https://api.semanticscholar.org/graph/v1/paper/batch?")) throw new Error("unexpected " + url); return body.ids.map((id) => ({ paperId: id, externalIds: { DOI: id.replace("DOI:", "") }, authors })); };

        /** Look Up Online Again, the other sources answering nothing: Google Scholar and Semantic Scholar are asked after them
         *  (rhead142; which click asks them, which does not: people-look-two.spec.js). */
        // Clicked once the one before has ended: until then a click asks nothing (_wvPeopleLookUp), and its figures can be on
        // the page while its file is still being written, seconds on a busy disk (refline148, 2026-12-26).
        const look = async () => { assert.isOk(await wvT.waitFor(() => (wv._wvPeopleLooking(rec.id, false) ? null : true), 20000, 20), "the look-up before has ended"); wv._wvPeopleRefresh = async () => ({ added: 0, errors: [], notes: [], candidates: null, date: "2026-12-25" }); q(".wv-pp-head [data-wv-pp-act='lookup']").click(); };
        const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
        /** What their number's tooltip says of the last try, once nothing is being asked any more. */
        const lastTry = (fact) => { const e = q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='" + fact + "'] .wv-pp-vtext"), t = e && !q("[data-wv-pp-two]") ? plain(e.title).split("\n").find((l) => l.startsWith("Last try, ")) : ""; return t || null; };

        it("Semantic Scholar, asked by Look Up Online Again: the author through their papers' DOIs, then the figures, a link to the profile", async function () {
            const asked = [];
            const launched = [];
            wv._launchURL = (u) => { launched.push(String(u)); };
            const batch = batchOf([{ authorId: "123", name: "Wv Metrics" }, { authorId: "9", name: "A. Other" }]);
            wv._wvPeoplePost = async (url, body) => { asked.push(String(url) + " " + body.ids.join(" ")); return batch(url, body); };
            wv._wvPeopleGet = async (url) => {
                asked.push(String(url));
                if (url.startsWith("https://api.semanticscholar.org/graph/v1/author/123")) return { authorId: "123", name: "Wv Metrics", url: "https://www.semanticscholar.org/author/123", hIndex: 4, citationCount: 95, paperCount: 7 };
                throw new Error("unexpected " + url);
            };
            try {
                assert.lengthOf(asked, 0, "nothing asked before the click");
                await look();
                const s2 = await wvT.waitFor(() => q(".wv-pp-s2"), 6000, 40);
                assert.isOk(s2, "the figures");
                assert.strictEqual(s2.getAttribute("data-wv-pp-s2"), "4");
                assert.match(s2.textContent, /4.*95/);
                assert.include(s2.getAttribute("title"), "https://www.semanticscholar.org/author/123");
                assert.deepEqual(asked, [lib.WV_PP_API.s2Batch("externalIds,authors") + " " + ["w1", "w2", "w3", "w7"].map((w) => "DOI:10.9999/wv-metrics-" + w).join(" "), lib.WV_PP_API.s2Author("123")]);
                s2.click();
                assert.deepEqual(launched, ["https://www.semanticscholar.org/author/123"]);
                // A refusal: the number and the figures read before stay; its tooltip says so, with the way out.
                wv._wvPeoplePost = async () => { throw throttled(429); };
                await look();
                assert.match(String(await wvT.waitFor(() => lastTry("s2"), 9000, 40)), /^Last try, \d{4}-\d\d-\d\d: Semantic Scholar refuses most requests made without a key\. Add your own free key in Settings\.$/);
                assert.isNull(q(".wv-pp-s2msg"), "no line of its own beside a number");
                assert.isOk(q(".wv-pp-s2"), "the last figures kept");
            }
            finally { delete wv._wvPeopleRefresh; delete wv._wvPeopleGet; delete wv._wvPeoplePost; delete wv._launchURL; }
        });

        // psplit140 (MJT 2026-12-20 21:59, "Semantic Scholar did not answer: HTTP 429" shown between the buttons):
        // a 429 or a 503 is asked again (Zotero.HTTP's rule: the Retry-After), once without a key (WV_PP_RETRY_SHORT);
        // the header says it meanwhile (rhead142); the failure in its number's tooltip, the toolbar unmoved.
        it("Semantic Scholar's refusals: asked again, said in the header meanwhile; after two, in its number's tooltip, the toolbar unmoved", async function () {
            const asked = [];
            let n = 0;
            // Where each button sits in its row: x and width (the whole part may move up or down when the line of the identifiers
            // takes a line and the Publications' floor with it).
            const rect = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; };
            const batch = batchOf([{ authorId: "123", name: "Wv Metrics" }]);
            wv._wvPeoplePost = async (url, body) => {
                asked.push(String(url));
                n++;
                if (n === 1) throw throttled(429);
                return batch(url, body);
            };
            wv._wvPeopleGet = async (url) => {
                asked.push(String(url));
                return { authorId: "123", name: "Wv Metrics", url: "https://www.semanticscholar.org/author/123", hIndex: 5, citationCount: 99, paperCount: 7 };
            };
            try {
                await look();
                assert.isOk(await wvT.waitFor(() => q(".wv-pp-hstatus [data-wv-pp-two='s2']"), 3000, 20), "said beside the button while it asks");
                assert.isOk(await wvT.waitFor(() => { const e = q(".wv-pp-s2"); return e && e.getAttribute("data-wv-pp-s2") === "5" ? e : null; }, 9000, 40), "429 then 200: the figures");
                assert.isNull(lastTry("s2"), "no failure said");
                assert.strictEqual(asked[0], asked[1], "the same request asked again");
                // Two 429s: the friendly words in its tooltip; the buttons where they were.
                const tools = q("[data-wv-pp-sec='works'] .wv-pp-ptool[data-wv-pp-toolsof='works']");
                const before = Array.from(tools.querySelectorAll("button")).map(rect);
                wv._wvPeoplePost = async (url) => { asked.push(String(url)); throw throttled(429); };
                asked.length = 0;
                await look();
                assert.include(String(await wvT.waitFor(() => lastTry("s2"), 9000, 40)), "refuses most requests made without a key", "the failure said");
                assert.lengthOf(asked, 2, "two tries");
                assert.isNull(q("[data-wv-pp-sec='works'] .wv-pp-s2msg"), "nothing over the Publications");
                const t2 = q("[data-wv-pp-sec='works'] .wv-pp-ptool[data-wv-pp-toolsof='works']");
                assert.deepEqual(Array.from(t2.querySelectorAll("button")).map(rect), before, "the buttons unmoved");
                // Not reached at all: its own words.
                wv._wvPeoplePost = async () => { throw new Error("NS_ERROR_UNKNOWN_HOST"); };
                await look();
                const gone = () => { const t = lastTry("s2"); return t && /: Semantic Scholar could not be reached\.$/.test(t) ? t : null; };
                assert.isOk(await wvT.waitFor(gone, 6000, 40), "unreachable");
                // An answer of another shape: the same words, no English of the code in a tooltip.
                // (Waited for from the request on: before it, the message on screen is still the last failure's.)
                let odd = 0;
                wv._wvPeoplePost = async () => { odd++; return { odd: 1 }; };
                await look();
                assert.isOk(await wvT.waitFor(() => (odd && gone() ? true : null), 6000, 40), "said");
            }
            finally { delete wv._wvPeopleRefresh; delete wv._wvPeopleGet; delete wv._wvPeoplePost; }
        });

        it("Google Scholar: a profile the user gives, read by Look Up Online Again; a refusal is said in its tooltip, the figures kept", async function () {
            const TABLE = '<div id="gsc_rsb_cit"><table id="gsc_rsb_st"><thead><tr><th></th><th class="gsc_rsb_sth">All</th><th class="gsc_rsb_sth">Since 2021</th></tr></thead><tbody>'
                + '<tr><td class="gsc_rsb_sc1"><a class="gsc_rsb_f">Citations</a></td><td class="gsc_rsb_std">3,120</td><td class="gsc_rsb_std">1,204</td></tr>'
                + '<tr><td class="gsc_rsb_sc1"><a class="gsc_rsb_f">h-index</a></td><td class="gsc_rsb_std">24</td><td class="gsc_rsb_std">18</td></tr>'
                + '<tr><td class="gsc_rsb_sc1"><a class="gsc_rsb_f">i10-index</a></td><td class="gsc_rsb_std">52</td><td class="gsc_rsb_std">40</td></tr></tbody></table></div>';
            assert.strictEqual(lib.wvPpScholarId("https://scholar.google.com/citations?user=AbCdEfGhIjKl&hl=en"), "AbCdEfGhIjKl");
            assert.strictEqual(lib.wvPpScholarId("scholar.google.fr/citations?hl=fr&user=AbCdEfGhIjKl"), "AbCdEfGhIjKl");
            assert.strictEqual(lib.wvPpScholarId("https://example.com/citations?user=AbCdEfGhIjKl"), "", "another site");
            assert.deepEqual(lib.wvPpScholarFigures(TABLE, "AbCdEfGhIjKl", "2026-11-26"), { user: "AbCdEfGhIjKl", cites: 3120, h: 24, i10: 52, date: "2026-11-26" });
            assert.isNull(lib.wvPpScholarFigures("<html><body>Please show you're not a robot</body></html>", "x", "d"));
            assert.isOk(q("[data-wv-pp-act='gs-add']"), "Add, while no profile is known");
            const asked = [];
            wv._wvPeopleGetText = async (url) => { asked.push(String(url)); return TABLE; };
            try {
                await wv._wvPeopleProfileSet(rec.id, "scholar", "AbCdEfGhIjKl");
                assert.isOk(await wvT.waitFor(() => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] .wv-pp-vtext"), 6000, 40), "on its line, once the profile is known");
                assert.lengthOf(asked, 0, "nothing read before the click");
                wv._wvPeoplePost = async () => { throw new Error("NS_ERROR_UNKNOWN_HOST"); };
                await look();
                const gs = await wvT.waitFor(() => q(".wv-pp-gs"), 6000, 40);
                assert.isOk(gs);
                assert.strictEqual(gs.getAttribute("data-wv-pp-gs"), "24");
                assert.deepEqual(asked, ["https://scholar.google.com/citations?user=AbCdEfGhIjKl&hl=en"]);
                wv._wvPeopleGetText = async () => "<html>unusual traffic</html>";
                assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-two]") ? null : true), 6000, 40), "that look-up at its end");
                assert.isNull(lastTry("scholar"), "read: nothing to say");
                await look();
                assert.include(String(await wvT.waitFor(() => lastTry("scholar"), 6000, 40)), "Google Scholar refused the page", "the refusal said");
                assert.isOk(q(".wv-pp-gs"), "the last figures kept");
                // Forgotten: Reject, in the right-click menu of its line of the identifiers (gsqrow141).
                q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] > .wv-pp-val").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
                const pop = await wvT.waitFor(() => { const m = win.document.getElementById("wv-pp-row-menu"); return m && m.querySelector("[data-wv-pp-do='reject']") ? m : null; }, 3000, 30);
                pop.querySelector("menuitem[data-wv-pp-do='reject']").doCommand();
                try { pop.hidePopup(); } catch (e) {}
                assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-act='gs-add']") ? true : null), 6000, 40), "forgotten");
                assert.deepEqual(wv._wvPeopleGetRec(rec.id).lines.filter((l) => l.fact === "scholar").map((l) => l.status), ["rejected"], "no update brings it back");
            }
            finally { delete wv._wvPeopleGetText; delete wv._wvPeoplePost; delete wv._wvPeopleRefresh; }
        });

        // ppcols140 part 7: the sort is the table's Cited column (weavero.people.workColumns), no more the Sort chip's
        // view field; its first click is the most first (people-wtable.spec.js).
        it("Most cited: by count, the unknown last", async function () {
            const ids = () => (wv._wvPeopleWtProbe(win) || { ids: [] }).ids;
            try {
                wv._wvPeopleWtSortSet(win, "cited", -1);
                assert.isOk(await wvT.waitFor(() => (ids().length === 4 ? true : null), 6000, 40));
                assert.deepEqual(ids(), ["W1", "W2", "W3", "W7"]);
                wv._wvPeopleWtSortSet(win, "year", -1);
                assert.isOk(await wvT.waitFor(() => (ids().length === 4 ? true : null), 6000, 40));
                assert.deepEqual(ids(), ["W7", "W2", "W1", "W3"]);
            }
            finally { try { Zotero.Prefs.clear("weavero.people.workColumns"); } catch (e) {} }
        });
    });
});
