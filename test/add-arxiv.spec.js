/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT */

// Add to My Library, when Crossref answered that it has no such paper: the popup offers its arXiv version, found by one title search
// on OpenAlex, and adds it on a click only (add-arxiv.ts, lib/arxiv-version.ts; arxivadd150, the master 2026-12-26 17:43). Never
// asked after Crossref failed or refused, nor with OpenAlex off or at its limit. Invented papers; Crossref's answer, OpenAlex's and
// Zotero's lookup are stand-ins: nothing goes online. Zotero's own item saver saves.

describe("Weavero — Add, the arXiv version of a paper Crossref does not have", function () {
    this.timeout(60000);
    let wv, win, MY, origSearch, origFind, origRequest, countBefore, holdBefore;
    /** The identifiers looked up; the addresses OpenAlex was asked. */
    let looked = [], asked = [];
    /** Crossref's answer; OpenAlex's, or what it throws; the item types Zotero's lookup gives by identifier. */
    let crossref, openalex, types;
    const TODAY = "weavero._sourcesToday", TICK = "weavero.sources.openalex";
    const TITLE = "WV-TEST arxiv sheets that break under learned pressure";
    const REF = "Rivera, N., Okafor, A. (2016). " + TITLE + ". In International Conference on Sheets, pages 26–35.";
    const NONE = "Moreno, H. (2015). WV-TEST arxiv markers nobody has heard about. In Proceedings of Nothing, pages 1–5.";
    const work = (first) => ({ results: [{ doi: "https://doi.org/10.48550/arxiv.1602.01234", display_name: TITLE, publication_year: 2016, authorships: [{ raw_author_name: first || "Nadia Rivera" }, { raw_author_name: "Ada Okafor" }] }] });
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const panel = () => win.document.getElementById("wv-am-panel");
    const note = () => txt(panel() && panel().querySelector(".wv-am-item .wv-am-note"));
    const button = (what) => panel() && panel().querySelector('[data-wv-am="' + what + '"]');
    const add = (ref) => wv._wvAmAdd(win, { doi: "", arxiv: "", ref }, ref);
    const offered = async () => { const job = await add(REF); assert.equal(job.state, "asked", job.error); return job; };

    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST fake translator" }]; }
        setTranslator(t) { this.t = t; }
        async translate() {
            const id = this.id.DOI || "arXiv:" + this.id.arXiv, itemType = types[id];
            looked.push(id);
            // The batch's first paper is another one: the same record twice would be "Already in".
            const other = /1702\.00001/.test(id);
            return itemType ? [{ itemType, title: other ? "WV-TEST arxiv drops on cold walls" : TITLE, DOI: other ? "10.48550/arXiv.1702.00001" : itemType === "preprint" ? "10.48550/arXiv.1602.01234" : "10.5555/wv.sheets", creators: [{ creatorType: "author", lastName: other ? "Moreno" : "Rivera", firstName: "Nadia" }], tags: [], notes: [], attachments: [] }] : [];
        }
    }

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        MY = Zotero.Libraries.userLibraryID;
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        countBefore = Zotero.Prefs.get(TODAY);
        holdBefore = wv._wvOaHold;
        wv._wvRefsCrossrefDoi = async () => crossref;
        // Under OpenAlex's own path (people.ts _wvOaGet): its count and its limit are the real ones.
        origRequest = Zotero.HTTP.request;
        Zotero.HTTP.request = async (method, url, ...rest) => {
            if (!/^https:\/\/api\.openalex\.org\//.test(url)) return origRequest.call(Zotero.HTTP, method, url, ...rest);
            asked.push(url);
            const response = await openalex(url);
            return { status: 200, response, responseText: JSON.stringify(response), getResponseHeader: () => null };
        };
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });
    beforeEach(function () {
        looked = []; asked = [];
        crossref = { doi: "", error: false };
        openalex = async () => work();
        types = { "arXiv:1602.01234": "preprint" };
        wv._wvOaHold = null;
    });
    afterEach(async function () {
        const p = panel();
        if (p) { p.hidePopup(); p.remove(); }
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST arxiv");
        for (const id of await s.search()) await /** @type {any} */ (Zotero.Items.get(id)).eraseTx();
    });
    after(function () {
        Zotero.Translate.Search = origSearch;
        Zotero.Attachments.addAvailableFile = origFind;
        Zotero.HTTP.request = origRequest;
        delete wv._wvRefsCrossrefDoi;
        wv._wvOaHold = holdBefore;
        if (countBefore === undefined) Zotero.Prefs.clear(TODAY); else Zotero.Prefs.set(TODAY, countBefore);
        try { wv._wvAmFoldReset(); } catch (e) {}
    });

    it("the popup says arXiv version, and by whom, before anything is saved; its button adds it", async function () {
        const n = () => Number((JSON.parse(String(Zotero.Prefs.get(TODAY) || "{}")).n || {}).openalex || 0), was = n();
        const job = await offered();
        assert.equal(note(), "No match found on Crossref. arXiv version: “" + TITLE + "”, Nadia Rivera et al., 2016");
        assert.lengthOf(asked, 1, "one request");
        assert.equal(n(), was + 1, "counted with OpenAlex's others");
        assert.lengthOf(looked, 0, "nothing looked up");
        assert.isNull(job.item, "nothing saved");
        assert.equal(button("arxiv").getAttribute("label"), "Add arXiv Version");
        button("arxiv").doCommand();
        assert.ok(await wvT.waitFor(() => job.state === "saved", 10000, 20), job.state + " " + job.error);
        assert.deepEqual(looked, ["arXiv:1602.01234"]);
        assert.equal(Zotero.ItemTypes.getName(job.item.itemTypeID), "preprint");
        assert.equal(job.item.libraryID, MY);
        assert.lengthOf(asked, 1, "not asked again");
    });

    it("arXiv gives the journal's record: the arXiv version is what is added", async function () {
        types = { "arXiv:1602.01234": "journalArticle", "10.48550/arXiv.1602.01234": "preprint" };
        const job = await offered();
        button("arxiv").doCommand();
        assert.ok(await wvT.waitFor(() => job.state === "saved", 10000, 20), job.state + " " + job.error);
        assert.deepEqual(looked, ["arXiv:1602.01234", "10.48550/arXiv.1602.01234"]);
        assert.equal(Zotero.ItemTypes.getName(job.item.itemTypeID), "preprint");
    });

    it("Crossref failed or refused: OpenAlex is not asked", async function () {
        crossref = { doi: "", error: true, failed: { ok: false, why: "refused", until: 0, e: null } };
        const job = await add(REF);
        assert.equal(job.state, "nomatch");
        assert.isTrue(job.retry, "Try Again");
        assert.lengthOf(asked, 0);
    });

    it("another first author, no title printed, or no answer: no match found, as before", async function () {
        openalex = async () => work("Ada Okafor");
        for (const [ref, times] of /** @type {Array<[string, number]>} */ ([[REF, 1], [NONE, 2], ["[11] Rivera, N.K. and Okafor, D.R.: Journ. Math. Phys. 23(1982)1846.", 2]])) {
            const job = await add(ref);
            assert.equal(job.state, "nomatch", ref);
            assert.equal(note(), "No match found on Crossref");
            assert.lengthOf(asked, times, ref);
        }
        openalex = async () => { throw new Error("WV-TEST no answer"); };
        assert.equal((await add(REF)).state, "nomatch");
    });

    it("OpenAlex at its daily limit, or turned off in Settings: not asked", async function () {
        openalex = async () => { throw Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { status: 429, response: { reason: "daily_budget" }, responseText: '{"reason":"daily_budget"}', getResponseHeader: (h) => (/retry-after/i.test(h) ? "600" : null) } }); };
        assert.equal((await add(REF)).state, "nomatch");
        assert.lengthOf(asked, 1);
        assert.equal((wv._wvOaHoldNow() || {}).kind, "budget", "its limit is kept");
        assert.equal((await add(REF)).state, "nomatch");
        assert.lengthOf(asked, 1, "not asked again before it is renewed");
        wv._wvOaHold = null;
        const tick = Zotero.Prefs.get(TICK);
        Zotero.Prefs.set(TICK, false);
        try {
            assert.equal((await add(REF)).state, "nomatch");
            assert.lengthOf(asked, 1, "turned off");
        }
        finally { if (tick === undefined) Zotero.Prefs.clear(TICK); else Zotero.Prefs.set(TICK, tick); }
    });

    it("Cancel while OpenAlex is asked: cancelled, nothing offered", async function () {
        let go = (_x) => {};
        openalex = () => new Promise((r) => { go = r; });
        const p = add(REF);
        assert.ok(await wvT.waitFor(() => asked.length === 1 && button("cancel"), 5000, 20), "asked");
        assert.equal(note(), "Not on Crossref, looking for an arXiv version…");
        button("cancel").doCommand();
        go(work());
        assert.equal((await p).state, "cancelled");
    });

    it("a printed DOI that gives nothing: the arXiv number printed beside it is next, and OpenAlex is not asked", async function () {
        const ids = wv._wvAmRefIds(null, { text: REF + " arXiv:1602.01234. doi:10.5555/wv.nothing" });
        const job = await wv._wvAmAdd(win, ids, REF);
        assert.equal(job.state, "saved", job.error);
        assert.deepEqual(looked, ["10.5555/wv.nothing", "arXiv:1602.01234"]);
        assert.lengthOf(asked, 0);
    });

    it("several papers: the count while it runs, then the one to decide, whose button adds it alone", async function () {
        // As Add looks a DOI up: in small letters (lib/people-works.ts wvPwDoi).
        types["10.48550/arxiv.1702.00001"] = "preprint";
        const said = new Set(), render = wv._wvAmRender;
        wv._wvAmRender = function (job) { const r = render.call(this, job); said.add(txt(panel() && panel().querySelector(".wv-am-report")).split(" · ")[0]); return r; };
        let job;
        try { job = await wv._wvAmAddMany(win, [{ ids: { doi: "10.48550/arXiv.1702.00001" }, hint: "one" }, { ids: { doi: "", arxiv: "", ref: REF }, hint: "two" }, { ids: { doi: "", arxiv: "", ref: NONE }, hint: "three" }]); }
        finally { delete wv._wvAmRender; }
        for (const w of ["0 of 3…", "2 of 3…"]) assert.include(Array.from(said), w);
        const report = txt(panel().querySelector(".wv-am-report"));
        assert.include(report, "1 added");
        assert.include(report, "1 to decide");
        assert.notInclude(report, " of 3");
        assert.lengthOf(panel().querySelectorAll('[data-wv-am="arxiv"]'), 1);
        looked = [];
        button("arxiv").doCommand();
        assert.ok(await wvT.waitFor(() => job.parts[1].state === "saved" && job.state !== "saving", 10000, 20), job.parts[1].state + " " + job.parts[1].error);
        assert.deepEqual(looked, ["arXiv:1602.01234"]);
    });
});
