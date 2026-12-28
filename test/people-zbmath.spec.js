/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// zbMATH Open as a source of the Researchers (srcmore140; MJT 2026-12-22 17:11, more sources, "community sources" too;
// 18:02 and 18:08, the source and its terms): one request at a look-up the user clicked, for that one researcher -- by the
// ORCID iD, or by the zbMATH id once they kept it --, never in a Build (a list); what it gives is suggested, with its name;
// nobody there is an answer, not an error; the Data Sources page gives its licence and a link to its terms. The parser:
// test/unit/people-zbmath.unit.ts. Recorded shapes, invented people; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/zbmath/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: zbMATH Open", function () {
    this.timeout(90000);
    let wv, win, rec, calls = [], mode = "found";
    const launched = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097", PAGE = "https://zbmath.org/authors/ondarra.ute";
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const row = (fact) => (main() ? main().querySelector("[data-wv-pp-fact='" + fact + "']") : null);
    const values = (fact) => (row(fact) ? Array.from(row(fact).querySelectorAll(".wv-pp-val")).map((e) => e.getAttribute("data-value")) : []);
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 6000, 40).then((r) => assert.isOk(r, what));
    const zb = () => calls.filter((u) => /zbmath/.test(u));
    const line = (fact) => rec.lines.filter((l) => l.fact === fact && l.source === "zbmath").map((l) => [l.value, l.status]);
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const AUTHOR = { code: "ondarra.ute", name: "Ondarra, Ute", awards: [], external_ids: [{ type: "orcid", external_id: ORCID }, { type: "dblp", external_id: "171/3000" }, { type: "homepage", external_id: "https://ondarra.example.org/" }],
        further_spellings: [{ charset: "cmn", name: "翁達拉" }], main_fields: [{ field: "76", count: 60, percent: "49.6" }, { field: "68", count: 15, percent: "12.4" }, { field: "37", count: 6, percent: "4.9" }] };
    const http = (n) => Object.assign(new Error("HTTP " + n), { status: n });
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://api.zbmath.org/")) {
            if (mode === "nobody") throw http(404);
            if (mode === "down") throw http(500);
            const a = JSON.parse(JSON.stringify(AUTHOR));
            return { result: url.includes("/_search?") ? [a] : a };
        }
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/A5000000001", display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID, meta: { count: 0 }, results: [] };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const show = async () => { wv._wvPeopleTabOpen(win, { personID: rec.id }); await until(main, "their page"); };
    const shot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "zbmath");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            const at = el();
            at.scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = q(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleBuildRun", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleSourcesOpen", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_launchURL", (url) => { launched.push(url); });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
        rec.lines.push({ fact: "orcid", value: ORCID, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    beforeEach(function () { calls = []; mode = "found"; launched.length = 0; });

    it("building the list never asks it, with an ORCID iD too", async function () {
        const r = await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        assert.isAbove(calls.length, 0, "the others are asked");
        assert.deepEqual(zb(), []);
        assert.notProperty(r.asked, "zbmath");
    });

    it("nobody there: an answer that found nothing, no error; a failure is said under its name", async function () {
        mode = "nobody";
        let r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.strictEqual(r.asked.zbmath.found, false);
        mode = "down";
        r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors.map((e) => e.source), ["zbMATH Open"]);
        assert.notProperty(r.asked, "zbmath");
    });

    it("a look-up asks it once, by the ORCID iD alone; its values are suggested, under its name", async function () {
        await show();
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.deepEqual(zb(), ["https://api.zbmath.org/v1/author/_search?search_string=en%3A" + ORCID + "&page=0&results_per_page=10"]);
        assert.isTrue(r.asked.zbmath.found);
        assert.deepEqual(line("zbmath"), [["ondarra.ute", "suggested"]]);
        assert.deepEqual(line("topics"), [["Fluid mechanics", "suggested"], ["Computer science", "suggested"]]);
        assert.deepEqual(line("name.other"), [["翁達拉", "suggested"]]);
        await until(() => values("zbmath").length, "on the page");
        assert.deepEqual([values("zbmath"), values("topics"), values("profile.other")], [["ondarra.ute"], ["Fluid mechanics", "Computer science"], ["DBLP 171/3000"]]);
        assert.strictEqual(main().querySelector("[data-wv-pp-flabel='zbmath']").textContent, "zbMATH Open");
        row("zbmath").querySelector("[role='link']").click();
        row("profile.other").querySelector("[role='link']").click();
        assert.deepEqual(launched, [PAGE, "https://dblp.org/pid/171/3000"]);
        await shot("page", () => row("topics"));
        // The narrowest column of their page.
        const m = main(), tracks = m.querySelector(".wv-pp-tracks");
        m.style.flex = "0 0 910px"; m.style.minWidth = m.style.maxWidth = "910px";
        wv._wvPeopleSplitShow(tracks, 50);
        await shot("page-narrow", () => row("zbmath"));
        m.style.flex = m.style.minWidth = m.style.maxWidth = "";
        wv._wvPeopleSplitShow(tracks, wv._wvPeopleSplitGet());
    });

    it("its id kept: asked by that id; removed: what the record gives is not taken again", async function () {
        const own = rec.lines.find((l) => l.fact === "zbmath");
        own.status = "chosen";
        await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(zb(), ["https://api.zbmath.org/v1/author/ondarra.ute"]);
        own.status = "rejected";
        rec.lines = rec.lines.filter((l) => l.source !== "zbmath" || l === own);
        calls = [];
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.lengthOf(zb(), 1);
        assert.strictEqual(r.asked.zbmath.found, false);
        assert.deepEqual(rec.lines.filter((l) => l.source === "zbmath").map((l) => [l.fact, l.status]), [["zbmath", "rejected"]]);
        rec.lines = rec.lines.filter((l) => l !== own);
        await wv._wvPeopleRefresh(rec.id);
        assert.isNotEmpty(line("topics"), "asked for again once it is not removed");
    });

    it("its main fields in the interface's language, the record's own words kept: the page, the edit field, the search", async function () {
        const lib = wvT.lib(), kept = JSON.stringify(rec.lines), modified = rec.modified;
        const NEW = { c76: "Strömungsmechanik", c68: "Informatik" };
        const texts = () => (row("topics") ? Array.from(row("topics").querySelectorAll(".wv-pp-vtext")).map((e) => e.textContent) : []);
        const v = () => wv._wvPeopleViewOf(win);
        const q0 = v().q;
        try {
            rec.lines.push({ fact: "topics", value: "Number theory", source: "scholar", status: "suggested" });
            lib.wvL10nStub((id, args) => (id === "weavero-people-msc" ? NEW[args.code] || null : null));
            rec.modified = "2026-12-23T00:00:00.000Z";
            await show();
            wv._wvPeopleTabRender(win);
            await until(() => texts().includes("Strömungsmechanik"), "translated on the page");
            assert.sameMembers(texts(), ["Strömungsmechanik", "Informatik", "Number theory"], "another source's topic in its own words");
            assert.sameMembers(values("topics"), ["Fluid mechanics", "Computer science", "Number theory"], "the values as kept");
            // The search reads what the page shows, and what is kept.
            for (const words of ["strömungsmechanik", "fluid mechanics"]) {
                v().q = words;
                assert.include(wv._wvPeopleTableRows(win).map((r) => r.id), rec.id, "found by " + words);
            }
            v().q = q0;
            // Edited by the words shown; saved unchanged, no second topic.
            v().pageEdit = true; v().pageEditFor = rec.id;
            v().editing = { fact: "topics", value: "Fluid mechanics" };
            wv._wvPeopleTabRender(win);
            const inp = await wvT.waitFor(() => q("[data-wv-pp-editing='topics'] input"), 6000, 40);
            assert.isOk(inp, "the edit field");
            assert.strictEqual(inp.value, "Strömungsmechanik");
            await wv._wvPeopleFactEdit(win, rec.id, "topics", inp.value, "Fluid mechanics");
            assert.notInclude(rec.lines.map((l) => l.value), "Strömungsmechanik", "kept in the words the record has");
            assert.isEmpty(rec.lines.filter((l) => l.fact === "topics" && l.status === "rejected"), "none removed");
        }
        finally {
            lib.wvL10nStub(null);
            v().q = q0; v().editing = null; v().pageEdit = false; v().pageEditFor = null;
            rec.lines = JSON.parse(kept);
            rec.modified = modified;
            await wv._wvPeopleSave([rec]);
            wv._wvPeopleTabRender(win);
        }
    });

    it("the Data Sources page: who makes it, its licence, a link to its terms", async function () {
        await show();
        q(".wv-pp-actions [data-wv-pp-act='sources']").click();
        const card = () => q("[data-wv-pp-ds-card='zbmath']");
        await until(card, "its card");
        const field = (k) => card().querySelector("[data-wv-pp-ds-field='" + k + "']");
        for (const k of ["takes", "when", "sent", "trust", "limits"]) assert.isAbove(field(k).textContent.length, 10, k);
        assert.include(field("when").textContent, "Not when you build the list");
        assert.strictEqual(field("licence").textContent, "FIZ Karlsruhe, CC BY-SA 4.0 · Terms of use");
        const terms = field("licence").querySelector("[role='link']");
        assert.strictEqual(terms.getAttribute("tabindex"), "0", "reached with the keyboard");
        terms.click();
        assert.deepEqual(launched, ["https://api.zbmath.org/v1/static/terms-and-conditions.html"]);
        await shot("sources", card);
        wv._wvPeopleSourcesClose(win);
    });
});
