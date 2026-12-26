/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// References and Citing Papers sorted by relevance (relsort141; src/modules/list-filter.ts `rel`, src/modules/feeds.ts
// _wvFdRank): the feeds' own score, there while Rank by Relevance is on. Invented papers; OpenAlex answers through a
// stub. The words that count are six alerts made up here, three of them in the abstract of a library's paper alone, so that
// nothing is close to it: a paper's score is what wvFdScore gives for the number of them its title and abstract hold.

describe("Weavero — References and Citing Papers sorted by relevance", function () {
    this.timeout(180000);
    let wv, L, win, user, was = null, calls = [], page = null;
    const made = [], feeds = [];
    let C, P1, P2, onWas;
    const DOI = "10.5555/wv-rel-cited";
    const inv = (text) => { const m = {}; text.split(" ").forEach((w, i) => { (m[w] = m[w] || []).push(i); }); return m; };
    const work = (n, title, year, author, abs, doi) => ({
        id: "https://openalex.org/W91000" + n, doi: doi ? "https://doi.org/" + doi : null, display_name: title, publication_year: year, primary_location: null,
        authorships: [{ author: { display_name: author } }], _abs: abs,
    });
    // By the list's own order, newest first: W1, W3, P2 (W4), P1, W2.
    const WORKS = [
        work(1, "Tides of a shallow lagoon", 2025, "Ada Morrowind", null),
        work(3, "Dunes after zorvath storms", 2024, "Bix Tarnley", "Sand moves in the wind."),
        work(4, "Rivers that hardly flow", 2022, "Cleo Vantreight", "A frobnic remark.", "10.5555/wv-rel-p2"),
        work(2, "Pebbles in a barrel", 2019, "Dov Eskerby", "The zorvath and the quimble cases."),
    ];
    const score = (n) => L.wvFdScore(n ? { alerts: ["a", "b", "c"].slice(0, n) } : {}).score;

    async function article(fields, copy) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = user;
        for (const k of Object.keys(fields)) if (!k.startsWith("_")) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: fields._first, firstName: "X." }]);
        await it.saveTx();
        if (!copy) made.push(it);
        return it;
    }
    const secOf = (pane, det) => { const d = det || Array.from(win.document.querySelectorAll("item-details")).find((x) => (x.tabType === "library" || x.closest("#zotero-item-pane")) && x.getBoundingClientRect().width > 0); return d ? d.querySelector('item-pane-custom-section[data-pane$="' + pane + '"]') : null; };
    const cb = () => secOf("weavero-citedby");
    const bodyOf = (s) => s.querySelector('collapsible-section > [data-type="body"]');
    const rowsOf = (s) => Array.from(s ? s.querySelectorAll("[data-wv-lf-row]") : []);
    const nameOf = (r) => { const id = Number(r.getAttribute("data-wv-cb-item")); return id === P1.id ? "P1" : id === P2.id ? "P2" : String(r.getAttribute("data-wv-cb-work") || r.getAttribute("data-wv-refs-entry")).replace("W91000", "W"); };
    const order = (s) => rowsOf(s || cb()).map(nameOf).join(" ");
    const drop = (s) => (s || cb()).querySelector("collapsible-section > .head > .wv-lf-sortbox > .wv-lf-sortdrop");
    const tip = (el) => (el.getAttribute("title") || "").replace(/[\u2068\u2069]/g, "");
    const lastTip = (r) => tip(r).split("\n").pop();
    const until = async (want, msg, s) => assert.ok(await wvT.waitFor(() => order(s && s()) === want, 15000, 20), msg + ": want " + want + ", got " + order(s && s()));
    const setSort = (kind, v) => wv._wvLfSetSort(kind, v);
    const said = (n) => n + (n === 1 ? " paper is scored without its abstract." : " papers are scored without their abstracts.");
    const setOn = (on) => { Zotero.Prefs.set("weavero.enableFeeds", on); };
    // The setting's own sections leave the item pane and come back 400 ms after it, and Zotero then builds every section anew to
    // put them in order (itemDetails.js initPaneOrder): a search typed meanwhile went with the old body (2026-12-26).
    const paneHas = (on) => Array.from(win.document.querySelectorAll("#zotero-item-pane item-details")).every((d) => !d.item || !!d.querySelector('item-pane-custom-section[data-pane$="weavero-feeds"]') === on);
    const isOn = async (on) => { setOn(on); assert.ok(await wvT.waitFor(() => wv._wvFdOn() === on && paneHas(on), 15000, 20), "Rank by Relevance " + on); await wvT.sleep(100); };   // fixed-wait: the setting's own redraw
    async function show() {
        await win.ZoteroPane.selectItem(P1.id);
        await win.ZoteroPane.selectItem(C.id);
        wv._wvCbSecRefreshAll();
        assert.ok(await wvT.waitFor(() => cb() && !cb().hidden && rowsOf(cb()).length >= 2, 15000, 50), "C's Citing Papers");
    }
    async function menuOf(s) {
        drop(s).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const m = await wvT.waitFor(() => { const x = win.document.getElementById("wv-lf-sort-menu"); return x && x.state === "open" ? x : null; }, 5000, 20);
        assert.ok(m, "the sort menu");
        const out = Array.from(m.querySelectorAll("menuitem[data-wv-lf-field]")).map((x) => ({ field: x.getAttribute("data-wv-lf-field"), label: x.getAttribute("label"), tip: (x.getAttribute("tooltiptext") || "").replace(/[\u2068\u2069]/g, ""), el: x }));
        return { out, close: async () => { m.hidePopup(); await wvT.waitFor(() => !win.document.getElementById("wv-lf-sort-menu"), 3000, 20); } };
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        win = Zotero.getMainWindow();
        user = Zotero.Libraries.userLibraryID;
        for (const m of ["_wvPeopleGet", "_wvCbOnlineLoad", "_wvCbKeptForget", "_wvCbOnlineForget", "_wvCbOnlineState", "_wvLfSetSort", "_wvFdSettingsSet", "_wvFdOn", "_wvRefsSecBuild", "_wvRefsSecReader", "_wvRefsDocRows"]) wvT.method(m);
        onWas = wv._wvFdOn();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        C = await article({ title: "Weather of small ponds", date: "1990", DOI, _first: "Famousby" });
        P1 = await article({ title: "Rain heard from a cellar", date: "2020", abstractNote: "The mulbrick, the tandrel and the oskweld.", _first: "Harkwell" });
        P2 = await article({ title: "Rivers that hardly flow", date: "2022", DOI: "10.5555/wv-rel-p2", _first: "Vantreight" });
        await isOn(true);
        await wv._wvFdSettingsSet({ myNames: [], followed: [], watched: [], citedPersons: [], alerts: ["zorvath", "quimble", "frobnic", "mulbrick", "tandrel", "oskweld"] });
        wv._wvFdLibBase = null;
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        for (const it of [C, P1, P2]) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: it.getCreators()[0].lastName, DOI: it.getField("DOI") || undefined, pdf: true });
        [P1, P2].forEach((it, i) => L.wvCbPut(ix, 1700000000 + i, { s: "ft:1:1", src: "ft", p: it.id, l: user, g: 1, c: [[0, C.id]] }));
        was = { ix: wv._wvCbIx, rix: wv._wvRefsIx };
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(20);   // fixed-wait: a network answer's delay
            if (url.includes("/works/doi:")) return { id: "https://openalex.org/W8100001", doi: "https://doi.org/" + DOI, cited_by_count: 4 };
            const abs = url.includes("abstract_inverted_index");
            return page || { meta: { count: 4, next_cursor: null }, results: WORKS.map((w) => Object.assign({}, w, { _abs: undefined }, abs ? { abstract_inverted_index: w._abs ? inv(w._abs) : null } : {})) };
        };
    });

    afterEach(async function () {
        calls = [];
        page = null;
        delete wv._wvRefsSecReader;
        delete wv._wvRefsDocRows;
        await isOn(true);
        setSort("citedBy", "year:desc");
        setSort("references", "paper");
        Zotero.Prefs.clear("weavero.listSort.citedBy");
        Zotero.Prefs.clear("weavero.listSort.references");
        await wv._wvCbKeptForget();
    });

    after(async function () {
        delete wv._wvPeopleGet;
        if (was) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; wv._wvCbWorksCache = null; }
        await wv._wvFdSettingsSet({ myNames: [], followed: [], watched: [], citedPersons: [], alerts: [] });
        setOn(onWas);
        for (const f of feeds) { try { await f.eraseTx(); } catch (e) {} }
        await wvT.erase(...made.slice().reverse());
        wv._wvFdLibBase = null;
    });

    const NATURAL = "W1 W3 P2 P1 W2", RANKED = "P1 W2 W3 P2 W1";

    it("Citing Papers: the menu's \"Relevance\", the most relevant first, a tie in the list's own order, a paper you have scored by its own abstract; the score in the row's tooltip", async function () {
        await show();
        await wv._wvCbOnlineLoad(C);
        wv._wvCbSecRefreshAll();
        await until(NATURAL, "newest first");
        assert.include(calls[calls.length - 1], ",type,abstract_inverted_index&sort=", "one field more in the same request");
        assert.equal(calls.length, 2, "no request more: the paper, its citing papers");
        const m = await menuOf();
        assert.deepEqual(m.out.map((x) => x.field), ["year", "cited", "relevance", "title", "author", "added"]);
        assert.equal(m.out[2].label, "Relevance", "the feeds' word");
        const seen = [];
        const watch = new win.MutationObserver(() => { const o = order(); if (seen[seen.length - 1] !== o) seen.push(o); });
        const body0 = bodyOf(cb());
        watch.observe(cb().closest("item-details"), { childList: true, subtree: true });
        try {
            m.out[2].el.doCommand();
            await m.close();
            await until(RANKED, "by relevance");
            await wvT.sleep(400);   // fixed-wait: nothing moves it again
        }
        finally { watch.disconnect(); }
        // Zotero 11 can draw the whole section again just then (empty for a moment, in the order it had).
        assert.deepEqual(seen.filter((o) => o && o !== NATURAL), [RANKED], "put in order once: " + seen.join(" / ") + (bodyOf(cb()) === body0 ? "" : ", in another body"));
        assert.deepEqual(rowsOf(cb()).map(lastTip), [3, 2, 1, 1, 0].map((n) => "Relevance: " + score(n)));
        assert.equal(Zotero.Prefs.get("weavero.listSort.citedBy"), "relevance:desc");
        const arrow = drop().parentNode.querySelector(".wv-lf-sortdir");
        assert.equal(tip(arrow).split("\n")[0], "Most relevant first");
        assert.notInclude(tip(drop()), "without", "every abstract was asked for; W1's that OpenAlex does not have is not counted");
        arrow.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        await until("W1 W3 P2 W2 P1", "turned round");
        assert.equal(tip(arrow).split("\n")[0], "Least relevant first");
        setSort("citedBy", "year:desc");
        await until(NATURAL, "by year again");
        for (const r of rowsOf(cb())) assert.notInclude(tip(r), "Relevance", "no score in another order");
        assert.equal(calls.length, 2, "and nothing more asked");
    });

    it("Rank by Relevance off: no such entry, the default order, no abstract asked for; the choice waits and is back with it", async function () {
        await show();
        setSort("citedBy", "relevance:desc");
        await isOn(false);
        await wv._wvCbOnlineLoad(C);
        wv._wvCbSecRefreshAll();
        await until(NATURAL, "off: the list's own order");
        assert.notInclude(calls.join(" "), "abstract", "nothing more asked than before");
        assert.equal(drop().textContent.trim(), "Year");
        const m = await menuOf();
        await m.close();
        assert.notInclude(m.out.map((x) => x.field), "relevance");
        assert.equal(Zotero.Prefs.get("weavero.listSort.citedBy"), "relevance:desc", "the choice is not lost");
        await isOn(true);
        await until("P1 W3 W1 P2 W2", "on again: by the titles, the abstracts not asked for");
        assert.equal(drop().textContent.trim(), "Relevance");
    });

    it("an answer kept without the abstracts: scored from the titles, nothing asked by itself; the tooltip says how many, and \"Ask Again\" gets them", async function () {
        await isOn(false);
        await wv._wvCbOnlineLoad(C);
        await isOn(true);
        calls = [];
        await show();
        setSort("citedBy", "relevance:desc");
        await until("P1 W3 W1 P2 W2", "from the titles");
        assert.include(tip(drop()), said(4) + " “Ask Again” gets what is missing.");
        const m = await menuOf();
        await m.close();
        assert.include(m.out.find((x) => x.field === "relevance").tip, said(4));
        assert.deepEqual(calls, [], "no request by itself");
        const again = Array.from(cb().querySelectorAll(".wv-cb-kept *")).find((e) => e.textContent === "Ask Again" && !e.children.length);
        assert.ok(again, "Ask Again");
        again.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        await until(RANKED, "with the abstracts");
        assert.ok(await wvT.waitFor(() => !tip(drop()).includes("without"), 5000, 20), "no such words left, W1 having none at OpenAlex: " + tip(drop()));
        assert.equal(calls.filter((u) => u.includes("cites:")).length, 1, "one request");
    });

    it("kept on disk: one number a paper, \"none\" for one OpenAlex has no abstract of, never an abstract; after a restart the same order, nothing asked", async function () {
        await show();
        await wv._wvCbOnlineLoad(C);
        setSort("citedBy", "relevance:desc");
        await until(RANKED, "by relevance");
        const works = () => { const st = wv._wvCbOnlineState(C.id); return st ? st.works : []; };
        assert.ok(await wvT.waitFor(() => works().length === 4 && works().every((w) => w.abs === undefined && w.rel !== undefined), 8000, 50), "the abstracts read and let go");
        const kept = () => works().map((w) => [w.id.replace("W91000", "W"), w.rel]);
        const W = L.WV_FD_WEIGHTS;
        assert.deepEqual(kept(), [["W1", null], ["W3", W.alert], ["W4", W.alert], ["W2", W.alert + W.alertExtra]]);
        await wvT.sleep(1500);   // fixed-wait: the file is written a second after
        const before = kept();
        calls = [];
        wv._wvCbOnlineForget(C.id);
        await show();
        assert.ok(await wvT.waitFor(() => works().length === 4, 8000, 50), "read back from the disk");
        assert.deepEqual(kept(), before);
        await until(RANKED, "the same order");
        assert.deepEqual(calls, [], "nothing asked");
    });

    it("OpenAlex has more: the entry's tooltip and the chip's say that only the papers loaded here are sorted", async function () {
        page = { meta: { count: 9, next_cursor: "x" }, results: WORKS.map((w) => Object.assign({}, w, { abstract_inverted_index: w._abs ? inv(w._abs) : null, _abs: undefined })) };
        await show();
        await wv._wvCbOnlineLoad(C);
        setSort("citedBy", "relevance:desc");
        await until(RANKED, "by relevance");
        const want = "Sorts only the papers loaded here: 5 of 9.";
        assert.include(tip(drop()), want);
        const m = await menuOf();
        await m.close();
        assert.equal(m.out.find((x) => x.field === "relevance").tip, want);
    });

    it("the scores could not be had: the list keeps its order, the chip's tooltip and the menu's say so; Relevance chosen again in the menu tries once more", async function () {
        const FAILED = "The relevance could not be computed. Choose “Relevance” again to retry.", proto = Object.getPrototypeOf(wv);
        let series = 0;
        for (const how of [async () => null, async () => { throw new Error("WV-TEST no scores"); }]) {
            // Papers never scored before.
            const ids = "W9" + (2 + series++) + "000", as = (o) => o.replace(/W(\d)/g, ids + "$1");
            page = { meta: { count: 4, next_cursor: null }, results: WORKS.map((w) => Object.assign({}, w, { id: w.id.replace("W91000", ids), abstract_inverted_index: w._abs ? inv(w._abs) : null, _abs: undefined })) };
            wv._wvCbOnlineForget(C.id);
            await wv._wvCbKeptForget();
            await show();
            await wv._wvCbOnlineLoad(C);
            wv._wvCbSecRefreshAll();
            await until(as(NATURAL), "newest first");
            let tries = 0;
            wv._wvFdRank = function () { tries++; return how(); };
            try {
                setSort("citedBy", "relevance:desc");
                assert.ok(await wvT.waitFor(() => tries > 0 && !tip(drop()).includes("Computing"), 8000, 20), "tried: " + tries + ", " + tip(drop()));
                assert.equal(tip(drop()), "Sort order\nRelevance\n" + FAILED);
                assert.equal(order(), as(NATURAL), "the order it had");
                await wvT.sleep(600);   // fixed-wait: nothing tries again by itself
                assert.equal(tries, 1, "once");
            }
            finally { delete wv._wvFdRank; }
            assert.strictEqual(wv._wvFdRank, proto._wvFdRank);
            const m = await menuOf(), rel = m.out.find((x) => x.field === "relevance");
            assert.equal(rel.tip, FAILED, "the menu's entry");
            rel.el.doCommand();
            await m.close();
            await until(as(RANKED), "chosen again: by relevance");
            assert.notInclude(tip(drop()), "could not", "and nothing said any more");
            setSort("citedBy", "year:desc");
        }
    });

    it("abstracts that arrive while others are being read are read too, at the end of that reading", async function () {
        await show();
        await wv._wvCbOnlineLoad(C);
        setSort("citedBy", "relevance:desc");
        await until(RANKED, "by relevance");
        assert.ok(wv._wvFdIx, "fixture: the feeds' index is in memory");
        const works = (it) => { const st = wv._wvCbOnlineState(it.id); return st ? st.works : []; };
        const read = (it) => works(it).length === 4 && works(it).every((w) => w.abs === undefined && w.rel !== undefined);
        assert.ok(await wvT.waitFor(() => read(C), 8000, 20), "fixture: the first ones read");
        wv._wvCbOnlineForget(C.id);
        await wv._wvCbKeptForget();
        const proto = Object.getPrototypeOf(wv);
        let n = 0, free;
        const gate = new Promise((res) => { free = res; });
        wv._wvFdTexts = async function (list) { if (!n++) await gate; return proto._wvFdTexts.call(this, list); };
        try {
            await win.ZoteroPane.selectItem(P1.id);
            await wv._wvCbOnlineLoad(C);
            assert.ok(await wvT.waitFor(() => n === 1, 5000, 20), "a reading goes on");
            await wv._wvCbOnlineLoad(P2);
            assert.isAbove(works(P2).filter((w) => w.abs).length, 0, "fixture: abstracts arrived meanwhile");
            free();
            assert.ok(await wvT.waitFor(() => read(C) && read(P2), 8000, 20), "both read: " + JSON.stringify(works(P2).map((w) => [w.id, !!w.abs, w.rel])));
            assert.equal(n, 2, "one reading more, no other");
        }
        finally { free(); delete wv._wvFdTexts; wv._wvCbOnlineForget(P2.id); }
    });

    it("the row the keyboard is on and the one selected are the same after the order changed", async function () {
        await show();
        await wv._wvCbOnlineLoad(C);
        wv._wvCbSecRefreshAll();
        await until(NATURAL, "newest first");
        const row = rowsOf(cb()).find((r) => nameOf(r) === "W2");
        row.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        row.focus();
        assert.isTrue(row.hasAttribute("data-wv-refs-sel"), "fixture: selected");
        assert.strictEqual(win.document.activeElement, row, "fixture: the keyboard on it");
        setSort("citedBy", "relevance:desc");
        await until(RANKED, "by relevance");
        const now = rowsOf(cb()).find((r) => nameOf(r) === "W2");
        assert.isTrue(now.hasAttribute("data-wv-refs-sel"), "selected still");
        const act = win.document.activeElement;
        assert.strictEqual(act, now, "the keyboard on it still: " + [now === row, row.isConnected, now.getAttribute("tabindex"), act && act.outerHTML.slice(0, 200)].join(" | "));
        assert.equal(rowsOf(cb()).filter((r) => r.hasAttribute("data-wv-refs-sel")).length, 1);
        // The other way round: the same.
        setSort("citedBy", "relevance:asc");
        await until("W1 W3 P2 W2 P1", "the other way round");
        assert.strictEqual(rowsOf(cb()).find((r) => nameOf(r) === "W2"), row, "the same row");
        assert.strictEqual(win.document.activeElement, row, "the keyboard on it, the other way round");
    });

    it("a paper you have: its own abstract goes before the kept number, a feed item's too; its own copies are not \"close to it\"", async function () {
        const words = "Velbrun sprockle mandrissa tolverine quastic";
        const a = await article({ title: words + " one", date: "2001", DOI: "10.5555/wv-rel-twin", _first: "Oakmoor" });
        const b = await article({ title: words + " one", date: "2001", DOI: "10.5555/wv-rel-twin", _first: "Oakmoor" });
        const feed = new Zotero.Feed();
        Object.assign(feed, { name: "WV-TEST relevance feed", description: "", url: "https://wv-rel.invalid/" + Zotero.Utilities.randomString() + ".xml", refreshInterval: 1440, cleanupReadAfter: 60, cleanupUnreadAfter: 90 });
        await feed.saveTx();
        feeds.push(feed);
        /** @type {any} */
        const fi = new Zotero.FeedItem("journalArticle");
        fi.libraryID = feed.libraryID;
        fi.guid = "wv-rel-" + Zotero.Utilities.randomString();
        fi.setField("title", "Lanterns by the sea");
        fi.setField("DOI", "10.5555/wv-rel-feed");
        fi.setField("abstractNote", "A quimble and a zorvath.");
        await fi.saveTx();
        // Zotero goes to a new feed's list by itself (collectionTree.js notify) and waits there for its column file to be
        // written (itemTree.js setId): a paper asked for before that list is up is not selected in the end. The feed's own
        // rows only: its paper is added to the old list too, while that one still stands.
        const own = () => { const iv = win.ZoteroPane.itemsView, n = iv.rowCount; for (let i = 0; i < n; i++) { const r = iv.getRow(i); if (!r || !r.ref || r.ref.libraryID !== feed.libraryID) return false; } return n > 0; };
        assert.ok(await wvT.waitFor(() => own() || null, 20000, 20), "the new feed's own list is up");
        wv._wvFdLibBase = null;
        const doc = (o) => () => Object.assign({ title: "Lanterns by the sea", abs: "", doi: "", pub: "", cr: [] }, o);
        const rows = [
            { key: "t:mine", ids: [P1.id], text: () => 0, doc: doc({ title: "Rain heard from a cellar" }) },
            { key: "t:feed", ids: [], text: () => 0, doc: doc({ doi: "10.5555/wv-rel-feed" }) },
            { key: "t:none", ids: [], text: () => 25, doc: doc({}) },
            { key: "t:twin", ids: [a.id, b.id], doc: doc({ title: words + " one" }) },
            { key: "t:twin-found", ids: [], doc: doc({ title: words + " one", doi: "10.5555/wv-rel-twin" }) },
            { key: "t:other", ids: [], doc: doc({ title: "Quastic tolverine mandrissa sprockle velbrun" }) },
            { key: "t:nothing", ids: [], doc: doc({ title: "" }) },
        ];
        assert.isTrue(await wv._wvFdRank(rows, () => true));
        const s = (k) => wv._wvFdRankHad("t:" + k).score;
        assert.equal(s("mine"), score(3), "your own abstract, not the number kept (0)");
        assert.equal(s("feed"), score(2), "the feed item's abstract");
        assert.equal(s("none"), L.wvFdScore({ text: 25 }).score, "no local abstract: the number kept");
        assert.isAbove(s("other"), 20, "another paper with these words is close to your two");
        assert.equal(s("twin"), 0, "your paper is not close to itself or its copy");
        assert.equal(s("twin-found"), 0, "nor when the list does not say that you have it");
        assert.equal(s("nothing"), -1, "nothing known: no score");
    });

    // ---- References ----

    const ENTRIES = [
        ["Harkwell, X. 2020 Rain heard from a cellar. J. Test 1, 2.", 1],
        ["Brunel, K. 2001 Slow gravel on inclined planes. J. Test 1, 2-3."],
        ["Corvin, L., ibid., 44."],
        ["Drax, M. 2005 The zorvath quimble number in sheared layers. J. Test 4, 5."],
        // Its style hides its title from the web search's reader: what reads as one is scored.
        ["N. Evert, A quimble in a single grain, J. Test 5 (2010) 6–9."],
    ];
    const dataOf = (list) => ({ rows: list.map(([t, mine], i) => ({ i, entry: { text: "[" + (i + 1) + "] " + t, label: "[" + (i + 1) + "]", rects: [[0, 1, 1, 2, 2]] }, hit: mine ? { ids: [P1.id], how: "title", pdf: false, away: null, others: 0 } : null, shown: true })), have: 1, total: list.length });
    const rf = () => secOf("weavero-references");
    /** The library pane's References section of C shows `data`. */
    async function refs(data) {
        const proto = Object.getPrototypeOf(wv), fake = { wvLib: true, itemID: C.id, _window: win, tabID: null, type: "pdf" };
        wv._wvRefsSecReader = function (b, item, d) { return item && item.id === C.id ? fake : proto._wvRefsSecReader.call(this, b, item, d); };
        wv._wvRefsDocRows = function (r) { return r === fake ? data : proto._wvRefsDocRows.call(this, r); };
        await win.ZoteroPane.selectItem(P2.id);
        await win.ZoteroPane.selectItem(C.id);
        wv._wvRefsSecRefreshFor(null);
        assert.ok(await wvT.waitFor(() => rf() && !rf().hidden && rowsOf(rf()).length === data.rows.length, 20000, 50), "C's References: " + rowsOf(rf()).length);
    }

    it("References: the same; one with no title to read says nothing: no score, last both ways; the rows stay the same elements, the keyboard and the selection on theirs", async function () {
        await refs(dataOf(ENTRIES));
        const els = rowsOf(rf());
        els[4].dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const before = rowsOf(rf());
        const m = await menuOf(rf());
        assert.deepEqual(m.out.map((x) => x.field), ["paper", "year", "cited", "relevance", "title", "author", "added"]);
        const seen = [];
        const watch = new win.MutationObserver(() => { const o = order(rf()); if (seen[seen.length - 1] !== o) seen.push(o); });
        m.out[3].el.doCommand();
        await m.close();
        before[4].focus();
        watch.observe(before[0].parentNode, { childList: true });
        try { await until("0 3 4 1 2", "by relevance", rf); await wvT.sleep(300); }   // fixed-wait: nothing moves it again
        finally { watch.disconnect(); }
        assert.deepEqual(seen, ["0 3 4 1 2"], "once");
        const now = rowsOf(rf());
        assert.deepEqual(now.map((r) => before.indexOf(r)), [0, 3, 4, 1, 2], "the same elements");
        assert.strictEqual(win.document.activeElement, before[4]);
        assert.isTrue(before[4].hasAttribute("data-wv-refs-sel"));
        assert.deepEqual(now.slice(0, 4).map(lastTip), [3, 2, 1, 0].map((n) => "Relevance: " + score(n)));
        assert.notInclude(tip(now[4]), "Relevance", "none is said to have one");
        // Chosen again, the scores known: the rows drawn are moved, none is drawn anew.
        setSort("references", "paper");
        await until("0 1 2 3 4", "the paper's order", rf);
        const again = rowsOf(rf());
        setSort("references", "relevance:desc");
        await until("0 3 4 1 2", "by relevance again", rf);
        assert.deepEqual(rowsOf(rf()).map((r) => again.indexOf(r)), [0, 3, 4, 1, 2], "the same elements again");
        setSort("references", "relevance:asc");
        await until("1 4 3 0 2", "turned round", rf);
        await isOn(false);
        await until("0 1 2 3 4", "Rank by Relevance off: the paper's order", rf);
        assert.equal(Zotero.Prefs.get("weavero.listSort.references"), "relevance:asc");
    });

    // The rows found by one search were told from those of the search before by their number alone (2026-12-26): as many, and
    // the new ones came above the old, which stayed. Each of these goes from one set to another of the same size.
    const search = (text) => wv._wvLfTyped(bodyOf(rf()), text, true);
    for (const [what, steps] of [
        ["a year, then another", [["2001", "1"], ["2005", "3"], ["2010", "4"], ["2001", "1"]]],
        ["a word left out, then another", [["-harkwell", "3 4 1 2"], ["-brunel", "0 3 4 2"], ["-drax", "0 4 1 2"]]],
    ]) {
        it("References by relevance, searched: " + what + ": only the rows found, as many as before or not", async function () {
            await refs(dataOf(ENTRIES));
            setSort("references", "relevance:desc");
            await until("0 3 4 1 2", "by relevance", rf);
            // The search is the section body's: one that Zotero drew anew meanwhile has none. A red says so.
            const body = bodyOf(rf());
            for (const [text, want] of steps) {
                search(text);
                await until(want, "“" + text + "”", rf);
                await wvT.sleep(300);   // fixed-wait: nothing comes after it
                assert.equal(order(rf()), want, "“" + text + "” still" + (bodyOf(rf()) === body ? "" : ", in another body"));
            }
            search("");
            await until("0 3 4 1 2", "no search: all of them", rf);
        });
    }

    it("References by relevance: a tile alone, then hidden instead: only the rows of the other kinds, as many as before", async function () {
        // A paper of its own: P2 scored here from its title alone would keep that score in Citing Papers.
        const own = await article({ title: "Slow gravel on inclined planes", date: "2001", _first: "Brunel" });
        const data = dataOf([ENTRIES[0], ENTRIES[1], ENTRIES[3], ENTRIES[4]]);
        data.rows[0].hit.pdf = true;
        data.rows[1].hit = Object.assign({}, data.rows[0].hit, { ids: [own.id] });
        data.have = 2;
        await refs(data);
        setSort("references", "relevance:desc");
        await until("0 2 3 1", "by relevance", rf);
        const tile = (altKey) => rf().querySelector(".wv-refs-chips [data-kind='pdf'][aria-pressed]").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey }));
        tile(false);
        await until("0 1", "those with a PDF", rf);
        tile(true);
        await until("2 3", "all but those", rf);
        tile(true);
        await until("0 2 3 1", "all again", rf);
    });

    it("References put in another order in place: a row that is not one of those asked for goes, the others stay the same elements", async function () {
        const data = dataOf(ENTRIES);
        await refs(data);
        const host = rf().querySelector(".wv-refs-sec"), before = rowsOf(rf());
        wv._wvRefsSecTurn(host, host.querySelector(":scope > .wv-refs-sec-list"), "", [data.rows[3], data.rows[0]], null, () => { throw new Error("no row is to be made"); });
        const now = rowsOf(rf());
        for (const k of ["data-wv-refs-sig", "data-wv-refs-base"]) host.removeAttribute(k);
        assert.deepEqual(now.map((r) => before.indexOf(r)), [3, 0]);
    });

    it("beside a PDF: both sections the same", async function () {
        const path = PathUtils.join(PathUtils.tempDir, "wv-rel-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: C.id });
        await IOUtils.remove(path);
        made.push(att);
        await wv._wvCbOnlineLoad(C);
        setSort("citedBy", "relevance:desc");
        setSort("references", "relevance:desc");
        const data = dataOf(ENTRIES), proto = Object.getPrototypeOf(wv);
        const reader = await wvT.openReaderTab(att.id), cpWas = !!win.ZoteroContextPane.collapsed;
        wv._wvRefsDocRows = function (r) { return r === reader || (r && r.itemID === att.id) ? data : proto._wvRefsDocRows.call(this, r); };
        try {
            win.Zotero_Tabs.select(reader.tabID);
            win.ZoteroContextPane.collapsed = false;
            const det = await wvT.waitFor(() => win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]'), 10000, 100);
            const sec = () => secOf("weavero-citedby", det), rsec = () => secOf("weavero-references", det);
            assert.ok(await wvT.waitFor(() => sec() && !sec().hidden, 10000, 100), "Citing Papers");
            try { await det.scrollToPane(sec().dataset.pane, "instant"); } catch (e) {}
            await until(RANKED, "Citing Papers", sec);
            wv._wvRefsSecRefreshFor(null);
            assert.ok(await wvT.waitFor(() => rsec() && !rsec().hidden && rowsOf(rsec()).length === 5, 15000, 50), "References");
            await until("0 3 4 1 2", "References", rsec);
        }
        finally {
            win.ZoteroContextPane.collapsed = cpWas;
            wvT.closeReaderTab(reader);
            win.Zotero_Tabs.select("zotero-pane");
        }
    });

    it("1,400 references: today's order at once, then one reorder in steps; the row in view stays where it is; no long hold of the window", async function () {
        const list = Array.from({ length: 1400 }, (_, i) => ["Writer" + "abcdefghij"[i % 10] + ", K. " + (1900 + (i % 120)) + " " + (i % 7 === 3 ? "The zorvath case of basin number " : i % 11 === 5 ? "The quimble and zorvath rule for basin number " : "Slow gravel moving in basin number ") + i + ". J. Test " + i + ", 2-3."]);
        await refs(dataOf(list));
        // Zotero's preview of the PDF, above the list, has an A4 page's height until the PDF is read (attachmentPreview.js
        // _updateWidthHeightRatio), then its page's: 121 px less here, and the row moved with it. Read first.
        const shown = () => Array.from(rf().closest("item-details").querySelectorAll("attachment-preview")).filter((p) => p.getBoundingClientRect().height > 0);
        // Zotero draws it only while its section is in view and empties it after 60 s out of view (itemDetails.js
        // _handleIntersection, attachmentsBox.js discard): there again, it says "loading" for good, so bring it into view.
        const det = rf().closest("item-details"), pane = det._paneParent, hasPDF = C.getAttachments().length > 0;
        await det.scrollToPane("attachments", "instant");
        const drawn = () => { const p = shown(); return (p.length > 0 || !hasPDF) && p.every((x) => /^(success|fail)$/.test(x.dataset.previewStatus || "")); };
        assert.ok(await wvT.waitFor(() => drawn() || null, 20000, 50), "the preview above the list has its height: " + shown().map((x) => x.dataset.previewStatus));
        const rows = rowsOf(rf());
        pane.scrollTop += rows[700].getBoundingClientRect().top - pane.getBoundingClientRect().top - 40;
        await wvT.sleep(200);   // fixed-wait: the scroll is drawn
        const first = () => rowsOf(rf()).find((r) => r.getBoundingClientRect().bottom > pane.getBoundingClientRect().top);
        // The menu's own redraw (the same order, new elements) comes first; the reorder is what is measured.
        const gaps = [];
        let last = win.performance.now(), beat = win.setInterval(() => { const n = win.performance.now(); gaps.push(Math.round(n - last)); last = n; }, 4);
        setSort("references", "relevance:desc");
        assert.equal(order(rf()).split(" ").slice(0, 5).join(" "), "0 1 2 3 4", "the order it had, at once");
        assert.ok(await wvT.waitFor(() => rowsOf(rf()).length === 1400, 10000, 10), "all drawn");
        pane.scrollTop += rowsOf(rf())[700].getBoundingClientRect().top - pane.getBoundingClientRect().top - 40;
        const held = first(), top = held.getBoundingClientRect().top;
        // What is above the list, for the message: another section that grew or shrank moves the row too.
        const above = () => Math.round(rf().getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop), above0 = above();
        const sorted = () => { const s = rowsOf(rf()).map((r) => Number((lastTip(r).match(/^Relevance: (\d+)$/) || [0, -1])[1])); return s.length === 1400 && s[0] > 0 && s.every((x, i) => !i || x <= s[i - 1]); };
        const ok = await wvT.waitFor(() => sorted(), 30000, 100);
        win.clearInterval(beat);
        assert.ok(ok, "all in order");
        assert.equal(new Set(order(rf()).split(" ")).size, 1400, "none twice, none lost");
        assert.isTrue(held.isConnected, "the row is the same element");
        assert.approximately(held.getBoundingClientRect().top, top, 1, "and where it was (above the list: " + above0 + " px, then " + above() + ")");
        gaps.sort((a, b) => b - a);
        const out = Services.env.get("WV_TEST_OUT");
        if (out) await IOUtils.writeUTF8(PathUtils.join(out, "sort-relevance-holds-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), gaps.slice(0, 30).join(" "));
        assert.isBelow(gaps[0], 1000, "the longest hold, on a loaded machine: " + gaps.slice(0, 8));
    });
});
