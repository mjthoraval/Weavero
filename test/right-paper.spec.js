/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */

// Add, and a double-click, on a paper you do not have: the paper that is saved or opened is the one of the row pressed, also after
// the list was sorted another way or searched. From the press to the item in the library: the other specs stop at the menu's
// entry (cited-by.spec.js) or at the call (refs-multi.spec.js).
//
// Nothing goes online: OpenAlex's and Crossref's answers are invented ones, Zotero's lookup is a stand-in that knows the
// records below by their DOI, and any other request is refused and fails the test. 10.5555 is the test prefix.
describe("Weavero — Add and a double-click act on the paper of the row pressed", function () {
    this.timeout(90000);
    const made = [], opened = [], strays = [], looked = [];
    let wv, win, doc, cited, citing, away, unroom, fourBack = null;
    /** @type {any} */ let request, search, find, launch;
    const CITED = "10.5555/wv-rp-cited", CITING = "10.5555/wv-rp-citing";
    // In neither order of the years, so that a list sorted by year is in another order than the one it came in.
    // Each list its own papers: one added from the first would be a paper you have in the second.
    const WORKS = {
        cb: [
            { n: 1, last: "Ambrosel", year: 2019, title: "WV-TEST rp ripples on a tilted pane" },
            { n: 2, last: "Birchmore", year: 2024, title: "WV-TEST rp splashes from a wet sponge" },
            { n: 3, last: "Cranwick", year: 2012, title: "WV-TEST rp whirls in a shallow tray" },
            { n: 4, last: "Dunleavy", year: 2021, title: "WV-TEST rp bubbles under a glass lid" },
        ],
        ref: [
            { n: 1, last: "Eddowes", year: 2018, title: "WV-TEST rp fog above a warm kettle" },
            { n: 2, last: "Farnaby", year: 2023, title: "WV-TEST rp frost along a copper sponge" },
            { n: 3, last: "Goodhew", year: 2011, title: "WV-TEST rp dew between two feathers" },
            { n: 4, last: "Hartigan", year: 2020, title: "WV-TEST rp hail against an iron gate" },
        ],
    };
    const doiOf = (n, list) => "10.5555/wv-rp-" + list + "-" + n;
    const byDOI = new Map();
    for (const list of ["cb", "ref"]) for (const w of WORKS[list]) byDOI.set(doiOf(w.n, list), w);

    /** Zotero.Translate.Search as lookup.js drives it: the record of the DOI it is given. */
    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST fake translator" }]; }
        setTranslator() {}
        async translate() {
            const doi = String(this.id.DOI || "").toLowerCase(), w = byDOI.get(doi);
            looked.push(doi);
            if (!w) return [];
            return [{ itemType: "journalArticle", title: w.title, date: String(w.year), DOI: doi, creators: [{ creatorType: "author", lastName: w.last, firstName: "R." }], tags: [], notes: [], attachments: [] }];
        }
    }

    const until = async (fn, what) => assert.isOk(await wvT.waitFor(fn, 15000, 50), typeof what === "function" ? what() : what);
    const section = (id) => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="' + id + '"]');
    const press = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
    const doubleClick = (el) => el.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, detail: 2 }));
    const panel = () => doc.getElementById("wv-am-panel");
    const inLibrary = async (doi) => {
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = Zotero.Libraries.userLibraryID;
        s.addCondition("DOI", "is", doi);
        return (await s.search()).map((id) => /** @type {any} */ (Zotero.Items.get(id))).filter((it) => it && !it.deleted);
    };

    async function article(title, DOI) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        if (DOI) it.setField("DOI", DOI);
        it.setCreators([{ creatorType: "author", lastName: "Tester", firstName: "A." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }

    // One list, as the two cases below see it.
    const LISTS = {
        cb: {
            name: "Citing Papers", works: WORKS.cb, pane: "weavero-citedby", sort: "citedBy", item: () => cited,
            rows: () => Array.from(section("weavero-citedby")?.querySelectorAll(".wv-cb-list > .wv-cb-online-row") || []),
            button: (row, act) => row.querySelector('.wv-refs-btn[data-wv-cb-act="' + act + '"]'),
            go: () => section("weavero-citedby")?.querySelector('.wv-cb-online-go[data-wv-cb-online="find"]:not([hidden])'),
        },
        ref: {
            name: "References", works: WORKS.ref, pane: "weavero-references", sort: "references", item: () => citing,
            rows: () => Array.from(section("weavero-references")?.querySelectorAll(".wv-refs-sec-row") || []).filter((r) => !r.hidden && r.getBoundingClientRect().height > 0),
            button: (row, act) => row.querySelector('.wv-refs-btn[data-wv-refs-act="' + act + '"]'),
            go: () => section("weavero-references")?.querySelector('.wv-refs-online-go[data-wv-refs-online="get"]'),
        },
    };
    const words = (row) => row.querySelector(".wv-refs-sec-text").textContent;
    /** The works of the rows, in the order they are shown, by what the user reads. */
    const shown = (L) => L.rows().map((r) => { const w = L.works.find((x) => words(r).includes(x.title)); return w ? w.n : words(r); });
    const rowOf = (L, n) => L.rows()[shown(L).indexOf(n)];

    /** The item of the list selected, its list asked for the first time and kept from then on. Before each case: once a paper is added,
     *  Zotero has that one selected, and the pane shows it. */
    async function show(L) {
        await win.ZoteroPane.selectItem(away.id);
        await win.ZoteroPane.selectItem(L.item().id);
        const whole = () => shown(L).length === 4 && shown(L).every((n) => typeof n === "number");
        await until(() => L.go() || whole(), L.name + ": the line that asks for the list, or the list");
        if (!whole()) press(L.go());
        await until(whole, () => L.name + ": the four papers, not " + JSON.stringify(shown(L)));
    }
    /** Add pressed on the row of work `n`, until the popup says it is saved: the items then in the library with its DOI. */
    async function add(L, key, n) {
        looked.length = 0;
        const b = L.button(rowOf(L, n), "add");
        assert.isOk(b, "Add on the row " + words(rowOf(L, n)));
        press(b);
        await until(() => panel() && panel().getAttribute("data-wv-am-state") === "saved", () => "Add: " + (panel() ? panel().getAttribute("data-wv-am-state") + ", " + panel().textContent : "no popup"));
        const got = await inLibrary(doiOf(n, key));
        made.push(...got);
        assert.include(panel().textContent, L.works[n - 1].title, "the popup names it");
        panel().hidePopup();
        await until(() => !panel(), "the popup closed");
        return got;
    }

    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleGet", "_wvCbKeptForget", "_wvRefsOnlineFetch", "_wvRefsOnlineForget", "_wvLfSetSort", "_wvLfToggle", "_wvLfTyped", "_wvAmAdd", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1500, 1000);
        const H = /** @type {any} */ (Zotero.HTTP);
        request = H.request;
        H.request = async (method, url, options) => {
            // The runner's reporter sends each result to its own page through this same function (people.spec.js).
            if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) || /^https?:\/\/([^/]+\.)?zotero\.org\//.test(url)) return request.call(H, method, url, options);
            strays.push(url);
            throw new Error("WV-TEST refused: " + url);
        };
        wv._wvPeopleGet = async (url) => {
            if (/\/works\/doi:/.test(url)) return { id: "https://openalex.org/W7700001", doi: "https://doi.org/" + CITED, cited_by_count: 4 };
            if (!/cites:W7700001/.test(url)) { strays.push(url); throw new Error("WV-TEST refused: " + url); }
            return { meta: { count: 4, next_cursor: null }, results: WORKS.cb.map((w) => ({ id: "https://openalex.org/W770010" + w.n, doi: "https://doi.org/" + doiOf(w.n, "cb"), display_name: w.title, publication_year: w.year,
                primary_location: null, authorships: [{ author: { display_name: "R. " + w.last } }] })) };
        };
        wv._wvRefsOnlineFetch = async (url) => {
            if (/\/works\?filter=/.test(url)) return { status: "ok", "message-type": "work-list", message: { items: WORKS.ref.map((w) => ({ DOI: doiOf(w.n, "ref"), title: [w.title], author: [{ family: w.last, given: "R." }], issued: { "date-parts": [[w.year]] } })) } };
            return { status: "ok", "message-type": "work", message: { DOI: CITING, reference: WORKS.ref.map((w) => ({ key: "r" + w.n, "doi-asserted-by": "publisher", DOI: doiOf(w.n, "ref"), author: w.last, year: String(w.year), "article-title": w.title })) } };
        };
        // Two ways to the browser: Weavero's own (Citing Papers) and Zotero's (References, refs.ts _wvRefsWebOpen).
        wv._launchURL = (u) => { opened.push(String(u)); };
        launch = Zotero.launchURL;
        Zotero.launchURL = (u) => { opened.push(String(u)); };
        search = Zotero.Translate.Search;
        /** @type {any} */ (Zotero.Translate).Search = FakeSearch;
        find = Zotero.Attachments.addAvailableFile;
        /** @type {any} */ (Zotero.Attachments).addAvailableFile = async () => false;
        await wv._wvCbKeptForget();
        await wv._wvRefsOnlineForget();
        away = await article("WV-TEST rp another item", "");
        cited = await article("WV-TEST rp the cited paper", CITED);
        citing = await article("WV-TEST rp the citing paper", CITING);
        win.Zotero_Tabs.select("zotero-pane");
    });

    beforeEach(function () { opened.length = 0; });

    after(async function () {
        try { if (panel()) panel().hidePopup(); } catch (e) {}
        for (const L of Object.values(LISTS)) { try { Zotero.Prefs.clear("weavero.listSort." + L.sort); } catch (e) {} }
        for (const m of ["_wvPeopleGet", "_wvRefsOnlineFetch", "_launchURL"]) delete wv[m];
        if (request) /** @type {any} */ (Zotero.HTTP).request = request;
        if (launch) Zotero.launchURL = launch;
        if (search) /** @type {any} */ (Zotero.Translate).Search = search;
        if (find) /** @type {any} */ (Zotero.Attachments).addAvailableFile = find;
        try { await wv._wvCbKeptForget(); await wv._wvRefsOnlineForget(); } catch (e) {}
        // Also a paper added by mistake, which no case asked for.
        for (const doi of byDOI.keys()) made.push(...(await inLibrary(doi)).filter((it) => !made.some((x) => x.id === it.id)));
        await wvT.erase(...made.slice().reverse());
        try { if (unroom) await unroom(); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    for (const [key, L] of Object.entries(LISTS)) {
        describe(L.name, function () {
            beforeEach(async function () { await show(L); });

            it("sorted oldest first, Add on the second row: that paper is in the library, once, and no other", async function () {
                const came = shown(L);   // the sort below is kept: the first case alone sees this order
                wv._wvLfSetSort(L.sort, "year:asc");
                await until(() => shown(L).join() === "3,1,4,2", () => "oldest first: " + shown(L));
                assert.notDeepEqual(came, [3, 1, 4, 2], "fixture: the list came in another order");
                const got = await add(L, key, 1);
                assert.deepEqual(got.map((it) => [it.getField("title"), it.getField("date"), it.getCreators()[0].lastName]), [[L.works[0].title, String(L.works[0].year), L.works[0].last]]);
                assert.deepEqual(looked, [doiOf(1, key)], "one lookup, of its DOI");
                for (const n of [2, 3, 4]) assert.lengthOf(await inLibrary(doiOf(n, key)), 0, "not " + L.works[n - 1].title);
            });

            it("searched, Add on the one row left: that paper", async function () {
                const body = section(L.pane).querySelector('collapsible-section > [data-type="body"]');
                wv._wvLfToggle(body, "q", true);
                try {
                    wv._wvLfTyped(body, "sponge", true);
                    await until(() => shown(L).join() === "2", () => "the one paper with the word: " + shown(L));
                    const got = await add(L, key, 2);
                    assert.deepEqual(got.map((it) => it.getField("title")), [L.works[1].title]);
                    assert.deepEqual(looked, [doiOf(2, key)]);
                }
                finally { wv._wvLfTyped(body, "", true); wv._wvLfToggle(body, "q", false); }
            });

            it("sorted oldest first, a double-click opens that paper's page, and adds nothing", async function () {
                await until(() => shown(L).join() === "3,1,4,2", () => "all again, oldest first: " + shown(L));
                looked.length = 0;
                doubleClick(rowOf(L, 4).querySelector(".wv-refs-sec-text"));
                await until(() => opened.length, "a page");
                assert.deepEqual(opened.map((u) => decodeURIComponent(u).toLowerCase()), ["https://doi.org/" + doiOf(4, key)]);
                assert.lengthOf(looked, 0);
                assert.lengthOf(await inLibrary(doiOf(4, key)), 0);
            });
        });
    }

    // A group of its own, the last: Mocha runs a suite's own cases before its groups.
    describe("all of them over", function () {
        it("no request but the lists' own", function () { assert.deepEqual(strays, []); });
    });
});
