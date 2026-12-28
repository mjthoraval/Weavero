/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Which click asks Google Scholar and Semantic Scholar (rhead142; MJT 2026-12-25 19:21: "I am confused why most sources are
// gathered from the look up online button at the top right, while the Semantic Scholar and Google Scholar get their own button
// on the left?"). Look Up Online (Again) on ONE researcher asks them after the others; nothing else does: not adding a
// researcher, not the background look-up of several, not the plain refresh. Every request is caught at Zotero.HTTP.request,
// under every path of the code. The person is made up; nothing leaves the machine.
//  - the others' result is on the page before these two are asked; each profile's page is read once per click, also the one the
//    click has just found and checked;
//  - Semantic Scholar busy: said in the header with a Stop, which ends it; without a key, asked again once;
//  - refused: their line keeps the number, its tooltip says so and when, with the way out;
//  - turned off in Settings: not asked;
//  - Data Sources' Look Up What Is Missing meanwhile: waits for these two, then asks what is still missing; it says "nothing
//    found" or "refused the page" of neither while the click still asks it (mergeword144, 2026-12-26);
//  - Look Up in the menu of their row in the list, while a look-up of them runs: greyed, and one pressed all the same asks nothing.

describe("Weavero — Researchers: Google Scholar and Semantic Scholar, asked by Look Up Online on one researcher alone", function () {
    this.timeout(120000);
    const GS = "wvLkTwoAAAAJ", FAKE = "wvFAKEkey0001";
    const SC = "scholar.google.com", S2 = "api.semanticscholar.org";
    let wv, win, http, real, asked, scholar, s2, rest = null, made = [];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const until = (f, what, ms = 10000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const two = () => asked.filter((h) => h === SC || h === S2);
    const button = () => q(".wv-pp-head [data-wv-pp-act='lookup']");
    const status = () => plain(q(".wv-pp-hstatus") && !q(".wv-pp-hstatus").hidden ? q(".wv-pp-hstatus").textContent : "");
    const saying = () => { const e = q(".wv-pp-hstatus [data-wv-pp-two]"); return e ? e.getAttribute("data-wv-pp-two") : ""; };
    const idle = (r) => until(() => { const st = wv._wvPpStatus && wv._wvPpStatus.get(r.id); return st && st.kind !== "busy" && !st.two && button() && button().getAttribute("aria-busy") !== "true"; }, "the look-up at its end", 20000);
    const link = (fact) => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='" + fact + "'] .wv-pp-vtext");
    const refusal = (code) => Object.assign(new Error("HTTP " + code), { status: code, xmlhttp: { response: null, getResponseHeader: () => null } });
    const cell = (n) => '<td class="gsc_rsb_std">' + n + "</td>";
    const profile = '<div id="gsc_prf_i"><div id="gsc_prf_in">Odo Quill</div><div class="gsc_prf_il">Reader</div></div><table id="gsc_rsb_st">' + cell(900) + cell(80) + cell(17) + cell(5) + cell(31) + cell(3) + "</table><table>"
        + Array.from({ length: 12 }, (_x, i) => '<tr class="gsc_a_tr"><td class="gsc_a_t"><a class="gsc_a_at">Invented study number ' + (i + 1) + " of two click sources</a></td></tr>").join("") + "</table>";
    /** A researcher with twelve works that have a DOI, their profile given by the user (`line`), their page open. */
    const someone = async (line = { source: "me", status: "chosen" }) => {
        const r = await wv._wvPeopleCreate("Quill", "Odo", { ref: { orcid: "0000-0002-1825-0097" }, source: "me" });
        r.check = false;
        made.push(r);
        if (line) r.lines.push({ fact: "scholar", value: GS, date: "2026-12-20", ...line });
        await wv._wvPeopleSave([r]);
        const works = Array.from({ length: 12 }, (_x, i) => ({ id: "W8817000" + (10 + i), doi: "10.5555/wv-looktwo." + i, title: "Invented study number " + (i + 1) + " of two click sources", year: 2020, venue: "Journal of Pebbles", authors: ["Odo Quill"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }));
        await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-20T11:00:00.000Z", raw: {}, works, worksCount: works.length });
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + r.id + "']") && button() && q("[data-wv-pp-sec='works'] .wv-pp-wtable .row"), "their page");
        return r;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleLookUp", "_wvPeopleRefreshFromTab", "_wvPeopleBuildRun", "_wvPeopleAddByName", "_wvPeopleRefresh"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        http = /** @type {any} */ (Zotero.HTTP); real = http.request;
        http.request = async (m, url, opts, ...others) => {
            if (/^http:\/\/localhost[:/]/.test(String(url))) return real.call(http, m, url, opts, ...others);
            const h = (/^https:\/\/([^/?#]+)/.exec(String(url)) || [])[1] || String(url);
            // Retracted papers, asked by Zotero or for their mark (retraction.ts) whenever their time comes: not of a look-up.
            if (h === "api.zotero.org" && /\/retractions\//.test(String(url))) throw refusal(404);
            asked.push(h);
            if (h === SC) return scholar(String(url));
            if (h === S2) return s2(String(url), opts);
            if (rest) await rest;
            throw refusal(404);
        };
    });
    beforeEach(function () {
        asked = []; rest = null;
        scholar = async () => ({ status: 200, response: profile });
        s2 = async (url, opts) => ({ status: 200, response: /paper\/batch/.test(url)
            ? JSON.parse(opts.body).ids.map((d) => ({ externalIds: { DOI: d.replace("DOI:", "") }, authors: [{ authorId: "88170001", name: "Odo Quill" }] }))
            : { authorId: "88170001", name: "Odo Quill", url: "https://www.semanticscholar.org/author/88170001", hIndex: 15, citationCount: 700, paperCount: 12 } });
    });
    afterEach(async function () {
        wvT.key("s2", "");
        for (const k of ["s2", "scholar"]) Zotero.Prefs.set("weavero.sources." + k, true);
        wv._wvHostHold = {};
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wvT.waitFor(() => (made.some((r) => { const st = wv._wvPpStatus && wv._wvPpStatus.get(r.id); return st && (st.kind === "busy" || st.two); }) ? null : true), 15000, 50);
        for (const r of made.splice(0)) { try { wv._wvPpStatus.delete(r.id); } catch (e) {} await wv._wvPeopleRemove(r.id); }
    });
    after(async function () {
        if (http && real) http.request = real;
        for (const k of ["s2", "scholar", "_sourcesToday"]) try { Zotero.Prefs.clear(k[0] === "_" ? "weavero." + k : "weavero.sources." + k); } catch (e) {}
        wv._wvHostHold = {};
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the click: every source, then these two, one after the other; what the others gave is on the page meanwhile; their lines and figures", async function () {
        const r = await someone();
        let go, go2;
        scholar = () => new Promise((res) => { go = () => res({ status: 200, response: profile }); });
        const was = s2;
        s2 = (url, opts) => (go2 ? was(url, opts) : new Promise((res) => { go2 = () => res(was(url, opts)); }));
        assert.lengthOf(q("[data-wv-pp-sec='ids']").querySelectorAll("button[data-wv-pp-act='s2'], button[data-wv-pp-act='gs-read']"), 0, "no button of their own on the left");
        assert.match(plain(button().title), /, Google Scholar, Semantic Scholar$/, "named with the others");
        button().click();
        await until(() => go && saying() === "scholar", "Google Scholar asked");
        assert.isAbove(asked.length, 1, "after the others: " + asked);
        assert.strictEqual(asked.indexOf(SC), asked.length - 1, "last: " + asked);
        assert.match(status(), /^Asking Google Scholar… .*\(\d{4}-\d\d-\d\d\)/, "the others' result is said already, not held back");
        assert.notStrictEqual(button().getAttribute("aria-busy"), "true");
        go();
        await until(() => go2 && saying() === "s2", "then Semantic Scholar");
        assert.match(status(), /^Asking Semantic Scholar… /);
        assert.strictEqual(q(".wv-pp-gs").getAttribute("data-wv-pp-gs"), "17", "Google Scholar's figures shown before Semantic Scholar answers");
        go2();
        await idle(r);
        assert.deepEqual(two(), [SC, S2, S2], "one page of Google Scholar; the papers, then the author");
        assert.strictEqual(q(".wv-pp-s2").getAttribute("data-wv-pp-s2"), "15");
        assert.strictEqual(plain(link("s2").textContent), "88170001");
        assert.isNull(q("[data-wv-pp-two]"));
    });

    it("nothing but that click: not adding a researcher, not several in the background, not a refresh that is not the click", async function () {
        const a = await someone(), b = await someone();
        wv._wvPeopleBuildRun([a.id, b.id]);
        await until(() => wv._wvPpBuild && !wv._wvPpBuild.running && wv._wvPpBuild.done === 2, "both looked up", 40000);
        assert.isAbove(asked.length, 2, "fixture: the others were asked");
        assert.deepEqual(two(), [], "several, in the background");
        asked = [];
        await wv._wvPeopleRefreshFromTab(win, a.id);
        assert.isAbove(asked.length, 0);
        assert.deepEqual(two(), [], "the refresh that follows an adding");
        asked = [];
        const c = await wv._wvPeopleAddByName(win, "Wvaddquill, Petra");
        made.push(c);
        await idle(c);
        assert.isAbove(asked.length, 0);
        assert.deepEqual(two(), [], "a researcher added");
        // The page opened, drawn again: nothing.
        asked = [];
        wv._wvPeopleTabOpen(win, { personID: b.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + b.id + "']"), "a page opened");
        wv._wvPeopleTabRender(win);
        await wvT.sleep(400);   // fixed-wait: nothing is asked.
        assert.deepEqual(asked, []);
    });

    it("a profile the click has just found and checked is not read a second time in it", async function () {
        const r = await someone({ source: "orcid", status: "confirmed" });
        await wv._wvPeopleLookUp(win, r.id);
        assert.deepEqual(two().filter((h) => h === SC), [SC], "its check, once");
        await until(() => q(".wv-pp-gs") && q(".wv-pp-gs").getAttribute("data-wv-pp-gs") === "17", "with its figures");
        asked = [];
        await wv._wvPeopleLookUp(win, r.id);
        assert.deepEqual(two().filter((h) => h === SC), [SC], "the next click reads it again, once");
    });

    // Two branches wrote the status this goes by: the look-up's own words, and whose click it was.
    it("several profiles found: these two asked once one is chosen, not before; not when the look-up was not that click", async function () {
        const r = await someone(), was = wv._wvPeopleRefresh, own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleRefresh"), picks = [];
        const cands = ["A88170001", "A88170002"].map((id) => ({ id, name: "Odo Quill", works: 12, institutions: [], orcid: "" }));
        wv._wvPeopleRefresh = async (_id, opts) => { const pick = opts && opts.pick; picks.push(pick || ""); return { added: 0, errors: [], notes: [], candidates: pick ? null : cands, date: "2026-12-25" }; };
        const choose = async () => { (await until(() => q("[data-wv-pp-cand='A88170002']"), "the profiles to choose from")).click(); await until(() => picks.length === 2, "the one chosen looked up"); await idle(r); };
        try {
            await wv._wvPeopleLookUp(win, r.id);
            assert.deepEqual(two(), [], "none while there is one to choose");
            await choose();
            assert.deepEqual(picks, ["", "A88170002"]);
            await until(() => two().length === 3, "both asked: " + two());
            await idle(r);
            assert.deepEqual(two(), [SC, S2, S2]);
            // As after a researcher is added.
            asked = []; picks.length = 0;
            await wv._wvPeopleRefreshFromTab(win, r.id);
            await choose();
            await wvT.sleep(400);   // fixed-wait: nothing is asked.
            assert.deepEqual(two(), [], "not that click: neither is asked");
        }
        finally { if (own) wv._wvPeopleRefresh = was; else delete wv._wvPeopleRefresh; }
    });

    it("Google Scholar: two profile pages at most for one click, those its check of new profiles read counted", async function () {
        const r = await someone();
        await wv._wvPeopleLookTwo(r.id, new Set(["wvOtherAAAAJ"]));
        assert.deepEqual(two(), [SC, S2, S2], "one read before: theirs is the second");
        asked = [];
        await wv._wvPeopleLookTwo(r.id, new Set(["wvOtherAAAAJ", "wvOtherBAAAJ"]));
        assert.deepEqual(two(), [S2, S2], "two read before: no third page");
    });

    // One object holds the look-up's words: these two write on it what they wait for, the older publications complete it after them.
    it("the older publications, read last, complete the line these two wrote on: the same one, still that click's", async function () {
        const r = await someone(), saw = [], ask = s2, st = () => wv._wvPpStatus.get(r.id);
        const own = ["_wvPeopleRefresh", "_wvPeopleRestRead"].map((m) => [m, Object.prototype.hasOwnProperty.call(wv, m), wv[m]]);
        const grow = async (n) => {
            const c = await wv._wvPeopleCacheRead(r.id), k = c.works.length;
            const works = [...c.works, ...Array.from({ length: n }, (_x, i) => ({ ...c.works[0], id: "W8817100" + (10 + k + i), doi: "10.5555/wv-looktwo.more." + (k + i), title: "Later invented study " + (k + i) }))];
            await wv._wvPeopleCacheWrite(r.id, { ...c, works, worksCount: works.length });
        };
        let go;
        s2 = async (url, opts) => { saw.push([st(), st().two, st().look, status()]); return ask(url, opts); };
        wv._wvPeopleRefresh = async () => { await grow(1); return { added: 0, errors: [], notes: [], candidates: null, date: "2026-12-25", rest: 2020 }; };
        wv._wvPeopleRestRead = () => new Promise((res) => { go = () => grow(2).then(res); });
        try {
            const done = wv._wvPeopleLookUp(win, r.id);
            await until(() => saw.length === 2 && !st().two, "both asked");
            assert.deepEqual(saw.map((x) => x.slice(1, 3)), [["s2", true], ["s2", true]]);
            assert.match(saw[0][3], /^Asking Semantic Scholar… 1 more publication from OpenAlex /);
            assert.strictEqual(st(), saw[0][0], "the same line after them");
            assert.match(status(), /^1 more publication from OpenAlex /, "as they left it");
            go();
            go = null;
            await done;
            assert.strictEqual(st(), saw[0][0], "and once the older ones are read");
            assert.isUndefined(st().two);
            assert.isTrue(st().look, "still that click's");
            assert.match(st().text, /^3 more publications from OpenAlex /);
            await until(() => /^3 more publications from OpenAlex /.test(status()), "shown: " + status());
        }
        finally { if (go) go(); for (const [m, had, was] of own) { if (had) wv[m] = was; else delete wv[m]; } }
    });

    it("a robot check instead of the page counts as refused: said once, Google Scholar not asked again in that click", async function () {
        const r = await someone({ source: "orcid", status: "confirmed" });
        r.lines.push({ fact: "scholar", value: "wvLkTwoBAAAJ", source: "wikidata", status: "suggested", date: "2026-12-20" });
        await wv._wvPeopleSave([r]);
        scholar = async () => ({ status: 200, response: "<html>Please show you're not a robot</html>" });
        await wv._wvPeopleLookUp(win, r.id);
        assert.deepEqual(two(), [SC, S2, S2], "one request, though two profiles are known");
        const one = await someone({ source: "orcid", status: "confirmed" });
        asked = [];
        await wv._wvPeopleLookUp(win, one.id);
        assert.deepEqual(two(), [SC, S2, S2]);
        await until(() => /\nLast try, .*Google Scholar refused the page/.test(plain(link("scholar").title)), "said on its line");
    });

    it("a profile nobody confirmed is not read as theirs: asked about", async function () {
        const r = await someone({ source: "wikidata", status: "suggested" });
        scholar = async () => { throw refusal(429); };
        await wv._wvPeopleLookUp(win, r.id);
        assert.isAtMost(two().filter((h) => h === SC).length, 1, "its check alone");
        assert.isNull(q(".wv-pp-gs"));
    });

    it("turned off in Settings: not asked, not named; one off, the other still", async function () {
        const r = await someone();
        Zotero.Prefs.set("weavero.sources.scholar", false);
        await wv._wvPeopleLookUp(win, r.id);
        assert.deepEqual(two(), [S2, S2]);
        Zotero.Prefs.set("weavero.sources.s2", false);
        asked = [];
        await wv._wvPeopleLookUp(win, r.id);
        assert.isAbove(asked.length, 0);
        assert.deepEqual(two(), []);
        await until(() => /, ANR$/.test(plain(button().title)), "not named: " + button().title);
    });

    it("refused: Semantic Scholar once more without a key; each line's tooltip says when and the way out, the figures kept", async function () {
        const r = await someone();
        scholar = async () => ({ status: 200, response: "<html>unusual traffic</html>" });
        s2 = async () => { throw refusal(429); };
        await wv._wvPeopleLookUp(win, r.id);
        assert.deepEqual(two(), [SC, S2, S2], "Semantic Scholar: two tries");
        const day = wvT.lib().wvPpToday ? wvT.lib().wvPpToday() : "\\d{4}-\\d\\d-\\d\\d";
        assert.match(plain(link("scholar").title), new RegExp("\\nLast try, " + day + ": Google Scholar refused the page .*open the profile in your browser"), "the way out");
        // No number yet: why, on its line, with the way to a key.
        const msg = q("[data-wv-pp-fact='s2'] .wv-pp-s2msg");
        assert.strictEqual(plain(msg.textContent), "Semantic Scholar refuses most requests made without a key. Add your own free key in Settings.");
        assert.strictEqual(msg.lastElementChild.getAttribute("role"), "link");
        assert.include(plain(msg.title), "HTTP 429");
        assert.isNull(q("[data-wv-pp-two]"), "the header says no more of them");
        // Asked again: what was said stays until the answer, so that nothing under the line moves.
        let go, gs;
        scholar = () => new Promise((res) => { gs = () => res({ status: 200, response: "<html>unusual traffic</html>" }); });
        s2 = () => new Promise((_res, no) => { go = () => no(refusal(503)); });
        button().click();
        await until(() => gs && saying() === "scholar", "Google Scholar asked again");
        assert.match(plain(link("scholar").title), /\nLast try, /, "its last refusal, until it answers");
        gs();
        await until(() => go && saying() === "s2", "asked again");
        assert.isOk(q("[data-wv-pp-fact='s2'] .wv-pp-s2msg"), "still there");
        s2 = async () => { throw refusal(429); };
        go();
        await idle(r);
    });

    it("busy with a key: the wait in the header, with a Stop that has the keyboard and ends it", async function () {
        wvT.key("s2", FAKE);
        const r = await someone();
        s2 = async () => { throw refusal(429); };
        button().click();
        const stop = await until(() => q(".wv-pp-hstatus [data-wv-pp-two='s2'] [data-wv-pp-act='s2-stop']"), "Stop");
        assert.match(status(), /^Semantic Scholar is busy: asking again in \d+ s… ?Stop /);
        assert.isOk(stop.closest("[role='status']"));
        stop.focus();
        wv._wvPeopleTabRender(win);
        await wvT.sleep(150);   // fixed-wait: the page drawn again.
        assert.strictEqual(win.document.activeElement && win.document.activeElement.getAttribute("data-wv-pp-act"), "s2-stop", "a redraw leaves the focus on it");
        const n = two().length;
        q("[data-wv-pp-act='s2-stop']").click();
        await idle(r);
        assert.lengthOf(two(), n, "not asked again");
        assert.isNull(q(".wv-pp-s2msg"), "nothing said: the user stopped it");
    });

    describe("Data Sources' Look Up What Is Missing, pressed while that click still asks one of them", function () {
        const gaveOf = (r, k) => ((wv._wvPpDsAuto && wv._wvPpDsAuto.get(r.id)) || { gave: [] }).gave.filter((g) => g.source === k).map((g) => g.got.map((x) => x.what).join(","));
        const asking = (r) => { const a = wv._wvPpDsAuto && wv._wvPpDsAuto.get(r.id); return a && a.busy ? a.source : ""; };
        /** Both at once: the click's request to `host` held until the other one has come to that service. */
        const both = async (r, host, let1) => {
            const click = wv._wvPeopleLookUp(win, r.id);
            await until(() => two().includes(host), "the click asks " + host);
            const n = two().filter((h) => h === host).length;
            const done = wv._wvPeopleSourcesComplete(win, r.id);
            let over = false;
            done.then(() => { over = true; }, () => { over = true; });
            await until(() => over || asking(r) === (host === S2 ? "s2" : "scholar"), "Look Up What Is Missing at that service", 30000);
            await wvT.sleep(300);   // fixed-wait: what it would ask or say meanwhile.
            const seen = { over, n: two().filter((h) => h === host).length - n, said: gaveOf(r, host === S2 ? "s2" : "scholar") };
            let1();
            await click;
            await done;
            return seen;
        };
        for (const key of ["", FAKE]) {
            it("Semantic Scholar, " + (key ? "with a key" : "without a key") + ": no \"nothing found\"; its figures come once, by the click", async function () {
                wvT.key("s2", key);
                const r = await someone(), was = s2;
                let go;
                const held = new Promise((res) => { go = res; });
                s2 = async (url, opts) => { await held; return was(url, opts); };
                const seen = await both(r, S2, go);
                assert.deepEqual(seen, { over: false, n: 0, said: [] }, "while the click asks");
                assert.deepEqual(gaveOf(r, "s2").filter((x) => !/abstracts/.test(x)), [], "after: " + JSON.stringify(gaveOf(r, "s2")));
                assert.strictEqual((await wv._wvPeopleCacheRead(r.id)).s2.id, "88170001", "the click's figures");
                assert.lengthOf(asked.filter((h) => h === S2), gaveOf(r, "s2").length ? 3 : 2, "the papers and the author once, then at most the abstracts");
            });
        }
        it("Google Scholar: no \"refused the page\"; its page is read once, by the click", async function () {
            const r = await someone();
            let go;
            const held = new Promise((res) => { go = res; });
            scholar = async () => { await held; return { status: 200, response: profile }; };
            const seen = await both(r, SC, go);
            assert.deepEqual(seen, { over: false, n: 0, said: [] }, "while the click asks");
            assert.deepEqual(gaveOf(r, "scholar"), []);
            assert.lengthOf(asked.filter((h) => h === SC), 1);
            assert.strictEqual((await wv._wvPeopleCacheRead(r.id)).scholar.h, 17);
        });
        it("refused in the click meanwhile: not asked again behind it, nothing made up; its line says why", async function () {
            const r = await someone();
            let go;
            const held = new Promise((res) => { go = res; });
            scholar = async () => { await held; return { status: 200, response: "<html>unusual traffic</html>" }; };
            await both(r, SC, go);
            assert.lengthOf(asked.filter((h) => h === SC), 1);
            assert.deepEqual(gaveOf(r, "scholar"), []);
            assert.match(plain(wv._wvPpGsStatus.get(r.id).msg), /Google Scholar refused the page/);
        });
    });

    describe("Look Up in the menu of their row, while a look-up of them runs", function () {
        const entry = (pop) => pop.querySelector("[data-wv-pp-rmenu='refresh']");
        const menu = (r) => { const pop = wv._wvPeopleRowMenu(win, r.id, null, 10, 10); assert.isOk(pop && entry(pop), "fixture: the row's menu"); return pop; };
        const greyed = (r) => { const pop = menu(r), e = entry(pop), out = [e.hasAttribute("disabled"), plain(e.getAttribute("tooltiptext"))]; pop.hidePopup(); return out; };
        const FREE = [false, ""], BUSY = [true, "Looking them up…"];
        const times = () => { const n = {}; for (const h of asked) n[h] = (n[h] || 0) + 1; return n; };
        /** The entry of a menu opened before the look-up, pressed now. */
        const press = async (pop) => {
            let heard = false;
            entry(pop).addEventListener("command", () => { heard = true; });
            entry(pop).doCommand();
            await until(() => heard, "fixture: the press arrives");
            await wvT.sleep(300);   // fixed-wait: what it would ask or say.
        };
        it("greyed, saying why; pressed in a menu opened before: nobody is asked twice, and the words of the first stay", async function () {
            const r = await someone();
            await wv._wvPeopleLookUp(win, r.id);
            const once = times();
            assert.strictEqual(once[S2], 2, "fixture: one look-up");
            for (const at of ["the sources", "Google Scholar", "Semantic Scholar"]) {
                asked = []; rest = null;
                const page = scholar, papers = s2;
                let go, first;
                const held = new Promise((res) => { go = res; });
                if (at === "the sources") rest = held;
                if (at === "Google Scholar") scholar = async (u) => { await held; return page(u); };
                if (at === "Semantic Scholar") s2 = async (u, o) => { await held; return papers(u, o); };
                try {
                    assert.deepEqual(greyed(r), FREE, at + ": before");
                    const pop = menu(r);
                    first = wv._wvPeopleLookUp(win, r.id);
                    await until(() => (at === "the sources" ? asked.length : asked.includes(at === "Google Scholar" ? SC : S2)), at + " asked");
                    const words = status(), n = asked.length;
                    await press(pop);
                    assert.strictEqual(asked.length, n, at + ": nobody asked by the second press: " + asked.slice(n));
                    assert.strictEqual(status(), words, at + ": the words");
                    assert.deepEqual(greyed(r), BUSY, at);
                }
                finally { go(); scholar = page; s2 = papers; await first; }
                assert.deepEqual(times(), once, at + ": each asked as in one look-up");
                await idle(r);
            }
            assert.deepEqual(greyed(r), FREE, "after");
            asked = [];
            await wv._wvPeopleLookUp(win, r.id);
            assert.deepEqual(times(), once, "then it looks up again");
        });
        it("while the older publications of that look-up are read, and while Data Sources looks up what is missing", async function () {
            const r = await someone(), own = ["_wvPeopleRefresh", "_wvPeopleRestRead"].map((m) => [m, Object.prototype.hasOwnProperty.call(wv, m), wv[m]]);
            let go, looks = 0;
            wv._wvPeopleRefresh = async () => { looks++; return { added: 0, errors: [], notes: [], candidates: null, date: "2026-12-25", rest: 2020 }; };
            wv._wvPeopleRestRead = () => new Promise((res) => { go = res; });
            try {
                const pop = menu(r), done = wv._wvPeopleLookUp(win, r.id);
                await until(() => two().length === 3 && !wv._wvPpStatus.get(r.id).two, "all asked but the older publications");
                await press(pop);
                assert.strictEqual(looks, 1);
                assert.lengthOf(two(), 3);
                assert.deepEqual(greyed(r), BUSY);
                go();
                await done;
                assert.deepEqual(greyed(r), FREE);
                if (!wv._wvPpDsAuto) wv._wvPpDsAuto = new Map();
                wv._wvPpDsAuto.set(r.id, { busy: true, source: "aps", wait: 0, date: "2026-12-25", gave: [] });
                assert.deepEqual(greyed(r), BUSY);
            }
            finally { if (go) go(); if (wv._wvPpDsAuto) wv._wvPpDsAuto.delete(r.id); for (const [m, had, was] of own) { if (had) wv[m] = was; else delete wv[m]; } }
            assert.deepEqual(greyed(r), FREE);
        });
        it("another researcher's is free meanwhile", async function () {
            const a = await someone(), b = await someone();
            let go;
            rest = new Promise((res) => { go = res; });
            const first = wv._wvPeopleLookUp(win, a.id);
            try { await until(() => asked.length, "asked"); assert.deepEqual([greyed(a), greyed(b)], [BUSY, FREE]); }
            finally { go(); await first; }
        });
    });
});
