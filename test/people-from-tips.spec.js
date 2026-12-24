/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Where a value comes from, on hover (srctip140, MJT 2026-12-22 12:30: "Wherever possible and suitable, I should be able
// to see by hovering where the data is from"): "From: <every source that gives this value>, read on <day>" in the
// tooltip of the researcher's page, the side pane, the Publications table and the Researchers list. The rule itself (the
// order, the days, who is not named): test/unit/people-srctip.unit.ts. The people and the works are made up.

describe("Weavero — Researchers: a tooltip says where each value comes from", function () {
    this.timeout(90000);
    let wv, win, item;
    const R = {}, saved = {}, asked = [];
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane", "people.workColumns", "people.psplit"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/ /g, " ");
    const tip = (el) => (el ? plain(el.getAttribute("title")) : "(no element)");
    const OA = "2026-12-10", ORC = "2026-12-12";
    const L = (fact, value, source, status, date, more) => Object.assign({ fact, value, source, status }, date ? { date } : {}, more || {});
    const page = () => q(".wv-pp-main[data-wv-pp-record='" + R.Marlow.id + "']");
    const pane = () => q(".wv-pp-pane");
    const val = (host, fact, value) => Array.from(host.querySelectorAll("[data-wv-pp-fact='" + fact + "'] .wv-pp-val")).find((r) => r.getAttribute("data-value") === value);
    const vtext = (host, fact, value) => { const r = val(host, fact, value); return r ? r.querySelector(".wv-pp-vtext") : null; };
    const over = (el) => el.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, cancelable: true, view: win }));
    const work = (n, more) => Object.assign({ id: "W70" + n, doi: "10.5555/tip." + n, title: "Rivulets on a made-up slope, part " + n, year: 2000 + n, venue: "Journal of Examples",
        authors: ["Ines Marlow"], nAuthors: 1, type: "journalArticle", oaType: "article", cited: 10 + n }, more || {});

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTableOpen", "_wvPeopleCreate", "_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet", "_wvPeopleCacheRead"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        // The second work in My Library, its journal written another way than OpenAlex's.
        item = new Zotero.Item("journalArticle");
        item.libraryID = Zotero.Libraries.userLibraryID;
        item.setField("title", work(2).title);
        item.setField("DOI", work(2).doi);
        item.setField("date", "2002");
        item.setField("publicationTitle", "J. Ex.");
        item.setCreators([{ creatorType: "author", lastName: "Marlow", firstName: "Ines" }]);
        await item.saveTx();
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        R.Quill = await wv._wvPeopleCreate("Quill", "Tobias");
        R.Marlow = await wv._wvPeopleCreate("Marlow", "Ines");
        R.Marlow.check = false;
        R.Marlow.lines.push(
            L("orcid", "0000-0002-1825-0097", "openalex", "suggested", OA), L("orcid", "0000-0002-1825-0097", "orcid", "confirmed", ORC),
            L("openalex", "A5000000001", "openalex", "confirmed", OA),
            L("position", "Professor", "orcid", "confirmed", ORC),
            // The institutions differ: Google Scholar's alone, ORCID's alone.
            L("institution", "Northfield University", "orcid", "confirmed", ORC), L("institution", "Southfield College", "scholar", "suggested", OA),
            L("country", "DE", "scholar", "suggested", OA),
            L("phd.institution", "Old Harbor Institute", "me", "chosen", ORC),
            L("phd.year", "2001", "orcid", "confirmed", OA), L("phd.year", "2001", "wikidata", "suggested", OA),
            L("name.other", "Marlow-Finch, Ines", "items", "confirmed", OA),
            L("web", "https://example.org/marlow", "orcid", "confirmed", ORC), L("web", "https://example.org/old", "openalex", "rejected", OA),
            L("link.lab", "Bo Fenwick", "wikidata", "suggested", OA, { years: "1998–2001" }), L("link.lab", "Bo Fenwick", "orcid", "confirmed", OA));
        R.Marlow.contact = [{ id: "c1", kind: "email", label: "work", value: "ines@example.org" }];
        R.Marlow.custom = [{ id: "f1", label: "Office", value: "B 12" }];
        R.Marlow.events = [{ id: "e1", date: "2026-11-25", what: "Seminar", where: "Room 4", link: "https://example.org/seminar" }];
        await wv._wvPeopleSave(Object.values(R));
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet", "_wvPeopleCacheRead"]) saved[m] = wv[m];
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) wv[m] = async (url) => { asked.push(String(url)); throw new Error("refused by the test"); };
        wv._wvPeopleCacheRead = async (id) => (id === R.Marlow.id ? { date: OA + "T09:00:00Z", works: [work(1), work(2)], worksCount: 2,
            raw: { openalex: { A5000000001: { id: "https://openalex.org/A5000000001", cited_by_count: 50, summary_stats: { h_index: 3, i10_index: 1 } } } } } : null);
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-table .row[data-wv-pp-person='" + R.Marlow.id + "']"), 8000, 40), "the table");
        asked.length = 0;
    });

    after(async function () {
        for (const m of Object.keys(saved)) wv[m] = saved[m];
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        await wvT.erase(item);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the Researchers list: a column's value says its source under the pointer, never before", function () {
        const row = q(".wv-pp-table .row[data-wv-pp-person='" + R.Marlow.id + "']");
        const cell = (k) => row.querySelector("[data-wv-pp-col='" + k + "']");
        assert.isFalse(cell("institution").hasAttribute("title"), "nothing worked out while the rows are drawn");
        // The element under the pointer carries it: Zotero's own table writes a cut text's whole words there on mouseover,
        // or takes the tooltip away (virtualized-table.jsx _handleMouseOver).
        const said = (el) => { over(el); return tip(el); };
        const cut = (el) => el.offsetWidth < el.scrollWidth;
        const wide = (el, w) => { el.style.flex = "0 0 " + w; el.style.minWidth = "0"; el.style.width = w; el.style.maxWidth = w; };
        const inst = cell("institution");
        wide(inst, "400px");
        assert.isFalse(cut(inst), "a wide column");
        assert.strictEqual(said(inst), "From: ORCID, read on " + ORC);
        wide(inst, "30px");
        assert.isTrue(cut(inst), "a narrow column");
        assert.strictEqual(said(inst), "Northfield University\nFrom: ORCID, read on " + ORC, "a cut value: its whole text first, as Zotero's lists");
        assert.strictEqual(said(inst), "Northfield University\nFrom: ORCID, read on " + ORC, "once, however often the pointer comes back");
        for (const k of ["country", "phd"]) if (cell(k)) wide(cell(k), "200px");
        assert.strictEqual(said(cell("country")), "From: Google Scholar, read on " + OA);
        if (cell("phd")) assert.strictEqual(said(cell("phd")), "From: ORCID and Wikidata, read on " + OA);
        wide(cell("name"), "400px");
        assert.notInclude(said(cell("name").querySelector(".wv-pp-tnametext")), "From", "a name nobody typed: no source claimed");
        const quill = q(".wv-pp-table .row[data-wv-pp-person='" + R.Quill.id + "'] [data-wv-pp-col='institution']");
        assert.strictEqual(said(quill), "", "an empty cell: no tooltip");
        wv._wvPeopleTabRender(win);
    });

    it("the side pane: under the name, the identifiers, where the sources disagree, how the libraries' figures are counted", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.checked = new Set();
        v.paneSel = R.Marlow.id;
        wv._wvPeoplePaneFill(win);
        const p = await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Marlow.id ? pane() : null), 8000, 40);
        assert.isOk(p, "the pane");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-sub='position']")), "From: ORCID, read on " + ORC);
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-sub='institution']")), "From: ORCID, read on " + ORC);
        assert.strictEqual(plain(p.querySelector(".wv-pp-hsub").textContent), "Professor · Northfield University", "the line reads as before");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-id='orcid']")), "https://orcid.org/0000-0002-1825-0097\nFrom: OpenAlex (" + OA + ") and ORCID (" + ORC + ")");
        // Where the sources disagree: the mark on the fact's row opens every value, its sources beside it, their days in the tooltip.
        const mark = p.querySelector("[data-wv-pp-fact='institution'] button.wv-pp-vmark");
        assert.isOk(mark, "the mark");
        mark.click();
        const dis = (v) => tip(p.querySelector("[data-wv-pp-fact='institution'] .wv-pp-vopt[data-value='" + v + "'] .wv-pp-vsrc"));
        assert.strictEqual(dis("Northfield University"), "ORCID · " + ORC, "ORCID's alone");
        assert.strictEqual(dis("Southfield College"), "Google Scholar · " + OA, "its neighbour, Google Scholar's alone");
        mark.click();
        const head = await wvT.waitFor(() => q(".wv-pp-pane [data-wv-pp-wkhead]"), 8000, 40);
        assert.strictEqual(tip(head), "Counted from your items, by the author’s name");
        const late = await wvT.waitFor(() => q(".wv-pp-pane [data-wv-pp-latest-src='openalex'] [data-wv-pp-work='W701']"), 8000, 40);
        assert.strictEqual(tip(late), "Double-click to open on doi.org — https://doi.org/10.5555/tip.1\nFrom: OpenAlex, read on " + OA);
    });

    it("the page: every value's own sources, before what a click does; you for what was typed", async function () {
        wv._wvPeopleTableOpen(win, R.Marlow.id, false);
        const p = await wvT.waitFor(() => page(), 8000, 30);
        assert.isOk(p, "the page");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-sub='institution']")), "From: ORCID, read on " + ORC);
        assert.strictEqual(tip(vtext(p, "country", "DE")), "From: Google Scholar, read on " + OA);
        assert.strictEqual(tip(vtext(p, "phd.institution", "Old Harbor Institute")), "From: you");
        assert.strictEqual(tip(vtext(p, "phd.year", "2001")), "From: ORCID and Wikidata, read on " + OA);
        assert.strictEqual(tip(vtext(p, "name.other", "Marlow-Finch, Ines")), "From: your items, read on " + OA);
        assert.strictEqual(tip(vtext(p, "web", "https://example.org/marlow")), "https://example.org/marlow\nFrom: ORCID, read on " + ORC, "a link: its address first");
        assert.strictEqual(tip(vtext(p, "openalex", "A5000000001")), "https://openalex.org/A5000000001\nFrom: OpenAlex, read on " + OA);
        const adv = tip(vtext(p, "link.lab", "Bo Fenwick")).split("\n");
        assert.deepEqual(adv.slice(0, 2), ["From: ORCID and Wikidata, read on " + OA, "Years from: Wikidata"], "the years are Wikidata's alone");
        assert.match(adv[2], /is not in Researchers: click to add them$/, "then what the click does");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-contact='c1'] .wv-pp-cval")), "mailto:ines@example.org\nFrom: you");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-custom='f1'] .wv-pp-evbody")), "From: you");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-event='e1'] .wv-pp-evbody")), "From: you");
        assert.strictEqual(tip(p.querySelector("[data-wv-pp-event='e1'] .wv-pp-evlink")), "https://example.org/seminar\nFrom: you");
        for (const el of p.querySelectorAll("button[title], .wv-pp-flabel[title], .wv-pp-sectitle[title]")) assert.notMatch(tip(el), /^From: /m, "no source on a button or a heading: " + tip(el));
    });

    it("the Publications: the figures, and each cell's own source under the pointer, then the double-click's line", async function () {
        const row = (id) => q("[data-wv-pp-works='openalex'] .wv-pp-wtable .row[data-wv-pp-work='" + id + "']");
        assert.isOk(await wvT.waitFor(() => (row("W701") && row("W702") && row("W702").getAttribute("data-in") === "true" ? true : null), 15000, 40), "the two publications, the second in My Library");
        const h = plain(q("[data-wv-pp-stat='h']").getAttribute("aria-description")).split("\n");
        assert.strictEqual(h[0], "h-index: 3");
        assert.match(h[1], /^3 of their publications/);
        assert.strictEqual(h[2], "From: OpenAlex, read on " + OA);
        const cell = (id, k) => {
            const c = row(id).querySelector("[data-wv-pp-col='" + k + "']"), el = c.querySelector(".wv-pp-w" + k) || c.lastElementChild || c;
            over(el);
            const all = tip(el), whole = el.offsetWidth < el.scrollWidth ? el.textContent + "\n" : "";
            assert.isTrue(all.startsWith(whole), "a cut text's words first: " + all);
            return all.slice(whole.length);
        };
        const FROM = "From: OpenAlex, read on " + OA, DOI = "\nDouble-click to open on doi.org";
        for (const k of ["title", "authors", "year", "venue"]) assert.strictEqual(cell("W701", k), FROM + DOI, k + " of a work not in the libraries");
        const cited = row("W701").querySelector(".wv-pp-wcited");
        over(cited);
        assert.strictEqual(tip(cited), "Cited 11 times (OpenAlex, " + OA + ")" + DOI, "whose count, of which day, and the double-click; Zotero's table does not take it away");
        const BOTH = "From: OpenAlex (" + OA + ") and your items\nDouble-click to view online";
        assert.strictEqual(cell("W702", "title"), BOTH);
        assert.strictEqual(cell("W702", "year"), BOTH);
        assert.strictEqual(cell("W702", "venue"), "From: your items\nDouble-click to view online", "the journal as your item writes it");
    });

    it("the edit mode keeps its source marks and says it once; nothing was asked online", async function () {
        wv._wvPeopleTableOpen(win, R.Marlow.id, true);
        const chips = await wvT.waitFor(() => { const r = page() && val(page(), "country", "DE"); return r && r.querySelector(".wv-pp-src") ? r : null; }, 8000, 30);
        assert.isOk(chips, "the source beside the value");
        assert.isFalse(chips.querySelector(".wv-pp-vtext").hasAttribute("title"), "not a second time in the tooltip");
        assert.deepEqual(asked, [], "no request");
        const v = wv._wvPeopleViewOf(win); v.pageEdit = false; wv._wvPeopleTabRender(win);
    });
});
