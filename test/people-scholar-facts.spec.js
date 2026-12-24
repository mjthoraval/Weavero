/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// What a Google Scholar profile says of a researcher besides their figures (gsfacts140, MJT 2026-12-22 15:26: "Ok", to
// "should Weavero also import the position, institution, homepage and research topics from a Google Scholar profile?"):
//   - from the one page the check already reads (people-scholar-check.spec.js), once the profile is theirs: sure by
//     itself, or the user's Yes, which asks for nothing again;
//   - suggested: the user's own values stand before them; another writing of an institution they have is no question;
//   - the e-mail's domain never; the Data Sources page says what is taken and shows it.
// Invented names and pages, no request leaves this file. The choices themselves: test/unit/people-gsfacts.unit.ts.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/gsfacts/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: what a Google Scholar profile says of them", function () {
    this.timeout(90000);
    let wv, win, winSize, pages = {}, wdGives = null, reads = [];
    const undo = [], made = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097";
    const T = Array.from({ length: 30 }, (_x, i) => "Invented study number " + (i + 1) + " of falling pebbles");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const asked = (id) => q("[data-wv-pp-gsq='" + id + "']");
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, what));
    const cell = (n) => '<td class="gsc_rsb_std">' + n + "</td>";
    const ORG = (name) => '<a class="gsc_prf_ila" href="/citations?view_op=view_org&amp;org=1">' + name + "</a>";
    const page = (name, titles, h, il, home, topics) => '<div id="gsc_prf_i"><div id="gsc_prf_in">' + name + '</div><div class="gsc_prf_il">' + il + "</div>"
        + '<div class="gsc_prf_il" id="gsc_prf_ivh">Verified email at wold.example' + (home ? ' - <a href="' + home + '" rel="nofollow" class="gsc_prf_ila">Homepage</a>' : "") + "</div>"
        + '<div class="gsc_prf_il" id="gsc_prf_int">' + (topics || []).map((t) => '<a class="gsc_prf_inta gs_ibl" href="/citations?mauthors=label:x">' + t + "</a>").join("") + "</div></div>"
        + '<table id="gsc_rsb_st">' + cell(900) + cell(80) + cell(h) + cell(5) + cell(31) + cell(3) + "</table><table>"
        + titles.map((t) => '<tr class="gsc_a_tr"><td class="gsc_a_t"><a href="/citations?x=1&amp;y=2" class="gsc_a_at">' + t + '</a><div class="gs_gray">R Fewcombe</div></td></tr>').join("") + "</table>";
    // As many as are read (people-gscheck.ts): ten.
    const TOPICS = ["Falling pebbles", "Sand &amp; silt", "Slow water", "Invented dunes", "Unreal gravel", "Fluid beds", "Made-up tides", "Wet clay", "Imaginary rivers", "Stirred sand"];
    const all = (r) => wv._wvPeopleGetRec(r.id).lines.filter((l) => l.source === "scholar").map((l) => l.fact + ": " + l.value + " " + l.status);
    const vals = (fact) => Array.from(q(".wv-pp-main").querySelectorAll("[data-wv-pp-fact='" + fact + "'] .wv-pp-vtext")).filter((e) => e.getClientRects().length).map(txt);
    const stub = (name, fn) => { wvT.method(name); wv[name] = fn; undo.push(() => { delete wv[name]; }); };
    const answer = (url) => {
        if (url.startsWith("https://pub.orcid.org/")) return { person: { name: { "given-names": { value: "Rae" }, "family-name": { value: "Fewcombe" } },
            "researcher-urls": { "researcher-url": [] } } };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: wdGives ? [{ p: { type: "uri", value: "http://www.wikidata.org/entity/Q999" }, idp: { type: "uri", value: "http://www.wikidata.org/prop/direct/P1960" }, idv: { type: "literal", value: wdGives } }] : [] } };
        if (url.startsWith("https://api.archives-ouvertes.fr/")) return { response: { docs: [] } };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        return null;
    };
    /** A researcher with 20 works known, their page open. */
    const someone = async (titles = T.slice(0, 20), last = "Fewcombe") => {
        const r = await wv._wvPeopleCreate(last, "Rae T.", { ref: { orcid: ORCID }, source: "me" });
        r.check = false;
        made.push(r);
        await wv._wvPeopleSave([r]);
        const works = titles.map((title, i) => ({ id: "W88160000" + (10 + i), doi: "", title, year: 2020, venue: "Journal of Pebbles", authors: ["Rae Fewcombe"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }));
        await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-22T11:00:00.000Z", raw: {}, ...(works.length ? { works, worksCount: works.length } : {}) });
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + r.id + "']") && (!works.length || q("[data-wv-pp-act='gs-add']")), "their page");
        return r;
    };
    const lookup = async (r) => { await wv._wvPeopleRefreshFromTab(win, r.id); };
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shot = async (state, sel) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "gsfacts");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme and the layout settle before the picture.
            const at = q(sel);
            at.scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = q(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((r2) => c.toBlob(r2));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + major() + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleRefreshFromTab", "_wvPeopleRefresh", "_wvPeopleScholarArrived"]) wvT.method(m);
        winSize = [win.outerWidth, win.outerHeight];
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        stub("_wvPeopleGet", async (url) => { const a = answer(String(url)); if (!a) throw Object.assign(new Error("HTTP 404"), { status: 404 }); return a; });
        stub("_wvOaGet", async () => ({ results: [], meta: { count: 0 } }));
        stub("_wvPeopleGetText", async (url) => {
            reads.push(String(url));
            const p = pages[new URL(String(url)).searchParams.get("user")];
            if (!p) throw Object.assign(new Error("HTTP 403"), { status: 403 });
            return p;
        });
    });

    beforeEach(function () { pages = {}; wdGives = null; reads = []; });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of made) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { win.resizeTo(...winSize); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("sure: the position, the institution, the homepage and the topics are kept, suggested, from the page read once; the topics on a line, the others behind +N", async function () {
        const r = await someone();
        wdGives = "wvGfSureAAAA";
        pages[wdGives] = page("Rae Fewcombe", T.slice(0, 20), 24, "Professor of Pebbles, " + ORG("Wold University"), "https://rae.example/~rf", TOPICS);
        await lookup(r);
        assert.deepEqual(reads, ["https://scholar.google.com/citations?user=" + wdGives + "&hl=en"], "one page, once");
        assert.deepEqual(all(r), ["position: Professor of Pebbles suggested", "institution: Wold University suggested", "web: https://rae.example/~rf suggested",
            ...TOPICS.map((t) => "topics: " + t.replace("&amp;", "&") + " suggested")]);
        assert.notInclude(JSON.stringify(wv._wvPeopleGetRec(r.id)), "wold.example", "never the e-mail's domain");
        await until(() => vals("topics").length, "shown");
        assert.deepEqual(vals("position"), ["Professor of Pebbles"]);
        assert.deepEqual(vals("institution"), ["Wold University"]);
        assert.include(vals("web").join(" "), "rae.example");
        const more = () => q("[data-wv-pp-fact='topics'] .wv-pp-fmore") || q("[data-wv-pp-fmore='topics']");
        await until(more, "the others behind +N");
        const n = vals("topics").length;
        assert.strictEqual(txt(more()), "+" + (TOPICS.length - n));
        const b = Array.from(q(".wv-pp-main").querySelectorAll("[data-wv-pp-fact='topics'] .wv-pp-vtext")).filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top));
        assert.isBelow(new Set(b).size, n, "several on a line");
        await shot("a-facts", "[data-wv-pp-fact='topics']");
        await until(more, "+N again after a redraw");
        more().click();
        await until(() => vals("topics").length === TOPICS.length, "all of them");
        await lookup(r);
        assert.lengthOf(reads, 1, "never again by itself");
        assert.lengthOf(all(r), 3 + TOPICS.length);
    });

    it("not sure: nothing is taken before the user's Yes, and the Yes asks for nothing again; a No takes nothing", async function () {
        const r = await someone();
        wdGives = "wvGfAskAAAAA";
        pages[wdGives] = page("Tom Marlow", T.slice(0, 20), 9, "Reader, " + ORG("Fen University"), "", ["Falling pebbles"]);
        await lookup(r);
        await until(() => asked(wdGives), "asked");
        assert.deepEqual(all(r), [], "not theirs yet");
        asked(wdGives).querySelector("[data-wv-pp-gsa='yes']").click();
        await until(() => all(r).length, "taken");
        assert.deepEqual(all(r), ["position: Reader suggested", "institution: Fen University suggested", "topics: Falling pebbles suggested"]);
        await until(() => vals("topics").length, "shown");
        assert.lengthOf(reads, 1);
        const b = await someone();
        reads = [];
        wdGives = "wvGfAskBBBBB";
        pages[wdGives] = page("Tom Marlow", T.slice(0, 20), 9, "Reader, " + ORG("Fen University"), "", ["Falling pebbles"]);
        await lookup(b);
        await until(() => asked(wdGives), "asked");
        asked(wdGives).querySelector("[data-wv-pp-gsa='no']").click();
        await until(() => !asked(wdGives), "answered");
        assert.deepEqual(all(b), []);
        assert.lengthOf(reads, 1);
    });

    it("the user's own position stands before it; the short name of their institution asks nothing; read again, a topic gone from the page stays, a new one comes", async function () {
        const r = await someone();
        const lib = wvT.lib();
        lib.wvPpEdit(r, "position", "Head of Pebbles", "2026-12-20");
        lib.wvPpMerge(r, [{ fact: "institution", value: "Wold University of Science and Technology", source: "openalex", status: "suggested" }], "2026-12-20");
        await wv._wvPeopleSave([r]);
        wdGives = "wvGfOwnAAAAA";
        pages[wdGives] = page("Rae Fewcombe", T.slice(0, 20), 24, "Reader, " + ORG("WUST"), "", ["Slow water", "Wet clay"]);
        await lookup(r);
        await until(() => vals("topics").length === 2, "read");
        assert.deepEqual(vals("position"), ["Head of Pebbles"]);
        assert.deepEqual(vals("institution"), ["Wold University of Science and Technology"]);
        // A position that came after the user's own choice is listed, as any source's (wvPpConflictOf); the institution's
        // short name is no other value.
        assert.deepEqual(lib.wvPpConflicts(wv._wvPeopleGetRec(r.id)).map((c) => c.fact), ["position"], "no question about the institution");
        pages[wdGives] = page("Rae Fewcombe", T.slice(0, 20), 25, "Reader, " + ORG("WUST"), "", ["Slow water", "Stirred sand"]);
        // The Publications' line is drawn after the facts, once the works are read from the cache.
        await until(() => { const b = q("[data-wv-pp-act='gs-read']"); return b && !b.disabled; }, "Read Google Scholar");
        q("[data-wv-pp-act='gs-read']").click();
        await until(() => vals("topics").length === 3, "read again on the user's click");
        assert.lengthOf(reads, 2);
        assert.sameMembers(vals("topics"), ["Slow water", "Wet clay", "Stirred sand"]);
    });

    it("found by the list's search; edited and typed as any fact", async function () {
        const r = await someone();
        wdGives = "wvGfFindAAAA";
        pages[wdGives] = page("Rae Fewcombe", T.slice(0, 20), 24, "Reader", "", ["Unlikely whirlpools"]);
        await lookup(r);
        const lib = wvT.lib();
        assert.include(lib.wvPpSearchHay(wv._wvPeopleGetRec(r.id), "all"), "unlikely whirlpools");
        wv._wvPeopleTabOpen(win, { personID: r.id, edit: true });
        await until(() => q("[data-wv-pp-mode='edit'] [data-wv-pp-fact='topics']"), "a field of the edit mode");
        assert.include(txt(q("[data-wv-pp-fact='topics']")), "Google Scholar", "with its source");
        await shot("b-edit", "[data-wv-pp-fact='topics']");
        q("[data-wv-pp-act='page-done']").click();
        await until(() => !q("[data-wv-pp-mode='edit']"), "Done leaves");
    });
});
