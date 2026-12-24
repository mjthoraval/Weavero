/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The item types beside the choice of papers of a researcher's page (typescope141; MJT 2026-12-23 11:43, on "All 783 · In
// Your Libraries 281 · Only on OpenAlex 502": "I want to be able to filter only the journal articles"). Buttons with the
// item type's icon and its number, that are the Type criterion of the Publications funnel: one state with the list, its
// chips, the funnel and the overview; a number is what a click gives. An invented researcher, invented works.

describe("Weavero — Researchers: the item types beside the choice of papers", function () {
    this.timeout(180000);
    let wv, win, doc, rec, plainRec, unroom;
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
    const type = (t) => q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-ptype='" + t + "']");
    const buttons = () => qa(".wv-pp-uhead .wv-pp-scope [data-wv-pp-ptype]").filter(seen);
    const num = (el) => txt(el && el.querySelector(".wv-scope-count-n"));
    const view = () => wv._wvPeopleViewOf(win);
    const chosen = (key) => { const k = view().wk || {}; return [((k.inc || {})[key] || []).slice().sort(), ((k.exc || {})[key] || []).slice().sort()]; };
    const says = (key) => { const c = q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='" + key + "']"); return c ? plain(Array.from(c.children).filter((e) => !e.matches("button, .wv-chip-remove")).map(txt).join(" ")).replace(/\s+/g, " ").trim() : null; };
    const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.slice() : null; };
    const total = () => { const e = q(LIB + " [data-wv-pp-scn]"); return e ? Number(e.getAttribute("data-wv-pp-scn")) : null; };
    const mouse = async (el, o) => { el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {}))); await wvT.sleep(60); };   // fixed-wait: React draws the table's rows.
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const until = async (f, what, ms = 8000) => { let v; const ok = await wvT.waitFor(() => { v = f(); return v ? true : null; }, ms, 30); assert.isOk(ok, what); return v; };
    const drawnFor = (n, what) => until(() => total() === n && listed() && listed().length === n, what + ": the overview and the list on " + n);
    // The chip may be drawn after the list and the overview (GitHub's Windows, Zotero 10, 2026-12-24).
    const chip = async (what) => { await wvT.waitFor(() => (says("type") === what ? true : null), 8000, 30); assert.strictEqual(says("type"), what, "the list's chip"); };
    const funnel = (d) => (d || doc).getElementById("wv-pp-wfilter-popup");
    const tile = (k, v) => { const p = funnel(); return p && p.querySelector("[data-wv-pp-wfkey='" + k + "'][data-wv-pp-wfval='" + v + "']"); };
    const closeFunnel = () => { if (funnel()) wv._wvPeopleWorksFunnelClose(win); };
    const open = async (r) => {
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => main() && main().getAttribute("data-wv-pp-record") === r.id && q(LIB), "the page");
    };
    const fresh = async () => {
        closeFunnel();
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
        const work = (w) => ({ id: "W88190" + (100 + w.i), doi: w.bare ? "" : "10.5555/wv-st-" + w.i, title: "WV-TEST st work " + w.i, year: w.year, venue: w.venue, authors: ["Mette-Jane Thoranel", CO[w.i % 3][1] + " " + CO[w.i % 3][0]], nAuthors: 2, type: w.t, oaType: "article", volume: "", issue: "", pages: "", cited: w.i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: W.length, works: W.map(work).sort((a, b) => b.year - a.year) });
        await wv._wvPeopleCacheWrite(plainRec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: 2, works: [work(W[6]), work(W[7])].map((w) => Object.assign(w, { authors: ["Lux Harrowgate"], nAuthors: 1 })) });
        await wv._wvPeopleLibIndexBuild();
        await fresh();
    });

    after(async function () {
        try { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); } catch (e) {}
        try { closeFunnel(); const v = view(); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; } wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, plainRec]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the three most frequent types, each its icon and its number, then +N; the name in the tooltip; what is not a journal article is not counted as one", async function () {
        await fresh();
        assert.deepEqual(buttons().map((b) => [b.getAttribute("data-wv-pp-ptype"), num(b)]),
            [["journalArticle", String(count((w) => w.as === "journalArticle"))], ["conferencePaper", String(count((w) => w.as === "conferencePaper"))], ["dataset", "4"], ["+", "+3"]]);
        for (const t of ["journalArticle", "conferencePaper", "dataset"]) assert.strictEqual(type(t).querySelector(".icon-item-type").getAttribute("data-item-type"), t);
        const b = type("journalArticle");
        assert.strictEqual(plain(b.title).split("\n")[0], "Journal Article (12)");
        assert.strictEqual(plain(b.getAttribute("aria-label")), "Journal Article 12");
        assert.deepEqual([b.getAttribute("role"), b.getAttribute("tabindex"), b.getAttribute("aria-pressed")], ["button", "0", "false"]);
        assert.strictEqual(txt(b), "12", "the name in the tooltip only");
        const more = plain(type("+").title).split("\n");
        assert.deepEqual(more, ["More types", "Preprint (3)", "Thesis (2)", "Document (1)", "Click: choose them in the list’s filter"]);
        assert.isAbove(b.getBoundingClientRect().left, part("oa").getBoundingClientRect().right, "after the library's parts");
    });

    it("one click, one state: the list, its chip, the funnel, the overview; the same again shows all; Alt+click hides; with a library part; All clears both", async function () {
        await fresh();
        await mouse(type("journalArticle"));
        await drawnFor(12, "journal articles only");
        assert.deepEqual(chosen("type"), [["journalArticle"], []]);
        await chip("Type is Journal Article");
        assert.deepEqual([type("journalArticle").getAttribute("aria-pressed"), type("journalArticle").dataset.selected, part("all").getAttribute("aria-pressed")], ["true", "true", "false"]);
        assert.deepEqual([num(part("all")), num(part("lib")), num(part("oa"))], [String(W.length), "5", "7"], "a part's number: among the journal articles");
        assert.isTrue(main().hasAttribute("data-wv-pp-scoped"), "the career's figures say so");
        const bars = qa(LIB + " .wv-pp-wbar").reduce((n, b) => n + Number(b.getAttribute("data-wv-pp-n")), 0);
        assert.strictEqual(bars, 12, "the chart");
        const pct = part("lib").querySelector(".wv-pp-wkpct");
        assert.strictEqual(txt(pct), Math.round(100 * 5 / 12) + "%", "the share of them");
        assert.isFalse(qa(LIB + " [data-wv-pp-wk='venues'] .wv-pp-wkname").some((e) => /Proceedings|Shelf|Bulletin/.test(txt(e))), "Published in");
        // With a library part: both.
        await mouse(part("lib"));
        await drawnFor(5, "yours among them");
        assert.deepEqual([chosen("kind")[0].length > 0, chosen("type")[0]], [true, ["journalArticle"]]);
        assert.strictEqual(num(type("conferencePaper")), "1", "a type's number: among yours");
        assert.isTrue(type("dataset").hasAttribute("data-wv-pp-none"), "you have no dataset");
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
        key(type("dataset"), "Enter");
        await drawnFor(4, "Enter");
        assert.strictEqual(doc.activeElement, type("dataset"), "the keyboard on the same button");
        await fresh();
    });

    it("every number is what its click gives, whatever is chosen on the other side; the funnel's tiles say the same", async function () {
        const TYPES = ["journalArticle", "conferencePaper", "dataset"], bad = [];
        for (const p of ["all", "lib", "oa"]) {
            for (const t of TYPES) {
                await fresh();
                if (p !== "all") { await mouse(part(p)); await until(() => part(p).getAttribute("aria-pressed") === "true", p); }
                const says1 = Number(num(type(t))), want = count((w) => w.as === t && (p === "all" || isLib(w) === (p === "lib")));
                await mouse(type(t));
                const ok = await wvT.waitFor(() => (listed() && listed().length === want ? true : null), 1500, 20);
                if (says1 !== want || !ok) bad.push([p, t, "says " + says1, "is " + want, "shows " + (listed() || []).length].join(", "));
            }
        }
        assert.deepEqual(bad, []);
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

    it("+N opens the funnel at Type, the keyboard there, from the other tab too; a type chosen there marks it", async function () {
        await fresh();
        wv._wvPeoplePtabSet(win, "tree");
        await until(() => !seen(q("[data-wv-pp-wfunnel]")), "the tree's tab");
        type("+").focus();
        key(type("+"), "Enter");
        await until(() => funnel() && funnel().querySelector("[data-wv-pp-fsec='type']"), "the funnel");
        assert.isTrue(seen(q("[data-wv-pp-wfunnel]")), "the Publications' tab");
        await wvT.sleep(500);   // fixed-wait: what is below the papers is read, and adds sections.
        const p = funnel().getBoundingClientRect(), s = funnel().querySelector("[data-wv-pp-fsec='type']").getBoundingClientRect();
        assert.isTrue(s.top >= p.top - 1 && s.top < p.bottom - 20, "Type in view: " + JSON.stringify([p.top, p.bottom, s.top]));
        assert.isOk(doc.activeElement && doc.activeElement.closest("[data-wv-pp-fsec='type']"), "the keyboard on its tiles");
        await mouse(tile("type", "thesis"));
        await drawnFor(2, "the theses");
        assert.isTrue(type("+").hasAttribute("data-wv-pp-some"), "+N marked");
        assert.isFalse(type("journalArticle").hasAttribute("data-selected"));
        closeFunnel();
        await mouse(part("all"));
        await drawnFor(W.length, "All");
        assert.isFalse(type("+").hasAttribute("data-wv-pp-some"));
    });

    it("the Publications in their own window: the buttons filter it, and +N opens the funnel there", async function () {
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
            await mouse(type("+"));
            await until(() => funnel(pw.document) && funnel(pw.document).querySelector("[data-wv-pp-fsec='type']"), "the funnel in that window");
            assert.isNull(funnel(), "not on the page");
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
        assert.strictEqual(qa(".wv-pp-uhead [data-wv-pp-ptype]").length, 0);
        await fresh();
    });

    it("a narrow row: the types go behind +N one by one before the library's words shorten; one line of buttons, nothing over the edge", async function () {
        await fresh();
        const h = head(), got = [];
        try {
            for (let px = Math.round(h.getBoundingClientRect().width); px >= 280; px -= 20) {
                h.style.width = px + "px";
                await wvT.sleep(100);   // fixed-wait: its ResizeObserver.
                const all = [...["all", "lib", "oa"].map(part), ...buttons()].map((e) => e.getBoundingClientRect()), r = h.getBoundingClientRect();
                assert.isAtMost(Math.max(...all.map((b) => b.right)), r.right + 1, px + ": in the row");
                assert.isAtMost(Math.max(...all.map((b) => b.top)) - Math.min(...all.map((b) => b.top)), 3, px + ": one line");
                const shown = buttons().filter((b) => b.getAttribute("data-wv-pp-ptype") !== "+").length;
                assert.strictEqual(num(type("+")), "+" + (6 - shown), px + ": the others behind +N");
                got.push(h.getAttribute("data-wv-pp-scw") + shown);
            }
        }
        finally { h.style.width = ""; }
        const forms = got.filter((x, i) => x !== got[i - 1]);
        assert.deepEqual(forms.slice(0, 4), ["words3", "words2", "words1", "words0"], "the types first: " + forms);
        assert.isTrue(forms.slice(4).every((f) => !f.startsWith("words")), "then the words: " + forms);
        Zotero.debug("[wv-types] " + forms.join(", "));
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
            await mouse(type("+"));
            await wvT.sleep(500);   // fixed-wait: the funnel's reads.
            await both("funnel-at-type");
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
