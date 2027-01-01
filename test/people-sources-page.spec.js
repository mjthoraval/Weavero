/* global describe, it, before, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils */

// A researcher's Data Sources page (srcpage140, MJT 2026-12-22: "I need to have a big information page explaining all the
// different sources available and how they are used in Weavero", "The top right info button is too small to give useful
// information, including all statistics of where the data already included and what could still be used to complete the
// data"): the header's info button opens it over the researcher's page.
//   - two parts told apart (dsfold142; MJT 2026-12-25 18:28: "It should be made more clear what are the sources specific to
//     the researcher, and the part that just gives general information on the sources"): "Sources for <name>" (What Each
//     Source Gave, What Could Complete It) above, About the Sources below, a list and the details of the one chosen;
//   - the line between them: a height of its own, kept; folded, maximised; the arrows, a drag, a click;
//   - opening it asks nothing online;
//   - its x and Escape return to the researcher's page: the scroll place, the keyboard on the info button (the top line and
//     its arrow: people-srchead.spec.js);
//   - each gap has at most one action, the researcher page's own.
// The numbers themselves: test/unit/people-srcstat.unit.ts. The people are made up.

describe("Weavero — Researchers: the Data Sources page", function () {
    this.timeout(90000);
    let wv, win, doc, asked = [];
    const R = {}, saved = {};
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane", "people.dsplit", "people.dsplit.state"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "").replace(/\u00a0/g, " ");
    const L = (fact, value, source, status) => ({ fact, value, source: source || "me", status: status || "chosen" });
    const dayAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    const READ = dayAgo(10);
    const work = (n, more) => Object.assign({ id: "W10" + n, doi: "10.5555/ds." + n, title: "Drops on a made-up surface, part " + n, year: 2000 + n, venue: "Journal of Examples",
        authors: ["Ines Marlow"], nAuthors: 1, type: "journalArticle", oaType: "article", cited: n, abstract: "" }, more || {});
    // Marlow: looked up ten days ago; three works read of the five OpenAlex counts, two with an abstract.
    const cacheOf = {
        Marlow: () => ({
            date: READ + "T09:00:00Z", works: [work(1, { abstract: "One." }), work(2, { abstract: "Two." }), work(3, { doi: "" })], worksCount: 5,
            raw: { openalex: { A5000000001: { id: "https://openalex.org/A5000000001", cited_by_count: 50, summary_stats: { h_index: 3, i10_index: 1 } } } },
            s2: { h: 2, papers: 4, cites: 40, url: "https://www.semanticscholar.org/author/1", date: dayAgo(9) + "T10:00:00Z" },
        }),
    };
    const page = (id) => q(".wv-pp-main[data-wv-pp-record='" + id + "']");
    const ds = (id) => q(".wv-pp-main[data-wv-pp-ds='" + id + "']");
    const ready = (id) => wvT.waitFor(() => (ds(id) && ds(id).querySelector("[data-wv-pp-ds-ready]") ? ds(id) : null), 8000, 30);
    const openPage = async (id) => {
        wv._wvPeopleTableOpen(win, id, false);
        assert.isOk(await wvT.waitFor(() => page(id), 5000, 30), "the researcher's page");
        return page(id);
    };
    const openDs = async (id) => {
        const p = await openPage(id);
        p.querySelector(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const d = await ready(id);
        assert.isOk(d, "the Data Sources page");
        return d;
    };
    const gapsOf = (d) => Array.from(d.querySelectorAll("[data-wv-pp-ds-gap]")).map((g) => {
        const b = g.querySelector("[data-wv-pp-ds-act]");
        return g.getAttribute("data-wv-pp-ds-gap") + ":" + (b ? b.getAttribute("data-wv-pp-ds-act") : "-");
    });

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleSourcesOpen", "_wvPeopleSourcesClose", "_wvPeopleSourcesDo", "_wvPeopleTabOpen", "_wvPeopleCreate", "_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet", "_wvPeopleCacheRead"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        R.Marlow = await wv._wvPeopleCreate("Marlow", "Ines");
        R.Marlow.check = false;
        R.Marlow.lines.push(Object.assign(L("orcid", "0000-0002-1825-0097"), { date: READ }), L("openalex", "A5000000001", "openalex", "confirmed"),
            L("position", "Professor", "orcid", "confirmed"), L("institution", "Northfield University", "orcid", "confirmed"),
            L("phd.institution", "Old Harbor Institute", "orcid", "confirmed"), L("phd.year", "2001", "orcid", "confirmed"),
            L("web", "https://example.org/marlow", "orcid", "confirmed"), L("web", "https://example.org/old", "openalex", "rejected"));
        R.Marlow.from = { key: "ABCD1234", title: "Drops on a made-up surface" };
        R.Quill = await wv._wvPeopleCreate("Quill", "Tobias");
        await wv._wvPeopleSave(Object.values(R));
        // Nothing goes online in this file: every request the researchers' code could make is counted and refused.
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet", "_wvPeopleCacheRead"]) saved[m] = wv[m];
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) wv[m] = async (url) => { asked.push(String(url)); throw new Error("refused by the test"); };
        wv._wvPeopleCacheRead = async (id) => (id === R.Marlow.id ? cacheOf.Marlow() : null);
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-table .row[data-wv-pp-person='" + R.Quill.id + "']"), 8000, 40), "the table");
    });

    after(async function () {
        for (const m of Object.keys(saved)) wv[m] = saved[m];
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    afterEach(function () {
        const v = wv && wv._wvPeopleViewOf(win);
        if (v) { v.src = null; v.pageEdit = false; v.editing = null; v.linkDraft = null; }
    });

    it("the info button opens it: two parts, whose each is in its words, every word translated, nothing asked online", async function () {
        await openPage(R.Marlow.id);
        const n0 = asked.length;
        const d = await openDs(R.Marlow.id);
        assert.deepEqual(asked.slice(n0), [], "no request by opening it");
        assert.isNull(page(R.Marlow.id), "in the page's place");
        assert.strictEqual(txt(d.querySelector(".wv-pp-dshead [role='heading']")), "Sources for Ines Marlow", "one title, the person in it");
        assert.include(txt(d.querySelector(".wv-pp-head")), "Marlow", "whose");
        assert.deepEqual(Array.from(d.querySelectorAll("[data-wv-pp-ds-part]")).map((p) => p.getAttribute("data-wv-pp-ds-part") + "=" + txt(p.querySelector("[role='heading']"))),
            ["here=What Each Source Gave", "gaps=What Could Complete It", "all=About the Sources"]);
        const all = d.querySelector("[data-wv-pp-ds-part='all']"), top = d.querySelector(".wv-pp-dsbody");
        assert.include(txt(all.querySelector(".wv-pp-ds-panehead")), "The same for every researcher");
        assert.notInclude(txt(all), "Marlow", "nothing of the person there");
        assert.isFalse(top.contains(all), "a part of its own");
        assert.isAtLeast(all.getBoundingClientRect().top, top.getBoundingClientRect().bottom, "under the other");
        const DARK = "ui.systemUsesDarkTheme", had = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null, ground = (e) => win.getComputedStyle(e).backgroundColor;
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 5000, 30);
                // The page may have been drawn again since: its parts are looked for each time.
                const now = ds(R.Marlow.id), low = ground(now.querySelector("[data-wv-pp-ds-part='all']"));
                assert.strictEqual(low, ground(doc.getElementById("zotero-toolbar-item-tree")), "the ground of Zotero's toolbar");
                assert.strictEqual(ground(now.querySelector(".wv-pp-head")), low, "as the bar's");
                assert.notInclude([ground(now.querySelector(".wv-pp-dsbody")), ground(now), ground(root()), ground(root().querySelector(".wv-pp-side"))], low, "neither the page's nor the left pane's");
            }
        }
        finally { if (had == null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had); }
        assert.notInclude(txt(d), "weavero-people", "no message missing");
        for (const el of d.querySelectorAll("[title], [aria-label]")) assert.notInclude((el.getAttribute("title") || "") + (el.getAttribute("aria-label") || ""), "weavero-", "no tooltip missing");
        assert.strictEqual(doc.activeElement && doc.activeElement.getAttribute("data-wv-pp-act"), "sources", "the keyboard on the info button");
    });

    it("What Each Source Gave: a line per source, the totals, the figures' sources, the item they were added from", async function () {
        const d = await openDs(R.Marlow.id);
        const row = (k) => d.querySelector("[data-wv-pp-ds-src='" + k + "']");
        // By hand: ORCID gave five values (a position, an institution, two of the PhD, a web page); the one rejected is
        // nobody's. OpenAlex gave its identifier; three works, two abstracts, three figures.
        assert.strictEqual(row("orcid").getAttribute("data-wv-pp-ds-n"), "5");
        assert.strictEqual(txt(row("orcid").querySelector(".wv-pp-ds-kinds")), "2 positions and institutions, 2 PhD details, 1 web page");
        assert.strictEqual(row("openalex").getAttribute("data-wv-pp-ds-n"), "1");
        assert.strictEqual(txt(row("openalex").querySelector(".wv-pp-ds-kinds")), "1 identifier, 3 publications, 2 abstracts, 3 citation figures");
        assert.strictEqual(txt(row("openalex").querySelector(".wv-pp-ds-date")), "Read on " + READ);
        assert.strictEqual(txt(row("s2").querySelector(".wv-pp-ds-kinds")), "3 citation figures");
        assert.strictEqual(row("openalex").querySelector("[role='link']").getAttribute("data-wv-url"), "https://openalex.org/A5000000001", "to their page there");
        assert.strictEqual(txt(row("openalex").querySelector("[role='link']")), "Their OpenAlex page", "the words say whose page");
        assert.strictEqual(row("orcid").querySelector("[role='link']").getAttribute("data-wv-url"), "https://orcid.org/0000-0002-1825-0097");
        assert.isNull(row("me").querySelector("[role='link']"), "the user's own: no link");
        assert.strictEqual(txt(row("me").querySelector(".wv-pp-ds-date")), "Kept on " + READ, "nobody reads the user's own");
        const silent = d.querySelector("[data-wv-pp-ds-silent]");
        assert.deepEqual(silent.getAttribute("data-wv-pp-ds-silent").split(",").filter((k) => ["thesesfr", "idref", "wikidata", "scholar"].includes(k)).sort(), ["scholar", "wikidata"], "not asked yet");
        // theses.fr, and IdRef through it, were asked at the last lookup: their record has an ORCID iD (srcauto140).
        assert.strictEqual(txt(d.querySelector("[data-wv-pp-ds-empty='thesesfr,idref']")), "Asked on " + READ + ", nothing found: theses.fr, IdRef");
        const tot = (k) => Number(txt(d.querySelector("[data-wv-pp-ds-total='" + k + "'] > b")));
        assert.strictEqual(tot("confirmed"), 6, "OpenAlex's id and ORCID's five");
        const aside = d.querySelector("[data-wv-pp-ds-total='aside']") ? tot("aside") : 0;
        assert.strictEqual(tot("confirmed") + tot("suggested") + tot("chosen") + tot("items") + aside, tot("values"), "each value in one group");
        assert.strictEqual(tot("rejected"), 1);
        // OpenAlex's list was read in part (3 of 5): at least so many.
        assert.deepEqual(["works", "doi", "abs", "inLib"].map((k) => txt(d.querySelector("[data-wv-pp-ds-total='" + k + "'] > b"))), ["3+", "2+", "2+", "0+"]);
        const mets = Array.from(d.querySelectorAll("[data-wv-pp-metsrc]"));
        assert.deepEqual(mets.map(txt), ["Citation metrics: OpenAlex, " + READ, "Citation metrics: Semantic Scholar, " + dayAgo(9)]);
        const from = d.querySelector("[data-wv-pp-from='ABCD1234']");
        assert.strictEqual(txt(from), "Added from: Drops on a made-up surface");
        // A click opens the address, Enter too.
        const launched = [], was = wv._launchURL;
        wv._launchURL = (u) => launched.push(u);
        try {
            from.querySelector("[role='link']").click();
            row("orcid").querySelector("[role='link']").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        }
        finally { wv._launchURL = was; }
        assert.deepEqual(launched, ["zotero://select/library/items/ABCD1234", "https://orcid.org/0000-0002-1825-0097"]);
    });

    it("What Could Complete It: each gap with its source and at most one action; the same list after a recent lookup", async function () {
        const d = await openDs(R.Marlow.id);
        assert.deepEqual(gapsOf(d), ["wikidata:add", "birth:add", "advisor:add", "scholar:scholar", "abstracts:-", "worksMore:rest"]);
        const gap = (k) => txt(d.querySelector("[data-wv-pp-ds-gap='" + k + "']"));
        assert.include(gap("abstracts"), "1 publication without an abstract");
        assert.include(gap("abstracts"), "no DOI to ask Semantic Scholar by", "said plainly");
        assert.include(gap("worksMore"), "2 older publications");
        assert.include(gap("birth"), "Wikidata");
        for (const b of d.querySelectorAll("[data-wv-pp-ds-act]")) assert.isAbove(b.getAttribute("aria-label").length, txt(b).length + 4, "the button says which gap to a screen reader");
        // Never looked up: that first, and looking them up is the action everywhere it can help.
        const d2 = await openDs(R.Quill.id);
        const g2 = gapsOf(d2);
        assert.strictEqual(g2[0], "never:lookup");
        assert.strictEqual(txt(d2.querySelector("[data-wv-pp-ds-gap='never'] button")), "Look Up Online", "not \"again\" the first time");
        for (const k of ["openalex", "orcid", "birth", "advisor", "phd", "job"]) assert.include(g2, k + ":lookup");
    });

    // The master 2026-12-22 19:55: it "says "No PhD" while the Academic Family Tree gives a PhD year for that person", and the
    // source "is called "academictree.org" in What Is Here and on its card".
    it("the Academic Family Tree: its name everywhere, its address written once, on its card; a PhD year it gives is said where the record has none", async function () {
        const src = wvT.lib().wvAftSource({ v: 1, source: { name: "Academic Family Tree", licence: "CC BY 4.0", version: "2026-04" }, inst: [], people: { 1: ["Quill", "A", "", -1, "fluids", "", 1, 0], 2: ["Ostrander", "W", "", -1, "fluids", "", 0, 1] },
            edges: [[1, 2, 1, 1992, -1, ""]] });
        wv._wvAftLoad = async () => src;
        wv._wvLtPidOfRec = (r) => (r.id === R.Quill.id ? "1" : null);
        try {
            const d = await openDs(R.Quill.id);
            const row = () => d.isConnected ? d.querySelector("[data-wv-pp-ds-gap='phd']") : ds(R.Quill.id) && ds(R.Quill.id).querySelector("[data-wv-pp-ds-gap='phd']");
            assert.isOk(await wvT.waitFor(() => row() && row().querySelector("[data-wv-pp-ds-aft]"), 8000, 30), "the year: " + txt(row()));
            assert.strictEqual(txt(row().querySelector("[data-wv-pp-ds-aft]")), "Academic Family Tree: PhD 1992");
            assert.include(txt(row()), "No PhD", "the record's own gap stays");
            const page = ds(R.Quill.id), here = page.querySelector("[data-wv-pp-ds-src='academictree'] .wv-pp-ds-name"), card = page.querySelector("[data-wv-pp-ds-card='academictree'] .wv-pp-ds-name");
            assert.deepEqual([txt(here), txt(card)], ["Academic Family Tree", "Academic Family Tree"]);
            assert.notInclude(txt(page.querySelector(".wv-pp-dsbody")), "academictree.org", "its name, not its address");
            const home = page.querySelector("[data-wv-pp-ds-card='academictree'] .wv-pp-ds-home");
            assert.strictEqual(txt(home), "https://academictree.org", "written out");
            const asked = [], open = Object.getOwnPropertyDescriptor(wv, "_launchURL");
            wv._launchURL = (u) => { asked.push(u); };
            try { home.click(); } finally { if (open) Object.defineProperty(wv, "_launchURL", open); else delete wv._launchURL; }
            assert.deepEqual(asked, ["https://academictree.org/"]);
        }
        finally { delete wv._wvAftLoad; delete wv._wvLtPidOfRec; }
    });

    it("an action does the page's own thing: the lookup, the Google Scholar address, a field open to type in", async function () {
        const calls = [], was = { r: wv._wvPeopleRefreshFromTab, g: wv._wvPeopleProfileAsk };
        wv._wvPeopleRefreshFromTab = async (_w, id) => { calls.push("lookup " + id); };
        wv._wvPeopleProfileAsk = (_w, what) => { calls.push("scholar " + (what && what.at === "gs" ? what.id : "?")); };
        try {
            let d = await openDs(R.Quill.id);
            d.querySelector("[data-wv-pp-ds-gap='never'] [data-wv-pp-ds-act]").click();
            d = await openDs(R.Marlow.id);
            d.querySelector("[data-wv-pp-ds-gap='scholar'] [data-wv-pp-ds-act]").click();
            assert.deepEqual(calls, ["lookup " + R.Quill.id, "scholar " + R.Marlow.id]);
            d.querySelector("[data-wv-pp-ds-gap='birth'] [data-wv-pp-ds-act]").click();
            const p = await wvT.waitFor(() => page(R.Marlow.id), 4000, 30);
            assert.isOk(p, "their page");
            const inp = await wvT.waitFor(() => (doc.activeElement && doc.activeElement.closest("[data-wv-pp-fact='birth.year']") ? doc.activeElement : null), 3000, 30);
            assert.isOk(inp, "the year of birth's field, ready to type");
            assert.strictEqual(inp.localName, "input");
            wv._wvPeopleViewOf(win).pageEdit = false;
            d = await openDs(R.Marlow.id);
            d.querySelector("[data-wv-pp-ds-gap='advisor'] [data-wv-pp-ds-act]").click();
            assert.isOk(await wvT.waitFor(() => (doc.activeElement && doc.activeElement.getAttribute("data-wv-pp-focus") === "linkname" ? true : null), 3000, 30), "the advisor's name, ready to type");
        }
        finally { wv._wvPeopleRefreshFromTab = was.r; wv._wvPeopleProfileAsk = was.g; }
    });

    it("About the Sources: each with what it gives, when it is asked, what is sent, how sure, its limits", async function () {
        const d = await openDs(R.Marlow.id);
        const cards = Array.from(d.querySelectorAll("[data-wv-pp-ds-card]"));
        const keys = cards.map((c) => c.getAttribute("data-wv-pp-ds-card"));
        for (const k of ["openalex", "orcid", "thesesfr", "idref", "wikidata", "s2", "scholar", "academictree", "crossref", "items", "me"]) assert.include(keys, k);
        assert.strictEqual(new Set(keys).size, keys.length, "each once");
        const field = (k, f) => txt(cards[keys.indexOf(k)].querySelector("[data-wv-pp-ds-field='" + f + "']"));
        for (const k of ["openalex", "orcid", "thesesfr", "idref", "wikidata", "s2", "scholar", "crossref", "academictree"]) {
            for (const f of ["takes", "when", "trust", "limits"]) assert.isAbove(field(k, f).length, 8, k + ": " + f);
            assert.notStrictEqual(field(k, "limits"), "Not known.", k + ": its limits");
            if (k !== "academictree") assert.notStrictEqual(field(k, "sent"), "Nothing.", k + ": what is sent");
            assert.match(cards[keys.indexOf(k)].querySelector("[role='link']").getAttribute("data-wv-url"), /^https:\/\//, k + ": its home page");
        }
        assert.strictEqual(field("academictree", "sent"), "Nothing.");
        assert.match(field("orcid", "trust"), /^Confirmed/);
        assert.match(field("openalex", "trust"), /^Suggested/);
        assert.match(field("idref", "trust"), /^Confirmed.*Suggested.*birth/, "IdRef: its ids confirmed, the rest suggested");
        assert.include(field("thesesfr", "licence"), "Licence Ouverte", "the credit its terms ask for");
    });

    it("the x and Escape: the researcher's page at the same place, the keyboard on the info button", async function () {
        await openPage(R.Marlow.id);
        // The part of the page that scrolls: its upper part since the page has two, a column of it where they are side by side.
        const scroller = () => ["wv-pp-main", "wv-pp-ptop", "wv-pp-track-profile"].map((c) => q("." + c)).find((e) => e && e.scrollHeight > e.clientHeight + 60) || null;
        const sizes = () => ["wv-pp-main", "wv-pp-ptop", "wv-pp-track-profile"].map((c) => { const e = q("." + c); return c + " " + (e ? e.scrollHeight + " px in " + e.clientHeight : "none"); }).join(", ");
        for (const how of ["x", "Escape"]) {
            const m = page(R.Marlow.id);
            const sc = await wvT.waitFor(scroller, 3000, 30);
            assert.isOk(sc, how + ": fixture: a page that scrolls: " + sizes());
            sc.scrollTop = 40;
            const at = sc.scrollTop, cls = sc.classList[0];
            assert.isAtLeast(at, 39, how + ": fixture: scrolled");
            m.querySelector(".wv-pp-actions [data-wv-pp-act='sources']").click();
            const d = await ready(R.Marlow.id);
            assert.strictEqual(d.querySelector(".wv-pp-dsbody").scrollTop, 0, how + ": from its top");
            if (how === "x") d.querySelector("[data-wv-pp-act='sources-close']").click();
            else doc.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => page(R.Marlow.id), 4000, 30), how + ": the researcher's page");
            assert.isNull(ds(R.Marlow.id), how + ": closed");
            assert.approximately(q("." + cls).scrollTop, at, 2, how + ": the same place");
            assert.strictEqual(doc.activeElement && doc.activeElement.getAttribute("data-wv-pp-act"), "sources", how + ": the info button");
        }
    });

    it("from the side pane: the arrow goes to the table; another researcher never shows this one's page", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.checked = new Set(); v.paneSel = R.Marlow.id;
        wv._wvPeopleTabRender(win);
        const pane = await wvT.waitFor(() => q(".wv-pp-pane[data-wv-pp-person='" + R.Marlow.id + "']"), 4000, 30);
        pane.querySelector(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const d = await ready(R.Marlow.id);
        assert.isOk(d, "the page");
        d.querySelector("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-table .row[data-wv-pp-person='" + R.Marlow.id + "']"), 4000, 30), "the table");
        assert.isNull(wv._wvPeopleViewOf(win).sel, "no researcher's page");
        await openDs(R.Marlow.id);
        wv._wvPeopleTableOpen(win, R.Quill.id, false);
        assert.isOk(await wvT.waitFor(() => page(R.Quill.id), 4000, 30), "the other's own page");
        assert.isNull(q("[data-wv-pp-ds]"));
    });

    // One source chosen in the list: its tab, the only one the keyboard comes to, and its details alone.
    const shown = (d) => {
        const on = Array.from(d.querySelectorAll("[data-wv-pp-ds-pick][aria-selected='true']")), cards = Array.from(d.querySelectorAll("[data-wv-pp-ds-card]")).filter((c) => c.getBoundingClientRect().height > 0);
        assert.lengthOf(on, 1); assert.lengthOf(cards, 1);
        const k = on[0].getAttribute("data-wv-pp-ds-pick");
        assert.strictEqual(cards[0].getAttribute("data-wv-pp-ds-card"), k, "its details");
        assert.deepEqual(Array.from(d.querySelectorAll("[data-wv-pp-ds-pick]")).filter((b) => b.tabIndex === 0), on, "one place for the Tab key");
        return k;
    };
    const key = (el, k, more) => el.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, more || {})));

    it("About the Sources: a click or the arrow keys choose one; its details at the right, its address the link; the last one looked at is kept", async function () {
        let d = await openDs(R.Marlow.id);
        const list = d.querySelector(".wv-pp-ds-list"), det = d.querySelector(".wv-pp-ds-det"), keys = Array.from(list.children).map((b) => b.getAttribute("data-wv-pp-ds-pick"));
        assert.strictEqual(list.getAttribute("role"), "tablist");
        assert.strictEqual(list.getAttribute("aria-orientation"), "vertical");
        assert.deepEqual(keys, Array.from(det.children).map((c) => c.getAttribute("data-wv-pp-ds-card")), "each its details");
        assert.isAtLeast(det.getBoundingClientRect().left, list.getBoundingClientRect().right - 1, "at its right");
        const launched = [], was = wv._launchURL;
        wv._launchURL = (u) => launched.push(u);
        try {
            list.querySelector("[data-wv-pp-ds-pick='orcid']").click();
            assert.strictEqual(shown(d), "orcid");
            assert.deepEqual(launched, [], "a name opens no page");
            const home = det.querySelector("[data-wv-pp-ds-card='orcid'] [role='link']");
            assert.strictEqual(txt(home), "https://orcid.org");
            home.click();
            assert.lengthOf(launched, 1);
            assert.match(launched[0], /^https:\/\/orcid\.org\/?$/);
        }
        finally { wv._launchURL = was; }
        list.querySelector("[data-wv-pp-ds-pick='orcid']").focus();
        const step = (k, want) => { key(doc.activeElement, k); assert.strictEqual(shown(d), want, k); assert.strictEqual(doc.activeElement.getAttribute("data-wv-pp-ds-pick"), want, k + ": the keyboard on it"); };
        const at = keys.indexOf("orcid");
        step("ArrowDown", keys[at + 1]);
        step("ArrowUp", "orcid");
        step("End", keys[keys.length - 1]);
        const last = doc.activeElement.getBoundingClientRect(), box = list.getBoundingClientRect();
        assert.isAtMost(last.bottom, box.bottom + 1, "scrolled into sight");
        step("ArrowDown", keys[keys.length - 1]);
        step("Home", keys[0]);
        // From the part above: its name shows it here; not its link, which is the researcher's.
        const above = d.querySelector("[data-wv-pp-ds-src='orcid'] .wv-pp-ds-name");
        above.click();
        assert.strictEqual(shown(d), "orcid");
        // Drawn again, and for somebody else: the same source.
        wv._wvPeopleTabRender(win);
        d = await ready(R.Marlow.id);
        assert.strictEqual(shown(d), "orcid");
        d = await openDs(R.Quill.id);
        assert.strictEqual(shown(d), "orcid");
    });

    it("the line between the two parts: the usual height, the arrows, a drag kept; folded to its head, alone; a name above opens it again", async function () {
        let d = await openDs(R.Marlow.id);
        const pane = () => d.querySelector(".wv-pp-ds-pane"), H = () => pane().getBoundingClientRect().height, top = () => d.querySelector(".wv-pp-dsbody").getBoundingClientRect().height;
        const line = () => d.querySelector(":scope > .wv-split"), pill = () => d.querySelector("[data-wv-pp-pview='both']"), view = (v) => d.querySelector("[data-wv-pp-pview='" + v + "']");
        view("both").click();
        assert.approximately(H(), 236, 0.6, "the usual height");
        assert.strictEqual(line().getAttribute("aria-label"), "Resize About the Sources");
        const drag = async (dy) => {
            const r = line().getBoundingClientRect(), x = r.left + 30, y = r.top, on = line();   // the line, at the top of its band
            const ev = (type, yy) => on.dispatchEvent(new win.PointerEvent(type, { pointerId: 1, button: 0, buttons: type === "pointerup" ? 0 : 1, clientX: x, clientY: yy, bubbles: true, cancelable: true }));
            ev("pointerdown", y); ev("pointermove", y + dy / 2); ev("pointermove", y + dy); ev("pointerup", y + dy);
        };
        await drag(-60);
        assert.approximately(H(), 296, 2, "60 px higher");
        assert.approximately(Number(Zotero.Prefs.get("weavero.people.dsplit")), 296, 2, "kept");
        wv._wvPeopleTabRender(win);
        d = await ready(R.Marlow.id);
        assert.approximately(H(), 296, 2, "drawn again");
        view("fold").click();
        assert.strictEqual(d.getAttribute("data-wv-pp-pstate"), "fold");
        assert.isBelow(H(), 60, "its head only");
        assert.include(txt(pane().querySelector(".wv-pp-ds-panehead")), "About the Sources");
        assert.isAbove(pane().querySelector(".wv-pp-ds-panehead").getBoundingClientRect().height, 10, "seen");
        d.querySelector("[data-wv-pp-ds-src='openalex'] .wv-pp-ds-name").click();
        assert.isFalse(d.hasAttribute("data-wv-pp-pstate"), "open again");
        assert.strictEqual(shown(d), "openalex");
        assert.approximately(H(), 296, 2, "as high as before");
        view("max").click();
        assert.strictEqual(d.getAttribute("data-wv-pp-pstate"), "max");
        assert.strictEqual(top(), 0, "alone");
        assert.isAbove(H(), 296);
        d = await openDs(R.Quill.id);
        assert.strictEqual(d.getAttribute("data-wv-pp-pstate"), "max", "for each researcher");
        view("both").click();
        assert.isAbove(top(), 60, "both");
        // A press of the pill when both are shown: the usual height.
        pill().dispatchEvent(new win.MouseEvent("click", { button: 0, bubbles: true, cancelable: true }));
        assert.approximately(H(), 236, 0.6, "the usual height again");
        // The researcher's page keeps its own.
        await openPage(R.Marlow.id);
        assert.isFalse(page(R.Marlow.id).hasAttribute("data-wv-pp-pstate"));
        for (const k of ["people.dsplit", "people.dsplit.state"]) Zotero.Prefs.clear("weavero." + k);
    });

    it("narrow and wide: nothing cut; the two first parts side by side when there is room, a source's fields in two columns, the list over them in the narrowest", async function () {
        const d = await openDs(R.Marlow.id);
        d.querySelector("[data-wv-pp-ds-pick='openalex']").click();
        const at = async (w) => {
            // Drawn again meanwhile, the page measured would be the one taken away: every place 0.
            for (let n = 0; ; n++) {
                const m = ds(R.Marlow.id);
                m.style.flex = "none"; m.style.boxSizing = "border-box"; m.style.width = w + "px";
                await new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));
                if (m.isConnected || n === 5) { assert.isTrue(m.isConnected, "the page stands still"); return m; }
            }
        };
        const inside = (m, w) => {
            for (const e of [m, m.querySelector(".wv-pp-dsbody"), m.querySelector(".wv-pp-ds-det"), m.querySelector(".wv-pp-ds-list")]) assert.isAtMost(e.scrollWidth, e.clientWidth + 1, "no sideways scroll at " + w + " px");
            for (const el of m.querySelectorAll(".wv-pp-ds-row, .wv-pp-ds-card, .wv-pp-btn, dd, .wv-pp-ds-tab, .wv-pp-ds-panehead > *")) assert.isAtMost(el.getBoundingClientRect().right, m.getBoundingClientRect().right + 1, w + " px, inside: " + txt(el).slice(0, 60));
        };
        try {
            let m = await at(600);
            inside(m, 600);
            const tops = () => ["here", "gaps"].map((k) => Math.round(m.querySelector("[data-wv-pp-ds-part='" + k + "']").getBoundingClientRect().top));
            const lefts = () => new Set(Array.from(m.querySelectorAll("[data-wv-pp-ds-card='openalex'] .wv-pp-ds-field")).map((c) => Math.round(c.getBoundingClientRect().left))).size;
            const L2 = () => m.querySelector(".wv-pp-ds-list").getBoundingClientRect(), D2 = () => m.querySelector(".wv-pp-ds-det").getBoundingClientRect();
            assert.isAbove(tops()[1], tops()[0] + 40, "one under the other");
            assert.strictEqual(lefts(), 1, "one column of fields");
            assert.isAtLeast(D2().left, L2().right - 1, "beside the list");
            m = await at(1600);
            inside(m, 1600);
            assert.strictEqual(tops()[0], tops()[1], "side by side");
            assert.strictEqual(lefts(), 2, "the fields in two columns");
            m = await at(400);
            inside(m, 400);
            assert.isAtLeast(D2().top, L2().bottom - 1, "under the list");
            assert.isAbove(D2().height, 40, "room for the details");
        }
        finally { d.style.flex = ""; d.style.width = ""; }
    });
});
