/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// A researcher's publications read from OpenAlex to the end, and a list read in part that says so (worksall141; MJT
// 2026-12-23 11:42, a chart whose years 1995 to 2015 showed only papers in their libraries: "This looks suspicious. It sounds
// unlikely that I got all publications before that date"). An invented researcher with 1,000 invented works, answered 200 a
// page as OpenAlex does; no request leaves this file. The rules themselves: test/unit/people-rest.unit.ts.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/worksrest/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the publications read to the end", function () {
    this.timeout(120000);
    let wv, win, rec, size, made = [], calls = [], gate = null, broken = null, odd = null;
    const undo = [], DARK = "ui.systemUsesDarkTheme", OFF = "weavero.sources.openalex", A = "A5000000002", B = "A5000000004", TOTAL = 1000, MORE = 45;
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const txt = (el) => plain(el && el.textContent);
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']");
    const until = async (f, what, ms = 15000) => { let v; const ok = await wvT.waitFor(() => { v = f(); return v ? true : null; }, ms, 30); assert.isOk(ok, typeof what === "function" ? what() : what); return v; };
    const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.slice() : []; };
    const line = () => main() && main().querySelector("[data-wv-pp-read]");
    const said = () => { const l = line(); return l && !l.hidden ? txt(l.querySelector(".wv-pp-wread-text")) : ""; };
    const act = (k) => { const l = line(); return l ? l.querySelector("button[data-wv-pp-readact='" + k + "']") : null; };
    const chip = (p) => q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-part='" + p + "']");
    const words = (p) => (chip(p) ? txt(chip(p).querySelector(".wv-pp-scword")) + " " + txt(chip(p).querySelector(".wv-scope-count-n")) : "");
    const LIB = ".wv-pp-upane [data-wv-pp-libitems]";
    const legend = () => qa(LIB + " .wv-pp-wklegend > span").map(txt);
    const cache = () => wv._wvPeopleCacheRead(rec.id);
    const works = () => calls.filter((u) => u.startsWith("https://api.openalex.org/works?"));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };

    // 27 a year from 2026 on: the 600 newest end inside 2004, the last is of 1989.
    const yearOf = (i) => 2026 - Math.floor(i / 27);
    const CO = [["Iris", "Bellamy"], ["Tore", "Lindqvist"], ["Ngozi", "Okafor"], ["Rufus", "Tamsworth"], ["Ottilie", "Yardley"]];
    const VEN = ["Journal of Imaginary Flows", "Letters on Drops", "Annals of Thin Films", "Bubble Physics"];
    // Titles no two of a year alike (the libraries' matcher takes near ones for one), the older ones among the newer in their order.
    const W = [["Amber", "Brittle", "Copper", "Dusty", "Early", "Frozen", "Gentle", "Hollow", "Idle", "Jagged"], ["anvils", "beacons", "candles", "ditches", "engines", "feathers", "glaciers", "hinges", "islands", "jetties"], ["awaken", "bend", "crumble", "drift", "echo", "fade", "glow", "hum", "ignite", "jostle"]];
    const PLACES = "attics bakeries caves deserts estuaries forests gardens harbours inns jungles kitchens lagoons marshes nurseries orchards ponds quarries rivers stables tunnels uplands valleys wells yards zoos moors mills".split(" ");
    const title = (i) => { const [a, b, c] = String((i * 387) % TOTAL).padStart(3, "0").split("").map(Number); return W[0][a] + " " + W[1][b] + " " + W[2][c] + " " + PLACES[i % 27]; };
    const work = (i) => ({ id: "https://openalex.org/W66" + (10000 + i), doi: "https://doi.org/10.5555/wv-rest." + i, display_name: title(i), publication_year: yearOf(i), publication_date: yearOf(i) + "-" + String(12 - Math.floor((i % 27) / 3)).padStart(2, "0") + "-15",
        type: "article", cited_by_count: i % 50, biblio: {}, primary_location: { source: { display_name: VEN[i % 4], type: "journal" } },
        authorships: [{ author: { id: "https://openalex.org/" + A, display_name: "Mette-Jane Thoranel" } }, { author: { display_name: CO[i % 5].join(" ") } }] });
    const WORKS = Array.from({ length: TOTAL }, (_, i) => work(i));
    // A second profile of theirs (worksall141b): 45 works, one a year from 2026 on, the last of 1982.
    const BWORKS = Array.from({ length: MORE }, (_, i) => Object.assign(work(i), { id: "https://openalex.org/W88" + (10000 + i), doi: "https://doi.org/10.5555/wv-rest.b" + i, display_name: "Quiet notes " + title(i * 7).split(" ").reverse().join(" "), publication_year: 2026 - i, publication_date: 2026 - i + "-01-10",
        authorships: [{ author: { id: "https://openalex.org/" + B, display_name: "M.-J. Thoranel" } }] }));
    const ofBoth = WORKS.concat(BWORKS).sort((a, b) => b.publication_year - a.publication_year);
    const MINE = [100, 300, 700, 800, 900];   // in the library: two recent, three older than the 600 newest
    const refusal = (status, body, after) => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { response: body || null, getResponseHeader: (n) => (n === "Retry-After" && after !== undefined ? String(after) : null) } });
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://api.openalex.org/works?")) {
            const u = new URL(url), page = Number(u.searchParams.get("page") || 1), per = Number(u.searchParams.get("per_page"));
            const upto = /publication_year:<(\d+)/.exec(u.searchParams.get("filter") || "");
            if (gate) await gate(url);
            if (broken) { const e = broken(url); if (e) throw e; }
            const who = /author\.id:([^,&]+)/.exec(u.searchParams.get("filter"))[1].split("|");
            const theirs = who.includes(A) ? (who.includes(B) ? ofBoth : WORKS) : who.includes(B) ? BWORKS : [];
            const all = upto ? theirs.filter((w) => w.publication_year < Number(upto[1])) : theirs;
            const strange = odd && odd(url, all.slice((page - 1) * per, page * per), all.length);
            if (strange) return JSON.parse(JSON.stringify(strange));
            return { meta: { count: all.length }, results: JSON.parse(JSON.stringify(all.slice((page - 1) * per, page * per))) };
        }
        if (url.startsWith("https://api.openalex.org/awards")) return { meta: { count: 0 }, results: [] };
        if (url.includes(B)) return { id: "https://openalex.org/" + B, display_name: "M.-J. Thoranel", works_count: MORE, summary_stats: { h_index: 4, i10_index: 3 }, cited_by_count: 90 };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/" + A, display_name: "Mette-Jane Thoranel", works_count: TOTAL, summary_stats: { h_index: 40, i10_index: 300 }, cited_by_count: 9000, meta: { count: 0 }, results: [] };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const rest = (url) => /publication_year:</.test(decodeURIComponent(url));
    /** Pages of the older works wait until let go: `go()` one, `all()` every one. */
    const hold = () => {
        const waiting = [];
        let open = false;
        gate = (url) => (rest(url) && !open ? new Promise((r) => { waiting.push(r); }) : null);
        return { go: () => { const r = waiting.shift(); if (r) r(undefined); return !!r; }, all: () => { open = true; for (const r of waiting.splice(0)) r(undefined); }, waiting: () => waiting.length };
    };
    const show = async () => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(main, "their page");
    };
    const forget = async () => { wv._wvPeopleRestStop && wv._wvPeopleRestStop(rec.id); await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "", raw: {} }); if (wv._wvPpRest) wv._wvPpRest.clear(); };
    const lookUp = () => wv._wvPeopleRefreshFromTab(win, rec.id);
    /** The newest 600 only, as a Build leaves it. */
    const part = async () => { await wv._wvPeopleRefresh(rec.id); wv._wvPeopleTabRender(win); await until(() => listed().length >= 600 && chip("all"), "the newest 600"); };
    /** What the user does with a second profile: added ("chosen"), "rejected"; "" takes its lines away (a look-up adds its own). */
    const profileB = async (status) => {
        const others = rec.lines.filter((l) => l.fact !== "openalex" || l.value !== B);
        if (others.length === rec.lines.length && !status) return;
        rec.lines = others;
        if (status) rec.lines.push({ fact: "openalex", value: B, source: "me", status, date: "2026-12-02" });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabRender(win);
    };
    const asked = () => works().map((u) => /author\.id:([^,&]+)/.exec(new URL(u).searchParams.get("filter"))[1]);
    const shot = async (state, narrow) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "worksrest");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        // The page may be drawn again meanwhile: looked for each time.
        const track = () => { const m = q(".wv-pp-main"); if (narrow) m.style.maxWidth = narrow + "px"; return m; };
        track();
        await wvT.sleep(500);   // fixed-wait: its ResizeObserver.
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
                const r = track().getBoundingClientRect();
                const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1700), Math.min(r.height, 1200)), 1, "white");
                const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                await IOUtils.write(PathUtils.join(dir, state + (narrow ? "-" + narrow : "") + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); if (narrow) { q(".wv-pp-main").style.maxWidth = ""; await wvT.sleep(300); } }   // fixed-wait: the layout.
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleRefreshFromTab", "_wvPeopleGet", "_wvPeopleTabOpen", "_wvPeopleWtProbe", "_wvPeopleWtSortSet", "_wvPeopleCacheRead", "_wvPeopleCacheWrite", "_wvPeopleBuildRun", "_wvOaHoldNow"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1720, 1250);
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_wvPeoplePost", async () => { throw refusal(429); });
        await wv._wvPeopleLoad();
        for (const i of MINE) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", title(i));
            it.setField("DOI", "10.5555/wv-rest." + i);
            it.setField("date", String(yearOf(i)));
            it.setCreators([{ firstName: "Mette-Jane", lastName: "Thoranel", creatorType: "author" }]);
            await it.saveTx();
            made.push(it);
        }
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        await wv._wvPeopleLibIndexBuild();
        rec = await wv._wvPeopleCreate("Thoranel", "Mette-Jane");
        rec.check = false;
        rec.lines.push({ fact: "openalex", value: A, source: "me", status: "chosen", date: "2026-12-01" });
        await wv._wvPeopleSave([rec]);
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    beforeEach(async function () { gate = null; broken = null; odd = null; wv._wvOaHold = null; wv._wvHostHold = {}; await forget(); calls = []; await show(); });
    afterEach(async function () {
        gate = null; broken = null; odd = null; wv._wvOaHold = null;
        await profileB("");
        Zotero.Prefs.clear(OFF);
        if (wv._wvPeopleRestStop) wv._wvPeopleRestStop(rec.id);
        // No look-up of one case goes on in the next.
        await wvT.waitFor(() => (!(wv._wvPeopleBusy && wv._wvPeopleBusy.has(rec.id)) && (!wv._wvPeopleRestOf || !(wv._wvPeopleRestOf(rec.id) || {}).busy) ? true : null), 15000, 30);
    });

    it("a look-up the user clicked reads every page, 200 at a time, by page numbers, each work once", async function () {
        await lookUp();
        const c = await cache();
        assert.strictEqual(c.works.length, TOTAL, "every work");
        assert.strictEqual(new Set(c.works.map((w) => w.id)).size, TOTAL, "once each");
        assert.deepEqual([c.worksCount, c.worksFrom], [TOTAL, 0], "a whole list");
        assert.deepEqual(works().map((u) => [new URL(u).searchParams.get("page") || "1", rest(u)]), [["1", false], ["2", false], ["3", false], ["1", true], ["2", true], ["3", true]], "three pages of the newest, three of the others");
        for (const u of works()) {
            assert.strictEqual(new URL(u).searchParams.get("per_page"), "200");
            assert.notMatch(u, /cursor|mailto|api_key|@/, "neither a cursor, nor an address, nor a key");
        }
        await until(() => listed().length === TOTAL, () => "the whole list on the page: " + listed().length);
        assert.strictEqual(said(), "", "nothing to say of a whole list");
        await until(() => words("all") === "All " + TOTAL, () => words("all"));
        assert.isNull(q(LIB + " .wv-pp-wkunread"), "no hatch");
        await shot("whole");
    });

    // MJT 2026-12-25: "Nothing new found" while the page went from 1,411 to 1,434 publications.
    it("a look-up says how many more publications OpenAlex lists: the newer at once, the older when they are read", async function () {
        const words = () => plain((wv._wvPpStatus.get(rec.id) || {}).text), day = /\(\d{4}-\d\d-\d\d\)\.$/;
        await lookUp();
        assert.notInclude(words(), "publication", "the first look-up has no list to compare with");
        await lookUp();
        assert.match(words(), /^Nothing new found \(/, "the same list");
        // The list of before without one of the newest and two of the older.
        const c = await cache(), gone = [5, 650, 950].map((i) => "W66" + (10000 + i)), fewer = c.works.filter((w) => !gone.includes(w.id));
        assert.strictEqual(fewer.length, TOTAL - 3, "fixture");
        await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, c, { works: fewer, worksCount: fewer.length }));
        const h = hold(), run = lookUp();
        await until(() => h.waiting() && act("stop"), "the older under way");
        assert.match(words(), /^1 more publication from OpenAlex \(/, words());
        h.all();
        await run;
        assert.match(words(), /^3 more publications from OpenAlex \(/, words());
        assert.match(words(), day);
        assert.include(plain(wv._wvPeopleRootOf(win).textContent), "3 more publications from OpenAlex", "on the page");
        assert.strictEqual((await cache()).works.length, TOTAL);
    });

    it("the list grows where it stands: the row in view, the search field and the page stay", async function () {
        // The papers saved for this file have the index of the libraries read again 2 s later, which draws the page again.
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale && !wv._wvPpRenderPending, "the library index settled");
        const h = hold(), run = lookUp();
        await until(() => h.waiting() && act("stop") && listed().length >= 600, () => "the 600 first, the rest under way: " + listed().length + " " + said());
        assert.strictEqual(said(), "Reading OpenAlex: 600 of 1,000 publications…".replace("600", String((await cache()).works.filter((w) => w.year > 2004).length)));
        // The title sort goes back whatever comes: left behind, it also failed the next case ("the marked title", 2026-12-24).
        try { await growing(h, run); }
        finally { await wv._wvPeopleWtSortSet(win, "year", -1); }
    });

    async function growing(h, run) {
        wv._wvPeopleWtSortSet(win, "title", 1);
        const body = () => q("[data-wv-pp-works] .wv-pp-wtable .virtualized-table-body");
        await until(body, "the table");
        body().scrollTop = 6000;
        await wvT.sleep(300);   // fixed-wait: the rows in view drawn.
        const top = () => { const t = body().getBoundingClientRect().top; return qa(".wv-pp-wtable .row[data-wv-pp-work]").map((r) => [r.getAttribute("data-wv-pp-work"), Math.round(r.getBoundingClientRect().top - t)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1])[0]; };
        const page = main(), table = body();
        // The row that stays is the one under the pointer, else the first whole one (people-wtable.ts _wvPeopleWtAnchor): with
        // wide letters the page stands lower, and the pointer of GitHub's Ubuntu was over the table.
        const under = q(".wv-pp-wtable .row[data-wv-pp-work]:hover");
        const was = under ? [under.getAttribute("data-wv-pp-work"), Math.round(under.getBoundingClientRect().top - table.getBoundingClientRect().top)] : top();
        Zotero.debug("[wv-test] people-rest: the row kept is " + (under ? "under the pointer" : "the first") + ", " + was.join(" at "));
        const field = main().querySelector(".wv-pp-wtools search-textbox");
        field.focus();
        h.all();
        await run;
        await until(() => listed().length === TOTAL, () => "the whole list: " + listed().length);
        await wvT.sleep(200);   // fixed-wait: the rows in view drawn.
        const seen = () => qa(".wv-pp-wtable .row[data-wv-pp-work='" + was[0] + "']")[0];
        assert.strictEqual(main(), page, "the page was not drawn again");
        assert.strictEqual(body(), table, "nor the table");
        assert.isAbove(body().scrollTop, 6100, "rows came in above the ones in view");
        const now = seen();
        assert.isOk(now, "the row kept is still in view: " + JSON.stringify({ was, pointed: !!under, first: top(), scrollTop: body().scrollTop }));
        assert.closeTo(now.getBoundingClientRect().top - body().getBoundingClientRect().top, was[1], 2, "at its place");
        assert.isTrue(field.contains(win.document.activeElement) || field === win.document.activeElement, "the search field keeps the keyboard");
    }

    it("a list read in part never looks whole: the line, the chart, the buttons, the share; Read the Rest completes it in place", async function () {
        await part();
        const c = await cache();
        assert.deepEqual([c.works.length, c.worksCount, c.worksFrom], [600, TOTAL, 2004]);
        await until(() => said() && main().querySelector(".wv-pp-wtable"), "the line, and the list under it");
        assert.strictEqual(said(), "600 of 1,000 publications read from OpenAlex, back to 2004");
        assert.include(plain(line().title), "Of 2004, some may be missing too");
        assert.strictEqual(txt(act("rest")), "Read the Rest");
        const l = line().getBoundingClientRect(), bar = line().closest(".wv-pp-overview").getBoundingClientRect();
        assert.isTrue(l.left >= bar.left - 1 && l.right <= bar.right + 1 && l.width > 100, "whole, inside the Overview's width");
        // The three older papers of the library are listed too: 603.
        assert.deepEqual([words("all"), words("lib"), words("oa")], ["Listed 603", "In Your Libraries 5", "Only Online 598+"]);
        for (const p of ["all", "oa"]) assert.include(plain(chip(p).title), "600 of OpenAlex’s 1,000 publications were read, back to 2004");
        assert.include(txt(q(LIB + " .wv-pp-wkn")), "603+ publications");
        const share = () => txt(chip("lib").querySelector(".wv-pp-wkpct"));
        assert.strictEqual(share(), "<1% since 2005", "the share of the years read whole");
        assert.deepEqual(legend(), ["Not read from OpenAlex"]);
        const hatch = q(LIB + " .wv-pp-wkunread");
        assert.isOk(hatch, "the years not read are hatched");
        const box = hatch.getBoundingClientRect(), slot = (y) => q(LIB + " .wv-pp-wkslot[data-wv-pp-year='" + y + "']").getBoundingClientRect();
        assert.isAtLeast(box.right, slot(2004).left + 1, "2004, read in part, is under it");
        assert.isAtMost(box.right, slot(2005).left + 2, "2005 is not");
        assert.include(plain(q(LIB + " .wv-pp-wkbars").getAttribute("aria-label")), "600 of OpenAlex’s 1,000", "said to a screen reader");
        assert.deepEqual(qa(LIB + " .wv-pp-wkread").map(txt), ["(publications read)", "(publications read)"], "the co-authors and the journals");
        // An older paper of the library: not said to be missing from OpenAlex.
        await shot("cut"); await shot("cut", 560);
        // Yours alone: OpenAlex's list has nothing to do with it.
        chip("lib").click();
        await until(() => listed().length === 5, "yours");
        assert.isNull(q(LIB + " .wv-pp-wkunread"), "no hatch over your own papers");
        assert.include(txt(q(LIB + " .wv-pp-wkn")), "5 publications");
        chip("all").click();
        await until(() => listed().length === 603, "all of them");
        calls = [];
        const page = main();
        act("rest").click();
        await until(() => listed().length === TOTAL && !said(), () => "the rest: " + listed().length + " " + said());
        assert.isTrue(works().length === 3 && works().every(rest), "only the older pages were asked: " + works().length);
        assert.strictEqual(main(), page, "in place");
        await until(() => words("all") === "All " + TOTAL && !q(LIB + " .wv-pp-wkunread"), () => words("all"));
        assert.match(share(), /^<?\d+%$/, "of all of them");
        assert.deepEqual(legend(), [], "the choice names the two parts");
    });

    it("Stop, Escape, OpenAlex turned off and the page left end the reading; what was read is kept, the next one goes on from it", async function () {
        const ways = {
            stop: () => act("stop").click(),
            escape: () => main().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
            off: () => Zotero.Prefs.set(OFF, false),
            left: () => wv._wvPeopleTabClose(win),
        };
        for (const [name, end] of Object.entries(ways)) {
            await forget(); await show(); calls = [];
            const h = hold(), run = lookUp();
            await until(() => h.waiting() && act("stop"), name + ": under way");
            h.go();
            await until(() => h.waiting(), name + ": the second page asked");
            end();
            if (name === "off" || name === "left") h.go();
            await run;
            const c = await cache(), asked = works().filter(rest).length;
            assert.strictEqual(asked, 2, name + ": no page after it");
            assert.isAbove(c.works.length, 750, name + ": the first older page is kept");
            assert.isBelow(c.works.length, TOTAL, name);
            assert.strictEqual(c.worksFrom, Math.min(...c.works.map((w) => w.year)), name + ": the oldest year read");
            wv._wvPpCacheMem.delete(rec.id);
            assert.strictEqual((await cache()).works.length, c.works.length, name + ": in the file too");
            Zotero.Prefs.clear(OFF);
            if (name === "left") await show();
            wv._wvPeopleTabRender(win);
            await until(() => said().startsWith(c.works.length + " of 1,000 publications read") && act("rest"), () => name + ": " + said());
            gate = null; calls = [];
            act("rest").click();
            await until(() => listed().length === TOTAL && !said(), () => name + ", the rest: " + listed().length + " " + said());
            assert.include(decodeURIComponent(works()[0]), "publication_year:<" + (c.worksFrom + 1), name + ": from the oldest year read, not from the start");
        }
    });

    it("OpenAlex's free daily limit reached in the middle: what was read stays, the line says when it can go on", async function () {
        broken = (url) => (rest(url) && /[?&]page=2/.test(url) ? refusal(429, { error: "Rate limit exceeded", reason: "daily_budget" }, 7200) : null);
        await lookUp();
        const c = await cache();
        assert.isTrue(c.works.length > 750 && c.works.length < TOTAL, "kept: " + c.works.length);
        await until(() => / · /.test(said()), () => "why: " + said());
        assert.match(said(), /^\d+ of 1,000 publications read from OpenAlex, back to 199\d · OpenAlex’s daily limit is reached: go on after .*\d\d:\d\d/);
        assert.strictEqual(works().length, 5, "nothing asked after the refusal");
        await shot("limit"); await shot("limit", 560);
        // The day after.
        broken = null; wv._wvOaHold = null; calls = [];
        act("rest").click();
        await until(() => listed().length === TOTAL && !said(), () => "the rest: " + listed().length + " " + said());
        // A failure of another kind is said too.
        await forget(); await show();
        broken = (url) => (rest(url) ? refusal(500) : null);
        await lookUp();
        await until(() => / · /.test(said()), () => "why: " + said());
        assert.match(said(), /^600 of 1,000 .* · the reading was interrupted by an error$/);
    });

    it("one click for many researchers reads the newest 600 of each; the list of before is not lost by it", async function () {
        wv._wvPeopleBuildRun([rec.id]);
        await until(() => wv._wvPpBuild && !wv._wvPpBuild.running, "the Build's end");
        assert.deepEqual([works().length, works().filter(rest).length, (await cache()).works.length], [3, 0, 600]);
        await until(() => said().startsWith("600 of 1,000"), () => said());
        act("rest").click();
        await until(() => listed().length === TOTAL && !said(), "read to the end");
        calls = [];
        wv._wvPeopleBuildRun([rec.id]);
        await until(() => wv._wvPpBuild && !wv._wvPpBuild.running, "a second Build");
        const c = await cache();
        assert.deepEqual([works().length, c.works.length, c.worksFrom], [3, TOTAL, 0], "the older ones stay");
    });

    it("a list kept from before this version is said cut; Data Sources and the Publications' own window offer the rest too", async function () {
        await wv._wvPeopleRefresh(rec.id);
        const c = Object.assign({}, await cache());
        delete c.worksFrom;
        await wv._wvPeopleCacheWrite(rec.id, c);
        wv._wvPeopleTabRender(win);
        await until(() => said() === "600 of 1,000 publications read from OpenAlex, back to 2004", () => said());
        // Its own window.
        (await until(() => q("[data-wv-pp-sec='works'] > .wv-pp-sectitle .wv-pp-popbtn[data-wv-pp-popof='works']"), "Move to New Window")).click();
        const w = await until(() => wv._wvPpPopProbe(win).ready && wv._wvPpPopOf(win), "the window");
        try {
            const inWin = () => w.document.querySelector("[data-wv-pp-read]");
            await until(() => inWin() && !inWin().hidden && txt(inWin()).startsWith("600 of 1,000"), "the line in the window");
            inWin().querySelector("[data-wv-pp-readact='rest']").click();
            await until(() => { const p = wv._wvPeopleWtProbe(w); return p && p.ids.length === TOTAL && inWin().hidden; }, () => "read in the window: " + (wv._wvPeopleWtProbe(w) || { ids: [] }).ids.length);
        }
        finally { w.close(); await wvT.waitFor(() => (!wv._wvPpPopOf(win) ? true : null), 8000, 50); }
        // Data Sources.
        await wv._wvPeopleCacheWrite(rec.id, c);
        wv._wvPeopleSourcesOpen(win, rec.id);
        const gap = () => q("[data-wv-pp-ds-gap='worksMore']");
        await until(gap, "the gap");
        assert.include(txt(gap()), "400 older publications");
        const b = gap().querySelector("[data-wv-pp-ds-act='rest']");
        assert.strictEqual(txt(b), "Read the Rest");
        await shot("sources");
        b.click();
        await until(() => !gap(), "the gap filled");
        assert.strictEqual((await cache()).works.length, TOTAL);
    });

    it("as many as Weavero reads: said, with no button", async function () {
        const many = Array.from({ length: 5000 }, (_, i) => ({ id: "W77" + (10000 + i), doi: "", title: "WV-TEST many " + i, year: 2026 - Math.floor(i / 125), venue: "Splash", authors: ["Mette-Jane Thoranel"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T10:00:00.000Z", raw: {}, works: many, worksCount: 6200, worksFrom: 1987 });
        wv._wvPeopleTabRender(win);
        await until(() => said(), "the line");
        assert.strictEqual(said(), "5,000 of 6,200 publications read from OpenAlex, back to 1987 · Weavero reads 5,000 at most");
        assert.isNull(act("rest"));
    });

    // The review of 2026-12-23 (j5-people-data.md 3): the profiles changed between the two readings, and the list was called whole
    // although one profile's works were never read.
    const NOT_ALL = " publications read from OpenAlex, but not yet for every profile";
    it("a second profile added to a list read whole: said, never whole; Read the Rest reads that profile's works alone", async function () {
        await lookUp();
        await until(() => listed().length === TOTAL && !said(), () => "whole: " + listed().length + " " + said());
        await profileB("chosen");
        await until(() => said() === "1,000" + NOT_ALL, () => "the line: " + said());
        assert.include(plain(line().title), "whose publications were not read");
        await until(() => words("all") === "Listed " + TOTAL, () => words("all"));
        assert.include(plain(chip("all").title), "1,000" + NOT_ALL);
        assert.include(plain(q(LIB + " .wv-pp-wkbars").getAttribute("aria-label")), "not yet for every profile", "said to a screen reader");
        const hatch = q(LIB + " .wv-pp-wkunread"), slots = qa(LIB + " .wv-pp-wkslot");
        assert.isOk(hatch, "the chart is hatched");
        assert.isAtLeast(hatch.getBoundingClientRect().right, slots[slots.length - 1].getBoundingClientRect().left + 1, "to its last year: any may miss one");
        assert.notMatch(main().textContent + chip("all").title + line().title, /9999|10,?000/, "no made-up year");
        await shot("profile"); await shot("profile", 560);
        calls = [];
        act("rest").click();
        await until(() => listed().length === TOTAL + MORE && !said(), () => "both profiles': " + listed().length + " " + said());
        assert.deepEqual(asked(), [B], "the other's are not asked again");
        const c = await cache();
        assert.deepEqual([c.works.length, c.worksCount, c.worksFrom], [TOTAL + MORE, TOTAL + MORE, 0]);
        await until(() => words("all") === "All " + (TOTAL + MORE), () => words("all"));
    });

    it("a second profile added to a list read in part: its newer works are read too, then the older ones", async function () {
        await part();
        await profileB("chosen");
        await until(() => said() === "600" + NOT_ALL, () => "the line: " + said());
        // Data Sources says it too, with the same button.
        wv._wvPeopleSourcesOpen(win, rec.id);
        const gap = () => q("[data-wv-pp-ds-gap='worksLack']");
        await until(gap, "the gap");
        assert.include(txt(gap()), "Publications not read for every OpenAlex profile");
        assert.isNull(q("[data-wv-pp-ds-gap='worksMore']"), "one line for one button");
        await shot("profile-sources");
        calls = [];
        gap().querySelector("[data-wv-pp-ds-act='rest']").click();
        await until(() => !gap(), "the gap filled");
        const c = await cache();
        assert.strictEqual(new Set(c.works.map((w) => w.id)).size, TOTAL + MORE, "every work of both: " + c.works.length);
        assert.strictEqual(c.worksFrom, 0);
        assert.strictEqual(asked()[0], B, "the profile never read comes first");
        wv._wvPeopleSourcesClose(win);
    });

    it("a profile rejected, the rest read, the profile restored: its works are back, and the list says how far it was read", async function () {
        await profileB("chosen");
        await part();
        const mine = (c) => c.works.filter((w) => w.id.startsWith("W88")).length, kept = mine(await cache()), from = (await cache()).worksFrom;
        assert.isTrue(kept > 0 && kept < MORE, "some of the second profile's: " + kept);
        await profileB("rejected");
        await until(() => said() && listed().length === 600 - kept + 3, () => "the first profile's alone: " + listed().length + " " + said());
        act("rest").click();
        await until(() => listed().length === TOTAL && !said(), () => "the first profile's, all: " + listed().length + " " + said());
        assert.strictEqual(mine(await cache()), kept, "the second's stay in the file");
        await profileB("chosen");
        await until(() => listed().length === TOTAL + kept && said(), () => "restored: " + listed().length + " " + said());
        assert.match(said(), new RegExp("publications read from OpenAlex, back to " + from + "$"), "the second's older ones were never read");
        calls = [];
        act("rest").click();
        await until(() => listed().length === TOTAL + MORE && !said(), () => "both: " + listed().length + " " + said());
        assert.deepEqual(asked(), [B], "only what is missing is asked");
    });

    it("more profiles than a look-up asks for at once: the publications of the others are read after them", async function () {
        const more = ["A5000000007", "A5000000008"].map((value) => ({ fact: "openalex", value, source: "me", status: "chosen", date: "2026-12-02" }));
        rec.lines.push(...more);
        try {
            await profileB("chosen");
            await lookUp();
            await until(() => listed().length === TOTAL + MORE && !said(), () => "all of them: " + listed().length + " " + said());
            const ask = asked();
            assert.deepEqual([ask[0].split("|").length, ask[0].includes(B), ask[ask.length - 1]], [3, false, B]);
        }
        finally { rec.lines = rec.lines.filter((l) => !more.some((m) => m.value === l.value)); await wv._wvPeopleSave([rec]); }
    });

    // refline148, 2026-12-26: the page stayed at "600 publications read ..., but not yet for every profile", all of them read.
    it("the reading ends while the page still makes its list of the newest: the whole list all the same", async function () {
        const more = ["A5000000007", "A5000000008"].map((value) => ({ fact: "openalex", value, source: "me", status: "chosen", date: "2026-12-02" })), all = TOTAL + MORE;
        rec.lines.push(...more);
        const was = wv._wvPaCount, h = hold(), go = [];
        const making = () => Array.from(win.document.querySelectorAll("[data-wv-pp-record='" + rec.id + "'] .wv-pp-works")).filter((b) => !b._wvWorksMore).length;
        let holding = false;
        try {
            await profileB("chosen");
            // Every making of the list waits for its annotations' numbers, once it has read the cache (people.ts `read`). The co-authors'
            // (_wvPeopleScopeSet), held here before, are waited for only while one of them is chosen (coauthors150).
            stub("_wvPaCount", async (rows, ...o) => { if (holding && rows && rows.length < 700) await new Promise((res) => { go.push(res); }); return was.call(wv, rows, ...o); });
            holding = true;
            const run = lookUp();
            // The older pages wait until the page on screen is making its list of the 600, and every draw asked for was begun.
            await until(() => h.waiting() && go.length, "a list of the newest being made");
            await wvT.sleep(500);   // fixed-wait: a draw asked for meanwhile begins, and is held too.
            h.all();
            await run;
            assert.strictEqual((await cache()).works.length, all, "all read");
            // The list before may stay on screen, whole, until the one being made from the 600 takes its place.
            holding = false;
            for (const g of go) g(undefined);
            await until(() => !making() && listed().length === all && !said(), () => "the page: " + listed().length + " " + said() + ", being made: " + making());
        }
        finally { holding = false; h.all(); for (const g of go) g(undefined); rec.lines = rec.lines.filter((l) => !more.some((m) => m.value === l.value)); await wv._wvPeopleSave([rec]); }
    });

    // The review of 2026-12-23 (j6-people-data.md 4): the look-up asks for three profiles, and dropped the others' works.
    it("more profiles than a look-up asks for at once: what was read of the others stays until they are read again", async function () {
        const more = ["A5000000007", "A5000000008"].map((value) => ({ fact: "openalex", value, source: "me", status: "chosen", date: "2026-12-02" }));
        const ofB = () => works().filter((u) => /author\.id:A5000000004[,&]/.test(decodeURIComponent(u))).length, all = TOTAL + MORE;
        rec.lines.push(...more);
        try {
            await profileB("chosen");
            await lookUp();
            await until(() => listed().length === all && !said(), () => "all of them: " + listed().length + " " + said());
            const c = await cache(), id = "W8810003";
            await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, c, { works: c.works.map((w) => (w.id === id ? Object.assign({}, w, { abstract: "Told elsewhere.", absSrc: "s2", absDate: "2026-12-20" }) : w)) }));
            const told = async () => ((await cache()).works.find((w) => w.id === id) || {}).abstract;
            assert.strictEqual(await told(), "Told elsewhere.");
            calls = [];
            gate = (url) => (/author\.id:A5000000004[,&]/.test(decodeURIComponent(url)) ? new Promise(() => {}) : null);
            const run = lookUp();
            await until(ofB, "the fourth is asked for again");
            assert.strictEqual((await cache()).works.length, all, "none gone meanwhile");
            assert.strictEqual(await told(), "Told elsewhere.");
            wv._wvPeopleRestStop(rec.id);
            await run;
            await until(() => listed().length === all && !said(), () => "stopped before it came: " + listed().length + " " + said());
            gate = null; calls = [];
            await lookUp();
            await until(() => ofB() && listed().length === all && !said(), () => "read again: " + listed().length + " " + said());
            assert.strictEqual(await told(), "Told elsewhere.", "the abstract is still there");
        }
        finally { rec.lines = rec.lines.filter((l) => !more.some((m) => m.value === l.value)); await wv._wvPeopleSave([rec]); }
    });

    // j6-people-data.md 2: a work keeps the ids of its first 50 authors.
    it("a rejected profile's papers go, whatever its place among their authors", async function () {
        const crowd = Array.from({ length: 60 }, (_, i) => ({ author: { id: "https://openalex.org/A60000000" + (10 + i), display_name: "Signer Number" + i } }));
        odd = (_url, results, count) => ({ meta: { count }, results: results.map((w) => (w.id.includes("/W88") ? Object.assign({}, w, { authorships: crowd.concat(w.authorships) }) : w)) });
        const ofB = () => listed().filter((id) => id.startsWith("W88")).length;
        await profileB("chosen");
        await lookUp();
        await until(() => listed().length === TOTAL + MORE && !said(), () => "both: " + listed().length + " " + said());
        const one = (await cache()).works.find((w) => w.id === "W8810000");
        assert.deepEqual([one.authors.length + one.more.length, one.aids.split(" ").length, one.nAuthors], [50, 50, 61], "the names kept are as before");
        await profileB("rejected");
        await until(() => listed().length === TOTAL && !ofB(), () => "rejected: " + listed().length + ", of the rejected one " + ofB());
        await profileB("chosen");
        await until(() => listed().length === TOTAL + MORE, () => "restored: " + listed().length);
    });

    // j6-people-data.md 3: 1.3.x writes the list and its count, and leaves the fields it does not know as they were.
    it("a list written again by an older version is not called whole by what is said of the one before", async function () {
        await lookUp();
        await until(() => listed().length === TOTAL && !said(), () => "whole: " + listed().length + " " + said());
        const c = await cache();
        assert.strictEqual(c.worksFrom, 0);
        const old = c.works.slice(0, 600).map((w) => { const o = Object.assign({}, w); delete o.gr; delete o.date; return o; });
        await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, c, { works: old, worksCount: TOTAL }));
        wv._wvPpCacheMem.delete(rec.id);   // read from its file, as after a start
        wv._wvPeopleTabClose(win);
        await show();
        await until(() => listed().length >= 600 && said(), () => "said cut: " + listed().length + " " + said());
        assert.include(said(), "600 of 1,000");
        act("rest").click();
        await until(() => listed().length === TOTAL && !said(), () => "read: " + listed().length + " " + said());
    });

    // The same review, 6: four pages of every five are only in memory, and that memory was emptied past 50 researchers.
    it("the pages not written yet outlive the reading of many other researchers' records", async function () {
        const h = hold(), run = lookUp();
        await until(() => h.waiting() && act("stop"), "under way");
        h.go();
        await until(() => h.waiting(), "the second page asked: the first is in memory alone");
        const had = (await cache()).works.length;
        assert.isAbove(had, 750);
        const others = Array.from({ length: 120 }, (_, i) => "wvtestnobody" + i);
        for (const id of others) await wv._wvPeopleCacheRead(id);
        assert.strictEqual((await cache()).works.length, had, "still there");
        assert.isAtMost(wv._wvPpCacheMem.size, 60, "and the memory is still emptied");
        act("stop").click();
        await run;
        wv._wvPpCacheMem.delete(rec.id);
        assert.strictEqual((await cache()).works.length, had, "written at the end");
        for (const id of others) wv._wvPpCacheMem.delete(id);
    });

    // The same review, "Could not decide": an answer without its count was taken for the last one.
    it("an answer without its count is not the end; one that is no list of works takes nothing away", async function () {
        odd = (_url, results) => ({ results });
        await part();
        assert.deepEqual([(await cache()).works.length, (await cache()).worksFrom], [600, 2004], "three full pages: not all");
        await until(() => /^600 of 1,000 publications read from OpenAlex, back to 2004$/.test(said()), () => "counted by the profile: " + said());
        const before = (await cache()).works.length;
        odd = (url) => (rest(url) ? { message: "Something else" } : null);
        act("rest").click();
        await until(() => / · the reading was interrupted by an error$/.test(said()), () => "said: " + said());
        assert.deepEqual([(await cache()).works.length, (await cache()).worksFrom], [before, 2004], "nothing lost, nothing called whole");
        odd = (_url, results) => ({ results });
        act("rest").click();
        await until(() => listed().length === TOTAL && !said(), () => "to the short page: " + listed().length + " " + said());
        assert.strictEqual((await cache()).worksFrom, 0);
    });
});
