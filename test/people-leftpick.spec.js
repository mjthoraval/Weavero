/* global describe, it, before, beforeEach, after, assert, Zotero, wvT */
// A click in the Researchers page's left pane switches to the entry clicked, Ctrl+click adds it (MJT 2026-12-30: "A new click adds an
// entry. I would expect switching rather than adding, with adding done by Ctrl+click"). Invented researchers.
// The rule by itself: test/unit/people-leftpick.unit.ts; an open funnel following the pane: test/popups.spec.js.
describe("Weavero — Researchers: a click in the left pane switches, Ctrl+click adds", function () {
    this.timeout(60000);
    let wv, lib, win, saved, prefs;
    const PREFS = ["weavero.people.show", "weavero.people.filters"];
    const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = wv._wvPeopleRootOf(win); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const nav = (k) => q(".wv-pp-side [data-wv-pp-nav='" + k + "']"), value = (k, v) => q(".wv-pp-side .wv-pp-bval[data-wv-pp-fkey='" + k + "'][data-wv-pp-fval='" + v + "']");
    const ids = () => wv._wvPeopleTableIds(win).map((i) => i.slice(-1)).sort().join("");
    /** What the pane marks as chosen. */
    const marked = () => qa(".wv-pp-side [data-wv-pp-nav][aria-current='true'], .wv-pp-side .wv-pp-bval[data-state]")
        .map((b) => b.getAttribute("data-wv-pp-nav") || (b.getAttribute("data-state") === "out" ? "not " : "") + b.getAttribute("data-wv-pp-fval"));
    const is = async (rows, marks, what) => {
        await wvT.waitFor(() => (ids() === rows && JSON.stringify(marked()) === JSON.stringify(marks) ? true : null), 4000, 30);
        assert.deepEqual({ rows: ids(), marks: marked() }, { rows, marks }, what);
    };
    const press = (el, mods) => { assert.isOk(el, "fixture: it is there"); el.scrollIntoView({ block: "nearest" }); wvT.realClick(win, el, mods); };
    const alt = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
    // a: followed, Germany, Alpha, ORCID; b: followed, United States, Beta; c: to check, Germany, Beta, ORCID; d: to check, France, Alpha.
    const WHO = { a: ["DE", "Alpha Institute", true, true], b: ["US", "Beta Lab", true, false], c: ["DE", "Beta Lab", false, true], d: ["FR", "Alpha Institute", false, false] };

    before(async function () {
        wv = wvT.plugin(); lib = wvT.lib();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTableIds", "_wvPeopleClearFilters", "_wvPeopleSetFilter"]) wvT.method(m);
        win = Zotero.getMainWindow();
        prefs = PREFS.map((p) => Zotero.Prefs.get(p));
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        for (const [id, [country, institution, followed, orcid]] of Object.entries(WHO)) {
            const r = lib.wvPpNewRecord("p-lpk-" + id, "Leftpick" + id.toUpperCase(), "Ann"), line = (fact, v) => ({ fact, value: v, source: "me", status: "chosen", date: "2026-12-30" });
            r.lines = [line("country", country), line("institution", institution), ...(orcid ? [line("orcid", "0000-0002-1825-0097")] : [])];
            // Two sources, two years: a, followed, is in Sources disagree.
            if (id === "a") for (const [v, source] of [["1970", "wikidata"], ["1971", "thesesfr"]]) r.lines.push({ fact: "birth.year", value: v, source, status: "suggested", date: "2026-12-30" });
            r.followed = followed; r.check = !followed;
            db.people.push(r);
        }
    });
    beforeEach(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const p of PREFS) Zotero.Prefs.clear(p);
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => nav("all") && q(".wv-pp-table .row"), 8000, 40), "fixture: the table");
        for (const k of ["country", "institution"]) {
            if (!q("[data-wv-pp-bvals='" + k + "']")) q("[data-wv-pp-browse='" + k + "']").click();
            assert.isOk(await wvT.waitFor(() => q("[data-wv-pp-bvals='" + k + "']"), 4000, 30), "fixture: " + k + " open");
        }
        await is("abcd", ["all"], "fixture: everyone");
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        PREFS.forEach((p, i) => { try { if (prefs[i] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, prefs[i]); } catch (e) {} });
        wvT.pointerAway(win);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a click switches, in one group and from one to another; on the only one chosen, everyone again", async function () {
        press(value("country", "DE")); await is("ac", ["DE"], "Germany");
        press(value("country", "US")); await is("b", ["US"], "the United States alone");
        press(value("institution", "Alpha Institute")); await is("ad", ["Alpha Institute"], "Alpha alone");
        press(nav("followed")); await is("ab", ["followed"], "Followed alone");
        press(nav("noOrcid")); await is("bd", ["noOrcid"], "Without ORCID alone, of everyone");
        press(value("country", "DE")); await is("ac", ["DE"], "Germany alone, of everyone");
        press(value("country", "DE")); await is("abcd", ["all"], "clicked again");
        press(nav("check")); await is("cd", ["check"], "To check");
        press(nav("check")); await is("abcd", ["all"], "clicked again");
    });
    it("Ctrl+click adds or takes away one: either of one kind, both of two kinds", async function () {
        const ctrl = { ctrl: true };
        press(value("country", "DE"));
        await is("ac", ["DE"], "Germany");
        press(value("country", "US"), ctrl); await is("abc", ["DE", "US"], "either country");
        press(nav("followed"), ctrl); await is("ab", ["followed", "DE", "US"], "and followed");
        press(value("country", "US"), ctrl); await is("a", ["followed", "DE"], "one taken away");
        press(nav("check"), ctrl); await is("ac", ["followed", "check", "DE"], "followed or to check");
        press(nav("noOrcid"), ctrl); press(value("country", "DE"), ctrl); await is("bd", ["followed", "check", "noOrcid"], "and without ORCID");
        press(nav("all")); await is("abcd", ["all"], "Researchers: everyone");
    });
    it("Alt+click leaves a value out beside what is chosen, as before", async function () {
        press(nav("followed")); await is("ab", ["followed"], "Followed");
        alt(value("country", "US")); await is("a", ["followed", "not US"], "but the United States");
        press(value("country", "US")); await is("b", ["US"], "a click: it alone");
    });
    it("from the keyboard: Enter and Space switch, Ctrl+Enter (a Mac's Cmd+Enter) adds; the focus stays", async function () {
        const accel = Zotero.isMac ? { meta: true } : { ctrl: true };   // lib/keys.ts wvAccel
        value("country", "DE").focus(); wvT.realKey(win, "Enter"); await is("ac", ["DE"], "Enter");
        value("country", "US").focus(); wvT.realKey(win, " "); await is("b", ["US"], "Space");
        value("country", "FR").focus(); wvT.realKey(win, "Enter", accel); await is("bd", ["FR", "US"], "Ctrl+Enter");
        assert.strictEqual(win.document.activeElement, value("country", "FR"));
        nav("followed").focus(); wvT.realKey(win, "Enter", accel); await is("b", ["followed", "FR", "US"], "on an entry");
    });
    it("Alt+Enter and Alt+Space leave a value out beside what is chosen, as Alt+click, once a press", async function () {
        press(nav("followed")); await is("ab", ["followed"], "Followed");
        value("country", "US").focus(); wvT.realKey(win, "Enter", { alt: true }); await is("a", ["followed", "not US"], "Alt+Enter");
        assert.strictEqual(win.document.activeElement, value("country", "US"));
        value("country", "DE").focus(); wvT.realKey(win, " ", { alt: true }); await is("", ["followed", "not DE", "not US"], "Alt+Space");
    });
    it("Sources disagree shows its Disagreement column in whatever order the entries were chosen", async function () {
        const column = () => JSON.stringify(wv._wvPeopleColPrefs(win).disagree), off = column();
        press(nav("conflict")); await is("a", ["conflict"], "Sources disagree");
        const on = column();
        assert.notStrictEqual(on, off, "fixture: alone, it shows its column");
        press(nav("followed")); await is("ab", ["followed"], "Followed");
        assert.strictEqual(column(), off, "fixture: not with Followed alone");
        press(nav("conflict"), { ctrl: true }); await is("a", ["followed", "conflict"], "and Sources disagree");
        assert.strictEqual(column(), on);
    });
    it("the search, the tags and the funnel's other filters stay; its Institution, Country and Position are the pane's and follow at once", async function () {
        wv._wvPeopleSetFilter(win, "noOrcid", "out");
        await is("ac", ["all"], "fixture: the funnel's own filter");
        wv._wvPeopleViewOf(win).q = "leftpick";
        press(value("country", "DE")); await is("ac", ["DE"], "Germany");
        press(value("institution", "Beta Lab")); await is("c", ["Beta Lab"], "Beta");
        assert.deepEqual(JSON.parse(String(Zotero.Prefs.get(PREFS[1]))), { institution: ["Beta Lab"], not: { noOrcid: true } }, "what the funnel reads");
        assert.deepEqual(qa(".wv-pp-factive .wv-pp-fpill").map((p) => p.getAttribute("data-wv-pp-fkey")).sort(), ["institution", "noOrcid"], "above the table");
        assert.strictEqual(wv._wvPeopleViewOf(win).q, "leftpick");
    });
    it("from a researcher's page, the only one chosen brings its list back; a new page starts on what was chosen last", async function () {
        press(nav("followed")); await is("ab", ["followed"], "Followed");
        wv._wvPeopleTabOpen(win, { personID: "p-lpk-a" });
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='p-lpk-a']"), 5000, 30), "fixture: the page");
        press(nav("followed"));
        assert.isOk(await wvT.waitFor(() => !q(".wv-pp-main[data-wv-pp-record]") && q(".wv-pp-table .row"), 5000, 30), "the list");
        await is("ab", ["followed"], "still Followed");
        press(value("country", "DE")); await is("ac", ["DE"], "Germany");
        assert.strictEqual(Zotero.Prefs.get(PREFS[0]), "all", "and Followed is not what a new page starts on");
    });
    it("the tooltips say the gestures; the screens, which stand alone, do not", function () {
        const tip = (el) => String(el.getAttribute("title") || "").replace(/[\u2068\u2069]/g, ""), add = Zotero.isMac ? "⌘-click: add." : "Ctrl+click: add.";
        assert.strictEqual(tip(nav("followed")), "Click: only this. " + add);
        assert.strictEqual(tip(value("country", "DE")), "Germany (2)\nClick: only this. " + add + " Alt+click: exclude.");
        assert.include(tip(nav("noOrcid")), "Only researchers without an ORCID iD.\nClick: only this. ");
        for (const k of ["all", "queue", "dupes"]) assert.notInclude(tip(nav(k)), "add", k);
    });
});
