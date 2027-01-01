/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Grants tab of a researcher's page (grantstab141; MJT 2026-12-23 21:52, on the Grants card of the left column: "Grants look
// interesting, but do not fit in the top left pane. Move them to a new tab in the bottom pane"; the same evening: "Only show the
// data that you are sure of", "The source should always go to tooltip"). The rows, groups and sorts alone:
// test/unit/people-gtable.unit.ts; the look-ups: people-grants.spec.js, people-grants-holder.spec.js, people-anr.spec.js.
// Invented people and grants; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/gtable/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the Grants tab of the bottom pane", function () {
    this.timeout(120000);
    let wv, lib, win, saved, unroom = null;
    const launched = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", COLS = "weavero.people.grantColumns", PREFS = [COLS, "weavero.people.psplit.state", "weavero.people.psplit", "weavero.people.cards.folded"];
    const FEW = "p-gt-1", MANY = "p-gt-2", NONE = "p-gt-3";
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const tabOf = (t) => q(".wv-pp-bpane .wv-pp-ptab[data-wv-pp-ptabof='" + t + "']");
    const pane = () => q(".wv-pp-bpane > .wv-pp-grantpane");
    const table = () => q(".wv-pp-grantpane .virtualized-table");
    const tools = () => q(".wv-pp-bpane .wv-pp-ptool[data-wv-pp-toolsof='grants']");
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const lines = () => { const p = wv._wvPpGtProbe(win); return p ? p.lines : []; };
    const rows = (g) => qa(".wv-pp-gtable .row[data-wv-pp-grant" + (g ? "='" + g + "'" : "") + "]");
    const head = (g) => q(".wv-pp-gtable .windowed-list .row[data-wv-pp-gtgroup='" + g + "']");
    // A row by its title, or by its number when it has none.
    const row = (name) => rows().find((e) => { const c = cells(e); return (c.title === "No title" ? c.no : c.title) === name; });
    const cells = (e) => Object.fromEntries(Array.from(e.querySelectorAll("[data-wv-pp-col]")).map((c) => [c.getAttribute("data-wv-pp-col"), plain(c.textContent)]));
    const cols = () => qa(".wv-pp-gtable .virtualized-table-header .cell .label").map((e) => plain(e.textContent)).filter(Boolean);
    const count = () => { const e = tabOf("grants").querySelector(".wv-pp-ptabn"); return e ? plain(e.textContent) : ""; };
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, typeof what === "function" ? what() : what));
    const same = (f, want, what) => wvT.waitFor(() => (JSON.stringify(f()) === JSON.stringify(want) ? true : null), 8000, 40).then(() => assert.deepEqual(f(), want, what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const mouse = (el, type, o) => el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win, detail: 1, ...o }));
    const press = (el) => { for (const t of ["mousedown", "mouseup", "click"]) mouse(el, t); };
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const tipOf = (name) => { const c = row(name).querySelector(".cell.title"); mouse(c, "mouseover"); return plain(c.getAttribute("title")); };
    const search = (words) => { const s = q("[data-wv-pp-gsearch]"); s.value = words; s.dispatchEvent(new win.Event("command", { bubbles: true })); };
    const menu = (id) => win.document.getElementById(id);

    const line = (value, grant, more) => ({ fact: "grant", value, source: "openalex", status: "suggested", date: "2026-12-20", grant: { by: "Wold Research Council", ...grant }, ...more });
    const paper = (id, name, no, n, more) => ({ id: "G" + id, name, no, by: "Foundation for Gravel", n, ...more });
    const FEW_LINES = [
        line("Drops that never land", { no: "WRC-2021-0417", lead: true }, { years: "2021–2025" }),
        line("Thin films of nothing at all", { no: "19-CE99-0001", by: "Agence Nationale de la Recherche" }, { source: "orcid", years: "2020–2024" }),
        line("Rain on imaginary roofs", { no: "WRC-2015-0088" }, { source: "me", status: "chosen", years: "2015–2018" }),
        line("A network for the study of splashes on quite unlikely surfaces", { no: "COST-CA0000", by: "European Cooperation in Imaginary Science" }, { years: "2018–2022" }),
        line("Bulles de thé", { no: "ANR-07-JCJC-0046", by: "Agence Nationale de la Recherche", sign: "place", org: "Université de Wold - UMR 0" }, { source: "anr", years: "2007–2010" }),
    ];
    // A past post on ORCID: only the history read from the cache has that place, no line of the record.
    const PAST = { "activities-summary": { employments: { "affiliation-group": [{ summaries: [{ "employment-summary": { organization: { name: "Université de Wold" }, "role-title": "Lecturer",
        "start-date": { year: { value: "2006" } }, "end-date": { year: { value: "2011" } } } }] }] } } };
    const FEW_PAPERS = [
        paper(1, "", "SILT-7", 6, { theirs: "signs", hold: { n: 6, of: 6, next: 1, lead: 0 }, years: "2016–2019" }),
        paper(2, "Dunes on small moons", "GRAVEL-88", 4), paper(3, "", "GRAVEL-1204", 2), paper(4, "National laboratory of invented liquids", "NLIL-1", 1),
    ];
    const FEW_SHOWN = ["[sure 3]", "Drops that never land", "Thin films of nothing at all", "Rain on imaginary roofs",
        "[probable 3]", "A network for the study of splashes on quite unlikely surfaces", "SILT-7", "Bulles de thé", "[papers 3 closed]"];
    const FUNDERS = ["Foundation for Gravel", "Wold Research Council", "Ministry of Weather", ""];
    const MANY_PAPERS = Array.from({ length: 400 }, (_x, i) => ({ id: "G9" + i, name: i % 3 ? "Invented grant on drops number " + (i + 1) : "", no: "N-" + String(1000 + i), by: FUNDERS[i % 4], n: 1 + ((400 - i) >> 5) }));

    // Set again when a redraw put a new page in its place meanwhile, as wide as before.
    const widthTo = async (w) => {
        const px = w ? w + "px" : "";
        for (let i = 0; i < 6; i++) {
            const m = q(".wv-pp-main");
            m.style.flex = w ? "0 0 " + px : ""; m.style.minWidth = px; m.style.maxWidth = px;
            await wvT.sleep(300);   // fixed-wait: the container queries' relayout, then the table's own.
            if (q(".wv-pp-main") === m) return;
        }
        assert.fail("the page never held " + (px || "its own width"));
    };
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "gtable");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const r = q(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1300), Math.min(r.height, 1000)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };
    const fill = () => {
        const rec = (id) => wv._wvPeopleGetRec(id);
        rec(FEW).lines = JSON.parse(JSON.stringify(FEW_LINES));
        rec(MANY).lines = [line("Drops that never land", { no: "WRC-2021-0417", lead: true }, { years: "2021–2025" })];
        rec(NONE).lines = [];
    };
    /** The page of `id` on its Grants tab. */
    const open = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + id + "']") && seen(tabOf("grants")), "the page of " + id);
        wv._wvPeoplePtabSet(win, "grants");
        await until(() => seen(pane()), "its Grants tab");
    };
    const fresh = async (id) => {
        for (const p of PREFS) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        launched.length = 0;
        fill();
        const v = wv._wvPeopleViewOf(win);
        if (v) { v.grants = null; v.ptab = null; }
        wv._wvPeopleTabRender(win);
        await open(id);
        if (id !== NONE) await until(() => rows("sure").length, "the table's rows");
    };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPpGtDraw", "_wvPpGtProbe", "_wvPeoplePtabSet", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleCacheWrite", "_wvPeopleViewOf", "_wvPeopleFactAct", "_wvPeopleGrantSay", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000));
        stub("_launchURL", (url) => { launched.push(url); });
        stub("_wvPeopleGet", async () => ({}));
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        const rec = (id, last, first) => { const r = lib.wvPpNewRecord(id, last, first); r.followed = true; r.check = false; return r; };
        db.people.push(rec(FEW, "Thoranel", "Mette-Jane"), rec(MANY, "Ostrander", "Wilhelmina"), rec(NONE, "Nobodyknown", "Zed"));
        fill();
        for (const [id, grants] of [[FEW, FEW_PAPERS], [MANY, MANY_PAPERS], [NONE, []]]) {
            await wv._wvPeopleCacheWrite(id, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: id === FEW ? { orcid: PAST } : {}, worksCount: 6, grants,
                works: Array.from({ length: 6 }, (_x, i) => ({ id: "W99150" + id.slice(-1) + i, doi: "10.5555/wv-gt-" + id.slice(-1) + "-" + i, title: "WV-TEST gt paper " + (i + 1), year: 2024 - i, venue: "Journal of Imaginary Flows",
                    authors: ["Mette-Jane Thoranel", "Ze Bee"], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: 3 * i })) });
        }
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const p of PREFS) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { await widthTo(0); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    // First in the file: the page opens before its history is read.
    it("a grant at a past institution that the page's history shows: an institution of theirs, once the history is read", async function () {
        await open(FEW);
        await until(() => row("Bulles de thé"), "the ANR's grant");
        await same(() => cells(row("Bulles de thé")).conn, "at an institution of theirs");
        assert.include(plain(q(".wv-pp-main [data-wv-pp-fact='place']").textContent), "Université de Wold");
        assert.include(tipOf("Bulles de thé"), "at an institution of theirs");
    });

    it("the line's three buttons name the tab they give the room to", async function () {
        await open(FEW);
        const tips = () => ["max", "both", "fold"].map((k) => plain(q(".wv-pp-pctl [data-wv-pp-pview='" + k + "']").getAttribute("aria-label")));
        assert.deepEqual(tips(), ["Grants only", "Details and Grants", "Details only"]);
        try {
            q(".wv-pp-pctl [data-wv-pp-pview='max']").click();
            await until(() => q(".wv-pp-main").getAttribute("data-wv-pp-pstate") === "max" && seen(table()), "the Grants alone");
            q(".wv-pp-pctl [data-wv-pp-pview='fold']").click();
            await until(() => q(".wv-pp-main").getAttribute("data-wv-pp-pstate") === "fold" && !seen(table()), "the details alone");
            assert.deepEqual(tips(), ["Grants only", "Details and Grants", "Details only"], "folded: the same names");
        }
        finally { wv._wvPeoplePsplitSet(win, ""); }
        await until(() => seen(table()), "both again");
        wv._wvPeoplePtabSet(win, "works");
        assert.strictEqual(tips()[0], "Publications only");
    });

    it("a third tab with its number, the ones that are theirs alone; the groups, the surest first, the papers' closed; nothing of it in the top part", async function () {
        await fresh(FEW);
        assert.deepEqual(qa(".wv-pp-bpane [role='tab']").map((b) => b.getAttribute("data-wv-pp-ptabof")), ["works", "tree", "map", "grants"]);
        assert.strictEqual(tabOf("grants").getAttribute("aria-selected"), "true");
        assert.isOk(tabOf("grants").querySelector(".wv-pp-ptabicon"), "its icon");
        await same(count, "3", "theirs only");
        assert.include(plain(tabOf("grants").getAttribute("title")), "3 more to check");
        await same(lines, FEW_SHOWN);
        assert.isNull(qa("[data-wv-pp-sec='grants'], [data-wv-pp-sec='papergrants'], [data-wv-pp-grant]").find((e) => !e.closest(".wv-pp-bpane")) || null, "nothing left in the top part");
        assert.deepEqual(["sure", "probable", "papers"].map((g) => plain(head(g).querySelector(".cell-text").textContent)), ["Theirs", "To Check", "In Their Papers"]);
        const p = pane().getBoundingClientRect(), b = q(".wv-pp-bpane").getBoundingClientRect();
        assert.isAtLeast(p.width, b.width - 40, "the pane's whole width");
        assert.isTrue(tools().hidden, "a short list: no search");
        await shot("few");
    });

    it("the columns; a row says how they stand to it; where it comes from is in the tooltip alone", async function () {
        await fresh(FEW);
        assert.deepEqual(cols(), ["Title", "Funder", "Number", "Years", "Connection"]);
        assert.deepEqual(cells(row("Drops that never land")), { title: "Drops that never land", by: "Wold Research Council", no: "WRC-2021-0417", years: "2021–2025", conn: "leads it" });
        assert.deepEqual(rows().map((e) => cells(e).conn).slice(1, 3), ["listed by them", "kept by you"]);
        assert.deepEqual(cells(row("SILT-7")), { title: "No title", by: "Foundation for Gravel", no: "SILT-7", years: "2016–2019", conn: "signs 6 of its 6 papers" }, "without a title: its number in its own column");
        assert.notStrictEqual(win.getComputedStyle(row("SILT-7").querySelector(".cell.title .cell-text")).color, win.getComputedStyle(row("SILT-7")).color, "muted");
        for (const e of rows()) assert.notMatch(plain(e.textContent), /OpenAlex|Suggested/, "no source in the row");
        assert.include(tipOf("Drops that never land"), "OpenAlex", "the source");
    });

    it("a title is no link, as in the Publications: a click selects, a double-click and Enter open the grant's page; without a page nothing offers it", async function () {
        await fresh(FEW);
        const of = (name) => row(name).querySelector(".cell.title .cell-text");
        assert.isNull(q(".wv-pp-gtable [role='link']"));
        const ink = (e) => win.getComputedStyle(e).color;
        assert.deepEqual([ink(of("Drops that never land")), ink(row("Drops that never land").querySelector(".cell.years .cell-text"))], [ink(row("Drops that never land")), ink(row("Drops that never land"))], "the row's own ink");
        press(of("Drops that never land"));
        mouse(of("Drops that never land"), "dblclick", { detail: 2 });
        assert.deepEqual(launched, [], "this one has no page");
        assert.notInclude(tipOf("Drops that never land"), "Double-click");
        head("papers").querySelector(".wv-sechead-tw").click();
        await until(() => row("GRAVEL-1204"), "the papers' ones");
        assert.include(tipOf("GRAVEL-1204"), "Double-click to open on OpenAlex");
        press(of("GRAVEL-1204"));
        await until(() => row("GRAVEL-1204").classList.contains("selected"), "selected");
        assert.deepEqual(launched, [], "a click opens nothing");
        mouse(of("GRAVEL-1204"), "dblclick", { detail: 2 });
        await same(() => launched, ["https://openalex.org/G3"]);
        key(table(), "Enter");
        await until(() => launched.length === 2, () => "Enter: " + JSON.stringify([launched, wv._wvPpGtProbe(win).sel]));
    });

    it("a group's twisty, and the keys Right and Left on it, open and close it; the state stays when the page is drawn again and on another tab", async function () {
        await fresh(FEW);
        head("papers").querySelector(".wv-sechead-tw").click();
        await same(() => lines().slice(8), ["[papers 3]", "Dunes on small moons", "GRAVEL-1204", "National laboratory of invented liquids"], "the most named first");
        await shot("few-open");
        wv._wvPeoplePtabSet(win, "works");
        wv._wvPeopleTabRender(win);
        await until(() => seen(tabOf("works")), "drawn again");
        wv._wvPeoplePtabSet(win, "grants");
        await until(() => lines().length === 12 && head("papers"), () => "still open: " + lines().join(" / "));
        press(head("papers").querySelector(".cell-text"));
        await until(() => lines().length === 9, () => "a click anywhere on it closes: " + lines().join(" / "));
        key(table(), "ArrowRight");
        await until(() => lines().length === 12, () => "open: " + lines().join(" / "));
        key(table(), "ArrowLeft");
        await until(() => lines().length === 9, () => "closed: " + lines().join(" / "));
    });

    it("a click on a column's title sorts inside each group, again the other way; kept for the next page", async function () {
        await fresh(FEW);
        const title = () => qa(".wv-pp-gtable .virtualized-table-header .cell").find((c) => c.classList.contains("title"));
        press(title());
        await same(() => lines().slice(1, 4), ["Drops that never land", "Rain on imaginary roofs", "Thin films of nothing at all"]);
        press(title());
        await same(() => lines().slice(1, 4), ["Thin films of nothing at all", "Rain on imaginary roofs", "Drops that never land"]);
        assert.strictEqual(lines()[4], "[probable 3]", "the groups never mix");
        wv._wvPeopleTabRender(win);
        await open(FEW);
        await same(() => lines()[1], "Thin films of nothing at all", "kept");
    });

    it("Space takes the selected grant out, the list is sorted another way: Space puts the same grant back (pubfocus145)", async function () {
        await fresh(FEW);
        wv._wvPpGtSortSet(win, "title", 1);
        await same(() => lines().slice(1, 4), ["Drops that never land", "Rain on imaginary roofs", "Thin films of nothing at all"]);
        const sel = () => { const p = wv._wvPpGtProbe(win); return p.sel < 0 ? "" : p.lines[p.sel]; };
        press(row("Drops that never land").querySelector(".cell.title .cell-text"));
        await same(sel, "Drops that never land");
        key(table(), " ");
        await same(sel, "", "taken out");
        wv._wvPpGtSortSet(win, "title", -1);
        await same(() => lines().slice(1, 4), ["Thin films of nothing at all", "Rain on imaginary roofs", "Drops that never land"]);
        key(table(), " ");
        await until(() => sel(), "one selected");
        assert.strictEqual(sel(), "Drops that never land");
    });

    it("Keep and Reject: a click on Keep makes it theirs, Reject takes it to none of the two; the number follows; the row's page is not opened", async function () {
        await fresh(FEW);
        const act = (title, a) => row(title).querySelector("[data-wv-pp-do='" + a + "']");
        assert.strictEqual(win.getComputedStyle(act("SILT-7", "keep")).visibility, "visible", "asked: always there");
        press(act("SILT-7", "keep"));
        await until(() => lines().slice(0, 5).includes("SILT-7"), () => lines().join(" / "));
        await same(count, "4");
        press(act("A network for the study of splashes on quite unlikely surfaces", "reject"));
        await until(() => !lines().includes("A network for the study of splashes on quite unlikely surfaces"), () => lines().join(" / "));
        assert.deepEqual(launched, []);
        const kept = wv._wvPeopleGetRec(FEW).lines.filter((l) => l.fact === "grant");
        assert.deepEqual([kept.find((l) => l.value === "SILT-7").status, kept.find((l) => /splashes/.test(l.value)).status], ["chosen", "rejected"]);
    });

    // facts141 (the review of 2026-12-24): the page of some sources only had not the user's "no".
    it("a grant rejected stays out while a source of data is chosen or hidden", async function () {
        await fresh(FEW);
        press(row("SILT-7").querySelector("[data-wv-pp-do='reject']"));
        await until(() => !lines().includes("SILT-7"), () => lines().join(" / "));
        const by = async (inc, exc) => { const was = q(".wv-pp-main"); wv._wvPeopleSrcfSet(win, FEW, { inc, exc }); await until(() => q(".wv-pp-main") && q(".wv-pp-main") !== was && lines().includes("Drops that never land"), "drawn again"); };
        try {
            for (const [inc, exc] of [[["openalex"], []], [[], ["wikidata"]]]) {
                await by(inc, exc);
                assert.notInclude(lines(), "SILT-7", inc + " / " + exc);
            }
        }
        finally { await by([], []); }
        assert.notInclude(lines(), "SILT-7");
    });

    it("the row's menu has its page, Keep and Reject; the column's has the columns", async function () {
        await fresh(FEW);
        const has = async (name) => {
            press(row(name).querySelector(".cell.by"));
            await until(() => row(name).classList.contains("selected"), "selected: " + name);
            const pop = wv._wvPpGtMenu(win, 200, 200), out = pop ? Array.from(pop.querySelectorAll("menuitem")).map((m) => m.getAttribute("data-wv-pp-gmenu")) : null;
            try { if (pop) pop.hidePopup(); } catch (e) {}
            return out;
        };
        assert.deepEqual(await has("SILT-7"), ["open", "keep", "reject"]);
        assert.deepEqual(await has("Bulles de thé"), ["keep", "reject"], "no page: no Open in Browser");
        assert.isNull(await has("Rain on imaginary roofs"), "nothing to offer: no menu");
        wv._wvPpGtColToggle(win, "no");
        await same(cols, ["Title", "Funder", "Years", "Connection"]);
        wv._wvPpGtColToggle(win, null);
        await same(cols, ["Title", "Funder", "Number", "Years", "Connection"]);
        for (const id of ["wv-pp-gmenu", "wv-pp-gcolmenu"]) if (menu(id)) menu(id).remove();
    });

    it("Reject from a row's menu, another grant rejected while it is open: the grant of the menu", async function () {
        await fresh(FEW);
        const OTHER = "A network for the study of splashes on quite unlikely surfaces";
        press(row("SILT-7").querySelector(".cell.by"));
        await until(() => row("SILT-7").classList.contains("selected"), "selected");
        const pop = wv._wvPpGtMenu(win, 200, 200), at = lines().indexOf("SILT-7");
        try {
            press(row(OTHER).querySelector("[data-wv-pp-do='reject']"));
            await until(() => lines().indexOf("SILT-7") === at - 1, () => "fixture: its row moved: " + lines().join(" / "));
            pop.querySelector("[data-wv-pp-gmenu='reject']").doCommand();
            await until(() => !lines().includes("SILT-7"), () => "SILT-7 out: " + lines().join(" / "));
            assert.include(lines(), "Bulles de thé", "the one in its place now stays");
        }
        finally { try { pop.hidePopup(); pop.remove(); } catch (e) {} }
    });

    it("400 grants: few rows drawn, quick; the search and the funnel find in every group; none found is said", async function () {
        await fresh(MANY);
        await until(() => head("papers") && lines()[2] === "[papers 400 closed]", () => lines().slice(0, 4).join(" / "));
        await same(count, "1", "the papers' ones are counted nowhere else");
        assert.isFalse(tools().hidden, "a long list: the search");
        await shot("many-closed");
        const t0 = win.performance.now();
        wv._wvPpGtToggle(win, 2);
        const ms = win.performance.now() - t0;
        assert.lengthOf(lines(), 403);
        await until(() => rows("papers").length > 5, "drawn");
        assert.isBelow(rows().length, 120, "only what is in view");
        assert.isBelow(ms, 400, "opened in " + ms + " ms");
        await shot("many-open");
        search("drops n-1047");
        await same(lines, ["[papers 1]", "Invented grant on drops number 48"], "by its number, in the closed group");
        await shot("many-search");
        search("nothing has this");
        await until(() => seen(q(".wv-pp-gtnone")), "said");
        assert.strictEqual(plain(q(".wv-pp-gtnone").textContent), "No grant matches.");
        search("");
        await until(() => lines().length === 403, "all again");
        q("[data-wv-pp-gfunnel]").click();
        const pop = await wvT.waitFor(() => menu("wv-pp-gfilter-popup"), 4000, 40);
        assert.deepEqual(Array.from(pop.querySelectorAll("[data-wv-pp-gfby]")).map((b) => b.getAttribute("data-wv-pp-gfby")).sort(), FUNDERS.slice().sort());
        pop.querySelector("[data-wv-pp-gfby='Ministry of Weather']").click();
        await same(() => lines()[0], "[papers 100]");
        assert.isOk(q("[data-wv-pp-gfchip='in']"), "its chip");
        await shot("many-funnel");
        wv._wvPpGtFunnelClose(win);
        q("[data-wv-pp-gfbar] .wv-filter-clear").click();
        await until(() => lines().length === 403, "cleared");
    });

    it("the scroll stays on another tab and back", async function () {
        await fresh(MANY);
        wv._wvPpGtToggle(win, 2);
        await until(() => rows("papers").length > 5, "open");
        const body = () => q(".wv-pp-gtable .virtualized-table-body");
        body().scrollTop = 1500;
        await until(() => rows("papers").some((e) => Number(e.id.split("-row-").pop()) > 60), "scrolled");
        wv._wvPeoplePtabSet(win, "works");
        wv._wvPeoplePtabSet(win, "grants");
        await until(() => Math.abs(body().scrollTop - 1500) < 40 && rows("papers").some((e) => Number(e.id.split("-row-").pop()) > 60), () => "at " + body().scrollTop);
    });

    // Zotero's list hears of a scroll at the next frame (people-works-scroll.spec.js).
    it("a scroll and a redraw in the same frame: the list stays where it was scrolled", async function () {
        await fresh(MANY);
        wv._wvPpGtToggle(win, 2);
        await until(() => rows("papers").length > 5, "open");
        const body = () => q(".wv-pp-gtable .virtualized-table-body");
        for (const [why, act] of /** @type {[string, () => void][]} */ ([["the list drawn again", () => wv._wvPpGtAgain(win)], ["the page drawn again", () => wv._wvPeopleTabRender(win)]])) {
            body().scrollTop = 0;
            await wvT.sleep(100);   // fixed-wait: the list hears of it.
            body().scrollTop = 1500;
            assert.closeTo(body().scrollTop, 1500, 1, "fixture: it scrolls");
            act();
            await wvT.sleep(100);   // fixed-wait: the next frames.
            await until(() => seen(body()) && rows("papers").length > 5, "fixture: the list, " + why);
            await wvT.sleep(300);   // fixed-wait: whatever the page still draws.
            assert.closeTo(body().scrollTop, 1500, 1, why);
            assert.isTrue(rows("papers").some((e) => Number(e.id.split("-row-").pop()) > 60), why + ": its rows drawn there");
        }
    });

    it("a narrow page: the number, then the funder, give their room; nothing is cut", async function () {
        await fresh(FEW);
        try {
            await widthTo(640);
            await same(cols, ["Title", "Funder", "Years", "Connection"]);
            await shot("narrow-640");
            await widthTo(440);
            await same(cols, ["Title", "Connection"]);
            const box = q(".wv-pp-gtable").getBoundingClientRect();
            for (const b of qa(".wv-pp-gtable .wv-pp-vbtn")) assert.isAtMost(b.getBoundingClientRect().right, box.right + 0.5);
            await shot("narrow-440");
        }
        finally { await widthTo(0); }
        await same(cols, ["Title", "Funder", "Number", "Years", "Connection"], "back");
    });

    it("each column's title starts where its cells' words start, as the page is resized", async function () {
        await fresh(FEW);
        const left = (el) => { const g = win.document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect().left; };
        const told = [];
        try {
            for (const w of [0, 1000, 760, 640]) {
                await widthTo(w);
                await until(() => rows("sure").length === 3, "drawn");
                const heads = qa(".wv-pp-gtable .virtualized-table-header .cell"), first = row("Drops that never land");
                for (const c of first.querySelectorAll("[data-wv-pp-col]")) {
                    const k = c.getAttribute("data-wv-pp-col"), h = heads.find((e) => e.classList.contains(k));
                    const d = left(h.querySelector(".label")) - left(c.querySelector(".cell-text"));
                    told.push(w + " " + k + " " + d.toFixed(2));
                    assert.closeTo(d, 0, 0.6, (w || "full") + " px, " + k + " -- " + told.join(", "));
                }
            }
        }
        finally { Zotero.debug("[wv-test] grants header offsets: " + told.join(", ")); await widthTo(0); }
    });

    it("nothing known: the tab is there, without a number, and says so", async function () {
        await fresh(NONE);
        assert.strictEqual(count(), "");
        assert.isTrue(seen(q(".wv-pp-gtnone")));
        assert.include(plain(q(".wv-pp-gtnone").textContent), "No grant known yet");
        assert.isFalse(seen(q(".wv-pp-gtable")));
        await shot("none");
    });

    it("the lower part folded: its head alone; no window of its own", async function () {
        await fresh(FEW);
        for (const b of root().querySelectorAll(".wv-pp-bpane .wv-pp-popbtn")) assert.strictEqual(win.getComputedStyle(b).visibility, "hidden", "no Move to New Window");
        assert.isNull(q(".wv-pp-bpane .wv-pp-popbtn[data-wv-pp-popof='grants']"));
        q(".wv-pp-pctl [data-wv-pp-pview='fold']").click();
        await until(() => seen(tabOf("grants")) && !seen(table()), "the head alone");
        tabOf("grants").click();
        await until(() => seen(table()) && rows("sure").length === 3, "a press on the tab: unfolded, the table drawn");
    });
});
