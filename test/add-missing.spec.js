/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, Services, PathUtils, IOUtils, atob */

// "Add to My Library" for a paper in none of your libraries (add-missing.ts; brief addmiss140, MJT 2026-12-20
// 17:07 "Add it now for the beta", 17:10 "Make it clear where the paper is added to, with a popup similar to the
// browser connector showing an option to change the target and add tags"):
//   - the save is Zotero's Add Item by Identifier (Zotero.Translate.Search) into the default target -- the
//     collections pane's row when it can take the item, else My Library;
//   - the popup says where ("Saving to" / "Saved to" and the target), and a change of target or tags applies to
//     the item already saved (the connector's session: collections set, automatic tags kept, typed tags set);
//   - a DOI already in the target library adds nothing ("Already in"); a failed lookup names the identifier;
//   - no identifier, no entry.
// The lookup is STUBBED: a fake Zotero.Translate.Search that saves a known item into the target it is given. No
// network. Every item and collection is made in the runner's My Library only, and erased at the end.

describe("Weavero — Add to My Library (a paper in none of your libraries)", function () {
    this.timeout(60000);
    let wv, win, MY, coll, origSearch, origFind, recentsBefore;
    const calls = [];
    const made = [];
    /** @type {any} */
    let answer = "save";
    /** The type of the record of an arXiv ID, when it is no journal article. */
    const kinds = { "2399.00042": "preprint" };
    let slowGate = Promise.resolve();
    const groups = [];
    const RECENTS = "weavero.addMissing.recentTargets";
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const panel = () => win.document.getElementById("wv-am-panel");

    // Zotero.Translate.Search's surface as lookup.js drives it (setIdentifier, getTranslators, setTranslator,
    // translate({libraryID, collections, saveAttachments})).
    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST fake translator" }]; }
        setTranslator(t) { this.t = t; }
        async translate(opts) {
            calls.push({ id: Object.assign({}, this.id), libraryID: opts.libraryID, collections: opts.collections, saveAttachments: opts.saveAttachments });
            if (answer === "none") return [];
            if (answer === "throw") throw new Error("WV-TEST lookup failed");
            if (answer === "slow") await slowGate;
            if (typeof answer === "function" && !(await answer(this.id))) return [];
            // Asked for the record alone, which Weavero then saves (add-record.ts).
            if (!opts.libraryID) return [{ itemType: kinds[this.id.arXiv] || "journalArticle", title: "WV-TEST added " + (this.id.DOI || this.id.arXiv || ""), DOI: this.id.DOI, creators: [{ creatorType: "author", lastName: "Adder", firstName: "Ada" }],
                tags: ["WV-TEST automatic"], notes: [], attachments: /files$/.test(this.id.DOI || "") ? [{ title: "WV-TEST page", url: "http://127.0.0.1:9/wv", mimeType: "text/html", snapshot: false }] : [] }];
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = opts.libraryID;
            it.setField("title", "WV-TEST added " + (this.id.DOI || this.id.arXiv || ""));
            if (this.id.DOI) it.setField("DOI", this.id.DOI);
            it.setCreators([{ creatorType: "author", lastName: "Adder", firstName: "Ada" }]);
            it.setTags([{ tag: "WV-TEST automatic", type: 1 }]);
            if (opts.collections) it.setCollections(opts.collections);
            await it.saveTx();   // as Zotero's own lookup saves: its list selects it (translate.js, Web's _prepareTranslation)
            return [it];
        }
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvAmAdd", "_wvAmTarget", "_wvAmChoose", "_wvAmTagsCommit", "_wvAmMenuEntry", "_wvAmRefIds", "_wvAmEntryLabel", "_wvAmDone", "_wvAmResolve"]) wvT.method(m);
        win = Zotero.getMainWindow();
        MY = Zotero.Libraries.userLibraryID;
        recentsBefore = Zotero.Prefs.get(RECENTS);
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        // Since addpdf140 an Add without a PDF runs Zotero's Find Full Text on the item (the DOI's page): never the
        // network here -- a stand-in that finds nothing (test/add-pdf.spec.js covers the PDF step).
        wv._wvAmLookup = async function (...a) { const r = await Object.getPrototypeOf(wv)._wvAmLookup.apply(this, a); made.push(...r); return r; };
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        coll = new Zotero.Collection();
        coll.libraryID = MY;
        coll.name = "WV-TEST add target";
        await coll.saveTx();
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });

    after(async function () {
        try { const p = panel(); if (p) { p.hidePopup(); p.remove(); } } catch (e) {}
        Zotero.Translate.Search = origSearch;
        delete wv._wvAmLookup;
        Zotero.Attachments.addAvailableFile = origFind;
        try { wv._wvAmFoldReset(); } catch (e) {}
        if (recentsBefore === undefined) Zotero.Prefs.clear(RECENTS);
        else Zotero.Prefs.set(RECENTS, recentsBefore);
        try { await win.ZoteroPane.collectionsView.selectLibrary(MY); } catch (e) {}
        // Items first (a moved item is a new one: erase by DOI too), then the collection.
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST added");
        const ids = await s.search();
        const all = new Set(made.map((x) => x.id).concat(ids));
        for (const id of all) { const it = Zotero.Items.get(id); if (it && it.libraryID === MY) await it.eraseTx(); }
        if (coll) await coll.eraseTx();
        for (const g of groups) { try { await g.eraseTx(); } catch (e) {} }
    });

    /** A throwaway group in the runner's profile (the runner never syncs), with a MADE-UP id below
     *  1,000,000 that no group of this profile has (bm-groupid.spec.js), erased in `after`. */
    async function makeGroup() {
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        assert.isBelow(id, 1000000, "a made-up id, in the throwaway range");
        const g = /** @type {any} */ (new Zotero.Group());
        Object.assign(g, { id, name: "WV-TEST add group", description: "", editable: true, filesEditable: true,
            version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await g.saveTx();
        groups.push(g);
        return g;
    }
    /** An item already in `libraryID` with `doi`. */
    async function have(libraryID, doi, title) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = libraryID;
        it.setField("title", title);
        it.setField("DOI", doi);
        await it.saveTx();
        if (libraryID === MY) made.push(it);
        return it;
    }

    it("no identifier, no entry; a DOI gives Add to “My Library”", async function () {
        const doc = win.document;
        const pop = doc.createXULElement("menupopup");
        assert.isFalse(wv._wvAmMenuEntry(doc, pop, win, { doi: "", arxiv: "" }, ""), "no identifier: no entry");
        assert.equal(pop.childElementCount, 0);
        assert.isTrue(wv._wvAmMenuEntry(doc, pop, win, { doi: "10.5555/wv-am-0" }, ""), "a DOI: an entry");
        const mi = pop.querySelector("#wv-am-entry");
        assert.ok(mi, "the entry");
        const lib = /** @type {any} */ (Zotero.Libraries.get(MY));
        assert.include(mi.getAttribute("label"), lib.name, "the entry names the default target: " + mi.getAttribute("label"));
    });

    it("a reference's identifiers: its DOI (never the citing paper's), else its arXiv id", function () {
        const r = wv._wvAmRefIds(null, { text: "A. Smith, Jets, J. Fluid Mech. 900 (2020) A1. https://doi.org/10.1017/JFM.2020.5" }, null);
        assert.equal(r && r.doi, "10.1017/jfm.2020.5");
        const a = wv._wvAmRefIds(null, { text: "B. Jones, Bubbles, arXiv:2101.01234 (2021)." }, null);
        assert.equal(a && a.arxiv, "2101.01234");
        // CHANGED ON PURPOSE (refmulti140 cut 4, MJT 2026-12-20 23:05 "Where is the button to add to my library?"):
        // no identifier is no longer "nothing to add" -- the reference's text goes with it, for Crossref.
        const n = wv._wvAmRefIds(null, { text: "C. Nobody, A book with no identifier (1999)." }, null);
        assert.ok(n, "a reference without an identifier: something to add by");
        assert.equal(n.doi, "");
        assert.equal(n.ref, "C. Nobody, A book with no identifier (1999).", "its text, for Crossref");
        assert.isNull(wv._wvAmRefIds(null, { text: "Ibid." }, null), "too short to name a paper: nothing");
        // safe140 (review140 3.2): Zotero 10 can give a reference the address of the one before it, its own number glued
        // on. Open in Browser refuses that link (lib/ref-web.ts pdfLinkOk); Add took its DOI, another paper's.
        const prev = "7. Smith A (2010) WV-TEST the paper before. PLoS ONE 5: e1234. doi:10.1371/journal.pone.0001234";
        const text = "8. Jones B (2011) WV-TEST a paper with no DOI written at all. J Test 12: 33-40.";
        const url = "https://doi.org/10.1371/journal.pone.00012348";
        const reader = { itemID: 0 };
        const was = Object.prototype.hasOwnProperty.call(wv, "_wvRefsNearTexts") ? wv._wvRefsNearTexts : undefined;
        wv._wvRefsNearTexts = () => prev;
        try {
            const g = wv._wvRefsAddIds(reader, { text, url, label: "8." }, []);
            assert.ok(g, "something to add by");
            assert.equal(g.doi, "", "not the refused link's DOI");
            assert.equal(g.ref, text, "its text, for Crossref");
            wv._wvRefsNearTexts = () => "";
            const own = wv._wvRefsAddIds(reader, { text, url: "https://doi.org/10.5555/wv-am-own", label: "8." }, []);
            assert.equal(own.doi, "10.5555/wv-am-own", "a link that passes the check is still taken");
            // The PDF's link that took the sentence's dot with it (addpaper374, 2026-12-31): the DOI was asked for with the dot, and
            // the citing paper's own DOI was not known as such.
            const dotted = { text: "9. Jones B (2012) WV-TEST a link with the dot after it. J Test 13: 3-4.", url: "https://doi.org/10.5555/wv-am-dot.", label: "9." };
            assert.equal(wv._wvRefsAddIds(reader, dotted, []).doi, "10.5555/wv-am-dot", "without the sentence's dot");
            const selfs = Object.prototype.hasOwnProperty.call(wv, "_wvRefsSelfDOIs") ? wv._wvRefsSelfDOIs : undefined;
            wv._wvRefsSelfDOIs = () => ["10.5555/wv-am-dot"];
            try { assert.equal(wv._wvAmRefIds(reader, dotted, { url: dotted.url }).doi, "", "the citing paper's own DOI, its dot or not"); }
            finally { if (selfs === undefined) delete wv._wvRefsSelfDOIs; else wv._wvRefsSelfDOIs = selfs; }
        }
        finally { if (was === undefined) delete wv._wvRefsNearTexts; else wv._wvRefsNearTexts = was; }
    });

    // refmulti140 cut 4 (MJT 2026-12-20 23:05, "Where is the button to add to my library?", asked twice; his
    // screenshot: the card of "Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure ... Exp. Fluids
    // 51:483-91", Open in Browser alone). A reference that writes no DOI gets its Add; the click asks Crossref
    // -- Open in Browser's own request -- and adds the DOI only when the paper agrees on its first author, its
    // year and its title. Crossref is STUBBED (_wvRefsWebFetch): no network.
    describe("a reference without a DOI: Add finds it on Crossref", function () {
        const REF = "Rivera NK, Zhang Y, Okafor A. 2011. Effect of chamber pressure on the breakup of a liquid sheet. Exp. Fluids 51:483–91";
        const DOI = "10.5555/wv-am-cr1";
        const work = (o) => ({ message: { items: [Object.assign({
            DOI, score: 80, author: [{ family: "Rivera", given: "N. K.", sequence: "first" }, { family: "Zhang", given: "Y." }, { family: "Okafor", given: "A." }],
            issued: { "date-parts": [[2011]] }, title: ["Effect of chamber pressure on the breakup of a liquid sheet"],
            type: "journal-article", "container-title": ["Experiments in Fluids"], volume: "51", page: "483-491",
        }, o || {})] } });
        let asked, reply, had, hadOa;
        before(function () {
            had = Object.prototype.hasOwnProperty.call(wv, "_wvRefsWebFetch") ? wv._wvRefsWebFetch : undefined;
            // No paper at Crossref: OpenAlex is then asked for an arXiv version (add-arxiv.ts). It was the real one until
            // 2026-12-28, and a slow answer held the case, and every later one of the same reference, for minutes.
            hadOa = Object.prototype.hasOwnProperty.call(wv, "_wvOaGet") ? wv._wvOaGet : undefined;
            wv._wvOaGet = async () => ({ results: [] });
            wv._wvRefsWebFetch = async (url) => { asked.push(url); return reply(url); };
        });
        after(function () {
            if (had === undefined) delete wv._wvRefsWebFetch;
            else wv._wvRefsWebFetch = had;
            if (hadOa === undefined) delete wv._wvOaGet;
            else wv._wvOaGet = hadOa;
        });
        const run = async (r, ids) => {
            asked = [];
            reply = r;
            calls.length = 0;
            answer = "save";
            const job = await wv._wvAmAdd(win, ids || { doi: "", arxiv: "", ref: REF }, REF);
            return job;
        };

        it("the card and the row get Add without a DOI; nothing goes online before the click", async function () {
            asked = [];
            const doc = win.document;
            const pop = doc.createXULElement("menupopup");
            assert.isTrue(wv._wvAmMenuEntry(doc, pop, win, { doi: "", arxiv: "", ref: REF }, REF), "an entry");
            assert.ok(pop.querySelector("#wv-am-entry[data-wv-am='add']"), "Add to …");
            const btn = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
            assert.isTrue(wv._wvAmRowButton(doc, btn, win, { doi: "", arxiv: "", ref: REF }), "a row button");
            assert.include(btn.getAttribute("title"), /** @type {any} */ (Zotero.Libraries.get(MY)).name, "its words name the target");
            assert.deepEqual(asked, [], "nothing asked of Crossref");
        });

        it("a paper that agrees: its DOI added through Zotero's lookup; the request is Open in Browser's", async function () {
            const job = await run(() => work());
            assert.equal(asked.length, 1, "one request");
            assert.match(asked[0], /^https:\/\/api\.crossref\.org\/works\?query\.bibliographic=/, "Crossref's bibliographic query: " + asked[0]);
            assert.include(decodeURIComponent(asked[0]), "Rivera NK", "the reference as printed");
            assert.equal(job.state, "saved", job.error);
            assert.deepEqual(calls.map((c) => c.id), [{ DOI }], "Zotero's lookup of the DOI found");
            assert.equal(job.item.getField("DOI").toLowerCase(), DOI);
            wv._wvAmDone(job);
        });

        it("refused: another year, another title, the citing paper's own DOI -- nothing added, one muted line", async function () {
            const cases = /** @type {Array<[string, () => any, any]>} */ ([
                ["another year", () => work({ issued: { "date-parts": [[2012]] } }), null],
                ["another title", () => work({ title: ["Turbulent mixing in a stirred tank reactor"] }), null],
                ["the citing paper's DOI", () => work(), { doi: "", arxiv: "", ref: REF, selfDois: [DOI] }],
            ]);
            for (const [what, r, ids] of cases) {
                const n = made.length;
                const job = await run(r, ids);
                assert.equal(job.state, "nomatch", what);
                assert.equal(calls.length, 0, what + ": no lookup in Zotero");
                assert.equal(made.length, n, what + ": nothing added");
                const line = panel().querySelector(".wv-am-item[data-state='nomatch']");
                assert.ok(line, what + ": the line");
                assert.equal(txt(line.querySelector(".wv-am-note")), "No match found on Crossref", what);
                assert.notOk(line.querySelector(".wv-am-icon img"), what + ": no red cross, nothing went wrong");
                assert.notOk(panel().querySelector("[data-wv-am='tags']"), what + ": nothing to tag");
                wv._wvAmDone(job);
            }
        });

        // wrongmatch357 (2026-12-27): Add saved the first author's other paper of the year without a word.
        it("perhaps another paper: nothing added, it says which; Show It opens it; Add Anyway adds it", async function () {
            const other = "10.5555/wv-am-cr-doubt", n = made.length, launch = Zotero.launchURL, opened = [];
            const button = (what) => panel() && panel().querySelector('.wv-am-item [data-wv-am="' + what + '"]');
            const job = await run(() => work({ DOI: other, author: [{ family: "Rivera", given: "N. K.", sequence: "first" }, { family: "Pellwick", given: "J." }], "container-title": ["Journal of Sheets"], volume: "7" }));
            assert.equal(job.state, "asked", job.error);
            assert.deepEqual([calls.length, made.length], [0, n], "no lookup in Zotero, nothing added");
            assert.equal(txt(panel().querySelector(".wv-am-item .wv-am-note")), "Perhaps another paper: “N. Rivera 2011, Effect of chamber pressure on the breakup of a liquid sheet, Journal of Sheets 7”. Nothing was added");
            try {
                /** @type {any} */ (Zotero).launchURL = (u) => { opened.push(u); };
                button("show").doCommand();
            }
            finally { /** @type {any} */ (Zotero).launchURL = launch; }
            assert.lengthOf(opened, 1);
            assert.include(decodeURIComponent(opened[0]), other);
            button("anyway").doCommand();
            assert.ok(await wvT.waitFor(() => job.state === "saved", 10000, 20), job.state + " " + job.error);
            assert.deepEqual(calls.map((c) => c.id), [{ DOI: other }]);
            assert.equal(asked.length, 1, "Crossref is not asked again");
            assert.notOk(button("anyway"), "asked once");
            wv._wvAmDone(job);
        });

        it("Crossref does not answer: nothing added, and it says so", async function () {
            const job = await run(() => { throw new Error("WV-TEST offline"); });
            assert.equal(job.state, "nomatch");
            assert.equal(calls.length, 0);
            assert.equal(txt(panel().querySelector(".wv-am-item .wv-am-note")), "Crossref did not answer: nothing was added");
            wv._wvAmDone(job);
        });

        it("while Crossref is asked, the popup says so", async function () {
            let release;
            const gate = new Promise((r) => { release = r; });
            // Another paper (the first case's DOI is in My Library now: it would be "Already in").
            const p = run(async () => { await gate; return work({ DOI: "10.5555/wv-am-cr2" }); });
            const note = await wvT.waitFor(() => { const x = panel() && panel().querySelector(".wv-am-item[data-state='saving'] .wv-am-note"); return x && txt(x) === "Looking it up on Crossref…" ? x : null; }, 5000, 20);
            assert.ok(note, "Looking it up on Crossref…");
            release();
            const job = await p;
            assert.equal(job.state, "saved", job.error);
            wv._wvAmDone(job);
        });
    });

    it("adds through Zotero's lookup into My Library, and the popup says where", async function () {
        calls.length = 0;
        answer = "save";
        const job = await wv._wvAmAdd(win, { doi: "10.5555/WV-AM-1" }, "WV-TEST hint");
        assert.equal(job.state, "saved", job.error);
        assert.equal(calls.length, 1, "one lookup");
        assert.deepEqual(calls[0].id, { DOI: "10.5555/wv-am-1" }, "the DOI, normalised, handed to Translate.Search");
        assert.strictEqual(calls[0].libraryID, false, "the record alone, saved then with Zotero's item saver");
        assert.equal(job.item.libraryID, MY);
        assert.lengthOf(job.item.getCollections(), 0, "My Library: no collection");
        const p = panel();
        assert.ok(p, "the popup");
        assert.equal(p.getAttribute("data-wv-am-state"), "saved");
        const tb = p.querySelector("[data-wv-am='target']");
        assert.ok(tb, "the target control");
        assert.equal(tb.getAttribute("label"), /** @type {any} */ (Zotero.Libraries.get(MY)).name);
        assert.include(txt(p.querySelector(".wv-am-title")), "WV-TEST added", "the item's title");
        assert.ok(p.querySelector("[data-wv-am='tags']"), "the Tags field");
        wv._wvAmDone(job);
    });

    // MJT 2026-12-20 22:32, "Wrong color": the Saved-to target button's library icon drew black in the dark
    // theme -- Zotero's context-fill SVG with no -moz-context-properties on the button's icon (fixed in
    // ecf191ded). Its fill is the button's own colour, light and dark.
    it("the target button's library icon takes the button's colour, light and dark (context-fill)", async function () {
        const DARK = "ui.systemUsesDarkTheme";
        /** The button's icon: a child in the light DOM, else one of its anonymous children. */
        const iconOf = (b) => {
            const q = b.querySelector(".button-icon");
            if (q) return q;
            const walk = (n) => {
                for (const c of InspectorUtils.getChildrenForNode(n, true, false)) {
                    if (c.nodeType === 1 && /** @type {Element} */ (c).classList.contains("button-icon")) return c;
                    const f = c.nodeType === 1 ? walk(c) : null;
                    if (f) return f;
                }
                return null;
            };
            return walk(b);
        };
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                answer = "save";
                const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-icon-" + tone }, "");
                assert.equal(job.state, "saved", job.error);
                const tb = panel().querySelector("[data-wv-am='target']");
                assert.ok(tb, tone + ": the target button");
                const icon = iconOf(tb);
                assert.ok(icon, tone + ": its icon");
                const cs = win.getComputedStyle(icon);
                assert.include(String(cs.getPropertyValue("-moz-context-properties")), "fill", tone + ": the icon passes its fill to the SVG");
                assert.equal(cs.fill, cs.color, tone + ": the icon's fill is its colour");
                if (dark) assert.notEqual(cs.fill, "rgb(0, 0, 0)", "dark: not black");
                wv._wvAmDone(job);
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
    });

    it("a change of target and tags applies to the saved item; the target is remembered", async function () {
        answer = "save";
        const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-2" }, "");
        assert.equal(job.state, "saved", job.error);
        const item = job.item;
        await wv._wvAmChoose(job, { libraryID: MY, collectionID: coll.id });
        assert.include(job.item.getCollections(), coll.id, "moved into the collection chosen");
        assert.equal(panel().querySelector("[data-wv-am='target']").getAttribute("label"), coll.name, "the popup shows it");
        const input = panel().querySelector("[data-wv-am='tags']");
        input.value = " alpha, beta ,alpha";
        await wv._wvAmTagsCommit(job);
        let tags = job.item.getTags();
        assert.deepEqual(tags.filter((t) => !t.type).map((t) => t.tag).sort(), ["alpha", "beta"], "the typed tags, once each");
        assert.ok(tags.some((t) => t.tag === "WV-TEST automatic" && t.type === 1), "the automatic tag kept");
        panel().querySelector("[data-wv-am='tags']").value = "beta";
        await wv._wvAmTagsCommit(job);
        tags = job.item.getTags();
        assert.deepEqual(tags.filter((t) => !t.type).map((t) => t.tag), ["beta"], "a tag taken off again");
        // Back to My Library alone: the collection is left.
        await wv._wvAmChoose(job, { libraryID: MY, collectionID: null });
        assert.notInclude(job.item.getCollections(), coll.id);
        assert.equal(job.item.id, item.id, "the same item: no copy");
        const rec = JSON.parse(String(Zotero.Prefs.get(RECENTS) || "[]"));
        assert.include(rec, "C" + coll.id, "the collection chosen is remembered");
        wv._wvAmDone(job);
    });

    it("the default target is the selected collection", async function () {
        await win.ZoteroPane.collectionsView.selectByID("C" + coll.id);
        assert.deepEqual(wv._wvAmTarget(win), { libraryID: MY, collectionID: coll.id });
        assert.include(wv._wvAmEntryLabel(win), coll.name);
        calls.length = 0;
        answer = "save";
        const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-3" }, "");
        assert.equal(job.state, "saved", job.error);
        assert.deepEqual(job.item.getCollections(), [coll.id], "saved into the collection");
        wv._wvAmDone(job);
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });

    // Alignment study 2026-12-23, finding 1: the last main window LISTED was taken, not the one last used.
    /** `c` selected in `w`, and still so a moment later: a window just opened selects its library late (Zotero 10). */
    const holds = async (w, c) => {
        const cv = w.ZoteroPane.collectionsView, is = () => { const r = cv.selectedTreeRow; return !!(r && r.isCollection() && r.ref.id === c.id); };
        for (let i = 0; i < 20; i++) {
            await cv.selectByID("C" + c.id);
            await wvT.sleep(250);   // fixed-wait: room for the window's own late selection
            if (is()) return;
        }
        assert.fail("the second window does not keep " + c.name);
    };
    it("a window with no library of its own (a reader window) takes the collection of the window last used, as Zotero does", async function () {
        const B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        const Z = /** @type {any} */ (Zotero);
        const had = Object.getOwnPropertyDescriptor(Z, "getActiveZoteroPane");
        const col2 = /** @type {any} */ (new Zotero.Collection());
        col2.libraryID = MY; col2.name = "WV-TEST add target of the second window";
        await col2.saveTx();
        try {
            await win.ZoteroPane.collectionsView.selectByID("C" + coll.id);
            assert.isOk(await wvT.waitFor(() => (B.ZoteroPane.collectionsView.getRowIndexByID("C" + col2.id) !== false ? true : null), 8000, 50), "the second window lists it");
            await holds(B, col2);
            for (const [w, c] of [[win, coll], [B, col2]]) {
                Z.getActiveZoteroPane = () => w.ZoteroPane;
                assert.deepEqual(wv._wvAmTarget({ closed: false }), { libraryID: MY, collectionID: c.id }, c.name);
            }
            // None: My Library.
            Z.getActiveZoteroPane = () => null;
            assert.deepEqual(wv._wvAmTarget({ closed: false }), { libraryID: MY, collectionID: null }, "no window has a library");
        }
        finally {
            if (had) Object.defineProperty(Z, "getActiveZoteroPane", had); else delete Z.getActiveZoteroPane;
            await win.ZoteroPane.collectionsView.selectLibrary(MY);
            B._wvSavedParkClose = true; B.close();
            await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
            await col2.eraseTx();
        }
    });

    // Finding 4: the selection went to the library tab in front when the lookup ended, not the one of the click.
    it("the paper is selected in the library tab the Add was made in, and in no other", async function () {
        const ZP = win.ZoteroPane, ZT = win.Zotero_Tabs;
        const sel = () => ZP.itemsView.getSelectedItems(true);
        const slowly = async (start, meanwhile) => {
            let open;
            slowGate = new Promise((res) => { open = res; });
            answer = "slow";
            try {
                const p = start();
                await wvT.waitFor(() => panel(), 4000, 20);
                await meanwhile();
                open();
                return await p;
            }
            finally { open(); answer = "save"; }
        };
        const stay = async () => {};
        const other = await have(MY, "10.5555/wv-am-view-other", "WV-TEST added another");
        assert.isOk(await wvT.waitFor(() => (ZP.itemsView.getRowIndexByID(other.id) !== false ? true : null), 8000, 50), "listed");
        // The tab stays in front: selected, one paper and several.
        await ZP.itemsView.selectItem(other.id);
        let job = await slowly(() => wv._wvAmAdd(win, { doi: "10.5555/wv-am-view-1" }, ""), stay);
        assert.deepEqual(sel(), [job.item.id], "the one paper, in its own tab");
        wv._wvAmDone(job);
        job = await slowly(() => wv._wvAmAddMany(win, [{ ids: { doi: "10.5555/wv-am-view-2" }, hint: "" }, { ids: { doi: "10.5555/wv-am-view-3" }, hint: "" }]), stay);
        assert.sameMembers(sel(), job.parts.map((p) => p.item.id), "several, in their own tab");
        wv._wvAmDone(job);
        // Only what the batch made: Delete pressed right after it took an older paper, found there, out of its collection.
        const old = await have(MY, "10.5555/wv-am-view-old", "WV-TEST added long ago");
        assert.isOk(await wvT.waitFor(() => (ZP.itemsView.getRowIndexByID(old.id) !== false ? true : null), 8000, 50), "listed");
        await ZP.itemsView.selectItem(other.id);
        const olds = { ids: { doi: "10.5555/wv-am-view-old" }, hint: "" };
        job = await wv._wvAmAddMany(win, [olds, { ids: { doi: "10.5555/wv-am-view-new" }, hint: "" }]);
        assert.deepEqual(job.parts.map((p) => p.state), ["duplicate", "saved"], "fixture: one found, one added");
        assert.deepEqual(sel(), [job.parts[1].item.id], "the paper added, not the one found");
        wv._wvAmDone(job);
        await ZP.itemsView.selectItem(other.id);
        job = await wv._wvAmAddMany(win, [olds]);
        assert.deepEqual(sel(), [other.id], "nothing added: the selection stays");
        wv._wvAmDone(job);
        if (!wvT.nativeWindows()) return;   // Zotero 11 on: several library tabs
        const first = ZT.selectedID, had = new Set(ZT._tabs.map((t) => t.id));
        ZP.newLibraryTab();
        const tab = await wvT.waitFor(() => ZT._tabs.map((t) => t.id).find((t) => !had.has(t)), 10000);
        assert.isOk(tab, "a second library tab");
        try {
            const to = async (id) => { ZT.select(id); assert.isOk(await wvT.waitFor(() => (ZT.selectedID === id && ZP.libraryView && ZP.libraryView.tabID === id && ZP.itemsView && ZP.itemsView.getRowIndexByID(other.id) !== false ? true : null), 15000, 50), "the tab " + id + " in front"); };
            await to(tab);
            // Zotero ends the opening of a new tab by clearing its selection and focusing its list, which selects the first
            // row (libraryView.js _restoreLibraryTabState, tabs.js "library"): a choice made before that is lost, Add or not.
            await ZP.waitForLibraryView(tab);
            assert.isOk(await wvT.waitFor(() => (sel().length ? true : null), 8000, 50), "fixture: the new tab has settled, Zotero's first row selected");
            const there = ZP.itemsView;
            await there.selectItem(other.id);
            assert.deepEqual(there.getSelectedItems(true), [other.id], "fixture: the paper chosen in the other tab");
            await to(first);
            assert.deepEqual(there.getSelectedItems(true), [other.id], "fixture: still chosen there before the Add");
            const move = () => to(tab);
            job = await slowly(() => wv._wvAmAdd(win, { doi: "10.5555/wv-am-view-4" }, ""), move);
            assert.equal(job.state, "saved", job.error);
            assert.isOk(await wvT.waitFor(() => (ZP.itemsView.getRowIndexByID(job.item.id) !== false ? true : null), 8000, 50), "the other tab lists it");
            await wvT.sleep(300);   // fixed-wait: a selection made late would show
            assert.deepEqual(sel(), [other.id], "one paper: the other tab's selection is as it was");
            wv._wvAmDone(job);
            await to(first);
            job = await slowly(() => wv._wvAmAddMany(win, [{ ids: { doi: "10.5555/wv-am-view-5" }, hint: "" }, { ids: { doi: "10.5555/wv-am-view-6" }, hint: "" }]), move);
            await wvT.sleep(300);   // fixed-wait: a selection made late would show
            assert.deepEqual(sel(), [other.id], "several: the other tab's selection is as it was");
            wv._wvAmDone(job);
            // Add pressed again in the other tab while the first is at work: the same Add, for the tab of the last press.
            await to(first);
            let again;
            const ids = { doi: "10.5555/wv-am-view-7" };
            job = await slowly(() => wv._wvAmAdd(win, ids, ""), async () => { await to(tab); again = wv._wvAmAdd(win, ids, ""); });
            assert.strictEqual(await again, job, "one Add");
            assert.isOk(await wvT.waitFor(() => (sel()[0] === job.item.id ? true : null), 3000, 50), "selected where it was pressed last: " + sel());
            wv._wvAmDone(job);
        }
        finally { ZT.select(first); ZT.close(tab); }
    });

    it("a DOI already in the target library adds nothing: Already in", async function () {
        calls.length = 0;
        const n = made.length;
        const job = await wv._wvAmAdd(win, { doi: "https://doi.org/10.5555/WV-AM-1" }, "");
        assert.equal(job.state, "duplicate");
        assert.equal(calls.length, 0, "no lookup");
        assert.equal(made.length, n, "no item");
        assert.equal(job.item.getField("DOI").toLowerCase(), "10.5555/wv-am-1");
        assert.equal(panel().getAttribute("data-wv-am-state"), "duplicate");
        assert.notOk(panel().querySelector("[data-wv-am='tags']"), "nothing to tag");
        wv._wvAmDone(job);
    });

    // safe140 (review140 1.4): each press looked for the paper before its own lookup, so a second one while Zotero was still
    // saving the first added it twice.
    describe("Add pressed twice", function () {
        const title = (id) => "WV-TEST added " + (id.DOI || id.arXiv || "");
        /** The items of My Library a press on `id` made. */
        const madeBy = (from) => made.slice(from).filter((x) => { const it = /** @type {any} */ (Zotero.Items.get(x.id)); return it && !it.deleted; });
        const saving = () => wvT.waitFor(() => (calls.length ? true : null), 5000, 20);
        afterEach(function () { answer = "save"; });

        it("while the first is being saved: one item, one lookup, the same popup", async function () {
            for (const ids of [{ doi: "10.5555/wv-am-twice" }, { arxiv: "2101.04321" }, { isbn: "9780306406157" }, { pmid: "31452104" }]) {
                const what = Object.keys(ids)[0], n = made.length;
                let open;
                slowGate = new Promise((r) => { open = r; });
                answer = "slow";
                calls.length = 0;
                const a = wv._wvAmAdd(win, ids, "");
                assert.ok(await saving(), what + ": the first lookup");
                const p = panel();
                const b = wv._wvAmAdd(win, ids, "");
                await wvT.sleep(300);   // fixed-wait: a second lookup, if there were one.
                open();
                const [ja, jb] = await Promise.all([a, b]);
                assert.equal(madeBy(n).length, 1, what + ": added once");
                assert.equal(calls.length, 1, what + ": one lookup");
                assert.equal(ja.state, "saved", what);
                assert.strictEqual(jb, ja, what + ": the paper being added");
                assert.strictEqual(panel(), p, what + ": its popup stays");
                assert.equal(p.getAttribute("data-wv-am-state"), "saved", what);
                wv._wvAmDone(ja);
            }
        });

        it("its popup closed meanwhile: the second press shows it again", async function () {
            let open;
            slowGate = new Promise((r) => { open = r; });
            answer = "slow";
            calls.length = 0;
            const a = wv._wvAmAdd(win, { doi: "10.5555/wv-am-twice-closed" }, "");
            assert.ok(await saving());
            const p = panel();
            p.hidePopup();
            assert.ok(await wvT.waitFor(() => (panel() ? null : true), 3000, 20), "closed");
            const b = wv._wvAmAdd(win, { doi: "10.5555/wv-am-twice-closed" }, "");
            assert.ok(panel(), "back");
            open();
            const [ja, jb] = await Promise.all([a, b]);
            assert.strictEqual(jb, ja);
            assert.equal(panel().getAttribute("data-wv-am-state"), "saved");
            wv._wvAmDone(ja);
        });

        it("once alone, once among several: the second finds it already there", async function () {
            let open;
            slowGate = new Promise((r) => { open = r; });
            answer = "slow";
            calls.length = 0;
            const n = made.length;
            const a = wv._wvAmAdd(win, { doi: "10.5555/wv-am-both" }, "");
            assert.ok(await saving());
            const b = wv._wvAmAddMany(win, [{ ids: { doi: "10.5555/WV-AM-BOTH" }, hint: "" }, { ids: { doi: "10.5555/wv-am-other" }, hint: "" }]);
            await wvT.sleep(300);   // fixed-wait: a second lookup, if there were one.
            open();
            const [ja, jb] = await Promise.all([a, b]);
            assert.deepEqual(madeBy(n).map((x) => x.getField("DOI")).sort(), ["10.5555/wv-am-both", "10.5555/wv-am-other"], "each once");
            assert.deepEqual(jb.parts.map((p) => p.state), ["duplicate", "saved"]);
            assert.equal(jb.parts[0].item.id, ja.item.id);
            wv._wvAmDone(jb);
        });

        // safe140, second reading: the library was read before the wait, and the choice made during it had no effect.
        it("another library chosen in the second one's popup while it waits: added there", async function () {
            const g = await makeGroup();
            let open, job = null;
            slowGate = new Promise((r) => { open = r; });
            answer = "slow";
            calls.length = 0;
            const a = wv._wvAmAddMany(win, [{ ids: { doi: "10.5555/wv-am-elsewhere" }, hint: "" }]);
            assert.ok(await saving());
            const run = wv._wvAmRun;
            wv._wvAmRun = function (j, ...rest) { job = j; return run.call(this, j, ...rest); };
            let b;
            try {
                b = wv._wvAmAdd(win, { doi: "10.5555/wv-am-elsewhere" }, "");
                assert.ok(await wvT.waitFor(() => job, 3000, 20), "fixture: the second one waits");
            }
            finally { if (Object.hasOwn(wv, "_wvAmRun")) delete wv._wvAmRun; if (wv._wvAmRun !== run) wv._wvAmRun = run; }
            await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
            answer = "save";
            open();
            const [ja, jb] = await Promise.all([a, b]);
            assert.equal(ja.parts[0].item.libraryID, MY);
            assert.equal(jb.state, "saved", "not Already in My Library: " + jb.error);
            assert.equal(jb.item.libraryID, g.libraryID, "where it was chosen");
            wv._wvAmDone(jb);
        });

        /** `fn` run with the first duplicate check held until `during(its job)` is done. */
        async function heldCheck(during, fn) {
            const find = wv._wvAmFindJob;
            let held = false;
            wv._wvAmFindJob = async function (lib, job, ...rest) {
                const r = await find.call(this, lib, job, ...rest);
                if (!held) { held = true; await during(job); }
                return r;
            };
            try { return await fn(); }
            finally { if (Object.hasOwn(wv, "_wvAmFindJob")) delete wv._wvAmFindJob; if (wv._wvAmFindJob !== find) wv._wvAmFindJob = find; }
        }
        const inLib = async (libraryID, doi) => {
            const s = /** @type {any} */ (new Zotero.Search());
            s.libraryID = libraryID;
            s.addCondition("DOI", "is", doi);
            return (await s.search()).length;
        };

        // refrev141c: the check had looked in the library left, and the one chosen got a second copy.
        it("another library chosen while the duplicate check runs: that one is checked", async function () {
            const g = await makeGroup();
            answer = "save";
            for (const batch of [false, true]) {
                const doi = "10.5555/wv-am-check-" + (batch ? "many" : "one");
                const there = await have(g.libraryID, doi, "WV-TEST in the group chosen"), n = made.length;
                const job = await heldCheck((j) => wv._wvAmChoose(j.owner || j, { libraryID: g.libraryID, collectionID: null }),
                    () => (batch ? wv._wvAmAddMany(win, [{ ids: { doi }, hint: "" }]) : wv._wvAmAdd(win, { doi }, "")));
                const one = batch ? job.parts[0] : job;
                assert.equal(await inLib(g.libraryID, doi), 1, doi + ": no second copy");
                assert.equal(one.state, "duplicate", doi);
                assert.equal(one.item.id, there.id, doi);
                assert.equal(madeBy(n).length, 0, doi + ": nothing added");
                wv._wvAmDone(job);
            }
        });

        it("the library left holds the paper, the one chosen during the check does not: added there", async function () {
            const g = await makeGroup(), doi = "10.5555/wv-am-check-left";
            await have(MY, doi, "WV-TEST added before");
            answer = "save";
            const job = await heldCheck((j) => wv._wvAmChoose(j, { libraryID: g.libraryID, collectionID: null }), () => wv._wvAmAdd(win, { doi }, ""));
            assert.equal(job.state, "saved", "not Already in My Library");
            assert.equal(job.item.libraryID, g.libraryID);
            wv._wvAmDone(job);
        });

        it("another library chosen while it is saved, and Add pressed in that one: one lookup, one item", async function () {
            const g = await makeGroup(), doi = "10.5555/wv-am-follow", target = wv._wvAmTarget;
            let open, job = null;
            slowGate = new Promise((r) => { open = r; });
            answer = "slow";
            calls.length = 0;
            const run = wv._wvAmRun;
            wv._wvAmRun = function (j, ...rest) { job = job || j; return run.call(this, j, ...rest); };
            let a, b;
            try {
                a = wv._wvAmAdd(win, { doi }, "");
                assert.ok(await saving());
                await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
                wv._wvAmTarget = () => ({ libraryID: g.libraryID, collectionID: null });
                b = wv._wvAmAdd(win, { doi }, "");
                await wvT.sleep(300);   // fixed-wait: a second lookup, if there were one.
            }
            finally {
                for (const [k, f] of [["_wvAmRun", run], ["_wvAmTarget", target]]) { if (Object.hasOwn(wv, k)) delete wv[k]; if (wv[k] !== f) wv[k] = f; }
                open();
            }
            const [ja, jb] = await Promise.all([a, b]);
            assert.equal(calls.length, 1, "one lookup");
            assert.equal(await inLib(g.libraryID, doi), 1);
            assert.equal(jb.item.id, ja.item.id);
            assert.equal(ja.item.libraryID, g.libraryID);
            wv._wvAmDone(jb);
        });

        // refrev141c: the first popup came back, "Saved to" the group, and My Library got nothing.
        it("pressed again once its paper went to another library, files still being looked for: added here too", async function () {
            const g = await makeGroup(), doi = "10.5555/wv-am-moved-on";
            const find = Zotero.Attachments.addAvailableFile;
            let open;
            const gate = new Promise((r) => { open = r; });
            Zotero.Attachments.addAvailableFile = async () => { await gate; return false; };
            const jobs = [], run = wv._wvAmRun;
            wv._wvAmRun = function (j, ...rest) { jobs.push(j); return run.call(this, j, ...rest); };
            answer = "save";
            const ends = [];
            try {
                ends.push(wv._wvAmAdd(win, { doi: "10.5555/wv-am-moved-before" }, ""));
                assert.ok(await wvT.waitFor(() => !!(jobs[0] && jobs[0].finding), 5000, 20), "fixture: the paper before it, its file looked for");
                ends.push(wv._wvAmAdd(win, { doi }, ""));
                assert.ok(await wvT.waitFor(() => jobs[1] && jobs[1].state === "saved", 5000, 20), "fixture: saved");
                await wv._wvAmChoose(jobs[1], { libraryID: g.libraryID, collectionID: null });
                assert.equal(jobs[1].item.libraryID, g.libraryID, "fixture: in the group");
                ends.push(wv._wvAmAdd(win, { doi }, ""));
                assert.ok(await wvT.waitFor(() => jobs[2] && jobs[2].state !== "saving", 5000, 20), "an Add of its own");
                assert.equal(jobs[2].state, "saved");
                assert.equal(jobs[2].item.libraryID, MY);
                assert.equal(jobs[1].item.libraryID, g.libraryID, "the first stays in the group");
            }
            finally {
                open();
                await Promise.all(ends);
                Zotero.Attachments.addAvailableFile = find;
                if (Object.hasOwn(wv, "_wvAmRun")) delete wv._wvAmRun;
                if (wv._wvAmRun !== run) wv._wvAmRun = run;
            }
            for (const j of jobs) wv._wvAmDone(j);
        });

        // refrev141d: two Adds of one paper that meet in one library, each past its own check there, left it twice.
        /** Add pressed on `doi` with the library `lib` selected. */
        const addIn = (lib, doi) => {
            const target = wv._wvAmTarget;
            wv._wvAmTarget = () => ({ libraryID: lib, collectionID: null });
            try { return wv._wvAmAdd(win, { doi }, ""); }
            finally { if (Object.hasOwn(wv, "_wvAmTarget")) delete wv._wvAmTarget; if (wv._wvAmTarget !== target) wv._wvAmTarget = target; }
        };
        /** `job`'s item, whose move to another library starts and then waits for `gate`. */
        const heldMove = (job, gate) => {
            const it = job.item, move = it.moveToLibrary, h = { begun: false };
            it.moveToLibrary = async function (...a) { h.begun = true; await gate; return move.apply(this, a); };
            return h;
        };

        it("Add pressed in a library while the same paper is on its way there from another: once", async function () {
            const g = await makeGroup(), doi = "10.5555/wv-am-meet-move";
            answer = "save";
            const ja = await wv._wvAmAdd(win, { doi }, "");
            let open;
            const held = heldMove(ja, new Promise((r) => { open = r; }));
            const a = wv._wvAmChoose(ja, { libraryID: g.libraryID, collectionID: null });
            assert.ok(await wvT.waitFor(() => held.begun, 5000, 20), "fixture: the move holds");
            const b = addIn(g.libraryID, doi);
            await wvT.sleep(400);   // fixed-wait: a save beside the move, if there were one.
            open();
            await a;
            const jb = await b;
            assert.equal(await inLib(g.libraryID, doi), 1, "one in the group");
            assert.equal(jb.state, "duplicate");
            assert.equal(jb.item.id, ja.item.id);
            wv._wvAmDone(jb);
        });

        it("a paper sent to a library where an Add is saving it: once, the first save kept", async function () {
            const g = await makeGroup(), doi = "10.5555/wv-am-meet-save";
            answer = "save";
            const ja = await wv._wvAmAdd(win, { doi }, "");
            let open;
            slowGate = new Promise((r) => { open = r; });
            answer = "slow";
            calls.length = 0;
            const b = addIn(g.libraryID, doi);
            assert.ok(await saving(), "fixture: being saved in the group");
            const a = wv._wvAmChoose(ja, { libraryID: g.libraryID, collectionID: null });
            await wvT.sleep(400);   // fixed-wait: a move beside the save, if there were one.
            open();
            const jb = await b;
            await a;
            assert.equal(await inLib(g.libraryID, doi), 1, "one in the group");
            assert.equal(ja.state, "duplicate");
            assert.equal(ja.item.id, jb.item.id);
            assert.equal(await inLib(MY, doi), 1, "the first save stays");
            wv._wvAmDone(jb);
        });

        it("one paper sent from two libraries to a third at the same moment: once", async function () {
            const g = await makeGroup(), h = await makeGroup(), doi = "10.5555/wv-am-meet-two";
            answer = "save";
            const ja = await wv._wvAmAdd(win, { doi }, ""), jb = await addIn(h.libraryID, doi);
            assert.equal(jb.state, "saved", "fixture: one in each");
            let open;
            const gate = new Promise((r) => { open = r; });
            const held = [heldMove(ja, gate), heldMove(jb, gate)];
            const ends = [ja, jb].map((j) => wv._wvAmChoose(j, { libraryID: g.libraryID, collectionID: null }));
            assert.ok(await wvT.waitFor(() => held.some((x) => x.begun), 5000, 20), "fixture: a move holds");
            await wvT.sleep(400);   // fixed-wait: the other move, if it did not wait.
            open();
            await Promise.all(ends);
            assert.equal(await inLib(g.libraryID, doi), 1, "one in the third");
            assert.deepEqual([ja.state, jb.state].sort(), ["duplicate", "saved"]);
            wv._wvAmDone(jb);
        });

        it("two saves of one paper, each sent to the other's library before it ends: both end, one in each at most", async function () {
            // A DOI of DataCite's: two lookups of Crossref's are never under way at once (lib/crossref-gate.ts).
            const g = await makeGroup(), doi = "10.5281/wv-am-meet-swap";
            let open;
            slowGate = new Promise((r) => { open = r; });
            answer = "slow";
            calls.length = 0;
            const jobs = [], run = wv._wvAmRun;
            wv._wvAmRun = function (j, ...rest) { jobs.push(j); return run.call(this, j, ...rest); };
            let ends;
            try {
                ends = [wv._wvAmAdd(win, { doi }, ""), addIn(g.libraryID, doi)];
                assert.ok(await wvT.waitFor(() => calls.length === 2, 5000, 20), "fixture: both being saved");
                await wv._wvAmChoose(jobs[0], { libraryID: g.libraryID, collectionID: null });
                await wv._wvAmChoose(jobs[1], { libraryID: MY, collectionID: null });
            }
            finally { if (Object.hasOwn(wv, "_wvAmRun")) delete wv._wvAmRun; if (wv._wvAmRun !== run) wv._wvAmRun = run; open(); }
            let ended = false;
            void Promise.all(ends).then(() => { ended = true; });
            assert.ok(await wvT.waitFor(() => ended, 10000, 50), "neither waits for the other for ever");
            assert.isAtMost(await inLib(g.libraryID, doi), 1);
            assert.isAtMost(await inLib(MY, doi), 1);
            wv._wvAmDone(jobs[1]);
        });

        it("the first fails: the second one looks it up itself", async function () {
            let open, k = 0;
            const gate = new Promise((r) => { open = r; });
            answer = async (id) => { if (title(id).endsWith("wv-am-again") && !k++) { await gate; return false; } return true; };
            calls.length = 0;
            const n = made.length;
            const a = wv._wvAmAdd(win, { doi: "10.5555/wv-am-again" }, "");
            assert.ok(await saving());
            const b = wv._wvAmAddMany(win, [{ ids: { doi: "10.5555/wv-am-again" }, hint: "" }]);
            await wvT.sleep(200);   // fixed-wait: the second one waits by now.
            open();
            const [ja, jb] = await Promise.all([a, b]);
            assert.equal(ja.state, "failed");
            assert.equal(jb.parts[0].state, "saved");
            assert.equal(madeBy(n).length, 1);
            wv._wvAmDone(jb);
        });

        it("an ISBN, which no item shows as its DOI, pressed again once saved: already there; put in the trash since, it is added", async function () {
            const n = made.length;
            const a = await wv._wvAmAdd(win, { isbn: "9783161484100" }, "");
            assert.equal(a.state, "saved", a.error);
            const b = await wv._wvAmAdd(win, { isbn: "978-3-16-148410-0" }, "");
            assert.equal(b.state, "duplicate");
            assert.equal(b.item.id, a.item.id);
            assert.equal(madeBy(n).length, 1);
            a.item.deleted = true;
            await a.item.saveTx();
            const c = await wv._wvAmAdd(win, { isbn: "9783161484100" }, "");
            assert.equal(c.state, "saved", "added again");
            wv._wvAmDone(c);
        });
    });

    describe("a paper in the library without its DOI (addcmp147's fault 5: it got a second copy)", function () {
        const T = "Current perspectives on the darker glaze often seen on slowly fired tiles", D = "10.5555/wv-am-like";
        const text = (title) => "8. Dunning P, Monaghan F, Molony A. " + title + ". Invented Sci. 2011; 142(1): 1-22. https://doi.org/" + D;
        const old = [];
        const items = async () => { const q = /** @type {any} */ (new Zotero.Search()); q.libraryID = MY; q.addCondition("DOI", "is", D); return q.search(); };
        const notes = () => Array.from(panel().querySelectorAll(".wv-am-item")).map((l) => txt(l.querySelector(".wv-am-note")));
        const button = (what) => panel() && panel().querySelector('.wv-am-item [data-wv-am="' + what + '"]');
        /** An item as an older import left it: no DOI. */
        async function older(libraryID, title, journal = "Invented Science") {
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = libraryID;
            it.setField("title", title);
            it.setField("date", "2011");
            for (const [f, v] of Object.entries({ publicationTitle: journal, volume: "142", issue: "1", pages: "1-22" })) it.setField(f, v);
            it.setCreators([["Dunning", "P."], ["Monaghan", "F."], ["Molony", "A."]].map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
            await it.saveTx({ skipSelect: true });
            old.push(it);
            const ix = await wv._wvRefsIndexEnsure();
            assert.ok(await wvT.waitFor(() => ix.items.has(it.id), 10000, 50), "in the index");
            return it;
        }
        beforeEach(function () { answer = "save"; calls.length = 0; });
        afterEach(async function () {
            const p = panel(); if (p) p.hidePopup();
            for (const it of old.splice(0)) await it.eraseTx();
            for (const id of await items()) await /** @type {any} */ (Zotero.Items.get(id)).eraseTx();
        });

        it("among several: the others are added, it is listed last and asked about; Show It selects it; Add Anyway adds the paper and leaves the older item as it was", async function () {
            const it = await older(MY, T), was = JSON.stringify(it.toJSON());
            const job = await wv._wvAmAddMany(win, [{ ids: wv._wvAmRefIds(null, { text: text(T) }), hint: "old" }, { ids: { doi: "10.5555/wv-am-like-other" }, hint: "other" }]);
            assert.deepEqual(job.parts.map((x) => x.state), ["asked", "saved"], job.parts.map((x) => x.error).join(" | "));
            assert.deepEqual(calls.map((c) => c.id.DOI), ["10.5555/wv-am-like-other"], "it was not looked up");
            assert.lengthOf(await items(), 0, "nothing added");
            assert.equal(notes()[1], "Already in this library without a DOI, “" + T + "”: nothing was added", "last");
            assert.equal(txt(panel().querySelector(".wv-am-report")), "1 added · 1 to decide");
            button("show").doCommand();
            assert.ok(await wvT.waitFor(() => win.ZoteroPane.getSelectedItems().map((x) => x.id).join() === String(it.id), 5000, 20), "shown");
            button("anyway").doCommand();
            assert.ok(await wvT.waitFor(() => job.parts[0].state === "saved", 10000, 20), job.parts[0].state + " " + job.parts[0].error);
            assert.lengthOf(await items(), 1);
            assert.notOk(button("anyway"), "asked once");
            assert.equal(JSON.stringify(it.toJSON()), was, "the older item: nothing written, nothing merged");
        });

        it("Add Anyway, then the printed DOI gives nothing and Crossref's paper may be another: the second question names that one, and Add Anyway adds it", async function () {
            const second = "10.5555/wv-am-like-second", orig = wv._wvRefsCrossrefDoi, own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsCrossrefDoi");
            await older(MY, T);
            answer = (id) => String(id.DOI).toLowerCase() !== D.toLowerCase();
            wv._wvRefsCrossrefDoi = async () => ({ doi: second, error: false, said: "B. Second 2012, Another glaze", doubt: true });
            try {
                const job = await wv._wvAmAdd(win, wv._wvAmRefIds(null, { text: text(T) }), "old");
                assert.equal(notes()[0], "Already in this library without a DOI, “" + T + "”: nothing was added");
                button("anyway").doCommand();
                assert.ok(await wvT.waitFor(() => job.state === "asked" && job.maybe, 10000, 20), job.state + " " + job.error);
                assert.equal(notes()[0], "Perhaps another paper: “B. Second 2012, Another glaze”. Nothing was added");
                button("anyway").doCommand();
                assert.ok(await wvT.waitFor(() => job.state === "saved", 10000, 20), job.state + " " + job.error);
                assert.equal(job.item.getField("DOI"), second);
            }
            finally { if (own) wv._wvRefsCrossrefDoi = orig; else delete wv._wvRefsCrossrefDoi; }
        });

        it("a doubtful answer says “may be”", async function () {
            await older(MY, T.replace("darker glaze", "darker glase").replace("slowly fired", "slowly fiered"));
            const job = await wv._wvAmAdd(win, wv._wvAmRefIds(null, { text: text(T) }), "old");
            assert.equal(job.state, "asked", JSON.stringify(job.like));
            assert.match(notes()[0], /^This may be “Current perspectives on the darker glase .*”, in this library without a DOI: nothing was added$/);
            assert.ok(button("show") && button("anyway"));
        });

        it("the same title and first author in another journal: “may be”", async function () {
            await older(MY, T, "Annals of Other Tiles");
            const job = await wv._wvAmAdd(win, wv._wvAmRefIds(null, { text: text(T) }), "old");
            assert.equal(job.state, "asked", JSON.stringify(job.like));
            assert.equal(notes()[0], "This may be “" + T + "”, in this library without a DOI: nothing was added");
            assert.lengthOf(await items(), 0, "nothing added");
        });

        // join357 (the master, 2026-12-27 16:12): the three questions of an Add meet in one line's words (add-arxiv.ts wvAmAskedLine).
        describe("one paper of each question among several", function () {
            const OTHER = "10.5555/wv-am-like-perhaps", AX = "2399.00042", AXT = "WV-TEST added sheets that break under learned pressure";
            const BUSY = "Marlowe K. 2009. Films that Crossref was too busy for. Invented Fluids 4:1–9";
            const MAYBE = "Pellwick J, Rivera N. 2012. Rims that hold on heated walls. Invented Fluids 7:11–19", ALONE = "Quennell, N., Okafor, A. (2016). " + AXT + ". In International Conference on Sheets, pages 26–35.";
            const line = (words) => Array.from(panel().querySelectorAll(".wv-am-item")).find((l) => txt(l.querySelector(".wv-am-note")).includes(words));
            const buttons = (words) => Array.from(line(words).querySelectorAll("[data-wv-am]")).filter((b) => b.localName === "button").map((b) => b.getAttribute("data-wv-am"));
            const press = (words, what) => line(words).querySelector('[data-wv-am="' + what + '"]').doCommand();
            const states = (job) => job.parts.map((x) => x.state);
            const add = (/** @type {any[]} */ ...more) => wv._wvAmAddMany(win, [{ ids: wv._wvAmRefIds(null, { text: text(T) }), hint: "old" }, { ids: { doi: "", arxiv: "", ref: MAYBE }, hint: "perhaps" }, { ids: { doi: "", arxiv: "", ref: ALONE }, hint: "alone" }, ...more]);
            /** The buttons of the whole Add, not a paper's. */
            const whole = () => Array.from(panel().querySelectorAll('[data-wv-am="cancel"], [data-wv-am="again"]')).map((b) => [b.getAttribute("data-wv-am"), !!b.closest(".wv-am-item")]);
            const own = {};
            before(function () {
                for (const k of ["_wvRefsCrossrefDoi", "_wvOaGet"]) if (Object.prototype.hasOwnProperty.call(wv, k)) own[k] = wv[k];
                wv._wvRefsCrossrefDoi = async (ref) => (ref === MAYBE ? { doi: OTHER, error: false, said: "J. Pellwick 2012, Rims that hold on cold walls", doubt: true } : ref === BUSY ? { doi: "", error: true, failed: { ok: false, why: "refused", until: 0, e: null } } : { doi: "", error: false });
                wv._wvOaGet = async () => ({ results: [{ doi: "https://doi.org/10.48550/arxiv." + AX, display_name: AXT, publication_year: 2016, authorships: [{ raw_author_name: "Nadia Quennell" }, { raw_author_name: "Ada Okafor" }] }] });
            });
            after(function () { for (const k of ["_wvRefsCrossrefDoi", "_wvOaGet"]) if (k in own) wv[k] = own[k]; else delete wv[k]; });

            it("three lines, each with its own words and buttons; each press acts on its own paper alone", async function () {
                const it = await older(MY, T), launch = Zotero.launchURL, opened = [];
                const job = await add();
                assert.deepEqual(states(job), ["asked", "asked", "asked"], job.parts.map((x) => x.error).join(" | "));
                assert.lengthOf(calls, 0, "nothing looked up");
                assert.equal(txt(panel().querySelector(".wv-am-report")), "3 to decide");
                assert.deepEqual(whole(), [], "nothing runs: no Cancel");
                assert.deepEqual([buttons("Already in this library"), buttons("Perhaps another paper"), buttons("arXiv version")], [["show", "anyway"], ["show", "anyway"], ["arxiv"]]);
                try {
                    /** @type {any} */ (Zotero).launchURL = (u) => { opened.push(decodeURIComponent(u)); };
                    press("Already in this library", "show");
                    assert.ok(await wvT.waitFor(() => win.ZoteroPane.getSelectedItems().map((x) => x.id).join() === String(it.id), 5000, 20), "the older item is shown");
                    assert.lengthOf(opened, 0);
                    press("Perhaps another paper", "show");
                    assert.lengthOf(opened, 1);
                    assert.include(opened[0], OTHER);
                }
                finally { /** @type {any} */ (Zotero).launchURL = launch; }
                assert.deepEqual(states(job), ["asked", "asked", "asked"], "looking decides nothing");
                const done = async (/** @type {string[]} */ want, /** @type {any} */ id) => {
                    assert.ok(await wvT.waitFor(() => job.state !== "saving" && states(job).join() === want.join(), 10000, 20), states(job).join() + " " + job.parts.map((x) => x.error).join(" | "));
                    assert.deepEqual(calls.map((c) => c.id), [id], "that paper alone");
                    calls.length = 0;
                };
                press("arXiv version", "arxiv");
                await done(["asked", "asked", "saved"], { arXiv: AX });
                assert.equal(Zotero.ItemTypes.getName(job.parts[2].item.itemTypeID), "preprint");
                press("Perhaps another paper", "anyway");
                await done(["asked", "saved", "saved"], { DOI: OTHER });
                assert.lengthOf(await items(), 0, "the first is still to decide");
                press("Already in this library", "anyway");
                await done(["saved", "saved", "saved"], { DOI: D });
                assert.lengthOf(await items(), 1);
                wv._wvAmDone(job);
                for (const p of job.parts.slice(1)) await p.item.eraseTx();
            });

            it("one that failed among them: Try Again is under the papers, not beside another one's buttons", async function () {
                await older(MY, T);
                const job = await add({ ids: { doi: "", arxiv: "", ref: BUSY }, hint: "busy" });
                assert.deepEqual(states(job), ["asked", "asked", "asked", "nomatch"]);
                assert.deepEqual(whole(), [["again", false]]);
                assert.deepEqual(buttons("Already in this library"), ["show", "anyway"]);
                wv._wvAmDone(job);
            });

            it("their picture, light and dark (only with WV_TEST_OUT)", async function () {
                if (!shotDir()) return;
                const DARK = "ui.systemUsesDarkTheme";
                await older(MY, T);
                try {
                    for (const dark of [0, 1]) {
                        Services.prefs.setIntPref(DARK, dark);
                        assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50));
                        for (const end of ["", "end-", "again-"]) {
                            const busy = end === "again-" ? [{ ids: { doi: "", arxiv: "", ref: BUSY }, hint: "busy" }] : [];
                            assert.deepEqual(states(await add(...busy)).slice(0, 3), ["asked", "asked", "asked"]);
                            await shotPanel("questions-" + end + (dark ? "dark" : "light"), end === "end-");
                        }
                    }
                }
                finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
            });
        });

        it("in another library, or with a DOI of its own: added without a question", async function () {
            const g = await makeGroup();
            await older(g.libraryID, T);
            const it = await older(MY, T + " and bricks");
            it.setField("DOI", "10.5555/wv-am-like-second");
            await it.saveTx({ skipSelect: true });
            const job = await wv._wvAmAdd(win, wv._wvAmRefIds(null, { text: text(T) }), "old");
            assert.equal(job.state, "saved", job.error);
            assert.lengthOf(await items(), 1);
        });
    });

    it("saved as Zotero saves it: the record's tags automatic, the links it names with it", async function () {
        const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-files" }, "");
        assert.equal(job.state, "saved", job.error);
        assert.deepEqual(job.item.getTags(), [{ tag: "WV-TEST automatic", type: 1 }]);
        assert.deepEqual(job.item.getAttachments().map((id) => { const a = /** @type {any} */ (Zotero.Items.get(id)); return [a.getField("title"), a.getField("url"), a.attachmentLinkMode]; }),
            [["WV-TEST page", "http://127.0.0.1:9/wv", Zotero.Attachments.LINK_MODE_LINKED_URL]]);
        wv._wvAmDone(job);
    });

    // addcmp147: the window stood still up to 0.4 s for each paper, Zotero's list selecting it and drawing its pane.
    it("several: none is selected before the last is there, and what the user chose meanwhile stays chosen until then", async function () {
        const ZP = win.ZoteroPane, sel = () => ZP.getSelectedItems(true);
        const chosen = await have(MY, "10.5555/wv-am-sel-other", "WV-TEST added sel other");
        assert.isOk(await wvT.waitFor(() => (ZP.itemsView.getRowIndexByID(chosen.id) !== false ? true : null), 8000, 50), "listed");
        await ZP.itemsView.selectItem(chosen.id);
        let open; const gate = new Promise((r) => { open = r; }), n = made.length;
        answer = async (id) => { if (/sel-3$/.test(id.DOI)) await gate; return true; };
        try {
            const run = wv._wvAmAddMany(win, [1, 2, 3].map((i) => ({ ids: { doi: "10.5555/wv-am-sel-" + i }, hint: "" })));
            assert.ok(await wvT.waitFor(() => made.length === n + 2 && made.slice(n).every((x) => ZP.itemsView.getRowIndexByID(x.id) !== false), 15000, 20), "two are in the list");
            await wvT.sleep(300);   // fixed-wait: a selection made late would show
            assert.deepEqual(sel(), [chosen.id], "the user's own choice");
            open();
            const job = await run;
            assert.sameMembers(sel(), job.parts.map((p) => p.item.id), "at the end, the papers added");
            wv._wvAmDone(job);
        }
        finally { open(); answer = "save"; }
    });

    it("a failed lookup names the identifier and saves nothing", async function () {
        for (const a of ["none", "throw"]) {
            answer = a;
            const n = made.length;
            const job = await wv._wvAmAdd(win, { arxiv: "2101.09999" }, "");
            assert.equal(job.state, "failed", a);
            assert.equal(made.length, n, a + ": no item");
            const note = txt(panel().querySelector(".wv-am-item[data-state='failed'] .wv-am-note"));
            assert.include(note, "2101.09999", a + ": the identifier named: " + note);
            wv._wvAmDone(job);
        }
        answer = "save";
    });

    it("the target button's icon is set through wvMenuImage (the bundle's one `image` site)", async function () {
        answer = "save";
        const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-icon" }, "");
        assert.equal(job.state, "saved", job.error);
        const tb = panel().querySelector("[data-wv-am='target']");
        assert.equal(tb.getAttribute("image"), /** @type {any} */ (Zotero.Libraries.get(MY)).treeViewImage, "the library's tree icon");
        wv._wvAmDone(job);
    });

    it("a lookup that ends while the popup is open keeps its target button, menu and typed tags (drawn in place)", async function () {
        let open;
        slowGate = new Promise((res) => { open = res; });
        answer = "slow";
        const pending = wv._wvAmAdd(win, { doi: "10.5555/wv-am-slow" }, "WV-TEST slow");
        assert.ok(await wvT.waitFor(() => panel() && panel().getAttribute("data-wv-am-state") === "saving", 3000, 20), "saving");
        const btn = panel().querySelector("[data-wv-am='target']");
        const menu = btn.querySelector("menupopup");
        const input = panel().querySelector("[data-wv-am='tags']");
        input.value = "half typed";
        open();
        const job = await pending;
        answer = "save";
        assert.equal(job.state, "saved", job.error);
        assert.strictEqual(panel().querySelector("[data-wv-am='target']"), btn, "the same target button");
        assert.strictEqual(btn.querySelector("menupopup"), menu, "the same menu");
        assert.strictEqual(panel().querySelector("[data-wv-am='tags']"), input, "the same Tags field");
        assert.equal(input.value, "half typed", "the words typed are still there");
        await wv._wvAmTagsCommit(job);
        assert.ok(job.item.getTags().some((t) => t.tag === "half typed"), "and they go on the item");
        wv._wvAmDone(job);
    });

    it("a change of target to another library that already holds the DOI: no copy, Already in, the first save kept", async function () {
        const g = await makeGroup();
        const there = await have(g.libraryID, "10.5555/wv-am-ingroup", "WV-TEST already in the group");
        answer = "save";
        const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-ingroup" }, "");
        assert.equal(job.state, "saved", job.error);
        const first = job.item;
        assert.equal(first.libraryID, MY, "saved in My Library first (the group did not count)");
        panel().querySelector("[data-wv-am='tags']").value = "kept tag";
        await wv._wvAmTagsCommit(job);
        await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
        assert.equal(job.state, "duplicate", "the group holds the paper");
        assert.equal(job.item.id, there.id, "the group's own item");
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = g.libraryID;
        s.addCondition("DOI", "contains", "10.5555/wv-am-ingroup");
        assert.deepEqual(await s.search(), [there.id], "no copy in the group");
        const kept = Zotero.Items.get(first.id);
        assert.ok(kept && !kept.deleted && kept.libraryID === MY, "the first save stays in My Library");
        assert.ok(kept.getTags().some((t) => t.tag === "kept tag"), "with its tags");
        assert.equal(panel().getAttribute("data-wv-am-state"), "duplicate");
        assert.notOk(panel().querySelector("[data-wv-am='target']"), "no target to change any more");
        assert.include(txt(panel().querySelector(".wv-am-note")), "My Library", "the note says where the first save stays");
        wv._wvAmDone(job);
    });

    // refrev141d (j4-filters 1): "Saved to" the place chosen, with the paper still in the old one.
    it("a change of place that fails: the popup names where the paper is, and says it was not moved", async function () {
        const g = await makeGroup();
        answer = "save";
        const label = () => panel().querySelector("[data-wv-am='target']").getAttribute("label");
        const said = () => Array.from(panel().querySelectorAll("[data-wv-am-unmoved]"), txt);
        const mine = /** @type {any} */ (Zotero.Libraries.get(MY)).name;
        const fails = (it, k) => { it[k] = async () => { throw new Error("WV-TEST the write fails"); }; };
        // Another library, then a collection of the same one.
        for (const [k, t, name] of [["moveToLibrary", { libraryID: g.libraryID, collectionID: null }, "WV-TEST add group"], ["saveTx", { libraryID: MY, collectionID: coll.id }, coll.name]]) {
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-fail-" + k.toLowerCase() }, "");
            assert.equal(job.state, "saved", job.error);
            fails(job.item, k);
            await wv._wvAmChoose(job, t);
            assert.equal(label(), mine, k + ": where it is");
            assert.deepEqual(said(), ["Could not be moved to \u201c" + name + "\u201d: it is still in \u201c" + mine + "\u201d."], k);
            // Chosen again, and it works: nothing said any more.
            delete job.item[k];
            await wv._wvAmChoose(job, t);
            assert.equal(label(), name, k + ": moved");
            assert.deepEqual(said(), [], k);
            assert.isTrue(wv._wvAmInTarget(job.item, t), k);
            wv._wvAmDone(job);
        }
        // Several papers, one of which does not move: its line says so.
        const many = await wv._wvAmAddMany(win, ["a", "b"].map((x) => ({ ids: { doi: "10.5555/wv-am-fail-many-" + x }, hint: "" })));
        fails(many.parts[0].item, "moveToLibrary");
        await wv._wvAmChoose(many, { libraryID: g.libraryID, collectionID: null });
        assert.equal(label(), "WV-TEST add group", "where the other one went");
        assert.lengthOf(said(), 1, "one line");
        assert.deepEqual(many.parts.map((p) => p.item.libraryID), [MY, g.libraryID]);
        wv._wvAmDone(many);
    });

    // safe141 (2026-12-23): Zotero.Items.get throws for a group's items until the group is opened; the check took that
    // for "not there", and the shared group got a second copy.
    it("the same for a group not opened yet, whose items are not loaded: loaded first", async function () {
        const g = await makeGroup();
        const there = await have(g.libraryID, "10.5555/wv-am-unloaded", "WV-TEST in a group not opened");
        answer = "save";
        const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-unloaded" }, "");
        assert.equal(job.state, "saved", job.error);
        const first = job.item;
        const I = /** @type {any} */ (Zotero.Items), lib = /** @type {any} */ (Zotero.Libraries.get(g.libraryID));
        const origGet = I.get, ownGet = Object.prototype.hasOwnProperty.call(I, "get");
        const origWait = lib.waitForDataLoad, ownWait = Object.prototype.hasOwnProperty.call(lib, "waitForDataLoad");
        let loaded = false;
        I.get = function (ids) {
            const list = Array.isArray(ids) ? ids : [ids];
            if (!loaded && list.some((id) => id === there.id)) throw new (/** @type {any} */ (Zotero).Exception.UnloadedDataException)("Item " + there.id + " not yet loaded");
            return origGet.apply(this, arguments);
        };
        lib.waitForDataLoad = async function () { loaded = true; };
        try { await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null }); }
        finally {
            if (ownGet) I.get = origGet; else delete I.get;
            if (ownWait) lib.waitForDataLoad = origWait; else delete lib.waitForDataLoad;
        }
        assert.equal(job.state, "duplicate", "the group holds the paper");
        assert.equal(job.item.id, there.id);
        assert.equal(/** @type {any} */ (Zotero.Items.get(first.id)).libraryID, MY, "the first save where it was");
        wv._wvAmDone(job);
    });

    it("a PMID in Zotero's own field, where its PubMed translator writes it: already in the library, nothing added; a longer number is another paper's", async function () {
        const mine = {};
        for (const [name, PMID] of [["field", "99999903"], ["field longer", "999999034"]]) {
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.libraryID = MY;
            it.setField("title", "WV-TEST added pmid " + name);
            it.setField("PMID", PMID);
            await it.saveTx({ skipSelect: true });
            made.push(it);
            mine[name] = it.id;
        }
        const n = made.length, job = await wv._wvAmAdd(win, { pmid: "99999903" }, "");
        assert.equal(job.state, "duplicate", job.error);
        assert.equal(job.item.id, mine.field);
        assert.lengthOf(made, n, "nothing added");
        wv._wvAmDone(job);
    });

    it("an ISBN or a PMID already in the library adds nothing; a chapter of the book is not the book", async function () {
        const mk = async (type, fields) => {
            const it = /** @type {any} */ (new Zotero.Item(type));
            it.libraryID = MY;
            for (const [k, v] of Object.entries(fields)) it.setField(k, v);
            await it.saveTx();
            made.push(it);
            return it;
        };
        await mk("bookSection", { title: "WV-TEST added chapter", ISBN: "978-1-86197-271-2" });
        const paper = await mk("journalArticle", { title: "WV-TEST added pmid", extra: "Some note\nPMID: 99999901" });
        const longer = await mk("journalArticle", { title: "WV-TEST added pmid longer", extra: "PMID: 999999012" });
        answer = "save";
        calls.length = 0;
        const j1 = await wv._wvAmAdd(win, { pmid: "99999901" }, "");
        assert.equal(j1.state, "duplicate", "the PMID");
        assert.equal(j1.item.id, paper.id);
        assert.notEqual(j1.item.id, longer.id);
        wv._wvAmDone(j1);
        assert.equal(calls.length, 0, "no lookup");
        const j2 = await wv._wvAmAdd(win, { isbn: "9781861972712" }, "");
        assert.equal(j2.state, "saved", "only a chapter of it there: added");
        wv._wvAmDone(j2);
        const book = await mk("book", { title: "WV-TEST added book", ISBN: "0-19-852663-6" });
        calls.length = 0;
        const j3 = await wv._wvAmAdd(win, { isbn: "9780198526636" }, "");
        assert.equal(j3.state, "duplicate", "the book, its ISBN written the old way");
        assert.equal(j3.item.id, book.id);
        assert.equal(calls.length, 0, "no lookup");
        wv._wvAmDone(j3);
    });

    it("from a collection to its library while the paper is being saved: it is not left in the collection", async function () {
        let open;
        slowGate = new Promise((r) => { open = r; });
        answer = "slow";
        await win.ZoteroPane.collectionsView.selectCollection(coll.id);
        const origOpen = wv._wvAmOpen, ownOpen = Object.prototype.hasOwnProperty.call(wv, "_wvAmOpen");
        /** @type {any} */
        let job = null;
        wv._wvAmOpen = function (j) { job = j; return origOpen.apply(this, arguments); };
        try {
            const p = wv._wvAmAdd(win, { doi: "10.5555/wv-am-tolib" }, "");
            assert.ok(await wvT.waitFor(() => (calls.some((c) => c.id.DOI === "10.5555/wv-am-tolib") ? true : null), 3000, 20), "the lookup is on its way");
            assert.ok(job && job.target.collectionID === coll.id, "fixture: into the collection");
            void wv._wvAmChoose(job, { libraryID: MY, collectionID: null });
            open();
            await p;
            await job.chain;
            assert.deepEqual(job.item.getCollections(), [], "in the library only");
            wv._wvAmDone(job);
        }
        finally {
            if (ownOpen) wv._wvAmOpen = origOpen; else delete wv._wvAmOpen;
            answer = "save";
            await win.ZoteroPane.collectionsView.selectLibrary(MY);
        }
    });

    it("Add N while Crossref does not answer: counted as failed, not as unknown to Crossref", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsCrossrefDoi") ? wv._wvRefsCrossrefDoi : null;
        const texts = ["[4] Z. Nobody, A book without any identifier, 1999", "[5] Y. Nobody, Another book without any identifier, 1998"];
        wv._wvRefsCrossrefDoi = async (text) => ({ doi: "", error: text === texts[0] });
        try {
            const job = await wv._wvAmAddMany(win, texts.map((ref) => ({ ids: { ref }, hint: ref })));
            const c = wv._wvAmBatchCounts(job);
            assert.deepEqual([c.failed, c.nomatch], [1, 1]);
            wv._wvAmDone(job);
        }
        finally { if (own) wv._wvRefsCrossrefDoi = own; else delete wv._wvRefsCrossrefDoi; }
    });

    it("an arXiv id whose arXiv DOI (10.48550/arXiv.<id>) is already in the library adds nothing", async function () {
        await have(MY, "10.48550/arXiv.2101.05555", "WV-TEST added arXiv twin");
        calls.length = 0;
        answer = "save";
        const job = await wv._wvAmAdd(win, { arxiv: "arXiv:2101.05555v2" }, "");
        assert.equal(job.state, "duplicate");
        assert.equal(calls.length, 0, "no lookup");
        wv._wvAmDone(job);
    });

    it("a collection in the trash is no target, remembered or not", async function () {
        const c2 = /** @type {any} */ (new Zotero.Collection());
        c2.libraryID = MY;
        c2.name = "WV-TEST trashed target";
        await c2.saveTx();
        try {
            assert.ok(wv._wvAmResolve({ libraryID: MY, collectionID: c2.id }), "alive: a target");
            c2.deleted = true;
            await c2.saveTx();
            assert.isNull(wv._wvAmResolve({ libraryID: MY, collectionID: c2.id }), "in the trash: none");
        }
        finally { await c2.eraseTx(); }
    });

    // addpanel141 (MJT 2026-12-23 21:22, "Add the same dropdown and expand buttons as in the browser extension").
    describe("the button that unfolds the tree of the places", function () {
        const more = () => panel().querySelector("[data-wv-am='more']");
        const field = () => panel().querySelector("[data-wv-am='filter']");
        const rows = () => Array.from(win.document.querySelectorAll("#wv-am-tree .row"));
        const names = () => rows().map(txt);
        const rowOf = (name) => rows().find((r) => txt(r) === name);
        const selected = () => rows().filter((r) => r.classList.contains("selected")).map(txt);
        const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        const press = (el) => { for (const t of ["mousedown", "mouseup", "click"]) el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
        const type = (words) => { field().value = words; field().dispatchEvent(new win.Event("input", { bubbles: true })); };
        const label = () => panel().querySelector("[data-wv-am='target']").getAttribute("label");
        const MYNAME = () => /** @type {any} */ (Zotero.Libraries.get(MY)).name;
        let sub, n = 0, job, chosen;
        /** An Add's popup, saved to My Library, its tree unfolded; every choice made in it noted in `chosen`. */
        async function unfolded() {
            // As it is for the user who clicked Add in it. First in its part, the runner's own window was still the active
            // one: the press raised ours, which closed the popup on Windows with Zotero 10 before the row had it (2026-12-26).
            await wvT.front(win);
            answer = "save";
            job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-tree" + (++n) }, "");
            assert.equal(job.state, "saved", job.error);
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: null });
            chosen = [];
            const real = Object.getPrototypeOf(wv)._wvAmChoose;
            wv._wvAmChoose = function (j, t) { chosen.push(t.libraryID + "/" + t.collectionID); return real.call(this, j, t); };
            more().doCommand();
            assert.ok(await wvT.waitFor(() => (rows().length ? true : null), 5000, 20), "the tree draws");
        }
        before(async function () {
            sub = /** @type {any} */ (new Zotero.Collection());
            sub.libraryID = MY;
            sub.name = "WV-TEST add target within";
            sub.parentID = coll.id;
            await sub.saveTx();
        });
        afterEach(function () {
            delete wv._wvAmChoose;
            try { const p = panel(); if (p) p.hidePopup(); } catch (e) {}
        });
        after(async function () { if (sub) await sub.eraseTx(); });

        it("folded at first; it unfolds the tree, the target selected, and folds it again; Tags and Done stay", async function () {
            answer = "save";
            const j = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-tree-first" }, "");
            assert.equal(more().getAttribute("aria-expanded"), "false");
            assert.equal(more().getAttribute("aria-label"), "View details");
            assert.isNull(field(), "folded");
            wv._wvAmDone(j);
            await unfolded();
            assert.equal(more().getAttribute("aria-expanded"), "true");
            assert.equal(more().getAttribute("aria-label"), "Hide details");
            assert.deepEqual(selected(), [MYNAME()]);
            assert.ok(rowOf(coll.name), "its library is unfolded");
            assert.notOk(rowOf(sub.name), "a collection is not");
            for (const what of ["tags", "done"]) assert.isAbove(panel().querySelector("[data-wv-am='" + what + "']").getBoundingClientRect().height, 0, what);
            more().doCommand();
            assert.isNull(field(), "folded again");
            assert.equal(win.document.querySelectorAll("#wv-am-tree, style.wv-am-tree-style").length, 0, "nothing of it left");
            assert.equal(more().getAttribute("aria-expanded"), "false");
        });

        it("a click on a row changes the target of the paper saved, by the menu's own path, once", async function () {
            await unfolded();
            const state = () => `target ${job.target.libraryID}/${job.target.collectionID}, selected ${JSON.stringify(selected())}, ${rows().length} rows, ${win.document.querySelectorAll("#wv-am-tree").length} tree, popup ${panel() ? panel().state : "gone"}, the job's own ${job.panel === panel()}`;
            const before = state();
            press(rowOf(coll.name));
            await wvT.waitFor(() => (chosen.length ? true : null), 5000, 20);
            // Nothing chosen on GitHub's Windows (2026-12-25, 26): the window was not in front, see unfolded(). The state it leaves is said.
            assert.deepEqual(chosen, [MY + "/" + coll.id], `before the click: ${before}; now: ${state()}`);
            assert.ok(await wvT.waitFor(() => (job.item.inCollection(coll.id) ? true : null), 5000, 30), "the paper is there");
            assert.deepEqual(chosen, [MY + "/" + coll.id], "once");
            assert.equal(label(), coll.name, "the drop-down follows");
            assert.deepEqual(selected(), [coll.name]);
            // And the tree follows the menu, unfolded down to a collection in a collection.
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: sub.id });
            assert.ok(await wvT.waitFor(() => (selected()[0] === sub.name ? true : null), 5000, 30), "the tree follows: " + selected());
        });

        it("rows passed with the keys are not chosen; the one rested on is, or at once when the popup ends", async function () {
            await unfolded();
            const tree = win.document.getElementById("wv-am-tree");
            // A press on a twisty first: Zotero's widget stops that event, and the keys after it must rest all the same.
            const twisty = rowOf(coll.name).querySelector(".twisty");
            for (const t of ["mousedown", "mouseup"]) twisty.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
            assert.ok(await wvT.waitFor(() => (rowOf(sub.name) ? true : null), 3000, 20), "unfolded");
            assert.deepEqual(chosen, [], "a twisty chooses nothing");
            chosen.length = 0;
            await wvT.sleep(20);
            // Zotero's widget takes one arrow key a frame: each step awaited.
            for (const name of [coll.name, sub.name]) {
                key(tree, "ArrowDown");
                assert.ok(await wvT.waitFor(() => (selected()[0] === name ? true : null), 3000, 5), "on " + name + ": " + selected());
            }
            assert.notInclude(chosen, MY + "/" + coll.id, "not at each step");
            const on = sub.name;
            assert.ok(await wvT.waitFor(() => (chosen.length ? true : null), 5000, 30), "after a rest");
            assert.equal(chosen.length, 1);
            assert.ok(await wvT.waitFor(() => (label() === on ? true : null), 5000, 30), "the row on show: " + label());
            key(tree, "ArrowUp");
            assert.ok(await wvT.waitFor(() => (selected()[0] === coll.name ? true : null), 3000, 5), "up again");
            wv._wvAmDone(job);
            assert.deepEqual(chosen, [MY + "/" + sub.id, MY + "/" + coll.id], "Done takes the row reached");
        });

        // facts141: it made the library the target, and took the paper out of its collection.
        it("- folds the library and leaves the target, on it or on the way to another row; + unfolds it, the target selected again", async function () {
            await unfolded();
            const tree = win.document.getElementById("wv-am-tree");
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: coll.id });
            assert.ok(await wvT.waitFor(() => (selected()[0] === coll.name ? true : null), 5000, 20), "fixture: the target");
            for (const [why, before] of Object.entries({ "on the target": async () => {}, "on the way to another row": async () => {
                key(tree, "ArrowDown");
                assert.ok(await wvT.waitFor(() => (selected()[0] === sub.name ? true : null), 3000, 5), "a row further: " + selected());
            } })) {
                chosen.length = 0;
                await before();
                key(tree, "-");
                assert.ok(await wvT.waitFor(() => (rowOf(coll.name) ? null : true), 3000, 10), "folded, " + why);
                await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
                assert.deepEqual(chosen, [], why);
                assert.equal(label(), coll.name, why);
                assert.isTrue(job.item.inCollection(coll.id), "still there, " + why);
                key(tree, "+");
                assert.ok(await wvT.waitFor(() => (selected()[0] === coll.name ? true : null), 3000, 10), "unfolded, " + why + ": " + selected());
                assert.deepEqual(chosen, [], "+, " + why);
            }
        });

        // facts141: folded again, the list of a batch had no height limit and could run out of the screen.
        it("a long batch: its list scrolls at the same height before the tree, and after it is folded again", async function () {
            answer = "save";
            job = await wv._wvAmAddMany(win, Array.from({ length: 14 }, (_, i) => ({ ids: { doi: "10.5555/wv-am-long-" + i }, hint: "" })), "");
            const list = () => panel().querySelector(".wv-am-items");
            const is = (why) => {
                assert.equal(list().style.maxHeight, "240px", why);
                assert.isAtMost(list().getBoundingClientRect().height, 241, why);
                assert.isAbove(list().scrollHeight, list().clientHeight, "it scrolls, " + why);
            };
            is("before");
            more().doCommand();
            assert.ok(await wvT.waitFor(() => (rows().length ? true : null), 5000, 20), "the tree draws");
            more().doCommand();
            assert.isNull(field(), "folded");
            is("after");
        });

        // facts141: the popup drew itself again inside its own drawing.
        it("a row reached with the keys when the paper turns out to be there already: its place is said once, nothing is chosen", async function () {
            await unfolded();
            const tree = win.document.getElementById("wv-am-tree");
            key(tree, "ArrowDown");
            assert.ok(await wvT.waitFor(() => (selected()[0] && selected()[0] !== MYNAME() ? true : null), 3000, 5), "a row further");
            job.state = "duplicate";
            wv._wvAmRender(job);
            assert.lengthOf(panel().querySelectorAll(".wv-am-place"), 1);
            assert.isNull(field(), "the tree goes");
            await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
            assert.deepEqual(chosen, []);
            assert.lengthOf(panel().querySelectorAll(".wv-am-place"), 1);
        });

        it("the filter keeps the collections it names and the way to them, dimmed; Escape empties it, folds, and leaves the popup", async function () {
            await unfolded();
            type("TARGET WITHIN");
            assert.ok(await wvT.waitFor(() => (rowOf(sub.name) ? true : null), 3000, 20), "found inside a folded collection");
            assert.deepEqual(names(), [MYNAME(), coll.name, sub.name]);
            assert.deepEqual(rows().map((r) => r.classList.contains("context-row")), [true, true, false]);
            assert.deepEqual(chosen, [], "a filter chooses nothing");
            key(field(), "Enter");
            assert.deepEqual(chosen, [], "the target is on show: Enter is Done");
            assert.isNull(panel(), "closed");

            await unfolded();
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: coll.id });
            const g = await makeGroup();
            g.name = "WV-TEST add group alone";
            await g.saveTx();
            wv._wvAmDone(job);
            await unfolded();
            type(g.name);
            assert.ok(await wvT.waitFor(() => (names().join() === g.name ? true : null), 3000, 20), "the target is filtered out: " + names());
            key(field(), "Escape");
            assert.equal(field().value, "", "Escape empties the filter first");
            assert.ok(await wvT.waitFor(() => (rowOf(coll.name) ? true : null), 3000, 20), "all is back");
            key(field(), "Escape");
            assert.isNull(field(), "then folds");
            assert.ok(panel(), "the popup stays");
        });

        // addrest141 (2026-12-24): half a second on a group's row, on the way to another place, moved the paper there: a new
        // item, the first erased, and its PDF with it when the group keeps no files.
        describe("a row of another library", function () {
            let g, gc;
            const at = () => { const r = rows().find((x) => x.classList.contains("selected")); return r ? r.getAttribute("data-wv-am-place") : ""; };
            const tree = () => win.document.getElementById("wv-am-tree");
            const far = () => "L" + g.libraryID;
            /** With the arrow down to the row `id`, a step a frame, as a held key. */
            async function goTo(id) {
                for (let i = 0; i < 90 && at() !== id; i++) {
                    const was = at();
                    key(tree(), "ArrowDown");
                    assert.ok(await wvT.waitFor(() => (at() !== was ? true : null), 3000, 5), "a row further than " + was);
                }
                assert.equal(at(), id);
            }
            /** The popup of a paper with a PDF, its tree unfolded. */
            async function withPdf() {
                await unfolded();
                const pdf = await wvT.createTestPDFItem("wv-am-far", { parentItemID: job.item.id, title: "WV-TEST far PDF" });
                return { id: job.item.id, pdf: pdf.id };
            }
            const get = (id) => /** @type {any} */ (Zotero.Items.get(id) || null);
            function untouched(was, why) {
                assert.deepEqual(chosen, [], "nothing chosen: " + why);
                assert.equal(job.item.id, was.id, "the same item: " + why);
                assert.isOk(get(was.id), why);
                assert.isFalse(!!get(was.id).deleted, why);
                assert.equal(get(was.id).libraryID, MY, why);
                assert.isOk(get(was.pdf), "its file: " + why);
                assert.equal(get(was.pdf).parentItemID, was.id, "its file under it: " + why);
            }
            const saidHere = (why) => {
                assert.equal(txt(panel().querySelector(".wv-am-headtext")), "Saved to", why);
                assert.equal(label(), MYNAME(), "it says where the paper is: " + why);
            };
            before(async function () {
                g = await makeGroup();
                g.name = "QX WV-TEST far group";
                g.filesEditable = false;
                await g.saveTx();
                gc = /** @type {any} */ (new Zotero.Collection());
                gc.libraryID = g.libraryID;
                gc.name = "WV-TEST far place";
                await gc.saveTx();
            });

            it("rested on, then Escape, the button that folds, the popup closed, a click elsewhere: the paper and its PDF stay as they are", async function () {
                const ends = {
                    Escape: () => key(tree(), "Escape"),
                    "folded with its button": () => more().doCommand(),
                    "the popup closed": () => panel().hidePopup(),
                    // A click out of a popup closes it (Gecko's own doing, not to be made here); one in it goes to the line pressed.
                    "a click elsewhere": () => { press(panel().querySelector(".wv-am-item")); panel().querySelector(".wv-am-tags").focus(); press(win.document.getElementById("zotero-items-tree") || win.document.documentElement); },
                };
                for (const [why, end] of Object.entries(ends)) {
                    const was = await withPdf();
                    await goTo(far());
                    await wvT.sleep(2000);   // fixed-wait: four times the rest that chooses a row
                    untouched(was, "rested on, " + why);
                    saidHere(why);
                    assert.equal(at(), far(), "the row is on show");
                    end();
                    await wvT.sleep(700);   // fixed-wait: past that rest again
                    untouched(was, why);
                    if (!panel()) continue;
                    saidHere(why);
                    if (field()) { more().doCommand(); untouched(was, "folded after " + why); }
                    more().doCommand();
                    assert.ok(await wvT.waitFor(() => (at() ? true : null), 5000, 20), "the tree draws again");
                    assert.equal(at(), "L" + MY, "back at the paper's real place: " + why);
                    panel().hidePopup();
                    untouched(was, "closed after " + why);
                }
            });

            const farRow = () => rows().find((x) => x.getAttribute("data-wv-am-place") === far());
            const done = () => panel().querySelector("[data-wv-am='done']").doCommand();
            it("Enter in the tree, and a click on the row already on show, take the paper there", async function () {
                const ends = {
                    Enter: () => key(tree(), "Enter"),
                    "a click": () => press(farRow()),
                };
                for (const [why, end] of Object.entries(ends)) {
                    await unfolded();
                    const was = job.item.id;
                    await goTo(far());
                    await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
                    assert.deepEqual(chosen, [], why);
                    end();
                    assert.deepEqual(chosen, [g.libraryID + "/null"], why);
                    assert.ok(await wvT.waitFor(() => (job.item.libraryID === g.libraryID ? true : null), 8000, 30), "there: " + why);
                    assert.isNotOk(get(was), "moved, not copied: " + why);
                    if (panel()) { assert.equal(label(), g.name); panel().hidePopup(); }
                }
            });

            // Everybody ends with Done, and the panel says "Saved to My Library".
            it("Done, Enter in Tags, Enter in the filter, or the menu's pick of the place it has and then Done: the paper and its PDF stay", async function () {
                const tags = (words) => { const t = panel().querySelector(".wv-am-tags"); t.focus(); t.value = words; return t; };
                const ends = {
                    Done: () => done(),
                    "a tag, then Done": () => { tags("WV-TEST far tag"); done(); },
                    "Enter in Tags": () => key(tags("WV-TEST far tag"), "Enter"),
                    "Enter in the filter": () => key(field(), "Enter"),
                };
                for (const [why, end] of Object.entries(ends)) {
                    const was = await withPdf();
                    await goTo(far());
                    await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
                    saidHere(why);
                    end();
                    assert.isNull(panel(), "closed: " + why);
                    await wvT.sleep(300);   // fixed-wait: a move, if there was one
                    await job.chain;
                    untouched(was, why);
                    if (why.includes("ag")) assert.isTrue(get(was.id).hasTag("WV-TEST far tag"), "its tag on it: " + why);
                }
                const was = await withPdf();
                await goTo(far());
                await wv._wvAmChoose(job, { libraryID: MY, collectionID: null });
                assert.equal(at(), "L" + MY, "the menu's pick of the same place: its row again");
                saidHere("the menu's pick");
                chosen.length = 0;
                done();
                await wvT.sleep(300);   // fixed-wait: a move, if there was one
                untouched(was, "the menu's pick, then Done");
            });

            it("pressed, and released out of the tree: a later release on it is no click", async function () {
                const was = await withPdf();
                await goTo(far());
                const send = (el, t) => el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
                for (const out of [panel().querySelector(".wv-am-headtext"), win.document.documentElement]) {
                    send(farRow(), "mousedown");
                    send(out, "mouseup");
                    send(out, "mousedown");
                    send(farRow(), "mouseup");
                    await wvT.sleep(50);   // fixed-wait: the press's own end
                    untouched(was, "no click");
                    assert.equal(at(), far(), "the row on show");
                }
                press(farRow());
                assert.deepEqual(chosen, [g.libraryID + "/null"], "a click is still one");
            });

            it("reached from the filter (Tab, arrow down), with End, Home or by typing its name: not chosen either", async function () {
                const ways = {
                    "arrow down in the filter": async () => { type(g.name); key(field(), "ArrowDown"); },
                    "Tab in the filter": async () => { type(g.name); key(field(), "Tab"); },
                    "typed in the tree": async () => { key(tree(), "q"); },
                    End: async () => { key(tree(), "End"); },
                };
                for (const [why, way] of Object.entries(ways)) {
                    const was = await withPdf();
                    await way();
                    assert.ok(await wvT.waitFor(() => (at() && at() !== "L" + MY ? true : null), 3000, 5), "a row on show: " + why + " " + at());
                    if (why !== "End") assert.equal(at(), far(), why);
                    await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
                    untouched(was, why);
                    saidHere(why);
                    panel().hidePopup();
                    untouched(was, "closed: " + why);
                }
                // The other way round: a paper in the group, and Home on My Library.
                await unfolded();
                await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
                const id = job.item.id;
                chosen.length = 0;
                key(tree(), "Home");
                assert.ok(await wvT.waitFor(() => (at() === "L" + MY ? true : null), 3000, 5), "on My Library");
                await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
                panel().hidePopup();
                assert.deepEqual(chosen, [], "Home");
                assert.equal(job.item.id, id);
                assert.equal(get(id).libraryID, g.libraryID);
            });

            // facts141 (the Weavero master, 2026-12-24): "-" only folds, it never changes the target.
            it("reached, then folded away with -: given up, and Enter moves nothing", async function () {
                const was = await withPdf();
                await goTo("C" + gc.id);
                key(tree(), "-");
                assert.ok(await wvT.waitFor(() => (rows().some((x) => x.getAttribute("data-wv-am-place") === "C" + gc.id) ? null : true), 3000, 10), "folded");
                await wvT.sleep(700);   // fixed-wait: past the rest that chooses a row
                untouched(was, "-");
                saidHere("-");
                key(tree(), "Enter");
                await wvT.sleep(300);   // fixed-wait: a move, if there was one
                untouched(was, "- then Enter");
            });

            it("no longer shown -- its library folded, another filter -- or a place chosen in the menu: Done does not take the paper there", async function () {
                const ways = {
                    "its library folded": async () => {
                        const t = rows().find((x) => x.getAttribute("data-wv-am-place") === far()).querySelector(".twisty");
                        for (const e of ["mousedown", "mouseup"]) t.dispatchEvent(new win.MouseEvent(e, { bubbles: true, cancelable: true, button: 0 }));
                        assert.ok(await wvT.waitFor(() => (rows().some((x) => x.getAttribute("data-wv-am-place") === "C" + gc.id) ? null : true), 3000, 10), "folded");
                    },
                    "another filter": async () => { type(coll.name); },
                };
                for (const [why, way] of Object.entries(ways)) {
                    const was = await withPdf();
                    await goTo("C" + gc.id);
                    await way();
                    done();
                    await wvT.sleep(300);   // fixed-wait: a move, if there was one
                    untouched(was, why);
                }
                await unfolded();
                await goTo(far());
                wv._wvAmRender(job);
                assert.equal(at(), far(), "a line of the popup drawn again leaves the row on show");
                await wv._wvAmChoose(job, { libraryID: MY, collectionID: coll.id });
                assert.equal(at(), "C" + coll.id, "the tree follows the menu");
                wv._wvAmDone(job);
                assert.deepEqual(chosen, [MY + "/" + coll.id], "the menu's choice alone");
            });

            it("several papers: none goes by a rest or by Done; Enter in the tree takes them all, and a click", async function () {
                answer = "save";
                const batch = async (tag) => {
                    job = await wv._wvAmAddMany(win, [1, 2, 3].map((i) => ({ ids: { doi: "10.5555/wv-am-far-" + tag + i }, hint: "" })), "");
                    assert.deepEqual(job.parts.map((p) => p.state), ["saved", "saved", "saved"]);
                    chosen = [];
                    const real = Object.getPrototypeOf(wv)._wvAmChoose;
                    wv._wvAmChoose = function (j, t) { chosen.push(t.libraryID + "/" + t.collectionID); return real.call(this, j, t); };
                    more().doCommand();
                    assert.ok(await wvT.waitFor(() => (at() ? true : null), 5000, 20), "the tree draws");
                };
                const stay = (ids, why) => {
                    assert.deepEqual(chosen, [], why);
                    assert.deepEqual(job.parts.map((p) => p.item.id), ids, why);
                    for (const id of ids) assert.equal(get(id).libraryID, MY, why);
                };
                const there = async (why) => {
                    assert.deepEqual(chosen, [g.libraryID + "/null"], why);
                    assert.ok(await wvT.waitFor(() => (job.parts.every((p) => p.item.libraryID === g.libraryID) ? true : null), 10000, 30), "all there: " + why);
                };
                await win.ZoteroPane.collectionsView.selectLibrary(MY);
                await batch("a");
                const ids = job.parts.map((p) => p.item.id);
                await goTo(far());
                await wvT.sleep(2000);   // fixed-wait: four times the rest that chooses a row
                key(tree(), "Escape");
                await wvT.sleep(300);   // fixed-wait: a move, if there was one
                stay(ids, "Escape");
                more().doCommand();
                assert.ok(await wvT.waitFor(() => (at() === "L" + MY ? true : null), 5000, 20), "at their place again");
                await goTo(far());
                key(tree(), "Enter");
                await there("Enter");
                delete wv._wvAmChoose;
                await batch("b");
                await goTo(far());
                press(farRow());
                await there("a click");
                panel().hidePopup();
                delete wv._wvAmChoose;
                await batch("c");
                const ids2 = job.parts.map((p) => p.item.id);
                await goTo(far());
                done();
                await wvT.sleep(300);   // fixed-wait: a move, if there was one
                stay(ids2, "Done");
            });

            it("a row of the paper's own library is still chosen when the tree is folded on it, or by Done", async function () {
                for (const end of [() => more().doCommand(), done]) {
                    await unfolded();
                    await goTo("C" + coll.id);
                    end();
                    assert.deepEqual(chosen, [MY + "/" + coll.id]);
                    if (panel()) panel().hidePopup();
                }
            });
        });

        it("libraries one cannot write to are not listed", async function () {
            const g = await makeGroup();
            g.editable = false;
            g.name = "WV-TEST add group rights: none";
            await g.saveTx();
            const open = await makeGroup();
            open.name = "WV-TEST add group rights: all";
            await open.saveTx();
            await unfolded();
            type("WV-TEST add group rights");
            assert.ok(await wvT.waitFor(() => (names().join() === open.name ? true : null), 3000, 20), "the one it can go to, alone: " + names());
            assert.isFalse(/** @type {any} */ (Zotero.Libraries.get(g.libraryID)).editable, "fixture");
            for (const r of rows()) assert.notEqual(r.getAttribute("data-wv-am-place"), "L" + g.libraryID);
        });

        it("many collections: only the rows in view are built", async function () {
            const many = [];
            await Zotero.DB.executeTransaction(async () => {
                for (let i = 0; i < 120; i++) {
                    const c = /** @type {any} */ (new Zotero.Collection());
                    c.libraryID = MY;
                    c.name = "WV-TEST many " + String(i).padStart(3, "0");
                    await c.save({ skipNotifier: true });
                    many.push(c);
                }
            });
            try {
                await unfolded();
                assert.isBelow(rows().length, 40, "built");
                await wv._wvAmChoose(job, { libraryID: MY, collectionID: many[110].id });
                assert.ok(await wvT.waitFor(() => (selected()[0] === many[110].name ? true : null), 5000, 30), "the target is brought into view");
            }
            finally {
                wv._wvAmDone(job);
                for (const c of many) await c.eraseTx({ skipNotifier: true });
            }
        });

        it("a paper already there, or a failure, has no such button, and the tree goes with it", async function () {
            await have(MY, "10.5555/wv-am-tree-dup", "WV-TEST added tree dup");
            const j = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-tree-dup" }, "");
            assert.equal(j.state, "duplicate");
            assert.isNull(more());
            wv._wvAmDone(j);
            await unfolded();
            wv._wvAmFoldReset();
            assert.isNull(field(), "Weavero's end takes the tree");
        });
    });

    // The popup's pictures, light and dark (design review): only when WV_TEST_OUT names a folder
    // (.claude/rules/tests.md), as <WV_TEST_OUT>/addmiss-shots/<state>-<light|dark>-z<major>.png. A popup is
    // its own widget, which the window's drawSnapshot does not hold: the popup's box is copied, with the same
    // rules (the same id), onto a panel-coloured block in the window, and that block is drawn.
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "addmiss-shots") : ""; }
        catch (e) { return ""; }
    };
    async function shotPanel(name, end = false) {
        const doc = win.document;
        const src = panel().querySelector(".wv-am-box");
        const box = src.cloneNode(true);
        // A typed value is not an attribute: carried over by hand.
        const ins = src.querySelectorAll("input");
        box.querySelectorAll("input").forEach((el, i) => { el.value = ins[i].value; });
        const state = panel().getAttribute("data-wv-am-state");
        panel().hidePopup();
        if (panel()) panel().remove();
        const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.id = "wv-am-panel";
        host.setAttribute("data-wv-am-state", state);
        host.setAttribute("style", "position: fixed; top: 60px; right: 24px; z-index: 2147483647; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); background: var(--arrowpanel-background, Field); color: var(--arrowpanel-color, FieldText); border: 1px solid var(--arrowpanel-border-color, ThreeDShadow); border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,.25);");
        host.appendChild(box);
        doc.documentElement.appendChild(host);
        if (end) host.querySelector(".wv-am-items").scrollTop = 100000;
        try {
            await wvT.sleep(200); // fixed-wait: the copy's layout and the theme's repaint
            const r = host.getBoundingClientRect();
            const m = 16;
            const rect = new win.DOMRect(Math.max(0, r.left - m), Math.max(0, r.top - m), r.width + 2 * m, r.height + 2 * m);
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(rect, 1, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width;
            c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(shotDir(), name + "-z" + major() + ".png"), bytes);
        }
        finally { host.remove(); }
    }

    it("pictures of the popup, light and dark (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                answer = "save";
                let job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-shot-" + tone }, "");
                assert.equal(job.state, "saved", job.error);
                await wv._wvAmChoose(job, { libraryID: MY, collectionID: coll.id });
                panel().querySelector("[data-wv-am='tags']").value = "to read, jets";
                await shotPanel("saved-" + tone);
                job = await wv._wvAmAdd(win, { doi: "10.5555/wv-am-1" }, "");
                assert.equal(job.state, "duplicate");
                await shotPanel("duplicate-" + tone);
                answer = "none";
                job = await wv._wvAmAdd(win, { arxiv: "2101.09999" }, "");
                assert.equal(job.state, "failed");
                await shotPanel("failed-" + tone);
                answer = "save";
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} answer = "save"; }
    });
});
