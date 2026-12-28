/* global describe, it, before, after, assert, Zotero, Services, wvT */

// A closed pane is not in view (paneview141, 2026-12-23): a section that asks something online by itself, or works
// for long, waits until the pane that holds it is open. Zotero's own test (itemDetails.js isPaneVisible) looks at the
// height only: on Zotero 10 it says yes for a pane that is closed, so Citing Papers asked OpenAlex for the paper of
// every reader tab, the side pane never opened. Once the pane is opened, each section does its work without a click.
//
// No network: OpenAlex is answered at wv._wvPeopleGet, the graphical abstract's picture at wv._wvGaFetch. The papers,
// the DOI (10.5555, the prefix for tests) and the feed are made up. What was measured is added to each test's title.

describe("Weavero — a closed pane is not in view: its sections ask nothing and wait", function () {
    this.timeout(180000);
    let wv, win, paper, pdf, feed, feedItem, reader = null, feedsHad, wasCtx, wasItem;
    let asked = [], fetched = [], scored = [], prepared = 0;
    const DOI = "10.5555/wv-test-pane-closed";
    const PIC = "https://wv-pane-test.invalid/content/fig.png";
    const QUIET = 3000;   // longer than a section waits before it asks

    const libDet = () => win.document.querySelector("#zotero-item-pane item-details");
    const tabDet = () => win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]');
    const secOf = (det, id) => det && /** @type {any} */ (det.querySelector('item-pane-custom-section[data-pane$="' + id + '"]'));
    const size = (el) => { if (!el) return "none"; const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((x) => Math.round(x)).join(","); };
    /** What Zotero says of the section, and the sizes it says it from. */
    const facts = (det, id) => {
        const s = secOf(det, id);
        let says = "no section";
        try { if (s) says = String(det.isPaneVisible(s.dataset.pane)); } catch (e) { says = "error"; }
        return "Zotero says in view: " + says + (s && s.hidden ? " (hidden)" : "") + ", section " + size(s) + ", pane " + size(det);
    };
    const note = (ctx, text) => { ctx.test.title += " [" + text + "]"; };
    const toView = (det, id) => { try { const p = det.scrollToPane(secOf(det, id).dataset.pane, "instant"); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
    /** `done()` once the section is open, brought into view at each poll (feeds-graphical.spec.js drawnInView). */
    const inViewUntil = (det, id, done) => wvT.waitFor(() => { if (done()) return true; const d = det(), s = secOf(d, id); if (s && !s.hidden && !d.isPaneVisible(s.dataset.pane)) toView(d, id); return null; }, 20000, 200);
    const selectRow = async (rowID, itemID) => {
        const cv = win.ZoteroPane.collectionsView;
        assert.ok(await wvT.waitFor(() => cv.getRowIndexByID(rowID) !== false, 15000, 100), "fixture: row " + rowID);
        await cv.selectByID(rowID);
        assert.ok(await wvT.waitFor(() => cv.selectedTreeRow && cv.selectedTreeRow.id === rowID, 15000, 50), "fixture: selected " + rowID);
        await win.ZoteroPane.itemsView.waitForLoad();
        if (itemID) await win.ZoteroPane.itemsView.selectItem(itemID);
    };

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleGet", "_wvFdSecAsyncRender", "_wvGaSecAsyncRender", "_wvCbSecInView", "_wvCbOnlineForget", "_wvCbKeptForget", "_wvCbLoad", "_wvGaFetch", "_wvGaForget", "_wvFdRefresh", "_wvRefsPrepare"]) wvT.method(m);
        win = Zotero.getMainWindow();
        wasCtx = !!win.ZoteroContextPane.collapsed; wasItem = !!win.ZoteroPane.itemPane.collapsed;
        feedsHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.leftTabFeeds") ? Zotero.Prefs.get("weavero.leftTabFeeds") : undefined;
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        const proto = Object.getPrototypeOf(wv);
        wv._wvPeopleGet = async (url) => { asked.push(String(url)); return String(url).includes("/works/doi:") ? { id: "https://openalex.org/W8000009", doi: "https://doi.org/" + DOI, cited_by_count: 1 } : { meta: { count: 1, next_cursor: null }, results: [{ id: "https://openalex.org/W8000010", doi: "https://doi.org/" + DOI + "-citing", title: "WV-TEST a paper that cites it", display_name: "WV-TEST a paper that cites it", publication_year: 2024, authorships: [] }] }; };
        wv._wvGaFetch = async (url) => { fetched.push(String(url)); throw new Error("HTTP 404 (the spec's stand-in)"); };
        wv._wvFdRefresh = function (why, ...rest) { if (why === "section") scored.push(why); return proto._wvFdRefresh.call(this, why, ...rest); };
        wv._wvRefsPrepare = function (...a) { prepared++; return proto._wvRefsPrepare.apply(this, a); };
        await wv._wvCbLoad();
        await wv._wvCbKeptForget();
        paper = await wvT.createItem("journalArticle", { title: "WV-TEST a paper beside a closed pane", DOI });
        pdf = await wvT.createTestPDFItem("wv-test-pane-closed", { parentItemID: paper.id });
        feed = /** @type {any} */ (new Zotero.Feed());
        feed.name = "WV-TEST a feed beside a closed pane";
        feed.description = "";
        feed.url = "https://wv-pane-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        feed.refreshInterval = 24 * 60; feed.cleanupReadAfter = 60; feed.cleanupUnreadAfter = 90;
        await feed.saveTx();
        feedItem = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        feedItem.libraryID = feed.libraryID;
        feedItem.guid = "wv-pane-" + Zotero.Utilities.randomString();
        feedItem.setField("title", "WV-TEST a feed item with a picture");
        feedItem.setField("abstractNote", '<div class="abstract" data-abstract-type="graphical"><p><img src="' + PIC + '"/></p><p>A drop.</p></div>');
        feedItem.isRead = true;
        await feedItem.saveTx();
    });

    after(async function () {
        for (const m of ["_wvPeopleGet", "_wvGaFetch", "_wvFdRefresh", "_wvFdRecOf", "_wvFdSecAsyncRender", "_wvRefsPrepare"]) delete wv[m];
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        try { win.ZoteroContextPane.collapsed = wasCtx; win.ZoteroPane.itemPane.collapsed = wasItem; } catch (e) {}
        // Zotero's setter opens the document tabs' pane whatever tab is in front: put away again, as Zotero does for the
        // library (contextPane.js _handleTabSelect), or it lies over the library's item pane in the files after this one.
        win.document.getElementById("zotero-context-pane").setAttribute("collapsed", "true");
        try { await selectRow("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
        try { await wv._wvCbKeptForget(); wv._wvGaForget(); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        await wvT.erase(...[paper].filter(Boolean));
        try { if (feedsHad === undefined) Zotero.Prefs.clear("weavero.leftTabFeeds"); else Zotero.Prefs.set("weavero.leftTabFeeds", feedsHad); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    // The two places a section stands in: beside a reader tab, and in the library.
    const PLACES = {
        "beside a reader tab": {
            det: () => (reader ? tabDet() : null),
            pane: (closed) => { win.ZoteroContextPane.collapsed = closed; },
            show: async () => {
                if (reader) { wvT.closeReaderTab(reader); reader = null; }
                reader = await wvT.openReaderTab(pdf.id);
                assert.ok(reader, "fixture: the PDF in a tab");
                win.Zotero_Tabs.select(reader.tabID);
                assert.ok(await wvT.waitFor(() => tabDet(), 15000, 100), "fixture: the tab's item pane");
            },
        },
        "in the library": {
            det: libDet,
            pane: (closed) => { win.ZoteroPane.itemPane.collapsed = closed; },
            show: async () => {
                win.Zotero_Tabs.select("zotero-pane");
                await selectRow("L" + Zotero.Libraries.userLibraryID);
                await win.ZoteroPane.itemsView.selection.clearSelection();
                await win.ZoteroPane.itemsView.selectItem(paper.id);
            },
        },
    };
    const CB = "weavero-citedby";
    /** The paper shown with the pane closed, nothing known of it, `fn` with the asking by itself on. */
    const beside = async (place, fn) => {
        const at = PLACES[place];
        await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
            at.pane(true);
            await wv._wvCbKeptForget();
            asked = [];
            await at.show();
            try { return await fn(at); }
            finally { at.pane(false); }
        });
    };
    /** How long until OpenAlex is asked, in ms; -1: not within `ms`. */
    const askedAfter = async (ms) => { const t = Date.now(); return (await wvT.waitFor(() => asked.length > 0, ms, 50)) ? Date.now() - t : -1; };

    for (const place of Object.keys(PLACES)) {
        it("Citing Papers " + place + ", the pane closed: nothing asked", async function () {
            await beside(place, async (at) => {
                await wvT.sleep(QUIET);   // fixed-wait: nothing to wait for, the absence of a request is the test.
                toView(at.det(), CB);
                wv._wvCbSecRefreshAll();
                await wvT.sleep(QUIET);   // fixed-wait: the same, with the section scrolled to and drawn again.
                note(this, facts(at.det(), CB) + ", asked " + asked.length);
                assert.deepEqual(asked, []);
            });
        });

        it("Citing Papers " + place + ", the pane opened: asked by itself once it is in view, once", async function () {
            await beside(place, async (at) => {
                await wvT.sleep(QUIET);   // fixed-wait: the section drawn behind the closed pane first.
                // Whatever was asked behind it is the case above: here, nothing known again.
                await wv._wvCbKeptForget();
                toView(at.det(), CB);
                wv._wvCbSecRefreshAll();
                await wvT.sleep(500);   // fixed-wait: an asking behind the closed pane would be under way.
                asked = [];
                await wv._wvCbKeptForget();
                at.pane(false);
                assert.ok(await wvT.waitFor(() => secOf(at.det(), CB).getBoundingClientRect().width > 0 || null, 5000, 50), "fixture: the pane open: " + facts(at.det(), CB));
                await wvT.sleep(1500);   // fixed-wait: the pane as it opens, the section where it stands.
                const seen = at.det().isPaneVisible(secOf(at.det(), CB).dataset.pane), before = asked.length;
                note(this, "opened: " + facts(at.det(), CB) + ", asked " + before);
                if (!seen) assert.equal(before, 0, "further down, not in view: nothing asked");
                toView(at.det(), CB);
                const ms = await askedAfter(5000);
                note(this, "scrolled to: " + facts(at.det(), CB) + ", asked after " + ms + " ms");
                assert.isAtLeast(ms, 0, "asked within 5 s of being in view");
                await wvT.sleep(1000);   // fixed-wait: a second asking would come at once.
                assert.equal(asked.filter((u) => u.includes("/works/doi:")).length, 1, "once: " + asked.join(" "));
            });
        });
    }

    it("Citing Papers folded in an open pane: nothing asked; unfolded, asked by itself", async function () {
        await beside("in the library", async (at) => {
            const cs = () => { const s = secOf(at.det(), CB); return s && s.querySelector("collapsible-section"); };
            assert.ok(await wvT.waitFor(cs, 10000, 50), "fixture: the section");
            // Zotero folds nothing that is marked empty, as the section is until it is drawn (collapsibleSection.js).
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => !cs().empty || null, 5000, 50), "fixture: the section drawn");
            const was = cs().open;
            cs().open = false;
            assert.isFalse(cs().hasAttribute("open"), "fixture: folded");
            try {
                at.pane(false);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => secOf(at.det(), CB).getBoundingClientRect().width > 0 || null, 5000, 50), "fixture: the pane open: " + facts(at.det(), CB));
                // Not Zotero's scrollToPane: it may unfold the section it goes to.
                secOf(at.det(), CB).scrollIntoView({ block: "start" });
                await wvT.sleep(QUIET);   // fixed-wait: the absence of a request is the test.
                const folded = asked.length, still = !cs().open;
                note(this, "folded: " + still + ", " + facts(at.det(), CB) + ", asked " + folded);
                assert.ok(still, "fixture: still folded");
                assert.ok(at.det().isPaneVisible(secOf(at.det(), CB).dataset.pane), "fixture: its header in view");
                cs().open = true;
                await wvT.sleep(300);   // fixed-wait: unfolded, then brought up: its body may open below the pane.
                secOf(at.det(), CB).scrollIntoView({ block: "start" });
                const ms = await askedAfter(5000);
                note(this, "unfolded: " + facts(at.det(), CB) + ", asked after " + ms + " ms");
                assert.equal(folded, 0, "folded: nothing asked");
                assert.isAtLeast(ms, 0, "asked within 5 s of the unfolding");
            }
            finally { try { cs().open = was; } catch (e) {} }
        });
    });

    it("the graphical abstract and Why Relevant: no picture loaded, nothing scored while the item pane is closed; opened, both", async function () {
        win.Zotero_Tabs.select("zotero-pane");
        win.ZoteroPane.itemPane.collapsed = true;
        wv._wvGaForget();
        fetched = []; scored = [];
        // Not scored yet, until the section asks for it: else another pass has done it, and the section has nothing to do.
        const proto = Object.getPrototypeOf(wv);
        wv._wvFdRecOf = function (id) { return id === feedItem.id && !scored.length ? null : proto._wvFdRecOf.call(this, id); };
        let drawn = 0;
        wv._wvFdSecAsyncRender = function (h) { if (h.item && h.item.id === feedItem.id) drawn++; return proto._wvFdSecAsyncRender.call(this, h); };
        // Zotero drew the item here when it was made, and draws no item twice: as if it never had.
        // So with the picture: asked for already where the item was drawn then (GitHub's Ubuntu), it is not asked for twice.
        for (const id of ["weavero-feeds", "weavero-graphical-abstract"]) {
            const s = secOf(libDet(), id), h = s.querySelector(".wv-ga-sec");
            s._resetRenderedFlags();
            if (h) h.remove();
        }
        await selectRow("L" + feed.libraryID, feedItem.id);
        // Zotero calls the sections of a closed pane on some machines and not on others (its observer alone decides): here
        // they are called, whatever the machine.
        const body = (id) => secOf(libDet(), id).querySelector('collapsible-section > [data-type="body"]');
        for (const [id, hook] of [["weavero-feeds", "_wvFdSecAsyncRender"], ["weavero-graphical-abstract", "_wvGaSecAsyncRender"]]) {
            assert.ok(body(id), "fixture: the body of " + id);
            wv[hook]({ body: body(id), item: feedItem, doc: win.document });
        }
        await wvT.sleep(QUIET);   // fixed-wait: the absence of a request is the test.
        note(this, "closed: picture " + facts(libDet(), "weavero-graphical-abstract") + ", loaded " + fetched.length + ", scored by the section " + scored.length + ", Why Relevant " + facts(libDet(), "weavero-feeds") + ", drawn " + drawn);
        const closed = [fetched.length, scored.length];
        win.ZoteroPane.itemPane.collapsed = false;
        const ok = await inViewUntil(libDet, "weavero-graphical-abstract", () => fetched.length > 0);
        note(this, "open: picture " + facts(libDet(), "weavero-graphical-abstract") + ", loaded " + fetched.length + ", scored by the section " + scored.length);
        const why = await inViewUntil(libDet, "weavero-feeds", () => scored.length > 0);
        note(this, "open: Why Relevant " + facts(libDet(), "weavero-feeds") + ", drawn " + drawn + ", scored " + scored.length);
        delete wv._wvFdRecOf; delete wv._wvFdSecAsyncRender;
        assert.equal(closed[0], 0, "closed: pictures loaded");
        assert.ok(ok, "the picture asked for once the pane is open");
        assert.ok(why, "the item scored once the pane is open");
        assert.equal(closed[1], 0, "closed: items scored");
    });

    it("References beside a reader tab: what the section starts while the side pane is closed", async function () {
        win.ZoteroContextPane.collapsed = true;
        if (reader) { wvT.closeReaderTab(reader); reader = null; }
        const proto = Object.getPrototypeOf(wv);
        let drawn = 0, inSection = 0, depth = 0;
        wv._wvRefsSecAsyncRender = async function (h) { drawn++; depth++; const n = prepared; try { const p = proto._wvRefsSecAsyncRender.call(this, h); inSection += prepared - n; return await p; } finally { depth--; } };
        try {
            prepared = 0;
            reader = await wvT.openReaderTab(pdf.id);
            assert.ok(reader, "fixture: the PDF in a tab");
            win.Zotero_Tabs.select(reader.tabID);
            await wvT.sleep(2 * QUIET);   // fixed-wait: the absence of work is what is measured.
            note(this, "closed: " + facts(tabDet(), "weavero-references") + ", drawn " + drawn + ", prepared by the section " + inSection + ", in all " + prepared);
            assert.equal(inSection, 0, "the section itself starts no reading of the PDF");
        }
        finally { delete wv._wvRefsSecAsyncRender; }
    });
});
