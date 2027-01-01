/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, InspectorUtils, wvT */

// Feeds (src/modules/feeds.ts, src/lib/feed-score.ts; branch feeds, MJT
// 2026-11-22 "Ok for the feeds plan"): a relevance score for every feed item,
// computed locally from the library (text closeness to the user's own papers
// and to the library, authors held in the library, followed authors, keyword
// alerts, the journals read most) and from a scored feed's own first lines
// (a feed whose entries carry their own score); a Relevance column that sorts the feed views (Zotero itself does not
// sort them, zotero#1072); a "Why relevant" item-pane section; a mark and one
// filter chip for the items already in the library; the Feeds settings.
// Nothing is asked of the network and nothing is written to any library.
//
// The fixture:
//   My Library: MINE (the user's own paper, "Thoranel, Mette-Jane"), LIB1 (a DOI,
//     by Kim), LIB2, and filler papers so the text index has a corpus.
//   Feed A: F1 close to MINE; F2 = LIB1 (same DOI and title); F3 unrelated;
//     F4 by a followed author; F5 matches the alert, F6 is excluded by it.
//   Feed B (a scored feed): F7 whose abstract starts with the score lines.

describe("Weavero — Feeds: relevance, sorting, Why relevant, in-library mark", function () {
    this.timeout(300000);
    let wv, L, win, feedA = null, feedB = null, savedSettings = null, fpBefore = null;
    const made = [];
    let MINE, LIB1, LIB2, F1, F2, F3, F4, F5, F6, F7;
    const FILLER = [
        "Rayleigh-Plateau instability of a liquid jet in air", "Capillary waves on a falling viscous film",
        "Marangoni flows in evaporating sessile drops", "Wetting transitions on superhydrophobic textured surfaces",
        "Turbulent boundary layers over rough walls", "Elastic sheets wrinkling under tension",
        "Granular avalanches on inclined planes", "Thermal convection in a rotating cylinder",
    ];

    async function article(fields, creators, libraryID) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = libraryID || Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators(creators.map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function feedItem(feed, fields, creators) {
        const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        it.libraryID = feed.libraryID;
        it.guid = "wv-feeds-" + Zotero.Utilities.randomString();
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators(creators.map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
        await it.saveTx();
        return it;
    }
    async function makeFeed(name) {
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = name;
        f.description = "";
        f.url = "https://wv-feeds-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60;
        f.cleanupReadAfter = 60;
        f.cleanupUnreadAfter = 90;
        await f.saveTx();
        return f;
    }
    /** What the user's libraries hold that the feature must never change. */
    async function fingerprint() {
        const libs = "libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))";
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, clientDateModified, synced FROM items WHERE " + libs + " ORDER BY itemID");
        const parts = rows.map(r => r.itemID + ":" + r.version + ":" + r.clientDateModified + ":" + r.synced);
        for (const t of ["itemData", "itemTags", "itemRelations", "itemNotes", "itemCreators", "collectionItems"]) {
            parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t + " WHERE itemID IN (SELECT itemID FROM items WHERE " + libs + ")"));
        }
        return parts.join("|");
    }
    const iv = () => win.ZoteroPane.itemsView;
    const colKey = () => wv._wvFdColKey;
    /** The items view on the collection-tree row `id` ("L<feed library>", "F1"), loaded. */
    async function showRow(id) {
        const cv = win.ZoteroPane.collectionsView;
        // Select FIRST, then check (MJT 2026-12-06, feedsel): a row the current left-pane tab hides is not in the
        // tree until the select switches the tab to the one that shows it; the retry covers a row a refresh is still adding.
        await cv.selectByID(id);
        for (let k = 0; k < 150 && !(cv.selectedTreeRow && cv.selectedTreeRow.id === id); k++) { await wvT.sleep(100); await cv.selectByID(id); }   // fixed-wait: a row a refresh is still adding, bounded at 15 s
        assert.ok(await wvT.waitFor(() => cv.getRowIndexByID(id) !== false, 15000, 100), "collection-tree row " + id + " present");
        assert.ok(await wvT.waitFor(() => cv.selectedTreeRow && cv.selectedTreeRow.id === id, 15000, 50), "collection-tree row " + id + " selected");
        await iv().waitForLoad();
        await wvT.waitFor(() => iv().collectionTreeRows && iv().collectionTreeRows[0] && iv().collectionTreeRows[0].id === id, 10000, 50);
    }
    // A header click, ended. Zotero stores the sort in the redraw's callback, for the list shown by
    // then: left before, a feed's sort is stored for My Library's list, and later files find that
    // list turned. The selection events let go is not the sign: other redraws let them go too.
    const sortByHeader = async (v, i, dir) => {
        const key = v._getColumns()[i].dataKey, own = v._storeColumnPrefs;
        let stored = false;
        v._storeColumnPrefs = function (prefs) {
            const out = own.apply(this, arguments);
            if (prefs && prefs[key] && prefs[key].sortDirection === dir) stored = true;
            return out;
        };
        try {
            await v._handleColumnSort(i, dir);
            assert.ok(await wvT.waitFor(() => stored, 5000, 20), "the sort on " + key + ", " + dir + ", was stored");
        }
        finally { v._storeColumnPrefs = own; }
    };
    /** The view's top-level item ids in row order (what the user sees: the row provider). */
    const rowIDs = () => {
        const rp = iv().rowProvider || iv();
        const out = [];
        const n = typeof rp.getRowCount === "function" ? rp.getRowCount() : iv().rowCount;
        for (let i = 0; i < n; i++) { const r = rp.getRow(i); if (r && r.ref) out.push(r.ref.id); }
        return out;
    };
    const rec = (it) => wv._wvFdRecOf(it.id);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvFdOn", "_wvFdSettingsGet", "_wvFdSettingsSet", "_wvFdRefresh", "_wvFdRecOf", "_wvFdCell", "_wvFdExport",
            "_wvFdImportDoc", "_wvFdCountMine", "_wvFdNotInLibrary", "_wvFdInit", "_wvFdDestroy"]) wvT.method(m);
        for (const f of ["wvFdParseRadar", "wvFdAlertParse", "wvFdAlertMatches", "wvFdNameParse", "wvFdNameMatches", "wvFdTokenize", "wvFdRelevance", "WV_FD_WEIGHTS",
            "wvFdExportDoc", "wvFdImportAlerts"]) {
            if (L[f] === undefined) wvT.absent("lib." + f);
        }
        win = Zotero.getMainWindow();
        savedSettings = JSON.parse(JSON.stringify(await wv._wvFdSettingsGet()));
        MINE = await article({ title: "Bubble entrapment during drop impact on a deep liquid pool", date: "2021", publicationTitle: "Journal of Test Fluid Mechanics",
            abstractNote: "We study the entrapment of an air bubble under a drop impacting a deep liquid pool, the thin air film and its rupture into a bubble ring." },
        [["Thoranel", "Mette-Jane"], ["Tester", "Ann"]]);
        LIB1 = await article({ title: "Splashing of viscous drops on thin liquid films", date: "2019", publicationTitle: "Journal of Test Fluid Mechanics",
            DOI: "10.9999/wv.feeds.lib1", abstractNote: "Viscous drops splash on thin liquid films above a threshold velocity." }, [["Kim", "Alice"]]);
        LIB2 = await article({ title: "Coalescence of droplets in a vortex flow", date: "2018", publicationTitle: "Physical Review Test Fluids",
            abstractNote: "Droplets coalesce in a vortex at low Weber number." }, [["Rossi", "Bruno"]]);
        // Another paper by LIB1's author: F2 (= LIB1) has an author in the library through it,
        // not through its own copy (2026-11-22: a paper's own copies count for nothing).
        await article({ title: "Rupture of a thin sheet in a Hele-Shaw cell", date: "2017", publicationTitle: "Soft Test Matter",
            abstractNote: "A thin liquid sheet ruptures in a narrow gap." }, [["Kim", "Alice"]]);
        for (let i = 0; i < FILLER.length; i++) {
            await article({ title: FILLER[i], date: String(2010 + i), publicationTitle: i % 2 ? "Journal of Test Fluid Mechanics" : "Soft Test Matter",
                abstractNote: FILLER[i] + ": experiments and a model." }, [["Filler" + i, "F."]]);
        }
        await wv._wvFdSettingsSet({ myNames: ["Thoranel, M.-J."], followed: ["Zed, Q."], alerts: ["leidenfrost -review"], watched: [], citedPersons: [] });
        fpBefore = await fingerprint();
        feedA = await makeFeed("WV-TEST journal feed");
        feedB = await makeFeed("WV-TEST scored feed");
        F1 = await feedItem(feedA, { title: "Air bubble entrapment beneath a drop impacting a deep liquid pool", date: "2026-11-01",
            abstractNote: "The air film under an impacting drop ruptures and entraps a bubble ring in the liquid pool." }, [["Ono", "Kei"]]);
        F2 = await feedItem(feedA, { title: "Splashing of viscous drops on thin liquid films", DOI: "10.9999/WV.FEEDS.LIB1", date: "2026-11-02" }, [["Kim", "A."]]);
        F3 = await feedItem(feedA, { title: "Quantum chromodynamics on a lattice at finite baryon density", date: "2026-11-03",
            abstractNote: "Lattice gauge theory with quarks." }, [["Nobody", "N."]]);
        F4 = await feedItem(feedA, { title: "Granular jets from a collapsing cavity", date: "2026-11-04" }, [["Zed", "Quentel"]]);
        F5 = await feedItem(feedA, { title: "Levitation of drops on a hot plate", date: "2026-11-05", abstractNote: "Leidenfrost drops bounce on a vapour cushion." }, [["Alpha", "A."]]);
        F6 = await feedItem(feedA, { title: "Leidenfrost effect: a review", date: "2026-11-06", abstractNote: "We review the Leidenfrost effect." }, [["Beta", "B."]]);
        F7 = await feedItem(feedB, { title: "Thin films under impacting drops revisited", date: "2026-11-07",
            abstractNote: "Relevance 87 · cites 3 of your papers · shares 12 references with your library\nradar: v1 score=87 kind=daily streams=cites,coupling lib=" + LIB2.key + " followed=Q.%20Zed\n\nAn abstract &amp; more." },
        [["Gamma", "G."]]);
        await wv._wvFdRefresh("spec", { rebuild: true });
    });

    after(async function () {
        try { await showRow("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
        try { if (savedSettings) await wv._wvFdSettingsSet(savedSettings); } catch (e) {}
        for (const f of [feedA, feedB]) { try { if (f) await f.eraseTx(); } catch (e) {} }
        await wvT.erase(...made.slice().reverse());
    });

    // ---- the pure parts (lib/feed-score.ts) ----

    it("reads a scored feed entry's two first lines (format v1), as Zotero stores them and raw; null for any other abstract", function () {
        const r = L.wvFdParseRadar("Relevance 87 · cites 3 of your papers · followed: Q. Zed\nradar: v1 score=87 kind=daily streams=cites,followed lib=ABCD1234,EFGH5678 followed=Q.%20Zed\n\nThe abstract &amp; its &lt;b&gt;.");
        assert.ok(r, "parsed");
        assert.equal(r.score, 87);
        assert.deepEqual(r.reasons, ["cites 3 of your papers", "followed: Q. Zed"]);
        assert.deepEqual(r.fields.lib, ["ABCD1234", "EFGH5678"]);
        assert.deepEqual(r.fields.followed, ["Q. Zed"], "pct-decoded");
        assert.equal(r.abstract, "The abstract & its <b>.");
        // Line breaks lost on the way: the machine line ends at its last key=value.
        const r2 = L.wvFdParseRadar("Relevance 42 · alert: drops radar: v1 score=42 alert=drops Abstract text here.");
        assert.ok(r2, "parsed without line breaks");
        assert.equal(r2.score, 42);
        assert.equal(r2.abstract, "Abstract text here.");
        assert.isNull(L.wvFdParseRadar("A plain abstract about drops."));
        assert.isNull(L.wvFdParseRadar("Relevance of drops to splashing\nradar: no"));
    });

    // The format's documented example entry ("The feed (for Weavero)"), copied as it is.
    const README_EXAMPLE = "Relevance 80 · cites 2 of your papers · shares 36 references with your library\n"
        + "radar: v1 score=80 kind=daily rec=2026-11-22 raw=159.0 streams=cites,coupling,text,topics own=2 shared=36 lib=22DHRDYY,AB12CD34 near=EF56GH78 oa=W7225109137\n"
        + "\n"
        + "In this paper, we report the impacts of isothermal compound drops ...";

    it("reads the format's documented example and keeps to its grammar", function () {
        for (const text of [README_EXAMPLE, README_EXAMPLE.replace(/&/g, "&amp;")]) {
            const r = L.wvFdParseRadar(text);
            assert.ok(r, "the README's example parses");
            assert.equal(r.score, 80);
            assert.deepEqual(r.reasons, ["cites 2 of your papers", "shares 36 references with your library"]);
            assert.deepEqual(r.fields.score, ["80"]);
            assert.deepEqual(r.fields.kind, ["daily"]);
            assert.deepEqual(r.fields.rec, ["2026-11-22"]);
            assert.deepEqual(r.fields.raw, ["159.0"]);
            assert.deepEqual(r.fields.streams, ["cites", "coupling", "text", "topics"]);
            assert.deepEqual(r.fields.own, ["2"]);
            assert.deepEqual(r.fields.shared, ["36"]);
            assert.deepEqual(r.fields.lib, ["22DHRDYY", "AB12CD34"]);
            assert.deepEqual(r.fields.near, ["EF56GH78"]);
            assert.deepEqual(r.fields.oa, ["W7225109137"]);
            assert.equal(r.abstract, "In this paper, we report the impacts of isothermal compound drops ...");
        }
        // content = line1 LF line2 LF [ LF abstract ]: no abstract at all.
        const bare = L.wvFdParseRadar("Relevance 5\nradar: v1 score=5 kind=weekly\n");
        assert.ok(bare);
        assert.equal(bare.score, 5);
        assert.deepEqual(bare.reasons, []);
        assert.equal(bare.abstract, "");
        // score = 1*2DIGIT: three digits are not the format.
        assert.isNull(L.wvFdParseRadar("Relevance 100 · x\nradar: v1 score=100 kind=daily\n"));
        // Unknown keys kept, never in the way; a value outside the grammar drops its field only.
        const u = L.wvFdParseRadar("Relevance 12 · alert: drops\nradar: v1 score=12 kind=daily future_key=a,b alert=drop%20impact lib=AB12CD34 bad=a/b\n\nText.");
        assert.deepEqual(u.fields.future_key, ["a", "b"]);
        assert.deepEqual(u.fields.alert, ["drop impact"], "UTF-8 percent-encoding decoded");
        assert.notProperty(u.fields, "bad", "'/' is no item character");
        assert.deepEqual(u.fields.lib, ["AB12CD34"]);
        // A non-ASCII name, percent-encoded as UTF-8.
        const n = L.wvFdParseRadar("Relevance 40 · new article by Julián (followed)\nradar: v1 score=40 kind=daily followed=Juli%C3%A1n%20Belm%C3%A1ndez\n");
        assert.deepEqual(n.fields.followed, ["Julián Belmández"]);
    });

    it("keyword alerts: words all present, \"quoted phrases\", -exclusion", function () {
        const a = L.wvFdAlertParse("leidenfrost -review");
        assert.isTrue(L.wvFdAlertMatches(a, "Leidenfrost drops bounce"));
        assert.isFalse(L.wvFdAlertMatches(a, "A review of the Leidenfrost effect"), "excluded word");
        const b = L.wvFdAlertParse("\"drop impact\" bubble");
        assert.isTrue(L.wvFdAlertMatches(b, "Bubbles after a drop impact on a pool"), "phrase + word (plural folded)");
        assert.isFalse(L.wvFdAlertMatches(b, "A drop and an impact make a bubble"), "the phrase must be whole");
        assert.isFalse(L.wvFdAlertMatches(L.wvFdAlertParse(""), "anything"), "an empty alert matches nothing");
    });

    it("author names: surname and initials, either order, accents and hyphens folded", function () {
        const me = L.wvFdNameParse("Thoranel, M.-J.");
        assert.isTrue(L.wvFdNameMatches(me, L.wvFdNameParse("Thoranel, Mette-Jane")));
        assert.isTrue(L.wvFdNameMatches(me, L.wvFdNameParse("Mette-Jane Thoranel")));
        assert.isTrue(L.wvFdNameMatches(me, L.wvFdNameParse("THORANEL, M.")), "one initial is compatible");
        assert.isFalse(L.wvFdNameMatches(me, L.wvFdNameParse("Thoranel, A.")));
        assert.isTrue(L.wvFdNameMatches(L.wvFdNameParse("Belmandez-Sarchez, J. F."), L.wvFdNameParse("Julián Fermín Belmández-Sárchez")));
    });

    // MJT 2026-11-22, the four score fixes ("Ok"), on the case that showed them: a Journal of
    // Fluid Mechanics item by Gao Tian-Ying, Sun Peng-Ning, Huang Kai-Jian scored 58, 29 of its 54
    // points from three library authors who were other people, and "close" to 5 papers whose
    // abstract was a Cambridge image link.
    it("score fixes: plain text, given names, correction notices, the weight of an ambiguous name", function () {
        // 1. Markup and links are not words.
        const jfm = "<div xmlns=\"http://www.w3.org/1999/xhtml\" class=\"abstract\"><p><img src=\"http://static.cambridge.org//content/id/urn%3Acambridge.org%3Aid%3Aarticle%3AS0022112000000010/resource/name/optimisedImage.jpg\"/></p><p>Bioinspired propulsion of an undulating hydrofoil &amp; a free surface.</p></div>";
        const toks = L.wvFdTokenize(jfm, false);
        for (const junk of ["xmlns", "div", "static", "cambridg", "cambridge", "content", "urn", "img", "http", "www"]) assert.notInclude(toks, junk, "no " + junk + " in " + JSON.stringify(toks));
        assert.include(toks, "hydrofoil", "the abstract's own words stay");
        assert.equal(L.wvFdTokenize("//static.cambridge.org/content/id/urn%3Acambridge.org/resource/name/firstPage-S0022112000000022a.jpg").length, 0, "an abstract that is only a link has no words");
        // 2. Given names written out on both sides must be the same.
        const n = (s) => L.wvFdNameParse(s);
        assert.isFalse(L.wvFdNameMatches(n("Gao, Tian-Ying"), n("Gao, Tian")), "Tian is not Tian-Ying");
        assert.isFalse(L.wvFdNameMatches(n("Gao, Tian-Ying"), n("Gao, Tong")));
        assert.isFalse(L.wvFdNameMatches(n("Huang, Kai-Jian"), n("Huang, Kai")), "Kai is not Kai-Jian");
        assert.isTrue(L.wvFdNameMatches(n("Sun, Peng-Ning"), n("Sun, Peng Ning")), "hyphen or space");
        assert.isTrue(L.wvFdNameMatches(n("Sun, Peng-Ning"), n("Sun, Peng-Ning (孙鹏宁)")), "a name in brackets after it");
        assert.isTrue(L.wvFdNameMatches(n("Gao, Tianying"), n("Gao, Tian-Ying")), "the same letters");
        assert.isTrue(L.wvFdNameMatches(n("Lostrel, Dorvin"), n("Lostrel, Dorvin J.")), "a middle initial more");
        assert.isFalse(L.wvFdNameMatches(n("Gao, Tian-Ying"), n("Gao, T.-C.")), "initials that disagree");
        assert.isTrue(L.wvFdNameMatches(n("Gao, Tian-Ying"), n("Gao, T.")), "an initial alone stays compatible");
        // 3. Correction notices are not papers; a film's retraction is.
        for (const t of ["Lift force on a spherical droplet in a viscous linear shear flow – CORRIGENDUM", "Erratum: Drop impact on a pool [Phys. Rev. Fluids 5, 1 (2020)]",
            "Corrigendum to \"Bubble entrapment\"", "Retraction Note: Splashing", "Correction to: Thin films", "Computation of coupled convection – RETRACTION"]) assert.isTrue(L.wvFdIsNotice(t), t);
        for (const t of ["Retraction of a liquid sheet", "Corrections to scaling in thin-film flows", "Splashing of viscous drops"]) assert.isFalse(L.wvFdIsNotice(t), t);
        // 2b. A name that fits k different people of the library weighs 1/k.
        const one = L.wvFdScore({ authors: [{ name: "X", n: 8, k: 1 }] }), five = L.wvFdScore({ authors: [{ name: "X", n: 8, k: 5 }] });
        assert.closeTo(five.raw, one.raw / 5, 1e-9, "split between the 5 people the name fits");
        // 4. The closeness reason names the closest paper and how close.
        const s = L.wvFdScore({ lib: { s: 0.2, n: 9, id: 42, best: 0.4 } });
        const r = s.reasons.find(x => x.k === "lib");
        assert.equal(r.id, 42);
        assert.equal(L.wvFdNearLevel(r.s), "strong");
        assert.equal(L.wvFdNearLevel(0.18), "moderate");
        assert.equal(L.wvFdNearLevel(0.1), "weak");
    });

    // ---- the scores ----

    it("scores every feed item locally, with its reasons; the scored feed's score and reasons come first", function () {
        for (const it of [F1, F2, F3, F4, F5, F6, F7]) assert.ok(rec(it), "scored: " + it.getField("title"));
        assert.isAbove(rec(F1).score, rec(F3).score, "close to the user's own paper > unrelated");
        const kinds = (it) => rec(it).reasons.map(r => r.k);
        assert.include(kinds(F1), "own", "F1: close to your paper");
        const own = rec(F1).reasons.find(r => r.k === "own");
        assert.equal(own.id, MINE.id, "the paper it is close to");
        assert.include(kinds(F4), "followed");
        assert.include(kinds(F5), "alert");
        assert.notInclude(kinds(F6), "alert", "the alert's -review excludes F6");
        assert.include(kinds(F2), "author", "an author held in the library");
        // A paper's own library copies count for nothing in its closeness, its authors and
        // its related papers (MJT 2026-11-22: "Close to 'Holes in Sheets...'", the paper itself).
        const near2 = rec(F2).reasons.find(r => r.k === "lib");
        assert.notEqual(near2 && near2.id, LIB1.id, "not 'close to' its own copy");
        assert.notInclude(rec(F2).rel, LIB1.id, "not related to itself");
        assert.equal(rec(F7).score, 87, "the radar's score");
        assert.equal(rec(F7).reasons[0].k, "radar");
        assert.equal(rec(F7).reasons[0].t, "cites 3 of your papers");
        assert.include(rec(F7).rel, LIB2.id, "the radar line's lib= keys are related papers");
        assert.isNotOk(rec(F7).reasons.some(r => r.k === "followed"), "the radar already says followed: not twice");
        for (const it of [F1, F2, F3, F4, F5, F6, F7]) assert.isAtMost(rec(it).score, 99);
        // The column reads the cache only: a padded number, "" for an item it does not know.
        assert.match(wv._wvFdCell(F1), /^\d{3}/);
        assert.equal(wv._wvFdCell(MINE), "", "not a feed item");
        const weights = L.WV_FD_WEIGHTS;
        assert.ok(weights && typeof weights.textOwn === "number" && typeof weights.followed === "number", "one weights table");
    });

    it("items already in the library (DOI, then title) are marked, and the chip hides them", async function () {
        assert.isTrue(rec(F2).inLib, "F2 = LIB1 by DOI");
        assert.include(rec(F2).libIDs, LIB1.id);
        assert.isFalse(rec(F1).inLib);
        await showRow("L" + feedA.libraryID);
        // The mark in the Relevance cell.
        iv().tree.invalidate();
        const row = iv().getRowIndexByID(F2.id);
        assert.notStrictEqual(row, false, "F2 shown");
        // The mark in its own In Library column (MJT 2026-11-22), not in the Relevance cell.
        assert.ok(wv._wvFdLibColKey, "the In Library column registered");
        const lc = iv()._getColumns().find(c => c.dataKey === wv._wvFdLibColKey);
        assert.ok(lc && !lc.hidden, "shown by default in a feed view");
        const el = await wvT.waitFor(() => { const r = iv().tree._jsWindow.getElementByIndex(row); return r && r.querySelector(".wv-fd-libcell .wv-fd-inlib"); }, 5000, 100);
        assert.ok(el, "F2's row carries the in-library mark in the In Library column");
        assert.equal(el.getAttribute("data-wv-fd-item"), String(F2.id));
        const rr = iv().tree._jsWindow.getElementByIndex(row);
        assert.isNull(rr.querySelector(".wv-fd-cell .wv-fd-inlib"), "the Relevance cell holds the number only");
        assert.match(wv._wvFdLibCell(F2), /^2:\d+$/, "My Library holds F2");
        assert.equal(wv._wvFdLibCell(F1), "", "nothing for F1");
        // The card of the library copy (MJT 2026-11-22): on Why relevant's "Already in your
        // library" line (focus shows it; hovering does through the same handler), and on the
        // In Library column's icon. No badge in the item pane's head any more.
        await iv().selectItem(F2.id);
        const pane = win.document.getElementById("zotero-item-pane");
        try { await pane.querySelector("item-details").scrollToPane(wv._wvFdSecKey, "instant"); } catch (e) {}
        const line = await wvT.waitFor(() => { const l = pane.querySelector(".wv-fd-sec .wv-fd-inlibline"); return l && !l.hidden ? l : null; }, 10000, 100);
        assert.ok(line, "F2: the 'Already in your library' line");
        assert.equal(line.getAttribute("tabindex"), "0", "reachable by keyboard");
        // A click opens the card, as Weavero's other columns (MJT 2026-11-22); hovering only
        // says so in a tooltip naming the library.
        assert.include(String(line.getAttribute("title") || ""), Zotero.Libraries.getName(Zotero.Libraries.userLibraryID), "the tooltip names the library");
        assert.isNull(win.document.querySelector("#zotero-item-pane .custom-head .wv-fd-badge"), "no badge in the head");
        // ONE format with the references (citations.19): the line opens the reference menu
        // itself -- the card of the copy, then its icon buttons at its foot (the citation
        // popup's design, MJT 2026-11-26): the open buttons with a file, Show in Library
        // without one, then Copy As.
        line.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        const menu = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.querySelector(".wv-refs-card[data-wv-refs-card='" + LIB1.id + "']") ? p : null; }, 5000, 100);
        assert.ok(menu, "the reference menu, with the card of the library's copy");
        assert.include(menu.textContent, "Splashing of viscous drops", "the card names it");
        // LIB1 has no file: no open buttons -- Show in Library, then Copy As, in the one row
        // of buttons under the card; no entry of its own any more.
        const btns = Array.from(menu.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > *")).map(c => c.getAttribute("data-wv-refs-act"));
        // DEC-55: View Online too, for its DOI (Zotero's View Online rule).
        assert.deepEqual(btns, ["library", "online", "copy-as"], "Show in Library, View Online and Copy As, the card's buttons, without a file");
        {
            // The row right under the reference, before its abstract (cardbtn140, MJT 2026-12-20 20:08).
            const rowEl = menu.querySelector(":scope > .wv-refs-card > menugroup.wv-refs-btn-row");
            assert.strictEqual(rowEl.previousElementSibling, menu.querySelector(":scope > .wv-refs-card > .wv-refs-card-ref"), "the row right under the reference");
            const absEl = menu.querySelector(":scope > .wv-refs-card > .wv-refs-card-abs");
            if (absEl) assert.isBelow(rowEl.getBoundingClientRect().top, absEl.getBoundingClientRect().top, "above the abstract");
        }
        assert.isNull(menu.querySelector(":scope > menuitem[data-wv-refs-act], :scope > menu[data-wv-refs-act]"), "no action outside the button row");
        wv._wvFdCardHide(win);
        assert.ok(await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return !p || p.state === "closed" || null; }, 5000, 100), "closed again");
        // The card's open buttons hang on no Links and relations switch: Feeds keep them with
        // Relations off (review of card138, F1, 2026-12-17: View Online went away).
        await wvT.withPref("weavero.enableRelations", false, async () => {
            line.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            const m2 = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.querySelector(".wv-refs-card[data-wv-refs-card='" + LIB1.id + "']") ? p : null; }, 5000, 100);
            assert.ok(m2, "Relations off: the card");
            const b2 = Array.from(m2.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > *")).map(c => c.getAttribute("data-wv-refs-act"));
            assert.deepEqual(b2, ["library", "online", "copy-as"], "Relations off: the same buttons");
            wv._wvFdCardHide(win);
            assert.ok(await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return !p || p.state === "closed" || null; }, 5000, 100), "closed");
        });
        // The item count box in a feed view (MJT 2026-11-22, "Replace its rows with feed
        // counts"): Unread, Already in your library, Not in your library -- no levels.
        const cm = wv._wvBuildCountMessage(win);
        assert.ok(cm && cm.split === false && cm.rows.length === 3, "a feed's count box: " + JSON.stringify(cm));
        // From the items view's own row: a beta of Zotero 11 threw at ZoteroPane.getCollectionTreeRow(), and the box fell
        // back to the levels (87f1f1af2: its guard, this case, was green without it on a Zotero that does not throw).
        const zp = /** @type {any} */ (win.ZoteroPane), oneRow = zp.getCollectionTreeRow, own = Object.prototype.hasOwnProperty.call(zp, "getCollectionTreeRow");
        zp.getCollectionTreeRow = () => { throw new Error("getCollectionTreeRow() was removed"); };
        try { assert.deepEqual(wv._wvBuildCountMessage(win), cm, "the same box with that call throwing"); }
        finally { if (own) zp.getCollectionTreeRow = oneRow; else delete zp.getCollectionTreeRow; }
        const shownIDs = rowIDs();
        const unread = shownIDs.filter(x => !(/** @type {any} */ (Zotero.Items.get(x))).isRead).length;
        assert.equal(cm.rows[0].total, unread, "Unread");
        assert.equal(cm.rows[1].total, shownIDs.filter(x => rec(Zotero.Items.get(x)) && rec(Zotero.Items.get(x)).inLib).length, "Already in your library");
        assert.isAtLeast(cm.rows[1].total, 1, "F2 among them");
        assert.equal(cm.rows[1].total + cm.rows[2].total, shownIDs.filter(x => rec(Zotero.Items.get(x))).length, "in + not in = the scored rows");
        // The related papers no longer list the paper's own copy.
        assert.isNull(pane.querySelector(".wv-fd-row[data-wv-fd-item='" + LIB1.id + "']"), "its own copy is not among the related papers");
        // The chip: a parent-level tri-state, set only in a feed view.
        const g = Object.assign(wv._emptyFilterGroup(), { feedNotInLibrary: true });
        wv._wvWithFilterWin(win, () => {
            assert.isTrue(wv._isGroupActive(g), "active in a feed view");
            assert.isFalse(wv._rowPassesFilters(F2, g, {}), "hidden: in the library");
            assert.isTrue(wv._rowPassesFilters(F1, g, {}), "kept: not in the library");
        });
        await showRow("L" + Zotero.Libraries.userLibraryID);
        wv._wvWithFilterWin(win, () => assert.isFalse(wv._isGroupActive(g), "dormant outside the feeds"));
    });

    // MJT 2026-11-22: "When I first opened the Feeds, I could not see any arrow
    // showing which column was controlling the sort." Before any header click
    // (nothing saved), the header itself must say Relevance, descending.
    it("before any header click, a feed view's header shows the arrow on Relevance, descending", async function () {
        const arrows = () => [...win.document.querySelectorAll("#zotero-items-tree .virtualized-table-header .cell")]
            .filter(c => c.querySelector(".sort-indicator"))
            .map(c => ({ key: ((c.querySelector(".label") || {}).className || "").replace(/^label\s*/, ""), desc: c.querySelector(".sort-indicator").classList.contains("descending") }));
        for (const id of ["L" + feedA.libraryID, "F1"]) {
            await showRow(id);
            const v = iv();
            const saved = Object.entries(v._getColumnPrefs ? v._getColumnPrefs() : {}).filter(([, x]) => x && x.sortDirection).map(([k]) => k);
            const ok = await wvT.waitFor(() => { const a = arrows(); return a.length === 1 && a[0].key === colKey() && a[0].desc; }, 3000, 50);
            const dirs = (cols) => (cols || []).filter(c => c.sortDirection).map(c => c.dataKey + ":" + c.sortDirection);
            const state = { item: dirs(v._getColumns()), table: dirs(v.tree && v.tree._getColumns()), sorted: v._sortedColumn && v._sortedColumn.dataKey,
                sortedInCols: v._getColumns().includes(v._sortedColumn), sf: v.getSortField(), tableAfter: dirs(v.tree && v.tree._getColumns()) };
            assert.ok(ok, id + ": one arrow, on Relevance, descending; header " + JSON.stringify(arrows()) + ", saved sort " + JSON.stringify(saved) + ", " + JSON.stringify(state));
        }
    });

    it("the Relevance column shows and sorts a single feed and the Feeds row, most relevant first; Date sorts too", async function () {
        for (const id of ["L" + feedA.libraryID, "F1"]) {
            await showRow(id);
            const v = iv();
            assert.isTrue(!!v.isSortable, id + ": the feed view is sortable");
            assert.equal(v.getSortField(), colKey(), id + ": sorted by Relevance");
            assert.equal(v.getSortDirection(), -1, id + ": most relevant first");
            const col = v._getColumns().find(c => c.dataKey === colKey());
            assert.ok(col && !col.hidden, id + ": the column is shown by default");
            await v.sort();
            const ids = rowIDs();
            const scores = ids.map(x => (wv._wvFdRecOf(x) || { score: -1 }).score);
            for (let i = 1; i < scores.length; i++) assert.isAtLeast(scores[i - 1], scores[i], id + ": descending at " + i + " " + JSON.stringify(scores));
        }
        // Date, clicked: the feed sorts by date, newest first on a second click.
        await showRow("L" + feedA.libraryID);
        const v = iv();
        const di = v._getColumns().findIndex(c => c.dataKey === "date");
        if (di >= 0 && !v._getColumns()[di].hidden) {
            await sortByHeader(v, di, 1);
            assert.equal(v.getSortField(), "date");
            const dates = rowIDs().map(x => /** @type {any} */ (Zotero.Items.get(x)).getField("date", true, true));
            for (let i = 1; i < dates.length; i++) assert.isTrue(String(dates[i - 1]) <= String(dates[i]), "ascending dates: " + JSON.stringify(dates));
            await sortByHeader(v, v._getColumns().findIndex(c => c.dataKey === colKey()), -1);
        }
        assert.equal(v.getSortField(), colKey());
        // Outside the feeds the column is not offered where Zotero can say so.
        await showRow("L" + Zotero.Libraries.userLibraryID);
        const lc = iv()._getColumns().find(c => c.dataKey === colKey());
        if (typeof iv()._matchesViewType === "function") assert.ok(!lc || lc.disabled, "disabled in My Library");
        else assert.ok(!lc || lc.hidden, "hidden in My Library");
    });

    // A slow computer or a quick hand: Zotero stores a header click's settings when the sort has ended, for the list shown by then.
    /** In the library tab shown: a feed's sort whose end comes once the user is in the library. */
    async function lateSort() {
        const LIB = "L" + Zotero.Libraries.userLibraryID, FEED = "L" + feedA.libraryID;
        // Zotero gives the list its rows first and its settings' key after a write to the disk (setCollectionTreeRows, setId).
        const show = async (id) => {
            await showRow(id);
            const v = iv(), end = "-" + (v.collectionTreeRows[0].visibilityGroup || "default");
            const ready = await wvT.waitFor(() => String(v.prefsId ?? v.id).endsWith(end), 15000, 20), ZP = win.ZoteroPane;
            // Seen once on GitHub's Mac (2027-01-01), its cause not found: what the list and the selection were by then.
            assert.ok(ready, "fixture: the settings of " + id + " are the list's: " + v.id + ", wanted " + end + "; now " + JSON.stringify({ prefs: v.prefsId, rows: v.collectionTreeRows?.map(r => r.id),
                selected: ZP.collectionsView?.selectedTreeRow?.id, sameView: iv() === v, restores: ZP.libraryView?._libraryTabStateRestores }));
            await v._ensureSortContextReady();
            await v.waitForLoad();
        };
        const own = Object.prototype.hasOwnProperty;
        const state = () => ({ sort: [iv().getSortField(), iv().getSortDirection()], prefs: JSON.parse(JSON.stringify(iv()._getColumnPrefs())) });
        await show(LIB);
        const before = state(), libID = iv().id;
        await show(FEED);
        const v = iv(), feedID = v.id, real = v.forceUpdate, had = own.call(v, "forceUpdate");
        assert.notEqual(feedID, libID, "fixture: a feed has settings of its own");
        let late = null;
        // The redraw after the sort, whose end stores the settings, is held back.
        v.forceUpdate = function (cb) {
            if (late || typeof cb !== "function" || !/_storeColumnPrefs/.test(String(cb))) return real.apply(v, arguments);
            late = cb;
        };
        try {
            await v._handleColumnSort(v._getColumns().findIndex(c => c.dataKey === colKey()), 1);
            assert.isFunction(late, "fixture: the end of the sort is held");
            await show(LIB);
            assert.strictEqual(iv(), v, "fixture: the same view");
            assert.equal(v.id, libID, "fixture: the library's list");
            assert.deepEqual(state(), before, "fixture: the library as it was");
            await new Promise((r) => real.call(v, () => { late(); r(undefined); }));
            assert.isFalse(v.selection.selectEventsSuppressed, "the selection is heard again");
            assert.deepEqual(state(), before, "the library's own columns and sort");
            await show(FEED);
            assert.deepEqual([iv().getSortField(), iv().getSortDirection()], [colKey(), 1], "the feed has the sort asked for");
        }
        finally {
            if (had) v.forceUpdate = real; else delete v.forceUpdate;
            if (v.selection.selectEventsSuppressed) v.selection.selectEventsSuppressed = false;
            // Whatever went wrong: the feed most relevant first, the library as it was, for the cases after this one.
            await show(FEED);
            await sortByHeader(v, v._getColumns().findIndex(c => c.dataKey === colKey()), -1);
            await show(LIB);
            if (JSON.stringify(state()) !== JSON.stringify(before)) { iv()._storeColumnPrefs(before.prefs); iv()._sortedColumn = null; iv()._getColumns(); await iv().sort(); }
        }
    }
    it("a sort that ends after the user went to the library: the library keeps its own columns and sort, the feed its new one", async function () {
        await lateSort();
    });

    // Zotero 11 keeps the settings under the list's prefsId; a further library tab's list has an `id` with a
    // suffix (libraryView.js domIdSuffix), under which nobody reads them.
    it("the same in a second library tab, whose list has an id with a suffix", async function () {
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") this.skip(); // version: further library tabs are Zotero 11's
        const T = win.Zotero_Tabs, ZP = win.ZoteroPane, first = T.selectedID, v1 = ZP.libraryView, had = new Set(T._tabs.map(t => t.id));
        await ZP.newLibraryTab();
        const tab = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(tab, "fixture: a second library tab");
        try {
            T.select(tab.id);
            assert.ok(await wvT.waitFor(() => { const lv = ZP.getLibraryView(tab.id); return lv && lv.loaded && lv.itemsView && ZP.libraryView === lv; }, 15000), "fixture: its view, in front");
            assert.ok(await wvT.waitFor(() => L.wvWrapLayers(iv(), "_handleColumnSort").some(r => r.layer === "feeds"), 15000), "fixture: its list has Weavero's feed sort");
            assert.notEqual(iv().id, iv().prefsId, "fixture: its list's id has a suffix");
            await lateSort();
        }
        finally {
            try { T.select(first); } catch (e) {}
            try { T.close(tab.id); } catch (e) {}
            await wvT.waitFor(() => ZP.libraryView === v1, 8000);
        }
    });

    // feeds-5 + upgrade-3 (review 2026-12-02): Zotero's sort takes ONE direction for
    // every sort field and appends firstCreator, date, title, dateAdded, so under
    // Relevance descending equal scores read Z to A by author; and Relevance was the
    // sort of every feed view with no saved sort, hidden or not, scored or not, so
    // Zotero's own feed order (and its Feeds sort order setting) never applied.
    it("ties are newest first; Zotero's own feed order, with its setting, when Relevance is hidden or not computed", async function () {
        await showRow("L" + feedA.libraryID);
        const v = iv();
        assert.equal(v.getSortField(), colKey());
        assert.deepEqual(v.getSortFields(), [colKey(), "id"], "Relevance, then Zotero's feed order -- no author tie-break");
        await v.sort();
        const ids = rowIDs();
        const cell = (id) => wv._wvFdCell(Zotero.Items.get(id));
        for (let i = 1; i < ids.length; i++) {
            if (cell(ids[i - 1]) === cell(ids[i])) assert.isAbove(ids[i - 1], ids[i], "equal scores: the newest first, at " + i + " " + JSON.stringify(ids.map(cell)));
        }
        const zoteroOrder = async (why) => {
            assert.equal(v.getSortField(), "id", why + ": Zotero's feed sort field");
            for (const asc of [true, false]) {
                await wvT.withPref("feeds.sortAscending", asc, async () => {
                    assert.equal(v.getSortDirection(), asc ? 1 : -1, why + ": Settings > Advanced > Feeds sort order, ascending " + asc);
                });
            }
        };
        // Both ways, whatever an earlier test left: no sort saved (Weavero's default), and
        // Relevance saved by a header click.
        const W = /** @type {any} */ (wv);
        const relIdx = () => v._getColumns().findIndex(c => c.dataKey === colKey());
        const unsave = () => { for (const x of Object.values(v._getColumnPrefs())) if (x && x.sortDirection) delete x.sortDirection; };
        const savedKeys = () => Object.entries(v._getColumnPrefs()).filter(([, x]) => x && x.sortDirection).map(([k]) => k);
        const click = (dir) => sortByHeader(v, relIdx(), dir);
        const hiddenToo = async (why) => {
            const col = v._getColumns().find(c => c.dataKey === colKey());
            col.hidden = true;
            try { await zoteroOrder("Relevance hidden, " + why); }
            finally { col.hidden = false; }
            assert.equal(v.getSortField(), colKey(), why + ", shown again: Relevance again");
        };
        const recs = W._wvFdRecs;
        try {
            // Nothing saved, not computed yet: Zotero's order. Scores back: Relevance.
            unsave();
            W._wvFdRefresh = async () => {};   // no pass fills the stand-in
            W._wvFdRecs = new Map();
            await zoteroOrder("no sort saved, no scores yet");
            W._wvFdRecs = recs;
            assert.equal(v.getSortField(), colKey(), "scores back: Relevance again");
            assert.deepEqual(savedKeys(), [], "fixture: still nothing saved");
            await hiddenToo("no sort saved");
            // Relevance saved, not computed yet: the user's sort stays theirs, and a click on
            // the header moves the list (from 3e55e7ef to 2026-12-03 its arrow flipped and the
            // list did not).
            await click(-1);
            assert.deepEqual(savedKeys(), [colKey()], "fixture: Relevance saved");
            W._wvFdRecs = new Map();
            for (const asc of [true, false]) {
                await wvT.withPref("feeds.sortAscending", asc, async () => {
                    for (const dir of [1, -1]) {
                        await click(dir);
                        assert.equal(v.getSortField(), colKey(), "Relevance saved, no scores yet: the user's sort");
                        assert.equal(v.getSortDirection(), dir, "in the direction clicked, Feeds sort order ascending " + asc);
                        const now = rowIDs();
                        assert.isAbove(now.length, 1, "fixture: rows to order");
                        assert.deepEqual(now, now.slice().sort((a, b) => dir * (a - b)), "the list follows the click, " + dir);
                    }
                });
            }
            assert.equal(W._wvFdRecs.size, 0, "fixture: no scores all along");
            W._wvFdRecs = recs;
            assert.equal(v.getSortField(), colKey(), "scores back: still Relevance");
            await hiddenToo("Relevance saved");
        }
        finally {
            W._wvFdRecs = recs;
            delete W._wvFdRefresh;
            // As the test before left it: Relevance saved, most relevant first.
            await click(-1);
        }
    });

    it("the Why relevant section shows the reasons and the related papers of the library for a feed item, nothing for a library item", async function () {
        await showRow("L" + feedA.libraryID);
        await iv().selectItem(F1.id);
        const pane = win.document.getElementById("zotero-item-pane");
        const sec = await wvT.waitFor(() => {
            const s = pane && pane.querySelector('item-pane-custom-section[data-pane$="weavero-feeds"]');
            return s && !s.hidden ? s : null;
        }, 10000, 100);
        assert.ok(sec, "the section is shown for a feed item");
        // Its icon shows, in the header and in the side navigation (a single quote in
        // the icon's URI ended Zotero's url('...') and left both blank, 2026-11-22).
        const nav = pane.querySelector('item-pane-sidenav [data-pane$="weavero-feeds"]');
        const navImg = nav && win.getComputedStyle(nav.querySelector(".icon, image") || nav).backgroundImage;
        assert.ok(navImg && navImg !== "none", "the side navigation's icon: " + navImg);
        try { await pane.querySelector("item-details").scrollToPane(wv._wvFdSecKey, "instant"); } catch (e) {}
        const body = await wvT.waitFor(() => { const b = sec.querySelector(".wv-fd-sec"); return b && b.querySelector(".wv-fd-reason") ? b : null; }, 10000, 100);
        assert.ok(body, "reasons drawn");
        assert.ok(body.querySelector(".wv-fd-row[data-wv-fd-item='" + MINE.id + "']"), "MINE among the related papers");
        // MJT 2026-11-22: the reason no longer names the paper; the paper's row carries a tag,
        // each related row its own closeness (0-99), the rows closest first.
        const ownRow = body.querySelector(".wv-fd-row[data-wv-fd-item='" + MINE.id + "']");
        assert.ok(ownRow.querySelector(".wv-fd-reltag[data-wv-fd-tag='own']"), "MINE tagged as the user's paper");
        const ownReason = body.querySelector(".wv-fd-reason[data-wv-fd-kind='own']");
        assert.ok(ownReason && !ownReason.textContent.includes(MINE.getField("title")), "the reason does not repeat the title");
        // Split from the library's pane as Cited by (MJT 2026-11-22): the button whenever split can apply.
        const canSplit = !!wv._wvRefsCanSplit(wv._wvCbSecCtx(sec.querySelector(".body") || sec, F1, win.document));
        assert.equal(!!body.querySelector(".wv-fd-row [data-wv-fd-act='split']"), canSplit, "a Split button exactly when split can apply (" + canSplit + ")");
        // The row's buttons OVER the end of the text's first line, taking no room, on a cover with a
        // fade -- the References and Cited by rows' rule (MJT 2026-12-20 22:29, "The buttons should
        // appear on top of the text, not reserve space for them"; until then floated, b2d0789a2f):
        // the text keeps the same lines, word for word, with them and without them.
        {
            const fb = ownRow.querySelector(".wv-fd-btns"), ft = ownRow.querySelector(".wv-fd-text");
            assert.strictEqual(fb.parentNode, ownRow, "the row's, not in the text's box");
            assert.equal(win.getComputedStyle(fb).position, "absolute", "over the text, no room of their own");
            const textRects = () => {
                const out = [];
                const walker = win.document.createTreeWalker(ft, 4);
                let n;
                while ((n = walker.nextNode())) {
                    const rg = win.document.createRange();
                    rg.selectNodeContents(n);
                    for (const r of rg.getClientRects()) if (r.width > 0.5) out.push([r.left, r.top, r.right, r.bottom].map(v => Math.round(v * 2) / 2).join(","));
                }
                return out.join(" ");
            };
            const h0 = ownRow.getBoundingClientRect().height;
            InspectorUtils.addPseudoClassLock(ownRow, ":hover");
            try {
                assert.equal(win.getComputedStyle(fb).visibility, "visible", "shown on hover");
                const withB = textRects();
                fb.style.display = "none";
                let withoutB;
                try { withoutB = textRects(); }
                finally { fb.style.display = ""; }
                assert.equal(withB, withoutB, "the same line breaks with the buttons and without them");
                assert.approximately(ownRow.getBoundingClientRect().height, h0, 0.5, "the row keeps its height");
                const cs = win.getComputedStyle(fb);
                assert.include(cs.backgroundImage, "linear-gradient", "a cover: the row's tint over the pane's background");
                assert.notEqual(cs.backgroundColor, "rgba(0, 0, 0, 0)", "an opaque cover: " + cs.backgroundColor);
            }
            finally { InspectorUtils.removePseudoClassLock(ownRow, ":hover"); }
        }
        // A related row's ⋯ opens the references' one menu, with MINE's card
        // (refs.ts _wvRefsMenu) and its icon buttons at its foot (the citation popup's design,
        // MJT 2026-11-26): MINE has no file, so Show in Library, then Copy As.
        for (const open of [
            () => ownRow.querySelector(".wv-refs-btn[data-wv-fd-act='more']").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })),
        ]) {
            open();
            const m = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 50);
            assert.ok(m && m.querySelector(".wv-refs-card[data-wv-refs-card='" + MINE.id + "']"), "the menu, with MINE's card");
            const btns = Array.from(m.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > *")).map(c => c.getAttribute("data-wv-refs-act"));
            assert.deepEqual(btns, ["library", "copy-as"], "Show in Library and Copy As, the card's buttons, without a file");
            m.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), "closed");
        }
        // Its right-click: the plain menu of actions (row-menu.ts, MJT 2026-12-26).
        {
            ownRow.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 300, screenY: 300 }));
            const m = await wvT.waitFor(() => { const p = win.document.getElementById("wv-row-menu"); return p && p.state === "open" ? p : null; }, 5000, 50);
            assert.ok(m, "the right-click's menu");
            assert.isNull(m.querySelector(".wv-refs-card"), "no card");
            const acts = Array.from(m.children).filter(c => c.localName !== "menuseparator").map(c => c.getAttribute("data-wv-refs-act"));
            assert.includeMembers(acts, ["library", "copy-as"]);
            assert.notIncludeMembers(acts, ["tab", "split", "window", "viewer", "report"], "no file, and a feed's row reports nothing");
            m.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-row-menu"), 3000, 50), "closed");
        }
        const nums = [...body.querySelectorAll(".wv-fd-row .wv-fd-relscore")].map(e => Number(e.textContent));
        assert.isAbove(nums.length, 0, "related rows carry a closeness");
        for (const v of nums) assert.isTrue(v >= 0 && v <= 99, "0-99: " + v);
        for (let i = 1; i < nums.length; i++) assert.isAtLeast(nums[i - 1], nums[i], "closest first " + JSON.stringify(nums));
        assert.match(body.querySelector(".wv-fd-score").textContent, /\d/, "the score");
        const cs = win.getComputedStyle(body);
        assert.include(String(cs.contain), "inline-size", "contain: inline-size");
        // Item Links and Backlinks are not offered for a feed item (MJT 2026-11-22).
        for (const p of ["weavero-links", "weavero-backlinks"]) {
            assert.ok(await wvT.waitFor(() => { const s = pane.querySelector('item-pane-custom-section[data-pane$="' + p + '"]'); return !s || s.hidden; }, 5000, 100), p + " hidden for a feed item");
        }
        await showRow("L" + Zotero.Libraries.userLibraryID);
        await iv().selectItem(MINE.id);
        assert.ok(await wvT.waitFor(() => {
            const s = pane.querySelector('item-pane-custom-section[data-pane$="weavero-feeds"]');
            return !s || s.hidden;
        }, 5000, 100), "hidden for a library item");
    });

    // feeds-4 (review 2026-12-02): an unscored item A's async render awaited a pass,
    // then checked only that the body was still in the document and drew A -- over
    // B, selected meanwhile and drawn by the render (or by the pass's own refresh).
    it("Why relevant draws the item the pane shows, never an older one whose scoring ended later", async function () {
        for (const m of ["_wvFdSecRender", "_wvFdSecAsyncRender", "_wvFdSecBuild"]) wvT.method(m);
        const doc = win.document;
        const body = doc.createElement("div");
        body.hidden = true;
        doc.documentElement.appendChild(body);
        const W = /** @type {any} */ (wv);
        const recs = W._wvFdRecs;
        const drawn = [];
        /** @type {(v?: unknown) => void} */
        let release = () => {};
        W._wvFdSecBuild = (_b, _d, it) => { drawn.push(it.id); };
        W._wvFdRefresh = () => new Promise((r) => { release = r; });
        try {
            // A (F3) unscored, B (F2) scored.
            W._wvFdRecs = new Map(recs);
            W._wvFdRecs.delete(F3.id);
            assert.ok(W._wvFdRecs.get(F2.id), "B has a score");
            const pA = wv._wvFdSecAsyncRender({ body, item: F3, doc });
            // B selected: Zotero renders it.
            wv._wvFdSecRender({ body, item: F2, doc });
            wv._wvFdSecAsyncRender({ body, item: F2, doc });
            release();
            await pA;
            assert.deepEqual(drawn, [F2.id, F2.id], "B drawn, A never over it");
            // Nothing else drawn meanwhile: A's own scoring ends, A is drawn.
            drawn.length = 0;
            const pA2 = wv._wvFdSecAsyncRender({ body, item: F3, doc });
            release();
            await pA2;
            assert.deepEqual(drawn, [F3.id], "A drawn when it is still the one shown");
        }
        finally {
            delete W._wvFdSecBuild;
            delete W._wvFdRefresh;
            W._wvFdRecs = recs;
            body.remove();
        }
    });

    it("the lists are edited through the store, counted, exported as an alerts file and imported from Scholar alert lists", async function () {
        const s = await wv._wvFdSettingsGet();
        assert.deepEqual(s.myNames, ["Thoranel, M.-J."]);
        assert.equal(await wv._wvFdCountMine(["Thoranel, M.-J."]), 1, "the live count: MINE");
        assert.equal(await wv._wvFdCountMine(["Nobody, Z."]), 0);
        // The default file, made new: the run's profile holds no earlier one.
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "alerts.json"), { ignoreAbsent: true });
        const path = await wv._wvFdExport();
        const doc = JSON.parse(String(await Zotero.File.getContentsAsync(path)));
        assert.equal(doc.format, "alerts/1", "a new alerts file: the neutral stamp");
        assert.deepEqual(doc.followed_authors, [{ name: "Zed, Q.", enabled: true }]);
        assert.deepEqual(doc.keyword_alerts, [{ query: "leidenfrost -review", enabled: true }]);
        assert.deepEqual(doc.identity.names, ["Thoranel, M.-J."]);
        assert.deepEqual(doc.identity.surnames, ["Thoranel"]);
        // Written over an alerts file another tool owns: its stamp stays, what it resolved
        // stays, a disabled entry stays, an entry Weavero no longer lists goes.
        const pr = PathUtils.join(PathUtils.tempDir, "wv-fd-alerts-" + Date.now() + ".json");
        await IOUtils.writeUTF8(pr, JSON.stringify({ format: "example-tool/alerts/1", updated: "2026-11-01",
            followed_authors: [{ name: "Q. Zed", openalex: ["A123"], confidence: "high", enabled: true }, { name: "Gone Author", enabled: true }, { name: "Off Author", enabled: false }],
            cited_people: [], watched_works: [{ doi: "10.1103/physrevlett.94.184505", label: "Drop splashing", openalex: "W1", enabled: true }], keyword_alerts: [] }));
        await wv._wvFdSettingsSet({ watched: ["10.1103/PhysRevLett.94.184505  Drop splashing on a dry smooth surface"] });
        await wv._wvFdExport(pr);
        const d2 = JSON.parse(String(await Zotero.File.getContentsAsync(pr)));
        assert.equal(d2.format, "example-tool/alerts/1", "the stamp of the file written over, kept");
        assert.deepEqual(d2.followed_authors, [{ name: "Q. Zed", openalex: ["A123"], confidence: "high", enabled: true }, { name: "Off Author", enabled: false }]);
        assert.deepEqual(d2.watched_works, [{ doi: "10.1103/physrevlett.94.184505", label: "Drop splashing on a dry smooth surface", openalex: "W1", enabled: true }]);
        try { await IOUtils.remove(pr); } catch (e) {}
        await wv._wvFdSettingsSet({ watched: [] });
        const n = await wv._wvFdImportDoc({ source: "a test", alerts: [
            { account: "someone@example.org", number: 1, target: "author", name: "Ada Lovelace", type: "new articles", results: "" },
            { account: "someone@example.org", number: null, target: "author", name: "Zed, Q.", type: "unnumbered (type not given)", results: "" },
            { account: "someone@example.org", number: 2, target: "author", name: "Mette-Jane Thoranel", type: "new citations", results: "" },
            { account: "someone@example.org", number: 3, target: "paper", name: "Thin film formation during splashing of viscous liquids", type: "new citations", results: "" },
        ] });
        const s2 = await wv._wvFdSettingsGet();
        assert.deepEqual(s2.followed, ["Zed, Q.", "Ada Lovelace"], "added, no duplicate");
        assert.deepEqual(s2.citedPersons, ["Mette-Jane Thoranel"]);
        assert.deepEqual(s2.watched, ["Thin film formation during splashing of viscous liquids"]);
        assert.isAbove(n, 0);
        assert.notInclude(JSON.stringify(s2), "example.org", "no account copied");
        const raw = String(await Zotero.File.getContentsAsync(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "settings.json")));
        assert.include(raw, "Ada Lovelace", "persisted");
        // An alerts file imports too, whatever tool stamped it: its enabled entries.
        await wv._wvFdImportDoc({ format: "example-tool/alerts/1", followed_authors: [{ name: "Grace Hopper", enabled: true }, { name: "Disabled One", enabled: false }],
            cited_people: [], watched_works: [{ doi: "10.1/wv.x", label: "A watched paper", enabled: true }], keyword_alerts: [{ query: "splash crown", enabled: true }] });
        const s3 = await wv._wvFdSettingsGet();
        assert.include(s3.followed, "Grace Hopper");
        assert.notInclude(s3.followed, "Disabled One");
        assert.include(s3.watched, "10.1/wv.x A watched paper");
        assert.include(s3.alerts, "splash crown");
        // Another stamp is no alerts file: nothing of it is read.
        const nRefused = await wv._wvFdImportDoc({ format: "something/else/2", followed_authors: [{ name: "Refused Author", enabled: true }],
            cited_people: [], watched_works: [], keyword_alerts: [{ query: "refused query", enabled: true }] });
        assert.equal(nRefused, 0, "a file of another stamp adds nothing");
        const s4 = await wv._wvFdSettingsGet();
        assert.notInclude(s4.followed, "Refused Author");
        assert.notInclude(s4.alerts, "refused query");
        await wv._wvFdSettingsSet({ followed: ["Zed, Q."], watched: [], citedPersons: [], alerts: ["leidenfrost -review"] });
    });

    // The alerts file's stamp ("format"): "alerts/1", alone or after one prefix. The
    // stamp of a file written over is kept, so the tool that owns that file still
    // reads it (a tool may refuse any stamp but its own); a new file gets "alerts/1".
    it("the alerts file's stamp: any one-prefix alerts/1 is read and kept when written over; a new file gets alerts/1; another stamp is refused", async function () {
        const lists = { myNames: [], followed: ["Zed, Q."], alerts: [], watched: [], citedPersons: [] };
        const now = new Date("2026-11-28T12:00:00Z");
        assert.equal(L.wvFdExportDoc(lists, now).format, "alerts/1", "a new file: the neutral stamp");
        assert.equal(L.wvFdExportDoc(lists, now, null).format, "alerts/1", "no file before: the same");
        const owned = { format: "example-tool/alerts/1", followed_authors: [{ name: "Q. Zed", openalex: ["A1"], enabled: true }], tool_setting: 3 };
        const over = L.wvFdExportDoc(lists, now, owned);
        assert.equal(over.format, "example-tool/alerts/1", "written over: the file's stamp kept");
        assert.deepEqual(over.followed_authors, [{ name: "Q. Zed", openalex: ["A1"], enabled: true }], "and what that tool resolved");
        assert.equal(over.tool_setting, 3, "and the tool's own fields");
        assert.equal(owned.format, "example-tool/alerts/1", "the file read is not changed");
        assert.equal(L.wvFdExportDoc(lists, now, { format: "alerts/1" }).format, "alerts/1", "a neutral file stays neutral");
        assert.equal(L.wvFdExportDoc(lists, now, { format: "Example-Tool/Alerts/1" }).format, "Example-Tool/Alerts/1", "kept as written");
        const foreign = L.wvFdExportDoc(lists, now, { format: "something/else/2", followed_authors: [{ name: "Q. Zed", openalex: ["A9"], enabled: true }], tool_setting: 3 });
        assert.equal(foreign.format, "alerts/1", "another stamp: written as a new file");
        assert.deepEqual(foreign.followed_authors, [{ name: "Zed, Q.", enabled: true }], "nothing of it merged");
        assert.notProperty(foreign, "tool_setting");
        // Reading: the same stamps, no other.
        const read = (format) => L.wvFdImportAlerts({ format, followed_authors: [{ name: "Grace Hopper", enabled: true }] }).followed;
        for (const ok of ["alerts/1", "example-tool/alerts/1", "Example-Tool/Alerts/1", "tool_2.x/alerts/1"]) assert.deepEqual(read(ok), ["Grace Hopper"], "read: " + ok);
        for (const bad of ["something/else/2", "example-tool/alerts/2", "alerts/2", "alerts/10", "a/b/alerts/1", "/alerts/1", "example tool/alerts/1", "alerts/1/", "", null, 1]) {
            assert.deepEqual(read(bad), [], "refused: " + JSON.stringify(bad));
        }
        // On disk, through the module: a new file, then one another tool owns.
        const fresh = PathUtils.join(PathUtils.tempDir, "wv-fd-fresh-" + Date.now() + ".json");
        const tool = PathUtils.join(PathUtils.tempDir, "wv-fd-tool-" + Date.now() + ".json");
        try {
            await wv._wvFdExport(fresh);
            assert.equal(JSON.parse(String(await Zotero.File.getContentsAsync(fresh))).format, "alerts/1", "a new file on disk");
            await IOUtils.writeUTF8(tool, JSON.stringify({ format: "example-tool/alerts/1", followed_authors: [], cited_people: [], watched_works: [], keyword_alerts: [] }));
            await wv._wvFdExport(tool);
            assert.equal(JSON.parse(String(await Zotero.File.getContentsAsync(tool))).format, "example-tool/alerts/1", "written over on disk: the stamp kept");
            await IOUtils.writeUTF8(tool, JSON.stringify({ format: "something/else/2", followed_authors: [] }));
            await wv._wvFdExport(tool);
            assert.equal(JSON.parse(String(await Zotero.File.getContentsAsync(tool))).format, "alerts/1", "a file of another stamp, written over as a new one");
        }
        finally {
            for (const p of [fresh, tool]) { try { await IOUtils.remove(p); } catch (e) {} }
        }
    });

    // feeds-1 (review 2026-12-02): a settings.json the OS refused to read (an antivirus
    // or a sync tool holding it) was taken for empty lists and cached; the next change
    // in Settings wrote the WHOLE file with that one list. The same for alerts.json at
    // an export. Now an unreadable file is never cached nor written over: the read is
    // retried on the store's schedule, then the call rejects and nothing is written.
    // Review j7-upgrade 6 (2026-12-24): the empty mark was written over the one that could not be read.
    it("the move's mark that cannot be read is not taken for none: nothing is written over it, and it counts once read", async function () {
        this.timeout(30000);
        const dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds");
        const sPath = PathUtils.join(dir, "settings.json"), mPath = PathUtils.join(dir, "move.json");
        const had = {};
        for (const p of [sPath, mPath]) had[p] = await IOUtils.exists(p) ? await IOUtils.readUTF8(p) : null;
        const mark = { v: 1, at: "2026-12-20T10:00:00.000Z", starred: ["wv-test-star"], created: [], forms: [], ask: [], seen: ["WV-TEST Name"] };
        const ZF = /** @type {any} */ (Zotero.File), origGet = ZF.getContentsAsync;
        // The page's own reads meanwhile, over before the next test: they would leave these lists in it.
        const get = wv._wvFdSettingsGet, reads = /** @type {Promise<any>[]} */ ([]);
        wv._wvFdSettingsGet = function () { const r = get.call(this); reads.push(r.catch(() => {})); return r; };
        try {
            await wvT.lib().wvStoreChain(sPath);
            await IOUtils.writeUTF8(sPath, JSON.stringify({ v: 1, myNames: [], followed: [], alerts: [], watched: [], citedPersons: [] }));   // as 1.3.x writes it
            await IOUtils.writeUTF8(mPath, JSON.stringify({ v: 1, move: mark }));
            wv._wvFdSettings = null;
            ZF.getContentsAsync = async function (p, ...rest) { if (String(p) === mPath) throw new Error("EBUSY (simulated)"); return origGet.call(this, p, ...rest); };
            try { await wv._wvFdMarkEnsure(); } catch (e) {}
            ZF.getContentsAsync = origGet;
            await wvT.lib().wvStoreChain(mPath);
            assert.deepEqual(JSON.parse(await IOUtils.readUTF8(mPath)).move, mark, "the mark on disk is the user's");
            assert.deepEqual((await wv._wvFdSettingsGet()).move, mark, "and it is there at the next look");
        }
        finally {
            ZF.getContentsAsync = origGet;
            delete wv._wvFdSettingsGet;
            await Promise.all(reads);
            for (const p of [sPath, mPath]) { await wvT.lib().wvStoreChain(p); if (had[p] === null) await IOUtils.remove(p, { ignoreAbsent: true }); else await IOUtils.writeUTF8(p, had[p]); }
            wv._wvFdSettings = null;
        }
    });

    it("an unreadable settings file is not taken for empty lists nor written over; so for alerts.json", async function () {
        this.timeout(30000);
        const dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds");
        const sPath = PathUtils.join(dir, "settings.json");
        await wv._wvFdSettingsSet({ myNames: ["Thoranel, M.-J."], followed: ["Zed, Q.", "Kept, K."], alerts: ["leidenfrost -review"], watched: [], citedPersons: [] });
        const before = String(await Zotero.File.getContentsAsync(sPath));
        const ZF = /** @type {any} */ (Zotero.File);
        const origGet = ZF.getContentsAsync;
        let refused = 0;
        const lock = (path) => {
            ZF.getContentsAsync = async function (p, ...rest) {
                if (String(p) === path) { refused++; throw new Error("NotReadableError: the file is held by another process (test)"); }
                return origGet.call(this, p, ...rest);
            };
        };
        try {
            wv._wvFdSettings = null;   // a fresh start: nothing cached yet
            lock(sPath);
            let err = null;
            try { await wv._wvFdSettingsGet(); } catch (e) { err = e; }
            assert.ok(err, "the read rejects: no empty lists");
            assert.ok(err && err.wvFdUnreadable, "marked unreadable");
            assert.isAbove(refused, 2, "read again on the store's schedule before giving up");
            assert.isNotOk(wv._wvFdSettings, "nothing cached");
            let setErr = null;
            try { await wv._wvFdSettingsSet({ followed: ["Only, O."] }); } catch (e) { setErr = e; }
            assert.ok(setErr, "a change refuses to write");
            let expErr = null;
            try { await wv._wvFdExport(PathUtils.join(PathUtils.tempDir, "wv-fd-never-" + Date.now() + ".json")); } catch (e) { expErr = e; }
            assert.ok(expErr, "an export refuses too");
            ZF.getContentsAsync = origGet;
            assert.equal(String(await Zotero.File.getContentsAsync(sPath)), before, "the file on disk is untouched");
            // Readable again: the lists come back whole, and a change keeps the others.
            const s = await wv._wvFdSettingsGet();
            assert.deepEqual(s.followed, ["Zed, Q.", "Kept, K."], "the real lists");
            await wv._wvFdSettingsSet({ watched: ["10.1/wv.kept"] });
            const after = JSON.parse(String(await Zotero.File.getContentsAsync(sPath)));
            assert.deepEqual(after.followed, ["Zed, Q.", "Kept, K."], "the other lists kept on disk");
            // alerts.json held at the export: refused, the file kept as it was.
            const ap = PathUtils.join(PathUtils.tempDir, "wv-fd-held-" + Date.now() + ".json");
            const owned = JSON.stringify({ format: "example-tool/alerts/1", followed_authors: [{ name: "Q. Zed", openalex: ["A1"], enabled: true }] });
            await IOUtils.writeUTF8(ap, owned);
            lock(ap);
            let aErr = null;
            try { await wv._wvFdExport(ap); } catch (e) { aErr = e; }
            ZF.getContentsAsync = origGet;
            assert.ok(aErr, "an unreadable alerts file is not written over");
            assert.equal(String(await IOUtils.readUTF8(ap)), owned, "its content kept");
            try { await IOUtils.remove(ap); } catch (e) {}
            // A MISSING settings file is still empty lists (a first start).
            const bak = sPath + ".wvtest-" + Date.now();
            await IOUtils.move(sPath, bak);
            try {
                wv._wvFdSettings = null;
                const e0 = await wv._wvFdSettingsGet();
                assert.deepEqual(e0.followed, [], "no file: empty lists");
            }
            finally {
                wv._wvFdSettings = null;
                await IOUtils.move(bak, sPath, { noOverwrite: false });
            }
        }
        finally {
            ZF.getContentsAsync = origGet;
            wv._wvFdSettings = null;
            await wv._wvFdSettingsSet({ myNames: ["Thoranel, M.-J."], followed: ["Zed, Q."], alerts: ["leidenfrost -review"], watched: [], citedPersons: [] });
        }
    });

    // safety-4 (review 2026-12-02): the store swallowed a failed write and Export
    // returned the path, so Settings said "Written: <path>" with no file there.
    it("an export that cannot be written rejects with the path and the reason, never 'written'", async function () {
        this.timeout(20000);
        const blocker = PathUtils.join(PathUtils.tempDir, "wv-fd-blocker-" + Date.now());
        await IOUtils.writeUTF8(blocker, "a file where a folder should be");
        const target = PathUtils.join(blocker, "alerts.json");
        try {
            let err = null, got = null;
            try { got = await wv._wvFdExport(target); } catch (e) { err = e; }
            assert.isNull(got, "no path returned");
            assert.ok(err && err.wvFdNotWritten === target, "rejected, marked with the path");
            assert.ok(err.message, "and the reason");
            assert.isFalse(await IOUtils.exists(target));
        }
        finally {
            try { await IOUtils.remove(blocker, { ignoreAbsent: true }); } catch (e) {}
        }
    });

    // ---- UNPROVEN in the review of 2026-12-02 (feeds-3, feeds-9): checks only, no code change.
    // Each fails if the fault exists; the workstation run decides.

    /** Scores of `its` replaced (fresh record objects) in a copy of the scores; returns the restore. */
    function withScores(pairs) {
        const W = /** @type {any} */ (wv);
        const recs = W._wvFdRecs;
        const m = new Map(recs);
        for (const [it, score] of pairs) {
            const r = m.get(it.id) || { g: "", score: 0, inLib: false, libIDs: [], reasons: [], rel: [] };
            m.set(it.id, Object.assign({}, r, { score }));
        }
        W._wvFdRecs = m;
        return () => { W._wvFdRecs = recs; };
    }

    // feeds-3: _wvFdRefreshViews re-sorts a feed view after a pass with no filter call. Under a
    // filter chip the rows the user sees must stay the filter's: the same items, none of
    // those the chip hides, in the new order.
    it("feeds-3 (check): a re-sort after a pass under a filter chip keeps the filter's rows, in the new order", async function () {
        await showRow("L" + feedA.libraryID);
        const v = iv();
        assert.equal(v.getSortField(), colKey(), "fixture: sorted by Relevance");
        const inWin = (fn) => wv._wvWithFilterWin(win, fn);
        try {
            inWin(() => {
                wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { feedNotInLibrary: true })], activeGroupIndex: 0 };
                wv._renderFilterBar();
                wv._applyItemsListFilter({ deliberate: true });
            });
            assert.ok(await wvT.waitFor(() => rowIDs().length && !rowIDs().includes(F2.id), 10000, 100), "fixture: the chip hides F2 (" + JSON.stringify(rowIDs()) + ")");
            const before = rowIDs().slice().sort((a, b) => a - b);
            // New scores that turn the order around: F3 first, F1 last.
            const restore = withScores([[F3, 99], [F1, 1], [F4, 50], [F5, 40], [F6, 30]]);
            try {
                wv._wvFdRefreshViews(true);
                assert.ok(await wvT.waitFor(() => rowIDs()[0] === F3.id, 10000, 100), "re-sorted: F3 first (" + JSON.stringify(rowIDs()) + ")");
                await wvT.sleep(500); // fixed-wait: a late re-apply or a second paint of the rows lands within this
                const after = rowIDs();
                assert.notInclude(after, F2.id, "the chip still hides F2: " + JSON.stringify(after));
                assert.deepEqual(after.slice().sort((a, b) => a - b), before, "the same rows as before the re-sort");
                const scores = after.map(x => (wv._wvFdRecOf(x) || { score: -1 }).score);
                for (let i = 1; i < scores.length; i++) assert.isAtLeast(scores[i - 1], scores[i], "in the new order: " + JSON.stringify(scores));
            }
            finally { restore(); wv._wvFdRefreshViews(true); }
        }
        finally {
            try { inWin(() => wv._clearAllFilters()); } catch (e) {}
        }
    });

    // rev-feeds 4 (2026-12-23): a feed item not scored yet passes the filter; once a pass finds it in a library it
    // must go, whatever the list is sorted by. A NEW item: the filter keeps its verdicts until an item changes, so
    // F2 with its score taken away stays hidden as before.
    for (const sorted of ["Relevance", "another column"]) {
        it("a paper found in the library by a pass leaves the \"not in your library\" list (sorted by " + sorted + ")", async function () {
            await showRow("L" + feedA.libraryID);
            const v = iv();
            const inWin = (fn) => wv._wvWithFilterWin(win, fn);
            // Weavero's own wrapper sits on the view: put back as it was, never deleted.
            const sortWas = Object.getOwnPropertyDescriptor(v, "getSortField");
            // Only this test's passes: the new item's own comes 3 s after it, on a timer.
            await wv._wvFdRefresh("spec");
            const passWas = Object.getOwnPropertyDescriptor(wv, "_wvFdRefresh"), pass = wv._wvFdRefresh;
            wv._wvFdRefresh = (why, opts) => why === "spec" ? pass.call(wv, why, opts) : Promise.resolve();
            let N = null;
            try {
                if (sorted !== "Relevance") v.getSortField = () => "title";
                inWin(() => {
                    wv._filterState = { groups: [Object.assign(wv._emptyFilterGroup(), { feedNotInLibrary: true })], activeGroupIndex: 0 };
                    wv._renderFilterBar();
                    wv._applyItemsListFilter({ deliberate: true });
                });
                assert.ok(await wvT.waitFor(() => rowIDs().length && !rowIDs().includes(F2.id), 10000, 100), "fixture: the filter hides F2 (" + JSON.stringify(rowIDs()) + ")");
                N = await feedItem(feedA, { title: "Splashing of viscous drops on thin liquid films", DOI: "10.9999/WV.FEEDS.LIB1", date: "2026-11-03" }, [["Kim", "A."]]);
                assert.ok(await wvT.waitFor(() => rowIDs().includes(N.id), 10000, 100), "fixture: not scored yet, the new item is listed (" + JSON.stringify(rowIDs()) + ")");
                await wvT.sleep(3500); // fixed-wait: the filter's re-applies after the add (350 + 450 + 800 + 1400 ms) are over before the scoring
                assert.include(rowIDs(), N.id, "fixture: still listed");
                await wv._wvFdRefresh("spec", { ids: [N.id] });
                assert.isTrue(wv._wvFdRecOf(N.id).inLib, "fixture: the pass found it in the library");
                assert.ok(await wvT.waitFor(() => rowIDs().length && !rowIDs().includes(N.id), 10000, 100), "the new item goes: " + JSON.stringify(rowIDs()));
                assert.include(rowIDs(), F1.id, "the others stay");
            }
            finally {
                delete v.getSortField;
                if (sortWas) Object.defineProperty(v, "getSortField", sortWas);
                delete wv._wvFdRefresh;
                if (passWas) Object.defineProperty(wv, "_wvFdRefresh", passWas);
                try { inWin(() => wv._clearAllFilters()); } catch (e) {}
                if (N) await N.eraseTx();
                await wv._wvFdRefresh("spec");
            }
        });
    }

    it("an import the disk refused is not said to be done, and leaves the lists as they were (rev-feeds 8)", async function () {
        const p = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "settings.json");
        const before = JSON.stringify(await wv._wvFdSettingsGet());
        await IOUtils.makeDirectory(p + ".tmp", { ignoreExisting: true });
        let err = null, n = null;
        try { n = await wv._wvFdImportDoc({ alerts: [{ name: "Wvfimp, Ida", target: "author", type: "new articles" }] }); }
        catch (e) { err = e; }
        finally { await IOUtils.remove(p + ".tmp", { recursive: true, ignoreAbsent: true }); }
        assert.isNull(n, "no count of entries added");
        assert.ok(err, "it fails");
        assert.equal(JSON.stringify(await wv._wvFdSettingsGet()), before, "the lists as they were");
    });

    // feeds-9: the same re-sort must not scroll the list back to the selected row (the user
    // reading elsewhere in a long feed). A long feed of its own, its scores set here.
    it("feeds-9 (check): a re-sort after a pass leaves the list where the user scrolled it", async function () {
        const feedC = await makeFeed("WV-TEST long feed");
        try {
            const items = [];
            for (let i = 0; i < 80; i++) items.push(await feedItem(feedC, { title: "Long feed paper number " + i + " on drop impact", date: "2026-10-" + String(1 + (i % 28)).padStart(2, "0") }, [["Long" + i, "L."]]));
            await wv._wvFdRefresh("spec");
            await showRow("L" + feedC.libraryID);
            const v = iv();
            assert.equal(v.getSortField(), colKey(), "fixture: sorted by Relevance");
            const restore = withScores(items.map((it, i) => [it, 10 + i]));
            try {
                await v.sort();
                const ids = rowIDs();
                assert.equal(ids[0], items[79].id, "fixture: the highest score first");
                // The selection near the bottom, then the list scrolled back to the top by the user.
                const sel = items[5];
                await v.selectItem(sel.id);
                // The windowed list's own scroller (components/windowed-list.js targetElement).
                const scroller = v.tree._jsWindow.targetElement;
                assert.ok(scroller, "fixture: the list's scroller");
                scroller.scrollTop = 0;
                assert.ok(await wvT.waitFor(() => scroller.scrollTop === 0, 3000, 50), "fixture: the list at the top");
                const rowH = v.tree._rowHeight || 20;
                assert.isAbove(scroller.scrollHeight, scroller.clientHeight + 10 * rowH, "fixture: a list taller than its view (" + scroller.scrollHeight + " / " + scroller.clientHeight + ")");
                // A pass that moves scores (no row the user sees changes place at the top).
                const restore2 = withScores(items.map((it, i) => [it, 10 + i + (i === 6 ? 0.5 : 0)]));
                try {
                    wv._wvFdRefreshViews(true);
                    await wvT.sleep(800); // fixed-wait: the re-sort and Zotero's selection restore land within this
                    assert.equal(scroller.scrollTop, 0, "the list stays where the user scrolled it (scrollTop " + scroller.scrollTop + ")");
                    assert.deepEqual(v.getSelectedItems(true), [sel.id], "the selection kept");
                }
                finally { restore2(); }
            }
            finally { restore(); wv._wvFdRefreshViews(true); }
        }
        finally {
            try { await showRow("L" + feedA.libraryID); } catch (e) {}
            try { await feedC.eraseTx(); } catch (e) {}
        }
    });

    it("asks nothing of the network and writes nothing to any library", async function () {
        const calls = [];
        const H = Zotero.HTTP;
        const origReq = H.request;
        const wins = [win, globalThis];
        const origFetch = wins.map(w => w.fetch);
        H.request = function () { calls.push("HTTP " + arguments[1]); return origReq.apply(this, /** @type {any} */ (arguments)); };
        wins.forEach((w, i) => { w.fetch = function () { calls.push("fetch " + arguments[0]); return origFetch[i].apply(this, arguments); }; });
        try {
            await wv._wvFdRefresh("spec-network", { rebuild: true });
            await showRow("L" + feedA.libraryID);
            await iv().selectItem(F7.id);
            await wvT.sleep(800);
        }
        finally {
            H.request = origReq;
            wins.forEach((w, i) => { w.fetch = origFetch[i]; });
        }
        assert.deepEqual(calls, [], "no request");
        await showRow("L" + Zotero.Libraries.userLibraryID);
        assert.equal(await fingerprint(), fpBefore, "the libraries unchanged");
    });

    // feeds-2 (review 2026-12-02): the signature counted every row of `items`, so a
    // highlight, a note or a tag rebuilt the whole index and scored every feed item
    // again; and the pass was due a minute after the FIRST change. (After the
    // "writes nothing to any library" test: this one changes the library.)
    it("only a change to what the scores read rebuilds the index; it is looked at a minute after the LAST change", async function () {
        this.timeout(60000);
        for (const m of ["_wvFdLibCheck", "_wvFdLibChanged", "_wvFdSig"]) wvT.method(m);
        // The queue emptied first: the items earlier specs made and erased wait in it for a
        // quiet minute, and above 400 of them a look takes everything as changed (_wvFdLibCheck).
        const left = wv._wvFdLibIds ? wv._wvFdLibIds.size : 0;
        await wv._wvFdLibCheck();
        await wv._wvFdRefresh("spec-f2");
        const sig0 = await wv._wvFdSig();
        const ix0 = wv._wvFdIx;
        assert.ok(ix0, "an index");
        // A child note and a tag on a library paper: Zotero notifies, nothing the score reads moved.
        const note = new Zotero.Item("note");
        note.libraryID = LIB2.libraryID;
        note.parentID = LIB2.id;
        note.setNote("<p>a note on LIB2</p>");
        await note.saveTx();
        made.push(note);
        LIB2.addTag("wv-f2-tag");
        await LIB2.saveTx();
        assert.ok(await wvT.waitFor(() => !!(wv._wvFdLibIds && wv._wvFdLibIds.has(LIB2.id)), 5000, 20), "a regular item is looked at");
        assert.isNotOk(wv._wvFdLibIds.has(note.id), "a note is not");
        const at1 = wv._wvFdLibAt;
        assert.isAbove(at1, Date.now() + 30000, "about a minute away");
        await wvT.sleep(300); // fixed-wait: a later change must land at a later clock time
        LIB2.addTag("wv-f2-tag2");
        await LIB2.saveTx();
        assert.ok(await wvT.waitFor(() => wv._wvFdLibAt > at1, 5000, 20), "due a minute after the LAST change, not the first");
        const queued = wv._wvFdLibIds ? wv._wvFdLibIds.size : 0;
        assert.isFalse(await wv._wvFdLibCheck(), "a tag is no change for the scores (" + queued + " queued, " + left + " left by earlier tests)");
        assert.equal(await wv._wvFdSig(), sig0, "the signature holds");
        await wv._wvFdRefresh("spec-f2-after-tag");
        assert.strictEqual(wv._wvFdIx, ix0, "the index is not built again");
        // A feed item read again with its data unchanged keeps its record; one whose
        // data changed is scored again.
        const r1 = rec(F1), r3 = rec(F3);
        F3.setField("title", F3.getField("title") + " revisited");
        await F3.saveTx();
        await wv._wvFdRefresh("spec-f2-feed", { ids: [F1.id, F3.id] });
        assert.strictEqual(rec(F1), r1, "an unchanged feed item is not scored again");
        assert.notStrictEqual(rec(F3), r3, "a feed item whose data changed is");
        // A title change: the score reads it.
        const title = LIB2.getField("title");
        LIB2.setField("title", title + " (revised)");
        await LIB2.saveTx();
        try {
            assert.isTrue(await wv._wvFdLibCheck(), "a title change is one");
            assert.notEqual(await wv._wvFdSig(), sig0, "the signature moved");
        }
        finally {
            LIB2.setField("title", title);
            await LIB2.saveTx();
            await wv._wvFdLibCheck();
            await wv._wvFdRefresh("spec-f2-end");
        }
    });

    it("switched off, Zotero's own feed order is back and nothing of the feature is left; on again, all of it", async function () {
        await showRow("L" + feedA.libraryID);
        // feeds-8 (review 2026-12-02): off kept the index and the scores in memory
        // until a restart, and a pending scores.json write still landed after.
        const W = /** @type {any} */ (wv);
        await wv._wvFdRefresh("spec-f8");
        // Start from no pending write, so the one checked below is this test's: a write
        // armed earlier (the previous test's last pass) keeps its own time, and
        // _wvFdSaveSoon leaves it; once due before the switch lands, it reached the stub
        // and counted as a write after the switch (flake 2026-12-13, xloop3g Z10, no lag).
        // That earlier write is made now, as destroy() makes a pending one, not dropped:
        // scores.json keeps the previous test's scores (rc.11 review, minor 6, 2026-12-19).
        if (W._wvFdSaveT) {
            L.wvClearTimeout(W._wvFdSaveT); W._wvFdSaveT = null;
            await W._wvFdSave();
        }
        let saves = 0;
        W._wvFdSave = () => { saves++; return Promise.resolve(); };
        W._wvFdSaveSoon();
        assert.ok(W._wvFdSaveT, "a write of the scores pending");
        try {
            await wvT.withPref("weavero.enableFeeds", false, async () => {
                assert.ok(await wvT.waitFor(() => !W._wvFdIx && !W._wvFdRecs, 5000, 50), "the index and the scores freed");
                assert.isNotOk(W._wvFdSaveT, "the pending write cancelled");
                await wvT.sleep(5500); // fixed-wait: the scores' write delay (SAVE_MS, 5 s) must pass for a forgotten write to show
                assert.equal(saves, 0, "scores.json not written after the switch");
            });
        }
        finally { delete W._wvFdSave; }
        assert.ok(await wvT.waitFor(() => !!(W._wvFdRecs && wv._wvFdRecOf(F1.id)), 30000, 100), "on again: the scores back");
        await wvT.withPref("weavero.enableFeeds", false, async () => {
            assert.ok(await wvT.waitFor(() => !wv._wvFdColKey, 5000, 50), "the column unregistered");
            assert.isNotOk(wv._wvFdLibColKey, "the In Library column unregistered");
            const v = iv();
            assert.ok(await wvT.waitFor(() => v.getSortField() === "id", 5000, 50), "Zotero's own feed sort field");
            assert.isFalse(!!v.isSortable, "not sortable, as Zotero has it");
            assert.isFalse(Object.prototype.hasOwnProperty.call(v, "getSortField"), "no own getSortField left");
            const P = /** @type {any} */ (Zotero).CollectionTreeRow.prototype;
            assert.isFalse(!!(P._wvWraps && P._wvWraps.isSortable), "isSortable given back");
            assert.isNotOk(wv._wvFdSecKey, "the section unregistered");
            const IP = win.customElements.get("item-pane");
            assert.isFalse(!!(IP && IP.prototype._wvWraps && IP.prototype._wvWraps.renderFeedHead), "the item pane's feed head given back");
            assert.isNull(win.document.querySelector(".wv-fd-badge"), "no badge left");
            assert.isNull(win.document.getElementById("wv-fd-badge-card"), "no card left");
            const sorted = rowIDs();
            const byId = sorted.slice().sort((a, b) => (Zotero.Prefs.get("feeds.sortAscending") ? a - b : b - a));
            assert.deepEqual(sorted, byId, "Zotero's order: by id");
        });
        const back = await wvT.waitFor(() => !!wv._wvFdColKey && iv().getSortField() === wv._wvFdColKey, 8000, 50);
        const v2 = iv();
        assert.ok(back, "on again: the column sorts " + JSON.stringify({ key: wv._wvFdColKey, on: wv._wvFdOn(), sf: v2.getSortField(), wraps: Object.keys(v2._wvWraps || {}),
            cols: v2._getColumns().map(c => c.dataKey + (c.hidden ? "(h)" : "") + (c.sortDirection ? "(" + c.sortDirection + ")" : "")), sorted: v2._sortedColumn && v2._sortedColumn.dataKey,
            prefs: Object.keys(v2._getColumnPrefs ? v2._getColumnPrefs() : {}) }));
        await showRow("L" + Zotero.Libraries.userLibraryID);
    });

    // Merge review 2026-12-04 (trial1202): Feeds off then on in the same session left an open
    // feed view in Zotero's order. Off frees the scores (_wvFdStop, feeds-8); on again, the
    // views were wired and sorted before the scores were read back, so _wvFdEnsureSort found
    // none and dropped Relevance; the pass that reads them found nothing new to score and
    // sorted nothing. The rows themselves are checked -- never through getSortField(), whose
    // answer sets the column without sorting a row.
    it("off then on in the same session: an open feed view is sorted by Relevance again, with no click", async function () {
        this.timeout(60000);
        const W = /** @type {any} */ (wv);
        await showRow("L" + feedA.libraryID);
        await wv._wvFdRefresh("spec-onoff");
        // scores.json as memory holds them: on again, the pass then finds nothing to score
        // (the case in which nothing sorted the view again).
        await W._wvFdSave();
        const score = new Map(rowIDs().map(id => [id, (wv._wvFdRecOf(id) || { score: -1 }).score]));
        const byRelevance = (ids) => ids.every((id, i) => !i || score.get(ids[i - 1]) >= score.get(id));
        await wvT.withPref("weavero.enableFeeds", false, async () => {
            assert.ok(await wvT.waitFor(() => !W._wvFdRecs && !wv._wvFdColKey, 5000, 50), "off: the scores freed, the column gone");
            const zot = await wvT.waitFor(() => { const ids = rowIDs(); return ids.length > 1 && !byRelevance(ids) ? ids : null; }, 5000, 50);
            assert.ok(zot, "fixture: off, Zotero's order is not the Relevance order " + JSON.stringify(rowIDs().map(id => score.get(id))));
        });
        const ok = await wvT.waitFor(() => (W._wvFdRecs && wv._wvFdColKey && byRelevance(rowIDs())) || null, 15000, 100);
        assert.ok(ok, "on again: the rows by Relevance, most relevant first " + JSON.stringify({ scores: rowIDs().map(id => score.get(id)), recs: !!W._wvFdRecs, key: wv._wvFdColKey }));
        await showRow("L" + Zotero.Libraries.userLibraryID);
    });
});
