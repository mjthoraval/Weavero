// counts140: the citation alerts and the watched papers count in the Feeds ranking, its reasons,
// its related papers and the alerts file, as the followed researchers do, by default (MJT
// 2026-12-19 22:10, voice, relayed: "Tu peux faire par defaut que ca compte de partout"). One
// person, one paper, counts once. The pure rules: test/unit/feeds-counts.unit.ts.
/* global wvT, assert */

describe("Weavero — Feeds: citation alerts and watched papers count everywhere (counts140)", function () {
    this.timeout(300000);
    let wv, win, feed = null, savedSettings = null, alertsPath = null;
    const made = [];
    let W, G1, G2, G3, G4, G5, G6;
    const WDOI = "10.9999/wv.counts.w1";
    const WTITLE = "Capillary rise of a wetting liquid in a tapered glass tube";
    const ONLYTITLE = "Drop impact on a soap film suspended in a wire frame";
    const FILLER = [
        "Rayleigh-Plateau instability of a liquid jet in air", "Marangoni flows in evaporating sessile drops",
        "Turbulent boundary layers over rough walls", "Elastic sheets wrinkling under tension",
        "Granular avalanches on inclined planes", "Thermal convection in a rotating cylinder",
    ];

    async function article(fields, creators) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators(creators.map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function feedItem(fields, creators) {
        const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        it.libraryID = feed.libraryID;
        it.guid = "wv-counts-" + Zotero.Utilities.randomString();
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators(creators.map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
        await it.saveTx();
        return it;
    }
    const rec = (it) => wv._wvFdRecOf(it.id);
    const kinds = (it) => rec(it).reasons.map((r) => r.k);
    const reason = (it, k) => rec(it).reasons.find((r) => r.k === k);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvFdSettingsGet", "_wvFdSettingsSet", "_wvFdRefresh", "_wvFdRecOf", "_wvFdExport"]) wvT.method(m);
        win = Zotero.getMainWindow();
        savedSettings = JSON.parse(JSON.stringify(await wv._wvFdSettingsGet()));
        W = await article({ title: WTITLE, DOI: WDOI, date: "2020", publicationTitle: "Journal of Test Fluid Mechanics",
            abstractNote: "A wetting liquid rises in a tapered glass tube by capillarity; the meniscus slows as the tube narrows and the rise stops at a height set by the taper." },
        [["Watcher", "Wanda"]]);
        for (let i = 0; i < FILLER.length; i++) {
            await article({ title: FILLER[i], date: String(2010 + i), publicationTitle: "Soft Test Matter", abstractNote: FILLER[i] + ": experiments and a model." }, [["Filler" + i, "F."]]);
        }
        await wv._wvFdSettingsSet({
            myNames: [], alerts: [],
            followed: ["Zed, Q."],
            // "Cee, Dora" twice (two spellings), and Zed, who is followed already.
            citedPersons: ["Cee, Dora", "D. Cee", "Zed, Quentel"],
            // W twice (a DOI line and a DOI + title line), and a paper no library holds.
            watched: [WDOI, WDOI.toUpperCase() + " " + WTITLE, ONLYTITLE],
        });
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "WV-TEST counts feed";
        feed.description = "";
        feed.url = "https://wv-counts-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60;
        feed.cleanupReadAfter = 60;
        feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        G1 = await feedItem({ title: "Granular jets from a collapsing cavity", date: "2026-12-01" }, [["Cee", "D."], ["Nobody", "N."]]);
        G2 = await feedItem({ title: "Lattice gauge theory at finite density", date: "2026-12-02" }, [["Zed", "Quentel"]]);
        G3 = await feedItem({ title: WTITLE, DOI: WDOI, date: "2026-12-03" }, [["Watcher", "W."]]);
        G4 = await feedItem({ title: ONLYTITLE, date: "2026-12-04" }, [["Other", "O."]]);
        G5 = await feedItem({ title: "Capillary rise of a wetting liquid in a narrowing glass tube", date: "2026-12-05",
            abstractNote: "The meniscus of a wetting liquid rising by capillarity in a tapered tube slows where the tube narrows; the rise stops at a height set by the taper." },
        [["Someone", "S."]]);
        G6 = await feedItem({ title: "Quantum chromodynamics on a lattice at finite baryon density", date: "2026-12-06", abstractNote: "Lattice gauge theory with quarks." }, [["Nobody", "N."]]);
        await wv._wvFdRefresh("spec-counts", { rebuild: true });
        for (const it of [G1, G2, G3, G4, G5, G6]) assert.ok(rec(it), "scored: " + it.getField("title"));
    });

    after(async function () {
        try { if (alertsPath) await IOUtils.remove(alertsPath, { ignoreAbsent: true }); } catch (e) {}
        try { if (savedSettings) await wv._wvFdSettingsSet(savedSettings); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    it("an author on a citation alert counts, once, under the name typed first", function () {
        assert.include(kinds(G1), "cited");
        assert.deepEqual(reason(G1, "cited").names, ["Cee, Dora"], "two spellings of one person: one name");
        assert.isAbove(rec(G1).score, rec(G6).score, "above an unrelated item");
    });

    it("an author both followed and on a citation alert counts once, as followed", function () {
        assert.include(kinds(G2), "followed");
        assert.notInclude(kinds(G2), "cited");
    });

    it("a feed item that IS a watched paper counts once; never 'close to' itself, never related to itself", function () {
        assert.include(kinds(G3), "watched");
        assert.equal(kinds(G3).filter((k) => k === "watched").length, 1);
        assert.notInclude(kinds(G3), "watchedNear", "not close to the watched paper it is");
        assert.notInclude(rec(G3).rel, W.id, "its own library copy is not a related paper");
        assert.include(kinds(G4), "watched", "a watched paper by its title, no library copy");
    });

    it("close to a watched paper of the library: a reason pointing at it, and it among the related papers", function () {
        const r = reason(G5, "watchedNear");
        assert.ok(r, "reasons: " + JSON.stringify(kinds(G5)));
        assert.equal(r.id, W.id);
        assert.include(rec(G5).rel, W.id);
        assert.notInclude(kinds(G6), "watchedNear", "nothing for an unrelated item");
        assert.notInclude(kinds(G6), "watched");
    });

    it("Why relevant tags the watched paper's row and says why", async function () {
        const cv = win.ZoteroPane.collectionsView;
        const id = "L" + feed.libraryID;
        assert.ok(await wvT.waitFor(() => cv.getRowIndexByID(id) !== false, 15000, 100), "the feed's row");
        await cv.selectByID(id);
        await win.ZoteroPane.itemsView.waitForLoad();
        await win.ZoteroPane.itemsView.selectItem(G5.id);
        const pane = win.document.getElementById("zotero-item-pane");
        const sec = await wvT.waitFor(() => { const s = pane && pane.querySelector('item-pane-custom-section[data-pane$="weavero-feeds"]'); return s && !s.hidden ? s : null; }, 10000, 100);
        assert.ok(sec, "the section is shown");
        try { await pane.querySelector("item-details").scrollToPane(wv._wvFdSecKey, "instant"); } catch (e) {}
        const body = await wvT.waitFor(() => { const b = sec.querySelector(".wv-fd-sec"); return b && b.querySelector(".wv-fd-reason") ? b : null; }, 10000, 100);
        assert.ok(body, "reasons drawn");
        assert.ok(body.querySelector(".wv-fd-reason[data-wv-fd-kind='watchedNear']"), "the reason");
        const row = body.querySelector(".wv-fd-row[data-wv-fd-item='" + W.id + "']");
        assert.ok(row && row.querySelector(".wv-fd-reltag[data-wv-fd-tag='watched']"), "the watched paper's row, tagged");
        try { await cv.selectByID("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
    });

    it("the alerts file names one paper and one person once", async function () {
        alertsPath = PathUtils.join(PathUtils.tempDir, "wv-counts-alerts-" + Zotero.Utilities.randomString() + ".json");
        await wv._wvFdExport(alertsPath);
        const doc = JSON.parse(await IOUtils.readUTF8(alertsPath));
        assert.deepEqual(doc.watched_works.map((e) => e.doi || e.label), [WDOI, ONLYTITLE], JSON.stringify(doc.watched_works));
        assert.equal(doc.watched_works[0].label, WTITLE, "the title the second line adds");
        assert.deepEqual(doc.cited_people.map((e) => e.name), ["Cee, Dora", "Zed, Quentel"]);
    });
});
