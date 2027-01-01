/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The number of citations at the end of each line of References and Citing Papers sorted by it, and the order "Cited in all (OpenAlex)"
// (MJT 2026-12-31 06:40, option A; src/modules/list-count.ts, list-totals.ts). Invented papers; OpenAlex answers through a stub.

describe("Weavero — the numbers of citations in the lists of References and Citing Papers", function () {
    this.timeout(180000);
    let wv, L, win, user, was = null, calls = [], fails = false, hold = null, fourBack = null;
    const made = [], shown = new Map();
    let C, P1, P2;
    const D = (x) => "10.5555/wv-cc-" + x;
    /** OpenAlex's counts; it has no paper "p2". */
    const COUNT = { p1: 1204, b: 40, d: 0, x: 7 };
    const PREFS = ["listSort.citedBy", "listSort.references", "citedByOnlineAuto", "sources.openalex"];
    const pref = (k, v) => Zotero.Prefs.set("weavero." + k, v);
    // As they were, not cleared: the runner has "Ask OpenAlex for citing papers automatically" off, and its default is on.
    const had = PREFS.map((k) => [k, Services.prefs.prefHasUserValue("extensions.zotero.weavero." + k) ? Zotero.Prefs.get("weavero." + k) : null]);

    async function article(fields) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = user;
        for (const k of Object.keys(fields)) if (!k.startsWith("_")) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: fields._first, firstName: "X." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    const secOf = (pane) => { const d = Array.from(win.document.querySelectorAll("item-details")).find((x) => (x.tabType === "library" || x.closest("#zotero-item-pane")) && x.getBoundingClientRect().width > 0); return d && d.querySelector('item-pane-custom-section[data-pane$="' + pane + '"]'); };
    const rf = () => secOf("weavero-references"), cb = () => secOf("weavero-citedby");
    const rowsOf = (s) => Array.from(s ? s.querySelectorAll("[data-wv-lf-row]") : []);
    const nameOf = (r) => { const id = Number(r.getAttribute("data-wv-cb-item")); return id === P1.id ? "P1" : id === P2.id ? "P2" : String(r.getAttribute("data-wv-cb-work") || r.getAttribute("data-wv-refs-entry")); };
    const order = (s) => rowsOf(s).map(nameOf).join(" ");
    const numOf = (r) => { const n = r.querySelector(":scope > .wv-lf-n"); return n ? n.textContent : null; };
    const nums = (s) => rowsOf(s).map(numOf).join(" ");
    const clean = (t) => String(t || "").replace(/[\u2068\u2069]/g, "");
    /** The number's tooltip, as when it is pointed at. */
    const tip = (r) => { const n = r.querySelector(":scope > .wv-lf-n"); n.dispatchEvent(new win.MouseEvent("mouseenter")); assert.equal(n.getAttribute("aria-label"), n.getAttribute("title")); return clean(n.getAttribute("title")).split("\n"); };
    const drop = (s) => s.querySelector("collapsible-section > .head > .wv-lf-sortbox > .wv-lf-sortdrop");
    const word = (s) => drop(s).querySelector(".wv-lf-sortlab").textContent;
    const until = async (f, want, msg) => assert.ok(await wvT.waitFor(() => f() === want, 15000, 20), msg + ": want " + want + ", got " + f());
    const asked = () => calls.filter((u) => /filter=doi:/.test(u) && /cited_by_count/.test(u));
    const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };

    async function choose(s, field) {
        drop(s).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const m = await wvT.waitFor(() => { const x = win.document.getElementById("wv-lf-sort-menu"); return x && x.state === "open" ? x : null; }, 5000, 20);
        assert.ok(m, "the sort menu");
        const all = Array.from(m.querySelectorAll("menuitem[data-wv-lf-field]")), out = all.map((x) => ({ field: x.getAttribute("data-wv-lf-field"), label: x.getAttribute("label"), off: x.hasAttribute("disabled"), tip: clean(x.getAttribute("tooltiptext")) }));
        const el = field && all.find((x) => x.getAttribute("data-wv-lf-field") === field);
        if (el && !el.hasAttribute("disabled")) el.doCommand();
        m.hidePopup();
        await wvT.waitFor(() => !win.document.getElementById("wv-lf-sort-menu"), 3000, 20);
        return out;
    }

    const entry = (i, text, hit) => ({ i, entry: { text: "[" + (i + 1) + "] " + text, label: "[" + (i + 1) + "]", rects: [[0, 1, 1, 2, 2]] }, hit: hit ? { ids: [hit.id], how: "doi", pdf: false, away: null, others: 0 } : null, shown: true });
    const dataOf = (rows) => ({ rows, have: rows.filter((r) => r.hit).length, total: rows.length });
    // By your papers: 1, -, -, -, 0. By OpenAlex: 1,204, 40, no DOI, 0, not there.
    const five = () => dataOf([
        entry(0, "Harkwell, X. 2020 Rain heard from a cellar. J. Test 1, 2.", P1),
        entry(1, "Brunel, K. 2001 Slow gravel on inclined planes. J. Test 1, 2-3. doi:" + D("b")),
        entry(2, "Corvin, L., ibid., 44."),
        entry(3, "Drax, M. 2005 Sheared layers of dry sand. J. Test 4, 5. doi:" + D("d")),
        entry(4, "Vantreight, X. 2022 Rivers that hardly flow. J. Test 5, 6.", P2),
    ]);
    /** The library pane's References of `item` shows `data`. */
    async function refs(item, data) {
        const proto = Object.getPrototypeOf(wv);
        shown.set(item.id, { fake: { wvLib: true, itemID: item.id, _window: win, tabID: null, type: "pdf" }, data });
        wv._wvRefsSecReader = function (b, it, d) { const s = it && shown.get(it.id); return s ? s.fake : proto._wvRefsSecReader.call(this, b, it, d); };
        wv._wvRefsDocRows = function (r) { const s = r && shown.get(r.itemID); return s && s.fake === r ? s.data : proto._wvRefsDocRows.call(this, r); };
        await win.ZoteroPane.selectItem(P2.id === item.id ? P1.id : P2.id);
        await win.ZoteroPane.selectItem(item.id);
        wv._wvRefsSecRefreshFor(null);
        // The first author's name: a row of yours is drawn with its item's words, not as printed.
        const first = /^\[\d+\] (\p{L}+)/u.exec(data.rows[0].entry.text)[1];
        assert.ok(await wvT.waitFor(() => rf() && !rf().hidden && rowsOf(rf()).length >= Math.min(100, data.rows.length) && rowsOf(rf()).some((r) => r.textContent.includes(first)), 20000, 50), "References of " + item.id + ": " + rowsOf(rf()).length);
    }

    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        win = Zotero.getMainWindow();
        user = Zotero.Libraries.userLibraryID;
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        C = await article({ title: "Weather of small ponds", date: "1990", DOI: D("c"), _first: "Famousby" });
        P1 = await article({ title: "Rain heard from a cellar", date: "2020", DOI: D("p1"), _first: "Harkwell" });
        P2 = await article({ title: "Rivers that hardly flow", date: "2022", DOI: D("p2"), _first: "Vantreight" });
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        for (const it of [C, P1, P2]) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: it.getCreators()[0].lastName, DOI: it.getField("DOI"), pdf: true });
        // P1 cites C; P2 cites C and P1.
        L.wvCbPut(ix, 1700001000, { s: "ft:1:1", src: "ft", p: P1.id, l: user, g: 1, c: [[0, C.id]] });
        L.wvCbPut(ix, 1700001001, { s: "ft:1:1", src: "ft", p: P2.id, l: user, g: 1, c: [[0, C.id], [1, P1.id]] });
        was = { ix: wv._wvCbIx, rix: wv._wvRefsIx };
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvCbPass = async () => {};
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            if (hold) await hold; else await wvT.sleep(20);   // fixed-wait: a network answer's delay
            // Not a 503 or a 429: those are asked again for 25 s first (people.ts _wvPeopleGetPolite), "…" all that time.
            if (fails) throw new Error("HTTP 500");
            const u = decodeURIComponent(url);
            if (u.includes("/works/doi:")) return { id: "https://openalex.org/W8200001", doi: "https://doi.org/" + D("c"), cited_by_count: 3 };
            if (u.includes("filter=cites:")) return { meta: { count: 3, next_cursor: null }, results: [
                { id: "https://openalex.org/W820011", doi: "https://doi.org/" + D("w"), display_name: "Tides of a shallow lagoon", publication_year: 2025, primary_location: null, authorships: [{ author: { display_name: "Ada Morrowind" } }], cited_by_count: 88 },
                { id: "https://openalex.org/W820012", doi: "https://doi.org/" + D("p1"), display_name: "Rain heard from a cellar", publication_year: 2020, primary_location: null, authorships: [{ author: { display_name: "X. Harkwell" } }], cited_by_count: 1204 },
                { id: "https://openalex.org/W820013", doi: null, display_name: "Pebbles in a barrel", publication_year: 2019, primary_location: null, authorships: [{ author: { display_name: "Dov Eskerby" } }], cited_by_count: 0 },
            ] };
            const m = /filter=doi:([^&]*)/.exec(u), ds = m ? m[1].split("|") : [], got = ds.map((d) => d.replace(D(""), "")).filter((k) => COUNT[k] !== undefined || /^n\d/.test(k));
            return { meta: { count: got.length }, results: got.map((k, i) => ({ id: "https://openalex.org/W83" + i, doi: "https://doi.org/" + D(k), cited_by_count: COUNT[k] !== undefined ? COUNT[k] : Number(k.slice(1)) * 3 })) };
        };
    });

    afterEach(async function () {
        hold = null;
        fails = false;
        delete wv._wvRefsSecReader;
        delete wv._wvRefsDocRows;
        shown.clear();
        for (const [k, v] of had) { if (v === null) Zotero.Prefs.clear("weavero." + k); else pref(k, v); }
        // What is known is forgotten: each case asks anew.
        await wv._wvCbKeptForget();
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "totals.jsonlz4"), { ignoreAbsent: true });
        wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1;
        calls = [];
    });

    after(async function () {
        delete wv._wvPeopleGet;
        delete wv._wvCbPass;
        if (was) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; wv._wvCbWorksCache = null; }
        await wvT.erase(...made.slice().reverse());
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("two orders in the menu, never mixed; no number while another order is chosen", async function () {
        await refs(C, five());
        assert.equal(nums(rf()), "    ", "the paper's order: no number");
        const m = await choose(rf(), null), at = m.findIndex((x) => x.field === "cited");
        assert.deepEqual(m.slice(at, at + 2).map((x) => [x.field, x.label, x.off]), [["cited", "Cited in your libraries", false], ["total", "Cited in all (OpenAlex)", false]]);
        await choose(rf(), "year");
        await until(() => order(rf()), "4 0 3 1 2", "by year");
        assert.equal(rf().querySelector(".wv-lf-n"), null);
        assert.equal(asked().length, 0);
    });

    it("Cited in your libraries: the number of your papers, 0 too, a dash for a paper in none of them, last both ways; nothing is asked online", async function () {
        pref("citedByOnlineAuto", true);
        await refs(C, five());
        await choose(rf(), "cited");
        await until(() => order(rf()), "0 4 3 1 2", "most cited first");
        assert.equal(nums(rf()), "1 0 – – –");
        assert.equal(word(rf()), "By yours");
        const r = rowsOf(rf());
        assert.deepEqual(tip(r[0]), ["Cited by 1 paper in your libraries", "Citations in all: not known, OpenAlex has not been asked."]);
        assert.deepEqual(tip(r[2]), ["Not in your libraries: how many of your papers cite it is not counted.", "Citations in all: not known, OpenAlex has not been asked."]);
        assert.deepEqual(tip(r[4]).slice(1), ["Citations in all: not known, it has no DOI."]);
        rf().querySelector(".wv-lf-sortdir").click();
        await until(() => order(rf()), "4 0 3 1 2", "turned round");
        await wvT.sleep(400);   // fixed-wait: past the time after which something would be asked
        assert.equal(asked().length, 0, "nothing is asked for this order");
    });

    it("Cited in all: the lines keep their order with “…” while OpenAlex is asked, then move once; 0 a number, not known last both ways; the same elements", async function () {
        pref("citedByOnlineAuto", true);
        await refs(C, five());
        let go = null;
        hold = new Promise((r) => { go = r; });
        const before = rowsOf(rf()), seen = [], watch = new win.MutationObserver(() => { const o = order(rf()); if (seen[seen.length - 1] !== o) seen.push(o); });
        await choose(rf(), "total");
        await until(() => nums(rf()), "… … … … …", "while it is asked");
        watch.observe(before[0].parentNode, { childList: true });
        assert.ok(await wvT.waitFor(() => asked().length === 1, 10000, 20), "asked");
        assert.equal(order(rf()), "0 1 2 3 4", "the order it had");
        assert.include(tip(rowsOf(rf())[1])[1], "OpenAlex is being asked");
        assert.isTrue(rf().querySelector(".wv-lf-sortbox").hasAttribute("data-wv-lf-wait"));
        go();
        await until(() => order(rf()), "0 1 3 4 2", "the most cited first");
        await wvT.sleep(400);   // fixed-wait: nothing moves it again
        watch.disconnect();
        assert.deepEqual(seen, ["0 1 3 4 2"], "once");
        assert.deepEqual(rowsOf(rf()).map((r) => before.indexOf(r)), [0, 1, 3, 4, 2], "the same elements");
        assert.equal(nums(rf()), "1,204 40 0 – –");
        assert.equal(word(rf()), "By all");
        const r = rowsOf(rf());
        assert.deepEqual(tip(r[0]), ["Cited by 1 paper in your libraries", "Cited 1,204 times in all (OpenAlex, " + today() + ")"]);
        assert.deepEqual(tip(r[3]), ["Cited by 0 papers in your libraries", "Citations in all: not known, OpenAlex does not have it."]);
        assert.equal(asked().length, 1, "one request for the paper");
        assert.notInclude(asked()[0], "mailto");
        rf().querySelector(".wv-lf-sortdir").click();
        await until(() => order(rf()), "3 1 0 4 2", "turned round, the unknown still last");
        await refs(C, five());
        await until(() => order(rf()), "3 1 0 4 2", "opened again");
        assert.equal(asked().length, 1, "kept: nothing is asked twice");
    });

    it("“Ask OpenAlex … automatically” off: the paper in front on the choice, not the next one, whose tooltip says how", async function () {
        pref("citedByOnlineAuto", false);
        await refs(C, five());
        await choose(rf(), "total");
        await until(() => order(rf()), "0 1 3 4 2", "the paper in front");
        assert.equal(asked().length, 1);
        await refs(P1, dataOf([entry(0, "Oswin, B. 2003 Mud in motion. J. Test 9, 1. doi:" + D("n5")), entry(1, "Quell, A. 2004 Mud at rest. J. Test 9, 2. doi:" + D("x"))]));
        await wvT.sleep(500);   // fixed-wait: past the time after which it would ask
        assert.equal(asked().length, 1, "the next paper asks nothing by itself");
        assert.equal(order(rf()) + "/" + nums(rf()), "0 1/– –", "in the paper's order");
        assert.deepEqual(tip(rowsOf(rf())[0]).slice(1), ["Citations in all: not known, OpenAlex has not been asked.", "The list is in the order of the paper.", "Choose “Cited in all (OpenAlex)” again to ask for this paper: “Ask OpenAlex for citing papers automatically” is off."]);
        await choose(rf(), "total");
        await until(() => order(rf()) + "/" + nums(rf()), "0 1/15 7", "chosen again");
        assert.equal(asked().length, 2);
    });

    it("no answer: the paper's order, a dash and why; asked again when the order is chosen again, not by itself", async function () {
        pref("citedByOnlineAuto", true);
        fails = true;
        await refs(C, five());
        await choose(rf(), "total");
        await until(() => nums(rf()), "– – – – –", "no answer");
        assert.equal(order(rf()), "0 1 2 3 4");
        assert.deepEqual(tip(rowsOf(rf())[1]).slice(1), ["Citations in all: OpenAlex did not answer.", "The list is in the order of the paper.", "Choose “Cited in all (OpenAlex)” again to ask again."]);
        assert.include(clean(drop(rf()).getAttribute("title")), "OpenAlex did not answer");
        const n = asked().length;
        fails = false;
        await refs(C, five());
        await wvT.sleep(500);   // fixed-wait: past the time after which it would ask
        assert.equal(asked().length, n, "not again by itself");
        await choose(rf(), "total");
        await until(() => order(rf()), "0 1 3 4 2", "asked again");
    });

    it("OpenAlex off in Data Sources: the entry is grey and says so, nothing is asked", async function () {
        pref("citedByOnlineAuto", true);
        pref("sources.openalex", false);
        await refs(C, five());
        const e = (await choose(rf(), "total")).find((x) => x.field === "total");
        assert.deepEqual([e.off, e.tip], [true, "OpenAlex is turned off in Weavero’s settings."]);
        // Chosen before it was turned off.
        wv._wvLfSetSort("references", "total:desc");
        await until(() => nums(rf()), "– – – – –", "no number");
        assert.include(tip(rowsOf(rf())[1]).join(" "), "OpenAlex is turned off");
        await wvT.sleep(400);   // fixed-wait: past the time after which it would ask
        assert.equal(calls.length, 0);
    });

    it("the number ends the line, the buttons come before it, in the narrowest pane too; the text keeps its place without one", async function () {
        pref("citedByOnlineAuto", true);
        await refs(C, five());
        await choose(rf(), "total");
        await until(() => order(rf()), "0 1 3 4 2", "sorted");
        const pane = win.document.getElementById("zotero-item-pane"), old = pane.getAttribute("width"), style = pane.style.width;
        try {
            for (const w of [Math.round(pane.getBoundingClientRect().width), 320]) {
                pane.setAttribute("width", w);
                pane.style.width = w + "px";
                await wvT.sleep(150);   // fixed-wait: the pane's own layout
                const ends = rowsOf(rf()).map((r) => {
                    const n = r.querySelector(".wv-lf-n"), a = r.getBoundingClientRect(), b = n.getBoundingClientRect(), t = r.querySelector(".wv-refs-sec-text").getBoundingClientRect(), k = r.querySelector(".wv-refs-sec-btns");
                    r.setAttribute("data-wv-refs-sel", "1");
                    const over = k.getBoundingClientRect();
                    r.removeAttribute("data-wv-refs-sel");
                    assert.isAtLeast(b.left, t.right, "after the text");
                    assert.isAtMost(over.right, b.left + 0.5, "the buttons before the number");
                    assert.isAtMost(r.scrollWidth, Math.ceil(a.width), "the row is no wider");
                    return Math.round((a.right - b.right) * 10) / 10;
                });
                assert.deepEqual(new Set(ends).size, 1, "one edge: " + ends.join());
                assert.equal(ends[0], 4, "Zotero's 4 px at the end");
            }
        }
        finally { if (old === null) pane.removeAttribute("width"); else pane.setAttribute("width", old); pane.style.width = style; }
    });

    it("Citing Papers: OpenAlex's list brings the numbers, no request more; a paper of yours has OpenAlex's too, one it does not list a dash", async function () {
        pref("citedByOnlineAuto", true);
        await win.ZoteroPane.selectItem(P1.id);
        await win.ZoteroPane.selectItem(C.id);
        await wv._wvCbOnlineLoad(C);
        wv._wvCbSecRefreshAll();
        assert.ok(await wvT.waitFor(() => cb() && !cb().hidden && rowsOf(cb()).length === 4, 15000, 50), "C's Citing Papers: " + order(cb()));
        await choose(cb(), "total");
        await until(() => order(cb()) + "/" + nums(cb()), "P1 W820011 W820013 P2/1,204 88 0 –", "by all");
        assert.deepEqual(tip(rowsOf(cb())[3]), ["Cited by 0 papers in your libraries", "Citations in all: not known, it is not in OpenAlex’s list of citing papers."]);
        await choose(cb(), "cited");
        await until(() => order(cb()) + "/" + nums(cb()), "P1 P2 W820011 W820013/1 0 – –", "by yours");
        assert.equal(asked().length, 0, "none asked for by itself");
    });

    it("a second window on the same paper: one request, both lists in the new order", async function () {
        pref("citedByOnlineAuto", true);
        const w2 = await wvT.openMainWindow();
        assert.ok(w2, "a second window");
        try {
            win.focus();
            await refs(C, five());
            await w2.ZoteroPane.selectItem(C.id);
            const there = () => { const d = w2.document.querySelector("#zotero-item-pane item-details"); return d && Array.from(w2.document.querySelectorAll('item-pane-custom-section[data-pane$="weavero-references"]')).find((s) => s.getBoundingClientRect().width > 0 && s.item && s.item.id === C.id); };
            assert.ok(await wvT.waitFor(() => { wv._wvRefsSecRefreshFor(null); return rowsOf(there()).length === 5; }, 20000, 200), "its References");
            await choose(rf(), "total");
            await until(() => order(rf()), "0 1 3 4 2", "here");
            await until(() => order(there()) + "/" + nums(there()), "0 1 3 4 2/1,204 40 0 – –", "there");
            assert.equal(asked().length, 1);
        }
        finally { w2.close(); await wvT.closedMainWindowsGone(); }
    });

    it("the keyboard: a line's number is said when the line has the focus; the menu and the arrow work by keys", async function () {
        await refs(C, five());
        await choose(rf(), "cited");
        await until(() => order(rf()), "0 4 3 1 2", "by yours");
        const r = rowsOf(rf())[0], n = r.querySelector(":scope > .wv-lf-n");
        assert.equal(n.getAttribute("role"), "img");
        r.setAttribute("tabindex", "0");
        r.dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
        assert.include(clean(n.getAttribute("aria-label")), "Cited by 1 paper in your libraries");
        const dir = rf().querySelector(".wv-lf-sortdir");
        dir.focus();
        dir.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await until(() => order(rf()), "4 0 3 1 2", "turned by Enter");
    });

    it("300 references: sorted by either count no slower than by year; the rows stay in view", async function () {
        pref("citedByOnlineAuto", true);
        const many = () => dataOf(Array.from({ length: 300 }, (_x, i) => entry(i, "Aldin, K. " + (1950 + i % 70) + " Study number " + i + " of invented flows. J. Test " + i + ", 1-9. doi:" + D("n" + i))));
        const time = async (sort) => {
            wv._wvLfSetSort("references", "paper");
            await until(() => rowsOf(rf()).length + " " + order(rf()).split(" ").slice(0, 3).join(), "300 0,1,2", "the paper's order");
            const t = win.performance.now();
            wv._wvLfSetSort("references", sort);
            return win.performance.now() - t;
        };
        await refs(C, many());
        assert.ok(await wvT.waitFor(() => rowsOf(rf()).length === 300, 15000, 20));
        wv._wvLfSetSort("references", "total:desc");
        await until(() => order(rf()).split(" ").slice(0, 3).join(), "299,298,297", "by all");
        assert.equal(asked().length, 3, "100 papers in a request");
        const best = {};
        for (let k = 0; k < 5; k++) for (const s of ["year:desc", "cited:desc", "total:desc"]) best[s] = Math.min(best[s] || 1e9, await time(s));
        const out = Services.env.get("WV_TEST_OUT");
        if (out) await IOUtils.writeUTF8(PathUtils.join(out, "cited-counts-300-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), JSON.stringify(best));
        assert.isAtMost(best["cited:desc"], best["year:desc"] * 1.5 + 10, JSON.stringify(best));
        assert.isAtMost(best["total:desc"], best["year:desc"] * 1.5 + 10, JSON.stringify(best));
    });
});
