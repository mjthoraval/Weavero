/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The item types beside the choice of papers of a researcher's page (typescope141; MJT 2026-12-23 11:43, on "All 783 · In
// Your Libraries 281 · Only on OpenAlex 502": "I want to be able to filter only the journal articles"): the Type criterion of
// the Publications funnel, one state with the list, its chips, the funnel and the overview. The row every page has for them
// (src/modules/type-row.ts; MJT 2026-12-31): the three most frequent with their names, those chosen further down, More. The
// Library Overview's: type-row.spec.js. An invented researcher, invented works.

describe("Weavero — Researchers: the item types beside the choice of papers", function () {
    this.timeout(180000);
    let wv, win, doc, rec, plainRec, manyRec, unroom;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/ /g, " ");
    const txt = (el) => plain(el && el.textContent);
    const main = () => q(".wv-pp-main[data-wv-pp-record]");
    const LIB = ".wv-pp-upane [data-wv-pp-libitems]";
    const head = () => q(".wv-pp-upane > .wv-pp-uhead");
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const part = (p) => q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-part='" + p + "']");
    const type = (t) => q(".wv-pp-uhead .wv-pp-scope > .wv-ty > [data-wv-ty='" + t + "']");
    const buttons = () => qa(".wv-pp-uhead .wv-pp-scope > .wv-ty > .wv-scope-count").filter(seen);
    const num = (el) => txt(el && el.querySelector(".wv-scope-count-n"));
    const view = () => wv._wvPeopleViewOf(win);
    const chosen = (key) => { const k = view().wk || {}; return [((k.inc || {})[key] || []).slice().sort(), ((k.exc || {})[key] || []).slice().sort()]; };
    const says = (key) => { const c = q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='" + key + "']"); return c ? plain(Array.from(c.children).filter((e) => !e.matches("button, .wv-chip-remove")).map(txt).join(" ")).replace(/\s+/g, " ").trim() : null; };
    const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.slice() : null; };
    const total = () => { const e = q(LIB + " [data-wv-pp-scn]"); return e ? Number(e.getAttribute("data-wv-pp-scn")) : null; };
    const mouse = async (el, o) => { el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {}))); await wvT.sleep(60); };   // fixed-wait: React draws the table's rows.
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const until = async (f, what, ms = 8000) => { let v; const ok = await wvT.waitFor(() => { v = f(); return v ? true : null; }, ms, 30); assert.isOk(ok, what); return v; };
    const drawnFor = async (n, what) => { const ok = await wvT.waitFor(() => (total() === n && listed() && listed().length === n ? true : null), 8000, 30); assert.isOk(ok, what + ": the overview and the list on " + n + "; seen " + total() + " and " + (listed() || []).length + ", chosen " + JSON.stringify(chosen("type"))); };
    // The chip may be drawn after the list and the overview (GitHub's Windows, Zotero 10, 2026-12-24).
    const chip = async (what) => { await wvT.waitFor(() => (says("type") === what ? true : null), 8000, 30); assert.strictEqual(says("type"), what, "the list's chip"); };
    const funnel = (d) => (d || doc).getElementById("wv-pp-wfilter-popup");
    const tile = (k, v) => { const p = funnel(); return p && p.querySelector("[data-wv-pp-wfkey='" + k + "'][data-wv-pp-wfval='" + v + "']"); };
    const closeFunnel = () => { if (funnel()) wv._wvPeopleWorksFunnelClose(win); };
    // The narrowest row of tabs that keeps this many types on buttons.
    const roomFor = async (n) => {
        const h = head();
        let last = 0;
        for (let px = 1500; px >= 300; px -= 6) {
            h.style.width = px + "px";
            wv._wvPeopleScopeFit(win);
            if (buttons().filter((b) => b !== type("+")).length !== n) break;
            last = px;
        }
        assert.isAbove(last, 0, "fixture: a width with " + n + " types");
        h.style.width = last + "px";
        wv._wvPeopleScopeFit(win);
        return last;
    };
    // A row with room for every name beside the tabs, whatever the screen.
    const roomy = () => { head().style.width = "1200px"; wv._wvPeopleScopeFit(win); };
    // The menu under More.
    const menu = () => /** @type {any} */ (doc.getElementById("wv-pp-types-menu"));
    const rows = () => (menu() ? Array.from(menu().querySelectorAll("[data-wv-ty-row]")) : []);
    const row = (t) => rows().find((m) => m.getAttribute("data-wv-ty-row") === t);
    const openMenu = async () => { await mouse(type("+")); await until(() => menu() && menu().state === "open", "the menu open"); };
    const closeMenu = async () => { if (menu()) { menu().hidePopup(); await until(() => !menu(), "the menu gone"); } };
    // A row pressed as Gecko does it: the command event with the keys held.
    const press = (m, o = {}) => { const ev = /** @type {any} */ (doc.createEvent("xulcommandevent")); ev.initCommandEvent("command", true, true, win, 0, !!o.ctrl, !!o.alt, false, !!o.meta, 0, null, 0); m.dispatchEvent(ev); };
    const open = async (r) => {
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => main() && main().getAttribute("data-wv-pp-record") === r.id && q(LIB), "the page");
    };
    const fresh = async () => {
        closeFunnel();
        await closeMenu();
        if (head()) head().style.width = "";
        await open(rec);
        const v = view();
        if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; v.wk.q = ""; }
        wv._wvPeopleTabRender(win);
        await until(() => part("all") && total() === W.length && listed() && listed().length === W.length && qa("[data-wv-pp-sec='works'] .wv-pp-wmark").length, "every paper: " + JSON.stringify([total(), (listed() || []).length]));
    };

    // The works: `t` the type OpenAlex's list was kept with, `as` the type they are listed under, `lib` the item's own type
    // in My Library.
    const W = [];
    const add = (n, w) => { for (let k = 0; k < n; k++) W.push(Object.assign({ i: W.length, year: 2008 + (W.length * 5) % 17, venue: "Journal of Imaginary Flows", as: w.lib || w.t }, w)); };
    add(5, { t: "journalArticle", lib: "journalArticle" });
    add(7, { t: "journalArticle" });
    add(1, { t: "journalArticle", lib: "conferencePaper" });            // yours says a talk: yours
    add(2, { t: "journalArticle", as: "conferencePaper", venue: "Bulletin of the American Physical Society" });
    add(1, { t: "journalArticle", as: "conferencePaper", venue: "XYZ Meeting Abstracts" });
    add(3, { t: "conferencePaper", venue: "Proceedings of the Nowhere Society" });
    add(4, { t: "dataset", venue: "Open Shelf" });
    add(3, { t: "preprint", venue: "Preprint Shelf" });
    add(2, { t: "thesis", venue: "" });
    add(1, { t: "journalArticle", as: "document", venue: "", bare: true }); // neither a journal nor a DOI
    const CO = [["Bellamy", "Iris"], ["Okafor", "Ngozi"], ["Lindqvist", "Tore"]];
    const count = (f) => W.filter(f).length;
    const isLib = (w) => !!w.lib;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe", "_wvPeopleViewOf", "_wvPeopleWorksFunnelClose", "_wvPeoplePtabSet", "_wvPpPopOpen"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1720, 1250);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        for (const w of W) {
            if (!w.lib) continue;
            const it = new Zotero.Item(w.lib);
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", "WV-TEST st work " + w.i);
            it.setField("date", String(w.year));
            it.setField("DOI", "10.5555/wv-st-" + w.i);
            it.setCreators([["Thoranel", "Mette-Jane"], CO[w.i % 3]].map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
            await it.saveTx();
            made.push(it);
        }
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        const person = async (last, first) => { const r = await wv._wvPeopleCreate(last, first); r.check = false; await wv._wvPeopleSave([r]); return r; };
        rec = await person("Thoranel", "Mette-Jane");
        plainRec = await person("Harrowgate", "Lux");
        manyRec = await person("Quillfeather", "Odo");
        const work = (w) => ({ id: "W88190" + (100 + w.i), doi: w.bare ? "" : "10.5555/wv-st-" + w.i, title: "WV-TEST st work " + w.i, year: w.year, venue: w.venue, authors: ["Mette-Jane Thoranel", CO[w.i % 3][1] + " " + CO[w.i % 3][0]], nAuthors: 2, type: w.t, oaType: "article", volume: "", issue: "", pages: "", cited: w.i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: W.length, works: W.map(work).sort((a, b) => b.year - a.year) });
        await wv._wvPeopleCacheWrite(plainRec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: 2, works: [work(W[6]), work(W[7])].map((w) => Object.assign(w, { authors: ["Lux Harrowgate"], nAuthors: 1 })) });
        // Many types: 16, the first with 16 papers, the last with one.
        const MANY = ["journalArticle", "conferencePaper", "preprint", "bookSection", "dataset", "thesis", "report", "book", "patent", "computerProgram", "presentation", "webpage", "blogPost", "encyclopediaArticle", "magazineArticle", "newspaperArticle"];
        const many = MANY.flatMap((t, i) => Array.from({ length: MANY.length - i }, () => t)).map((t, i) => Object.assign(work({ i: 400 + i, t, year: 2001 + i % 20, venue: "" }), { authors: ["Odo Quillfeather"], nAuthors: 1 }));
        await wv._wvPeopleCacheWrite(manyRec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: many.length, works: many });
        await wv._wvPeopleLibIndexBuild();
        await fresh();
    });

    after(async function () {
        try { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); } catch (e) {}
        try { closeFunnel(); const v = view(); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; } wv._wvPeopleTabClose(win); } catch (e) {}
        await closeMenu();
        for (const r of [rec, plainRec, manyRec]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the three most frequent types with their icon and name, no number; the number in the tooltip; the others in More, its arrow a menu's; what is not a journal article is not counted as one", async function () {
        await fresh();
        roomy();
        assert.deepEqual(buttons().map((b) => [b.getAttribute("data-wv-ty"), txt(b)]), [["journalArticle", "Journal Article"], ["conferencePaper", "Conference Paper"], ["dataset", "Dataset"], ["+", "More"]]);
        for (const t of ["journalArticle", "conferencePaper", "dataset"]) assert.strictEqual(type(t).querySelector(".icon-item-type").getAttribute("data-item-type"), t);
        const b = type("journalArticle"), more = type("+");
        assert.deepEqual(plain(b.title).split("\n"), ["Journal Article (12)", "Click: show only these · Alt+click: hide these", (Zotero.isMac ? "⌘-click" : "Ctrl+click") + ": show this one too, or leave it out again"]);
        assert.strictEqual(plain(b.getAttribute("aria-label")), "Journal Article 12");
        assert.deepEqual([b.getAttribute("role"), b.getAttribute("tabindex"), b.getAttribute("aria-pressed")], ["button", "0", "false"]);
        assert.deepEqual([more.title, more.getAttribute("role"), more.getAttribute("tabindex"), more.getAttribute("aria-haspopup"), more.getAttribute("aria-expanded"), more.getAttribute("aria-label")], ["All types, with how many there are", "button", "0", "menu", "false", "More"]);
        const arrow = more.querySelector(".wv-ty-arrow"), ar = arrow.getBoundingClientRect();
        assert.deepEqual([ar.width, ar.height], [8, 8], "the arrow of a menu button");
        assert.include(win.getComputedStyle(arrow).backgroundImage, "chevron-6.svg");
        assert.isAbove(b.getBoundingClientRect().left, part("oa").getBoundingClientRect().right, "after the library's parts");
    });

    it("a type chosen in the menu comes after the three, before More, which stays; let go of, it goes; Clear once two are chosen", async function () {
        await fresh();
        roomy();
        const on = () => buttons().map((b) => b.getAttribute("data-wv-ty")), at = () => ["journalArticle", "conferencePaper", "dataset"].map((t) => Math.round(type(t).getBoundingClientRect().left)), was = at(), clear = () => q(".wv-pp-uhead .wv-ty > .wv-ty-clear"), more = () => Math.round(type("+").getBoundingClientRect().right), end = more();
        await openMenu();
        press(row("thesis"));
        await drawnFor(2, "the theses");
        assert.deepEqual([on(), more()], [["journalArticle", "conferencePaper", "dataset", "thesis", "+"], end]);
        assert.isFalse(seen(clear()), "one: pressed again, it goes");
        press(row("journalArticle"), Zotero.isMac ? { meta: true } : { ctrl: true });
        await drawnFor(14, "the articles too");
        assert.deepEqual([seen(clear()), more()], [true, end], "Clear, at the other end");
        await closeMenu();
        await mouse(clear());
        await drawnFor(W.length, "Clear");
        assert.deepEqual([on(), at(), chosen("type")], [["journalArticle", "conferencePaper", "dataset", "+"], was, [[], []]]);
        await fresh();
    });

    it("many types: still three buttons; the menu holds all sixteen with their numbers, the most frequent first, after All Types", async function () {
        await open(manyRec);
        await until(() => part("all") && num(part("all")) === "136", "its papers");
        roomy();
        assert.deepEqual(buttons().map((b) => b.getAttribute("data-wv-ty")), ["journalArticle", "conferencePaper", "preprint", "+"]);
        await openMenu();
        assert.deepEqual(rows().map((m) => m.getAttribute("acceltext")), ["136", ...Array.from({ length: 16 }, (_x, i) => String(16 - i))]);
        assert.deepEqual([rows()[0].getAttribute("data-wv-ty-row"), rows()[0].getAttribute("label"), rows()[0].hasAttribute("checked")], ["*", "All Types", true]);
        await closeMenu();
        await fresh();
    });

    it("one click, one state: the list, its chip, the funnel, the overview; the same again shows all; Alt+click hides; with a library part; All clears both", async function () {
        await fresh();
        roomy();
        await mouse(type("journalArticle"));
        await drawnFor(12, "journal articles only");
        assert.deepEqual(chosen("type"), [["journalArticle"], []]);
        await chip("Type is Journal Article");
        assert.deepEqual([type("journalArticle").getAttribute("aria-pressed"), type("journalArticle").dataset.selected, part("all").getAttribute("aria-pressed")], ["true", "true", "false"]);
        assert.deepEqual([num(part("all")), num(part("lib")), num(part("oa"))], [String(W.length), "6", String(W.length - 6)], "a part's number stays");
        assert.isTrue(main().hasAttribute("data-wv-pp-scoped"), "the career's figures say so");
        const bars = qa(LIB + " .wv-pp-wbar").reduce((n, b) => n + Number(b.getAttribute("data-wv-pp-n")), 0);
        assert.strictEqual(bars, 12, "the chart");
        const pct = part("lib").querySelector(".wv-pp-wkpct");
        assert.strictEqual(txt(pct), Math.round(100 * 6 / W.length) + "%", "the share of all");
        assert.isFalse(qa(LIB + " [data-wv-pp-wk='venues'] .wv-pp-wkname").some((e) => /Proceedings|Shelf|Bulletin/.test(txt(e))), "Published in");
        // With a library part: both.
        await mouse(part("lib"));
        await drawnFor(5, "yours among them");
        assert.deepEqual([chosen("kind")[0].length > 0, chosen("type")[0]], [true, ["journalArticle"]]);
        assert.isTrue(type("dataset").hasAttribute("data-wv-ty-none"), "you have no dataset");
        await mouse(part("all"));
        await drawnFor(W.length, "All");
        assert.deepEqual([chosen("type"), chosen("kind")], [[[], []], [[], []]], "both cleared");
        assert.strictEqual(part("all").getAttribute("aria-pressed"), "true");
        await mouse(type("dataset"), { altKey: true });
        await drawnFor(W.length - 4, "without the datasets");
        assert.strictEqual(type("dataset").dataset.excluded, "true");
        await chip("Type is not Dataset");
        await mouse(type("dataset"), { altKey: true });
        await drawnFor(W.length, "shown again");
        await mouse(type("journalArticle"));
        await drawnFor(12, "again");
        await mouse(type("journalArticle"));
        await drawnFor(W.length, "the same again");
        type("dataset").focus();
        assert.strictEqual(doc.activeElement, type("dataset"), "fixture: the button is seen and has the keyboard");
        key(type("dataset"), "Enter");
        await drawnFor(4, "Enter");
        assert.strictEqual(doc.activeElement, type("dataset"), "the keyboard on the same button");
        await fresh();
    });

    // MJT 2026-12-27, of the papers' map: "I find it confusing to have a filter with label and size changing after clicking on it".
    // Until that day each number was what a click gives (typescope141, scope140), so that it changed at every press, and the button's
    // width and its neighbors' places with it: that rule ended for this one.
    it("whatever is pressed, every button keeps its word, its number, its width and its place; what is chosen is seen by its look, how many are shown in the overview's head", async function () {
        const all = () => qa(".wv-pp-uhead .wv-pp-scope .wv-scope-count").filter(seen);
        const id = (c) => c.getAttribute("data-wv-pp-part") || c.getAttribute("data-wv-ty");
        const spots = () => Object.fromEntries(all().map((c) => { const b = c.getBoundingClientRect(); return [id(c), [plain(txt(c)), ...[b.left, b.top, b.width, b.height].map((n) => Math.round(n * 10) / 10)].join(" ")]; }));
        const look = (c) => { const st = win.getComputedStyle(c); return [st.backgroundColor, st.backgroundImage, st.borderTopColor].join(" "); };
        const bad = [], out = [];
        for (const wide of [0, 1]) {
            await fresh();
            if (wide) await roomFor(3);
            const was = spots(), same = (what) => { const now = spots(); for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (was[k] !== now[k]) bad.push(what + ": " + k + " was [" + was[k] + "], is [" + now[k] + "]"); };
            const keys = Object.keys(was).filter((k) => k !== "+" && k !== "all"), el = (k) => part(k) || type(k);
            assert.includeMembers(keys, ["lib", "oa", "journalArticle", "conferencePaper"]);
            for (const k of keys) for (const alt of [false, true]) {
                const rest = look(el(k));
                await mouse(el(k), { altKey: alt });
                await until(() => el(k).dataset[alt ? "excluded" : "selected"] === "true", k);
                await wvT.sleep(60);   // fixed-wait: the list and the overview drawn after the press.
                same(k + (alt ? " hidden" : " alone"));
                // None of yours is a dataset: its button says before the click that it gives nothing.
                if (!alt && k === "lib") for (const say of [type("dataset").title, type("dataset").getAttribute("aria-label")]) assert.match(plain(say), /Shown now: 0 of \d+(\n|, )No publications with the filters now on/);
                assert.notStrictEqual(look(el(k)), rest, k + ": its look says it");
                // With another one of the other row.
                const o = part(k) ? "conferencePaper" : "oa";
                await mouse(el(o), { altKey: alt });
                await until(() => el(o).dataset[alt ? "excluded" : "selected"] === "true", k + " and " + o);
                await wvT.sleep(60);   // fixed-wait: as above.
                same(k + " and " + o + (alt ? " hidden" : " alone"));
                if (!alt && !wide && k === "journalArticle") {
                    await drawnFor(7, "the articles only online");
                    assert.include(plain(part("oa").title), "Shown now: 7 of " + W.filter((w) => !isLib(w)).length, "in its tooltip");
                    assert.include(plain(part("oa").getAttribute("aria-label")), "Shown now: 7 of ", "for the keyboard and a screen reader too");
                    assert.notInclude(plain(part("oa").title), "No publications", "a click there gives some");
                    out.push("said");
                }
                await mouse(part("all"));
                await drawnFor(W.length, "all again");
                same("all again after " + k);
            }
            // One mark of a part alone, as the funnel chooses it.
            wv._wvPeopleWfPick(win, "kind", ["nopdf"], null);
            await drawnFor(6, "yours without a PDF");
            same("a mark alone");
        }
        assert.deepEqual(out, ["said"]);
        assert.deepEqual(bad, []);
        await fresh();
    });

    it("the funnel's tiles say what their click gives; the buttons follow it", async function () {
        await fresh();
        await mouse(part("lib"));
        await drawnFor(6, "yours");
        await mouse(q("[data-wv-pp-wfunnel]"));
        await until(() => tile("type", "journalArticle"), "the funnel");
        assert.deepEqual([plain(tile("type", "journalArticle").title), plain(tile("type", "dataset").title)], ["Journal Article (5)", "Dataset (0)"]);
        await mouse(tile("type", "conferencePaper"));
        await drawnFor(1, "from the funnel");
        assert.strictEqual(type("conferencePaper").dataset.selected, "true", "the button follows the funnel");
        assert.include(plain(tile("kind", "web").title), "(3)".replace("3", String(count((w) => w.as === "conferencePaper" && !w.lib))));
        await fresh();
    });

    it("More opens a menu right under itself: every type with its icon, name and number; not the funnel; Escape and a second click close it", async function () {
        await fresh();
        const b = type("+");
        await openMenu();
        const br = b.getBoundingClientRect(), mr = menu().getBoundingClientRect();
        assert.isTrue(mr.top >= br.bottom - 1 && mr.top <= br.bottom + 12, "under it: " + JSON.stringify([br.bottom, mr.top]));
        // The runner's window may be wider than its screen (1720 px on a screen of 1366, headless): Zotero then keeps the menu
        // inside the screen, at the edge nearest to its button.
        const edge = win.screen.availLeft + win.screen.availWidth - win.mozInnerScreenX;
        assert.isTrue(mr.left < br.right && (mr.right > br.left || (br.left >= edge && Math.abs(mr.right - edge) <= 2)), "at its place: " + JSON.stringify([br.left, br.right, mr.left, mr.right, edge]));
        assert.deepEqual(rows().map((m) => [m.getAttribute("data-wv-ty-row"), m.getAttribute("label"), m.getAttribute("acceltext"), m.hasAttribute("checked")]), [["*", "All Types", String(W.length), true], ["journalArticle", "Journal Article", "12", false],
            ["conferencePaper", "Conference Paper", String(count((w) => w.as === "conferencePaper")), false], ["dataset", "Dataset", "4", false], ["preprint", "Preprint", "3", false], ["thesis", "Thesis", "2", false], ["document", "Document", "1", false]]);
        for (const m of rows().slice(1)) {
            assert.strictEqual(m.getAttribute("type"), "checkbox");
            assert.match(m.getAttribute("image") || "", /item-type.*\.svg/, "its icon");
            assert.match(plain(m.getAttribute("tooltiptext")), /^\S.* \(\d+\)\nClick: [^\n]*\n[^\n]*\nA click on its box/, "its tooltip, the buttons' own, and the box");
        }
        assert.deepEqual([b.getAttribute("aria-expanded"), b.hasAttribute("title")], ["true", false], "its button open, its tooltip not over it");
        assert.isNull(funnel(), "not the funnel");
        wvT.realKey(win, "Escape");
        await until(() => !menu(), "Escape closes it");
        assert.deepEqual([type("+").getAttribute("aria-expanded"), type("+").hasAttribute("title")], ["false", true]);
        // A second click: its press first.
        await openMenu();
        b.dispatchEvent(new win.PointerEvent("pointerdown", { bubbles: true, cancelable: true, button: 0 }));
        await mouse(b);
        await until(() => !menu(), "a second click closes it");
        await wvT.sleep(200);   // fixed-wait: nothing opens again.
        assert.isNull(menu());
        await fresh();
    });

    // On a Mac with Zotero 11 a menu opened from a button is the system's, which draws no tick of ours and closes at a choice, unless
    // it is marked (lib/menu.ts wvMenuNonNative; the reds of GitHub's Mac, 2026-12-30). The mark is there on every system.
    it("Gecko draws the menu of More, never macOS", async function () {
        await fresh();
        // As it is opened: Firefox decides there, before popupshowing, and a mark that came later would change nothing.
        const P = /** @type {any} */ (win).XULPopupElement.prototype, open = P.openPopup, seen = [];
        P.openPopup = function (...a) { if (this.id === "wv-pp-types-menu") seen.push([this.getAttribute("nonnative"), this.querySelectorAll("[data-wv-ty-row]").length]); return open.apply(this, a); };
        try { await openMenu(); } finally { P.openPopup = open; }
        assert.deepEqual(seen, [["true", rows().length]], "[the mark, the entries] when it is opened");
        await closeMenu();
        await fresh();
    });

    it("several types chosen in the menu, which stays open: a press shows only that one, its box or Ctrl adds, Alt hides, All Types lets go; the boxes, the list, its chip and the buttons follow", async function () {
        await fresh();
        await openMenu();
        const m = menu(), b = type("+"), ACC = Zotero.isMac ? { meta: true } : { ctrl: true };
        // The box as it is painted, before the icon: the attribute alone draws none on an entry with an icon.
        const ticked = (x) => { const c = win.getComputedStyle(x, "::after"); return c.backgroundImage.includes("checkmark.svg") && c.order === "-1" && parseFloat(c.width) === 14; };
        const state = () => Object.fromEntries(rows().filter((x) => ticked(x) || x.getAttribute("data-wv-ty-state")).map((x) => {
            assert.strictEqual(ticked(x), x.getAttribute("checked") === "true", "its box says it: " + x.getAttribute("label"));
            return [x.getAttribute("data-wv-ty-row"), ticked(x) ? "in" : x.getAttribute("data-wv-ty-state")];
        }));
        // Pressed and let go of `x` px from the start of the row, as a hand does: the command is Gecko's own, one for each press.
        const at = async (t, x) => {
            const m = row(t), r = m.getBoundingClientRect(), o = { bubbles: true, cancelable: true, button: 0, clientX: r.left + x, clientY: r.top + r.height / 2 };
            let n = 0;
            const count = () => { n++; };
            win.addEventListener("command", count, true);
            try {
                m.dispatchEvent(new win.MouseEvent("mousedown", o));
                m.dispatchEvent(new win.MouseEvent("mouseup", o));
                await until(() => n, "the command of " + t);
                assert.strictEqual(n, 1, "one command for one press");
            }
            finally { win.removeEventListener("command", count, true); }
        };
        assert.deepEqual(state(), { "*": "in" });
        await at("thesis", 90);
        await drawnFor(2, "its name: the theses");
        await chip("Type is Thesis");
        assert.deepEqual(state(), { thesis: "in" });
        const drawing = /url\("([^"]+)"\)/.exec(win.getComputedStyle(row("thesis"), "::after").backgroundImage);
        assert.isTrue(!!drawing && (await win.fetch(drawing[1])).ok, "Zotero ships that drawing: " + (drawing && drawing[1]));
        assert.deepEqual([menu() === m, m.state, type("+") === b, b.getAttribute("aria-expanded")], [true, "open", true, "true"], "the same menu, the same button");
        await at("preprint", 10);
        await drawnFor(5, "its box: the preprints too");
        assert.deepEqual([chosen("type"), state()], [[["preprint", "thesis"], []], { preprint: "in", thesis: "in" }]);
        press(row("thesis"), ACC);
        await drawnFor(3, "with Ctrl: the theses out again");
        press(row("document"));
        await drawnFor(1, "by the keys, no box: the document alone");
        press(row("*"));
        await drawnFor(W.length, "All Types");
        press(row("document"), { alt: true });
        await drawnFor(W.length - 1, "without the document");
        assert.deepEqual(state(), { document: "out" });
        const said = row("document").querySelector("label, .menu-text, .menu-iconic-text");
        if (said) assert.include(win.getComputedStyle(said).textDecorationLine, "line-through", "struck out");
        assert.strictEqual(m.state, "open", "open all along");
        await closeMenu();
        await mouse(part("all"));
        await drawnFor(W.length, "All");
        await fresh();
    });

    it("the keyboard: Enter opens the menu, the arrows go through it, Enter ticks and leaves it open, Alt does not close it", async function () {
        await fresh();
        win.focus();
        type("+").focus();
        key(type("+"), "Enter");
        await until(() => menu() && menu().state === "open", "the menu");
        wvT.realKey(win, "ArrowDown");
        const active = () => rows().findIndex((m) => m.hasAttribute("_moz-menuactive"));
        const first = await until(() => (active() >= 0 ? String(active()) : null), "a row under the keyboard");
        wvT.realKey(win, "ArrowDown");
        await until(() => active() === Number(first) + 1, "the next one");
        const t = rows()[active()].getAttribute("data-wv-ty-row"), n = count((w) => w.as === t);
        wvT.realKey(win, "Enter");
        await drawnFor(n, "Enter: only " + t);
        assert.strictEqual(menu() && menu().state, "open", "still open");
        assert.strictEqual(row(t).getAttribute("checked"), "true");
        wvT.realKey(win, "F13", { alt: true });
        await wvT.sleep(150);   // fixed-wait: nothing closes it.
        assert.strictEqual(menu() && menu().state, "open", "Alt held for an Alt+click: still open");
        wvT.realKey(win, "Escape");
        await until(() => !menu(), "Escape");
        assert.strictEqual(doc.activeElement, type("+"), "the keyboard on More");
        await fresh();
    });

    it("the Publications in their own window: the buttons filter it, and More opens its menu here, under itself", async function () {
        await fresh();
        let pw = null;
        try {
            wv._wvPpPopOpen(win);
            const inPop = (s) => { for (const w of Services.wm.getEnumerator(null)) { try { if (w !== win && w.document.getElementById("wv-pp-pop-root") && w.document.querySelector(s)) return w; } catch (e) {} } return null; };
            pw = await until(() => inPop("[data-wv-pp-wfunnel]"), "the window");
            await until(() => type("journalArticle"), "the buttons on the page");
            await mouse(type("journalArticle"));
            await until(() => pw.document.querySelector("[data-wv-pp-wfactive] [data-wv-pp-wfkey='type']"), "its chip");
            assert.strictEqual(total(), 12);
            await openMenu();
            press(row("thesis"));
            await until(() => total() === 2, "the theses, on the page");
            await until(() => /Thesis/.test(txt(pw.document.querySelector("[data-wv-pp-wfactive] [data-wv-pp-wfkey='type']"))), "and in that window");
            await closeMenu();
        }
        finally {
            if (pw) { try { wv._wvPeopleWorksFunnelClose(pw); } catch (e) {} pw.close(); await wvT.waitFor(() => (pw.closed ? true : null), 4000, 50); }
        }
        await until(() => q("[data-wv-pp-wfunnel]"), "the list back");
        await fresh();
    });

    it("one type only: no button", async function () {
        await open(plainRec);
        await until(() => part("all") && num(part("all")) === "2", "its papers");
        assert.strictEqual(qa(".wv-pp-uhead [data-wv-ty]").length, 0);
        await fresh();
    });

    it("a narrow row: beside the tabs while two types have their name; then a line of its own under them, whole again; then the library's names go, then the types'; one line of buttons, nothing over the edge", async function () {
        await fresh();
        const h = head(), got = [];
        try {
            for (let px = 1500; px >= 280; px -= 20) {
                h.style.width = px + "px";
                await wvT.sleep(100);   // fixed-wait: its ResizeObserver.
                const all = [...["all", "lib", "oa"].map(part), ...buttons()].map((e) => e.getBoundingClientRect()), r = h.getBoundingClientRect();
                assert.isAtMost(Math.max(...all.map((b) => b.right)), r.right + 1, px + ": in the row");
                assert.isAtMost(Math.max(...all.map((b) => b.top)) - Math.min(...all.map((b) => b.top)), 3, px + ": one line");
                const types = q(".wv-pp-uhead .wv-ty"), shown = buttons().filter((b) => b !== type("+")).length;
                assert.isTrue(seen(type("+")), px + ": More");
                got.push(h.getAttribute("data-wv-pp-scw") + (types.hasAttribute("data-wv-ty-bare") ? " icons " : " names ") + shown);
            }
        }
        finally { h.style.width = ""; }
        const forms = got.filter((x, i) => x !== got[i - 1]);
        assert.deepEqual(forms.slice(0, 3), ["words names 3", "words names 2", "line names 3"], "beside the tabs with two names, else whole under them: " + forms);
        const rank = ["words", "line", "line-marks"], ranks = forms.map((f) => rank.indexOf(f.split(" ")[0]));
        assert.deepEqual(ranks, ranks.slice().sort(), "then the rest, step by step: " + forms);
        assert.includeMembers(forms, ["line names 2", "line names 1", "line-marks icons 3"]);
        for (const f of forms) if (/^(words|line) /.test(f)) assert.match(f, / names [123]$/, "a name for each while the library has its words: " + forms);
        assert.isFalse(forms.slice(forms.findIndex((f) => / icons /.test(f))).some((f) => / names /.test(f)), "no name again after the icons: " + forms);
        Zotero.debug("[wv-types] " + forms.join(", "));
    });

    it("beside the tabs or under them: decided by the room, never by what is chosen; no button moves; the tabs and their line where they are, on the Notes too, which have no second line", async function () {
        await fresh();
        const h = head(), place = () => h.getAttribute("data-wv-pp-scw"), set = (px) => { h.style.width = px + "px"; wv._wvPeopleScopeFit(win); }, ACC = Zotero.isMac ? { meta: true } : { ctrl: true };
        const tab = (t) => h.querySelector("[data-wv-pp-ptabof='" + t + "']"), box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round); };
        const spots = () => Object.fromEntries([...["all", "lib", "oa"].map(part), ...buttons()].map((b) => [b.getAttribute("data-wv-pp-part") || b.getAttribute("data-wv-ty"), box(b)]));
        const tabs = () => [box(tab("overview")), box(tab("notes"))];
        try {
            // The narrowest row in each place: nothing to spare.
            const least = /** @type {Record<string, number>} */ ({});
            for (let w = 1500; w >= 300; w -= 4) { set(w); least[place()] = w; }
            assert.sameMembers(Object.keys(least), ["words", "line", "line-marks"], "fixture: the three");
            for (const [how, px, still] of /** @type {Array<[string, number, boolean]>} */ ([["words", least.words, true], ["line", least.words - 4, true], ["line", least.line, false]])) {
                const what = how + " at " + px + " px";
                set(px);
                assert.strictEqual(place(), how, what);
                const was = spots(), stood = tabs(), high = h.getBoundingClientRect().height;
                const same = (now) => { assert.deepEqual([place(), tabs(), h.getBoundingClientRect().height], [how, stood, high], what + ", " + now); if (still) assert.deepEqual(spots(), was, what + ", " + now + ": no button moves"); };
                if (how === "words") assert.isAtMost(Math.abs(part("all").getBoundingClientRect().top - tab("notes").getBoundingClientRect().top), 12, what + ": beside the tabs");
                else {
                    assert.isAtLeast(part("all").getBoundingClientRect().top, tab("notes").getBoundingClientRect().bottom, what + ": under the tabs");
                    assert.approximately(part("all").getBoundingClientRect().left, h.getBoundingClientRect().left, 8, what + ": at the start");
                }
                for (const w of ["lib", "oa"]) assert.isTrue(seen(part(w).querySelector(".wv-pp-scword")) && seen(part(w).querySelector(".wv-scope-count-n")), what + ": the library's words and numbers");
                await mouse(type("journalArticle"));
                await drawnFor(12, "the articles");
                same("one chosen");
                await openMenu();
                press(row("conferencePaper"), ACC);
                await drawnFor(12 + count((w) => w.as === "conferencePaper"), "the talks too");
                same("two chosen");
                press(row("*"));
                await drawnFor(W.length, "All Types");
                same("none again");
                press(row("thesis"));
                await drawnFor(2, "the theses, from More");
                assert.deepEqual([place(), tabs()], [how, stood], what + ", one of More's");
                assert.isTrue(seen(type("thesis")), what + ": it has its button");
                press(row("*"));
                await drawnFor(W.length, "All Types");
                press(row("journalArticle"), { alt: true });
                await drawnFor(W.length - 12, "without the articles");
                same("one hidden");
                await closeMenu();
                await mouse(part("all"));
                await drawnFor(W.length, "All");
                await mouse(part("lib"));
                await drawnFor(6, "yours");
                same("a library's part");
                await mouse(part("all"));
                await drawnFor(W.length, "All");
                same("as before");
                // The line under the tabs, and the Notes.
                const under = () => (how === "words" ? win.getComputedStyle(h).borderBottomWidth : win.getComputedStyle(h, "::after").borderBottomWidth);
                assert.strictEqual(under(), "1px", what + ": the tabs' line");
                wv._wvPeopleUtabSet(win, "notes");
                assert.deepEqual([tabs(), seen(part("all")), under()], [stood, false, "1px"], what + ": the Notes");
                assert.isAtMost(h.getBoundingClientRect().height, tab("notes").getBoundingClientRect().height + 1, what + ": nothing kept for the buttons");
                wv._wvPeopleScopeFit(win);
                assert.strictEqual(place(), how, what + ": measured on the Notes, the same");
                wv._wvPeopleUtabSet(win, "overview");
                same("back");
            }
        }
        finally { h.style.width = ""; }
        await fresh();
    });

    it("the per cent of yours and Clear: where both do not fit, Clear; the per cent is there or not by the width alone, whatever is chosen, and always in the tooltip", async function () {
        await fresh();
        const h = head(), clear = () => q(".wv-pp-uhead .wv-ty > .wv-ty-clear"), pct = () => part("lib").querySelector(".wv-pp-wkpct");
        /** At each width: is the per cent there, is Clear, how many types have their name (0: icons). */
        const scan = () => {
            const out = /** @type {Array<{ px: number, pct: boolean, clear: boolean, names: number }>} */ ([]);
            for (let px = 1500; px >= 300; px -= 10) {
                h.style.width = px + "px";
                wv._wvPeopleScopeFit(win);
                out.push({ px, pct: seen(pct()), clear: seen(clear()), names: q(".wv-pp-uhead .wv-ty").hasAttribute("data-wv-ty-bare") ? 0 : buttons().length - 1 });
            }
            return out;
        };
        try {
            const none = scan();
            assert.isFalse(none.some((x) => x.clear), "nothing chosen, no Clear");
            assert.sameMembers([...new Set(none.map((x) => x.pct))], [true, false], "fixture: widths with and without the per cent");
            for (const other of ["conferencePaper", "thesis"]) {
                roomy();
                await openMenu();
                press(row("journalArticle"));
                await drawnFor(12, "the articles");
                press(row(other), Zotero.isMac ? { meta: true } : { ctrl: true });
                await drawnFor(12 + count((w) => w.as === other), "and " + other);
                await closeMenu();
                const two = scan();
                assert.deepEqual(two.map((x) => [x.px, x.pct]), none.map((x) => [x.px, x.pct]), other + ": the per cent as with nothing chosen");
                assert.deepEqual(two.filter((x) => x.pct && !x.clear), [], other + ": never the per cent in the place of Clear");
                assert.isAbove(two.filter((x) => x.clear && !x.pct && x.names).length, 0, other + ": Clear alone where both do not fit");
                assert.include(plain(part("lib").title), count(isLib) + " of " + W.length + " publications (" + Math.round(100 * count(isLib) / W.length) + "%)", "the per cent in the tooltip");
                await mouse(part("all"));
                await drawnFor(W.length, "All");
            }
        }
        finally { h.style.width = ""; }
        await fresh();
    });

    it("text at 200 %: the same row, in its width, on one line", async function () {
        await fresh();
        const rt = root();
        try {
            const numW = () => part("all").querySelector(".wv-scope-count-n").getBoundingClientRect().width, w1 = numW();
            rt.style.fontSize = 2 * parseFloat(win.getComputedStyle(rt).fontSize) + "px";
            for (const px of [1300, 900, 620]) {
                head().style.width = px + "px";
                wv._wvPeopleScopeFit(win);
                const all = [...["all", "lib", "oa"].map(part), ...buttons()].map((e) => e.getBoundingClientRect()), r2 = head().getBoundingClientRect();
                assert.isAtMost(Math.max(...all.map((b) => b.right)), r2.right + 1, px + ": in the row");
                assert.isAtMost(Math.max(...all.map((b) => b.top)) - Math.min(...all.map((b) => b.top)), 5, px + ": one line");
                const shown = buttons().filter((b) => b !== type("+")).length;
                assert.strictEqual(seen(type("+")), shown < 6, px + ": +N only for others");
            }
            head().style.width = "1300px";
            wv._wvPeopleScopeFit(win);
            assert.isAbove(numW(), 1.8 * w1, "its number larger");   // the icon and the padding do not grow with the text
        }
        finally { rt.style.fontSize = ""; }
        await fresh();
    });

    it("pictures (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "types-shots"); } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme";
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        const shot = async (name) => {
            await wvT.sleep(400);   // fixed-wait: the theme's repaint.
            const r = root().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), r.width, Math.min(r.height, 800)), 2, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + ".png"), new Uint8Array(await blob.arrayBuffer()));
        };
        const both = async (name) => {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50);
                await shot(name + "-" + (dark ? "dark" : "light"));
            }
            Services.prefs.setIntPref(DARK, 0);
        };
        try {
            await both("all");
            await mouse(type("journalArticle"));
            await drawnFor(12, "picture");
            await both("journal-articles");
            await mouse(type("dataset"), { altKey: true });
            await mouse(part("lib"));
            await drawnFor(5, "picture");
            await both("journal-articles-in-libraries");
            await fresh();
            const up = /** @type {HTMLElement} */ (head().parentElement);
            for (const px of [560, 440, 300]) {
                up.style.maxWidth = px + "px";
                await wvT.sleep(300);   // fixed-wait: its ResizeObserver.
                await both("column-" + px);
            }
            up.style.maxWidth = "";
            win.resizeTo(1000, 1000);
            await wvT.sleep(500);   // fixed-wait: the layout.
            await fresh();
            await both("window-1000");
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            win.resizeTo(1720, 1250);
            await wvT.sleep(300);   // fixed-wait: the layout.
        }
    });
});
