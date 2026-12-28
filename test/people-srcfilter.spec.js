/* global describe, it, before, after, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// A researcher's page filtered by its sources of data (srcfilter140, MJT 2026-12-22 16:01: "Yes, but the filters should be
// designed in a Weavero way"). The funnel in the top line's buttons, beside the Data Sources button; its popup, a line per
// source that gave something, with its values and its papers; a click shows only that source, Alt+click hides it, several at
// once; the dot and the chip after the name say it; a section left empty says it in one line. The person, the people and the
// papers are invented; nothing goes online.

describe("Weavero — Researchers: the page filtered by its sources of data", function () {
    this.timeout(180000);
    const SELF = ["Quarrendon", "Isolde"], DARK = "ui.systemUsesDarkTheme";
    let wv, win, doc, size, rec, other, kin;
    const made = [], saved = {}, notes = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "").replace(/ /g, " ").trim();
    const until = async (f, what, ms) => { const r = await wvT.waitFor(f, ms || 10000, 40); assert.isOk(r, typeof what === "function" ? what() : what); return r; };
    const L = (fact, value, source, status) => ({ fact, value, source, status: status || "confirmed", date: "2026-12-01" });
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const funnel = () => q(".wv-pp-main > .wv-pp-head [data-wv-pp-act='srcfilter']");
    const popup = () => doc.getElementById("wv-pp-srcf-popup");
    const tile = (k) => popup() && popup().querySelector("[data-wv-pp-srcf-src='" + k + "']");
    const chips = () => Array.from(root().querySelectorAll(".wv-pp-main > .wv-pp-head [data-wv-pp-srcf-chip]")).map((c) =>
        c.getAttribute("data-wv-pp-srcf-chip") + ": " + Array.from(c.children).filter((e) => !e.matches(".wv-chip-remove")).map(txt).join(" "));
    const vals = (fact) => Array.from(main().querySelectorAll("[data-wv-pp-fact='" + fact + "'] .wv-pp-vtext")).map(txt);
    const none = (sec) => { const s = main().querySelector("[data-wv-pp-sec='" + sec + "'][data-wv-pp-srcf-none] .wv-pp-srcf-none"); return s ? txt(s) : null; };
    const rows = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.length : null; };
    const empty = () => q("[data-wv-pp-srcf-empty]");
    const click = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt, view: win }));
    const open = async (r) => { wv._wvPeopleTabOpen(win, { personID: r.id }); await until(() => q(".wv-pp-main[data-wv-pp-record='" + r.id + "']"), "the page of " + r.last); };
    const pop = async () => { if (!popup()) funnel().click(); await until(() => popup() && popup().hasAttribute("data-wv-pp-srcf-ready"), "the popup, its sources counted"); };
    /** `n` papers in the list and in the overview; 0: the line in the place of each. */
    const papers = (n, what) => until(() => (n ? !empty() && rows() === n && q("[data-wv-pp-scn='" + n + "']") : empty() && !q("[data-wv-pp-scn]")), what + ": " + n + " papers, " + rows());
    const fresh = async () => { wv._wvPeopleSrcfClose(win); await open(rec); wv._wvPeopleSrcfSet(win, rec.id, null); await papers(6, "every source"); };

    // Five papers OpenAlex lists, three of them in My Library; one more in My Library that OpenAlex lacks.
    const works = [1, 2, 3, 4, 5].map((n) => ({ id: "W88190" + n, doi: "10.5555/wv-srcf-" + n, title: "WV-TEST srcf Slow rain, part " + n, year: 2010 + n, venue: "Journal of Invented Weather",
        authors: ["Isolde Quarrendon", "Wystan Harcombe"], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: n }));

    before(async function () {
        made.length = notes.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleSrcfOf", "_wvPeopleSrcfSet", "_wvPeopleSrcfOnly", "_wvPeopleSrcfClose", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleCreate", "_wvPeopleSave", "_wvPeopleCacheWrite",
            "_wvPeopleWtProbe", "_wvPeopleUtabSet", "_wvPeopleLibIndexBuild", "_wvPeoplePageEdit", "_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1600, 1100);
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) { saved[m] = wv[m]; wv[m] = async () => { throw new Error("refused by the test"); }; }
        const add = async (title, year, doi) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", title);
            it.setField("date", String(year));
            it.setField("publicationTitle", "Journal of Invented Weather");
            if (doi) it.setField("DOI", doi);
            it.setCreators([{ creatorType: "author", lastName: SELF[0], firstName: SELF[1] }]);
            await it.saveTx();
            made.push(it);
        };
        for (const w of works.slice(0, 3)) await add(w.title, w.year, w.doi);
        await add("WV-TEST srcf A talk OpenAlex lacks", 2020, "");
        // A note under a paper both sources give, and one under the talk only the library has.
        for (const it of [made[0], made[3]]) {
            const n = new Zotero.Item("note");
            n.libraryID = it.libraryID; n.parentID = it.id;
            n.setNote("<p>WV-TEST srcf note on the drizzlewort, " + (it === made[0] ? "paper" : "talk") + "</p>");
            await n.saveTx();
            notes.push(n.id);
        }
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate(...SELF);
        rec.check = false;
        rec.lines.push(L("orcid", "0000-0002-1825-0097", "orcid"), L("position", "Reader in Rain", "orcid"), L("institution", "Fell University", "orcid"), L("institution", "Fell University", "wikidata"),
            L("phd.institution", "Old Harbor Institute", "wikidata", "suggested"), L("country", "SE", "scholar", "suggested"), L("web", "https://rain.example/", "me", "chosen"));
        other = await wv._wvPeopleCreate("Trevose", "Ives");
        other.check = false;
        // Their mentors and trainees, from several sources; no fact of Wikidata's but the links.
        kin = await wv._wvPeopleCreate("Penhallow", "Ysolde");
        kin.check = false;
        const link = (role, who, years, source) => Object.assign(L("link." + role, who, source), { years });
        kin.lines.push(L("position", "Keeper of Fog", "orcid"), link("advisor", "Lorn, Edda", "1999", "wikidata"), link("advisor", "Vane, Corin", "1998", "orcid"),
            ...["2010", "2011", "2012", "2013", "2014", "2015"].map((y, i) => link("student", "Trainee-" + "ABCDEF"[i] + ", Pim", y, i === 1 ? "wikidata" : "orcid")),
            link("student", "Trainee-F, Pim", "2015", "wikidata"));
        await wv._wvPeopleSave([rec, other, kin]);
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-01T09:00:00.000Z", raw: {}, works, worksCount: works.length });
        await wv._wvPeopleLibIndexBuild();
        await fresh();
    });

    after(async function () {
        for (const m of Object.keys(saved)) wv[m] = saved[m];
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, other, kin]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the funnel stands beside the Data Sources button; its popup has a line per source, with what it gave", async function () {
        const b = funnel();
        assert.isOk(b, "in the top line's buttons");
        assert.strictEqual(b.nextElementSibling, q(".wv-pp-main > .wv-pp-head [data-wv-pp-act='sources']"));
        assert.strictEqual(txt({ textContent: b.getAttribute("title") }), "Filter the whole page by source of data");
        assert.notStrictEqual(b.getAttribute("title"), q("[data-wv-pp-sec='works'] .wv-pp-funnel").getAttribute("title"), "not the Publications' words");
        assert.isFalse(b.hasAttribute("data-wv-pp-active"));
        assert.deepEqual(chips(), []);
        await pop();
        assert.strictEqual(funnel().getAttribute("aria-expanded"), "true");
        const got = Array.from(popup().querySelectorAll("[data-wv-pp-srcf-src]")).map((e) => [e.getAttribute("data-wv-pp-srcf-src"), txt(e.querySelector(".wv-pp-flab")), txt(e.querySelector(".wv-pp-fn"))]);
        assert.sameDeepMembers(got, [["openalex", "OpenAlex", "5 publications"], ["scholar", "Google Scholar", "1 value"], ["orcid", "ORCID", "3 values"], ["wikidata", "Wikidata", "2 values"],
            ["items", "Your items", "4 publications"], ["me", "You", "1 value"]]);
        // The click outside, the funnel again, Escape: closed, the keyboard back on the funnel.
        funnel().click();
        assert.isNull(popup());
        await pop();
        popup().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        assert.isNull(popup());
        assert.strictEqual(doc.activeElement, funnel());
        assert.isOk(main(), "Escape closed the popup, not the page");
    });

    // keyrev141 (r3-keyboard 3): the popup never took the focus, so Escape did not close it -- on the Data Sources page it
    // closed the page under it. Real keys: a dispatched one goes where it is sent.
    it("from the keyboard: Enter on the funnel, the focus in the popup; Clear keeps it there; Escape closes the popup alone, on the Data Sources page too", async function () {
        await fresh();
        win.focus();
        const inside = () => popup() && (doc.activeElement === popup() || popup().contains(doc.activeElement));
        const ready = () => until(() => popup() && popup().hasAttribute("data-wv-pp-srcf-ready"), "the popup, its sources counted");
        funnel().focus();
        wvT.realKey(win, "Enter");
        await ready();
        assert.isTrue(inside(), "the focus in the popup");
        wvT.realKey(win, "Tab");
        assert.isTrue(inside() && doc.activeElement !== popup(), "Tab: its first tile");
        tile("orcid").focus();
        wvT.realKey(win, "Enter");
        await papers(0, "only ORCID");
        assert.strictEqual(doc.activeElement, tile("orcid"));
        popup().querySelector("[data-wv-pp-srcf-clear]").focus();
        wvT.realKey(win, "Enter");
        await papers(6, "Clear");
        assert.isTrue(inside(), "Clear is gone, the focus still in the popup");
        wvT.realKey(win, "Escape");
        assert.isNull(popup(), "Escape closed it");
        assert.strictEqual(doc.activeElement, funnel());
        q(".wv-pp-main > .wv-pp-head [data-wv-pp-act='sources']").click();
        const page = () => q(".wv-pp-main[data-wv-pp-ds='" + rec.id + "']");
        await until(page, "the Data Sources page");
        funnel().focus();
        wvT.realKey(win, "Enter");
        await ready();
        funnel().focus();
        wvT.realKey(win, "Escape");
        assert.isNull(popup(), "from the funnel itself: the popup closed");
        assert.isOk(page(), "the page stays");
        assert.strictEqual(doc.activeElement, funnel());
        wvT.realKey(win, "Escape");
        await until(() => !page(), "with no popup, Escape leaves the page, as before");
    });

    it("a click: only that source, the whole page; a value two sources give stays; what is left empty says it in one line; the chip and its x", async function () {
        await fresh();
        await pop();
        tile("orcid").focus();
        click(tile("orcid"));
        await papers(0, "only ORCID");
        assert.strictEqual(tile("orcid").dataset.selected, "true");
        assert.strictEqual(doc.activeElement, tile("orcid"), "the keyboard stays on its line");
        assert.deepEqual(chips(), ["in: Source is ORCID"]);
        assert.isTrue(funnel().hasAttribute("data-wv-pp-active"), "the dot");
        assert.deepEqual([vals("position"), vals("institution"), vals("phd.institution"), vals("country"), vals("web")], [["Reader in Rain"], ["Fell University"], [], [], []]);
        assert.strictEqual(txt(empty().querySelector(".wv-pp-srcf-none")), "Nothing from ORCID");
        assert.strictEqual(txt(q(".wv-pp-upane [data-wv-pp-libitems] .wv-pp-srcf-none")), "Nothing from ORCID", "the overview");
        assert.isNull(q("[data-wv-pp-sec='works'] .wv-pp-stat"), "OpenAlex's figures are not ORCID's");
        q("[data-wv-pp-srcf-chip='in'] .wv-chip-remove").click();
        await papers(6, "the chip's x");
        assert.deepEqual(chips(), []);
        assert.deepEqual(vals("phd.institution"), ["Old Harbor Institute"]);
        assert.isNotOk(wv._wvPeopleSrcfOf(win, rec.id));
    });

    it("Alt+click hides; several at once; Clear all", async function () {
        await fresh();
        await pop();
        click(tile("wikidata"), true);
        await until(() => !vals("phd.institution").length, "Wikidata's alone, gone");
        assert.deepEqual(vals("institution"), ["Fell University"], "ORCID gives it too");
        assert.deepEqual(chips(), ["out: Source is not Wikidata"]);
        await papers(6, "Wikidata hidden");
        click(tile("orcid"), true);
        await until(() => !vals("institution").length, "both of its sources hidden");
        assert.deepEqual(chips().length, 1);
        assert.match(chips()[0], /^out: Source is not (ORCID, Wikidata|Wikidata, ORCID)$/);
        const clear = () => popup().querySelector("[data-wv-pp-srcf-clear]");
        assert.strictEqual(win.getComputedStyle(clear()).visibility, "visible");
        clear().click();
        await until(() => vals("institution").length, "all back");
        assert.strictEqual(win.getComputedStyle(clear()).visibility, "hidden");
        click(tile("orcid"));
        await papers(0, "ORCID");
        click(tile("me"));
        await until(() => vals("web").length, "ORCID or you");
        assert.deepEqual([vals("position"), vals("phd.institution")], [["Reader in Rain"], []]);
        assert.match(chips()[0], /^in: Source is (ORCID, You|You, ORCID)$/);
        click(tile("me"));
        await until(() => !vals("web").length, "a second click lets go");
    });

    it("the papers: the list, the overview and its chips count what is left", async function () {
        const part = (p) => { const c = q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-part='" + p + "'] .wv-scope-count-n"); return c ? txt(c) : null; };
        await fresh();
        assert.deepEqual([part("all"), part("lib"), part("oa")], ["6", "4", "2"]);
        await pop();
        click(tile("items"));
        await papers(4, "yours");
        assert.deepEqual([part("all"), part("lib"), part("oa")], ["4", "4", "0"], "the paper both give stays");
        click(tile("items"));
        await papers(6, "let go");
        click(tile("items"), true);
        await papers(5, "yours hidden: OpenAlex's stay, the ones you have too");
        click(tile("items"), true);
        await papers(6, "let go");
        // With the list's own funnel: both.
        click(tile("openalex"));
        await papers(5, "OpenAlex's");
        click(q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-part='lib']"));
        await papers(3, "of them, yours");
        click(q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-part='all']"));
        await papers(5, "OpenAlex's");
    });

    it("Sources disagree: the facts a wanted source has a value for, each with every value; its number, the row's mark and the tab agree; gone with the last one", async function () {
        const utabs = () => Array.from(main().querySelectorAll(".wv-pp-uhead .wv-pp-ptab")).map((t) => t.getAttribute("data-wv-pp-ptabof") + (t.querySelector(".wv-pp-ptabn") ? " " + txt(t.querySelector(".wv-pp-ptabn")) : ""));
        const facts = () => Array.from(main().querySelectorAll(".wv-pp-decide [data-wv-pp-decide]")).map((e) => e.getAttribute("data-wv-pp-decide") + ": " + Array.from(e.querySelectorAll(".wv-pp-vopt")).map((o) => o.getAttribute("data-value")).sort().join("/"));
        const marks = () => Array.from(main().querySelectorAll("[data-wv-pp-fact] .wv-pp-vmark")).map((m) => m.closest("[data-wv-pp-fact]").getAttribute("data-wv-pp-fact"));
        const had = rec.lines.slice();
        try {
            rec.lines.push(L("phd.year", "1992", "orcid"), L("phd.year", "1993", "wikidata", "suggested"), L("birth.year", "1960", "wikidata"), L("birth.year", "1961", "idref", "suggested"));
            await wv._wvPeopleSave([rec]);
            await fresh();
            assert.deepEqual(utabs(), ["overview", "notes", "disagree 2"]);
            assert.sameMembers(marks(), ["phd.year", "birth.year"]);
            wv._wvPeopleSrcfSet(win, rec.id, { inc: ["orcid"], exc: [] });
            await papers(0, "only ORCID");
            assert.deepEqual([utabs(), facts(), marks(), vals("phd.year")], [["overview", "notes", "disagree 1"], ["phd.year: 1992/1993"], ["phd.year"], ["1992"]], "ORCID's fact, Wikidata's value to compare with");
            main().querySelector("[data-wv-pp-fact='phd.year'] .wv-pp-vmark").click();
            assert.strictEqual(main().querySelector(".wv-pp-upane").getAttribute("data-wv-pp-utab"), "disagree", "the mark opens the tab");
            wv._wvPeopleSrcfSet(win, rec.id, { inc: ["me"], exc: [] });
            await until(() => utabs().length === 2, "nothing of theirs: no tab, " + utabs());
            assert.strictEqual(main().querySelector(".wv-pp-upane").getAttribute("data-wv-pp-utab"), "overview");
            assert.deepEqual(marks(), []);
        }
        finally {
            rec.lines.splice(0, rec.lines.length, ...had);
            await wv._wvPeopleSave([rec]);
            wv._wvPeopleUtabSet(win, "overview");
        }
        await fresh();
        assert.deepEqual(utabs(), ["overview", "notes"]);
    });

    it("a publication left out takes the rows under it (its notes) with it, a search on their words too; the ones kept keep theirs", async function () {
        const lines = () => (wv._wvPeopleWtProbe(win) || { lines: [] }).lines;
        const rowOf = (k) => doc.getElementById("wv-pp-wtbl-row-" + lines().indexOf(k));
        const talk = "item-" + made[3].id;
        await fresh();
        const press = async (k, n) => {
            await until(() => rowOf(k) && rowOf(k).querySelector(".wv-pp-wtw"), "the arrow of " + k);
            for (const t of ["mousedown", "mouseup"]) rowOf(k).querySelector(".wv-pp-wtw").dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, view: win }));
            await until(() => lines().includes(n), "the note under " + k);
        };
        await press("W881901", notes[0]);
        await press(talk, notes[1]);
        assert.lengthOf(lines(), 8, "six papers, two notes");
        assert.strictEqual(rows(), 6, "a note is not a publication");
        wv._wvPeopleSrcfSet(win, rec.id, { inc: ["openalex"], exc: [] });
        await papers(5, "OpenAlex's");
        await until(() => lines().includes(notes[0]), "the note of a paper kept: " + lines());
        assert.notInclude(lines(), talk);
        assert.notInclude(lines(), notes[1], "the talk's note goes with it");
        assert.lengthOf(lines(), 6);
        const search = (w) => { const e = q("[data-wv-pp-wsearch]"); e.value = w; e.dispatchEvent(new win.Event("input", { bubbles: true })); };
        search("drizzlewort");
        await until(() => rows() === 1, "found under the paper kept, not under the talk: " + rows());
        assert.include(lines(), "W881901");
        wv._wvPeopleSrcfSet(win, rec.id, null);
        await until(() => rows() === 2, "both: " + rows());
        search("");
        await papers(6, "every source");
        for (const k of ["W881901", talk]) if (rowOf(k).getAttribute("aria-expanded") === "true") for (const t of ["mousedown", "mouseup"]) rowOf(k).querySelector(".wv-pp-wtw").dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, view: win }));
        await until(() => lines().length === 6, "closed: " + lines());
    });

    const kinOpen = async () => { await open(kin); await until(() => family("down").length, "their trainees"); };
    const family = (dir) => Array.from(main0().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-lt-sum='" + dir + "'] .wv-pp-lt-chip .wv-pp-coname")).map(txt);
    const main0 = () => q(".wv-pp-main[data-wv-pp-record='" + kin.id + "']");
    const earlier = () => { const b = main0().querySelector("[data-wv-lt-sum='down'] .wv-pp-lt-summore"); return b ? txt(b) : null; };

    it("the Facts' mentors and trainees: the links a wanted source gives, the latest of them, and how many more", async function () {
        const only = async (sel, what, f) => { wv._wvPeopleSrcfSet(win, kin.id, sel); await until(f, what); };
        await kinOpen();
        assert.deepEqual([family("up").sort(), family("down"), earlier()], [["Lorn, Edda", "Vane, Corin"], ["Trainee-F, Pim", "Trainee-E, Pim", "Trainee-D, Pim"], "+3 earlier"]);
        await only({ inc: ["wikidata"], exc: [] }, "Wikidata's", () => family("up").length === 1);
        assert.deepEqual([family("up"), family("down"), earlier()], [["Lorn, Edda"], ["Trainee-F, Pim", "Trainee-B, Pim"], null], "one two sources give stays; no \"+N\" for the ones left out");
        assert.lengthOf(main0().querySelectorAll("[data-wv-pp-sec='facts']"), 1, "one card, made for the lines when no fact is left");
        assert.isNull(main0().querySelector("[data-wv-pp-sec='facts'] .wv-pp-srcf-none"), "something from Wikidata there");
        await only({ inc: [], exc: ["wikidata"] }, "Wikidata hidden", () => family("up").join() === "Vane, Corin");
        assert.deepEqual([family("down"), earlier()], [["Trainee-F, Pim", "Trainee-E, Pim", "Trainee-D, Pim"], "+2 earlier"]);
        await only({ inc: ["openalex"], exc: [] }, "OpenAlex gave none", () => !family("down").length);
        assert.strictEqual(txt(main0().querySelector("[data-wv-pp-sec='facts'] .wv-pp-srcf-none")), "Nothing from OpenAlex");
        assert.isNull(main0().querySelector("[data-wv-pp-sec='family']"));
        await only(null, "every source", () => family("down").length === 3);
    });

    it("the Academic Family Tree tab stays whole, its drawing and its pane alike", async function () {
        const T = ".wv-pp-treepane ";
        const seenIn = () => [Array.from(root().querySelectorAll(T + ".wv-pp-lt-prow .wv-pp-lt-pwho")).map(txt).sort(), Array.from(root().querySelectorAll(T + ".wv-pp-lt-card[data-wv-lt-key]")).map((c) => c.getAttribute("data-wv-lt-key")).sort()];
        try {
            await kinOpen();
            wv._wvPeoplePtabSet(win, "tree");
            await until(() => seenIn()[0].length === 8 && seenIn()[1].length, "the tree and its pane: " + JSON.stringify(seenIn()));
            const whole = seenIn();
            wv._wvPeopleSrcfSet(win, kin.id, { inc: ["wikidata"], exc: [] });
            await until(() => chips().length && family("up").length === 1 && q(T + ".wv-pp-lt-prow"), "filtered");
            await until(() => JSON.stringify(seenIn()) === JSON.stringify(whole), "both whole: " + JSON.stringify(seenIn()) + " / " + JSON.stringify(whole));
        }
        finally { wv._wvPeoplePtabSet(win, "works"); }
    });

    it("from the Data Sources page, what a source gave opens the page filtered by it", async function () {
        await fresh();
        q("[data-wv-pp-act='sources']").click();
        const b = await until(() => q("[data-wv-pp-ds='" + rec.id + "'] [data-wv-pp-ds-only='wikidata']"), "Wikidata's count");
        assert.strictEqual(txt({ textContent: b.getAttribute("title") }), "Show only what Wikidata gave, on the researcher’s page");
        assert.strictEqual(b.getAttribute("role"), "button");
        b.click();
        await until(() => main() && chips().length, "their page");
        assert.deepEqual(chips(), ["in: Source is Wikidata"]);
        assert.deepEqual([vals("institution"), vals("phd.institution"), vals("position")], [["Fell University"], ["Old Harbor Institute"], []]);
        assert.strictEqual(doc.activeElement, funnel(), "the keyboard on what lets it go");
        assert.strictEqual(none("ids"), "Nothing from Wikidata", "a part of the page only the others fill keeps its title, over one line");
        wv._wvPeopleSrcfSet(win, rec.id, { inc: [], exc: ["orcid"] });
        await until(() => none("ids") === "Only from ORCID, hidden", () => "and says when it is hidden: " + none("ids"));
        // The card keeps the buttons of the sources still wanted (people-idlines.ts), under that line; one line, one card.
        const card = main().querySelectorAll("[data-wv-pp-sec='ids']");
        assert.lengthOf(card, 1);
        assert.isOk(card[0].querySelector("[data-wv-pp-act='gs-add']"), "Google Scholar's button stays");
        assert.lengthOf(card[0].querySelectorAll(".wv-pp-srcf-none"), 1);
        assert.isBelow(card[0].querySelector(".wv-pp-srcf-none").getBoundingClientRect().top, card[0].querySelector(".wv-pp-facts").getBoundingClientRect().top, "over the buttons");
        wv._wvPeopleSrcfSet(win, rec.id, null);
        await until(() => vals("orcid").length === 1 && none("ids") === null, () => "every source again: the id, no line: " + none("ids"));
    });

    it("dropped with the page: another researcher, or the same one again, has every source; the edit mode shows all", async function () {
        await fresh();
        wv._wvPeopleSrcfSet(win, rec.id, { inc: ["orcid"], exc: [] });
        await papers(0, "only ORCID");
        await wv._wvPeoplePageEdit(win, true);
        await until(() => q("[data-wv-pp-mode='edit'] [data-wv-pp-fact='phd.institution']"), "the edit mode");
        assert.include(txt(q("[data-wv-pp-fact='phd.institution']")), "Old Harbor Institute", "every value to edit");
        assert.isNull(funnel(), "no filter there");
        assert.deepEqual(chips(), []);
        await wv._wvPeoplePageEdit(win, false, "cancel");
        await until(() => chips().length, "back as it was");
        await open(other);
        assert.deepEqual(chips(), []);
        await open(rec);
        await papers(6, "the choice is over");
        assert.deepEqual(chips(), []);
        assert.include(JSON.stringify(wv._wvPeopleGetRec(rec.id)), "Old Harbor Institute", "the record itself never changed");
    });

    it("a narrow page: the chips under the top line, the buttons still beside the name, there and on the Data Sources page", async function () {
        try {
            win.resizeTo(800, 1100);
            await fresh();
            wv._wvPeopleSrcfSet(win, rec.id, { inc: ["openalex", "items"], exc: ["wikidata"] });
            for (const on of ["the page", "Data Sources"]) {
                if (on !== "the page") { q("[data-wv-pp-act='sources']").click(); await until(() => q("[data-wv-pp-ds='" + rec.id + "']"), on); }
                await wvT.waitFor(() => (q(".wv-pp-head").getBoundingClientRect().width < 760 ? true : null), 5000, 30);
                const box = (s) => q(".wv-pp-main > .wv-pp-head " + s).getBoundingClientRect();
                const n = box(".wv-pp-name"), a = box(".wv-pp-actions"), c = box(".wv-pp-srcf-chips");
                assert.isTrue(a.top < n.bottom && a.bottom > n.top, on + ": the buttons on the name's line");
                assert.isAtLeast(c.top, Math.max(n.bottom, a.bottom) - 1, on + ": the chips under it");
            }
        }
        finally { win.resizeTo(1600, 1100); }
        await open(rec);
        assert.isNull(q("[data-wv-pp-ds]"), "opened again: their page, not the Data Sources left open");
    });

    it("pictures (only with WV_TEST_OUT)", async function () {
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        const dir = PathUtils.join(out, "srcfilter");
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        const shot = async (name) => {
            await wvT.sleep(400);   // fixed-wait: the theme and the layout settle before the picture.
            const r = root().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res));
            await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        };
        try {
            for (const [w, dark] of [[1600, 0], [1600, 1], [800, 0]]) {
                win.resizeTo(w, 1100);
                Services.prefs.setIntPref(DARK, dark);
                const name = w + (dark ? "-dark" : "-light");
                await fresh();
                await pop();
                await shot("a-popup-" + name);
                click(tile("orcid"));
                await papers(0, "only ORCID");
                await shot("b-orcid-" + name);
                wv._wvPeopleSrcfClose(win);
                wv._wvPeopleSrcfSet(win, rec.id, { inc: ["openalex", "items"], exc: ["wikidata"] });
                await papers(6, "three chosen");
                await shot("c-three-" + name);
                await kinOpen();
                wv._wvPeopleSrcfSet(win, kin.id, { inc: ["wikidata"], exc: [] });
                await until(() => family("up").length === 1, "Wikidata's links");
                await shot("d-facts-" + name);
                wv._wvPeoplePtabSet(win, "tree");
                await until(() => q(".wv-pp-treepane .wv-pp-lt-prow"), "the tree");
                await shot("e-tree-" + name);
                wv._wvPeoplePtabSet(win, "works");
            }
        }
        finally { Services.prefs.clearUserPref(DARK); win.resizeTo(1600, 1100); }
    });
});
