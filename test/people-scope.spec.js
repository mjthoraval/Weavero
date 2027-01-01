/* global InspectorUtils, describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The choice of papers of a researcher's page (scope140; MJT 2026-12-22 15:46: "the filter buttons to select only from my
// library or all should be at the top right, so that all the data presented below can be seen either from only my library
// or the whole perspective"; 16:01: "the filters should be designed in a Weavero way"). Count chips at the end of the
// upper right column's tab row -- All, In Your Libraries, Only Online -- that are the Library criterion of the
// Publications funnel, and an overview that counts the list's own rows: a bar, a co-author, a journal, a collection shows
// in the list exactly the number it says, whatever is chosen. An invented researcher, invented co-authors and papers.

describe("Weavero — Researchers: the choice of papers of a researcher's page", function () {
    this.timeout(180000);
    let wv, win, doc, rec, other, bare, size;
    const made = [], colls = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "").replace(/ /g, " ");
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/ /g, " ");
    const main = () => q(".wv-pp-main[data-wv-pp-record]");
    const LIB = ".wv-pp-upane [data-wv-pp-libitems]";
    const head = () => q(".wv-pp-upane > .wv-pp-uhead");
    const chip = (part) => q(".wv-pp-uhead .wv-pp-scope [data-wv-pp-part='" + part + "']");
    /** The colour of the choice's own mark. */
    const markInk = (p) => win.getComputedStyle(chip(p).querySelector(".wv-pp-scmark")).color;
    const nOf = (el) => { const m = /(\d+)\D*$/.exec(txt(el)); return m ? Number(m[1]) : null; };
    const part = (p) => { const c = chip(p); return c ? txt(c.querySelector(".wv-scope-count-n")) : null; };
    const view = () => wv._wvPeopleViewOf(win);
    const kinds = () => { const k = view().wk || {}; return [((k.inc || {}).kind || []).slice().sort(), ((k.exc || {}).kind || []).slice().sort()]; };
    /** The list's own chip of the choice, in words. */
    const says = () => { const c = q("[data-wv-pp-wfkey='kind']"); return c ? plain(Array.from(c.children).filter((e) => !e.matches("button, .wv-chip-remove")).map(txt).join(" ")).replace(/\s+/g, " ").trim() : null; };
    const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.slice() : null; };
    /** The list drawn on the page itself: `listed` tells the last table's rows, the page gone or not. */
    const rowsOn = () => qa("[data-wv-pp-sec='works'] .wv-pp-wmark").length;
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const mouse = async (el, o) => { el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o || {}))); await wvT.sleep(60); };   // fixed-wait: React draws the table's rows.
    const total = () => { const e = q(LIB + " [data-wv-pp-scn]"); return e ? Number(e.getAttribute("data-wv-pp-scn")) : null; };
    const until = async (f, what, ms = 8000) => { let v; const ok = await wvT.waitFor(() => { v = f(); return v ? true : null; }, ms, 30); assert.isOk(ok, what); return v; };
    const drawnFor = (n, what) => until(() => total() === n && listed() && listed().length === n, what + ": the overview and the list on " + n + " (" + total() + ", " + (listed() || []).length + ")");
    const clear = () => { const v = view(); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; v.wk.q = ""; } wv._wvPeopleTabRender(win); };
    const open = async (r) => {
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => main() && main().getAttribute("data-wv-pp-record") === r.id && q(LIB), "the page of " + r.last);
    };
    const fresh = async () => { await open(rec); clear(); await until(() => chip("all") && !q("[data-wv-pp-scwait]") && total() === N.all && listed() && listed().length === N.all && rowsOn(), "every paper: " + JSON.stringify([part("all"), total(), (listed() || []).length])); };

    // The papers: 44 on OpenAlex, 26 of them in My Library (9 with a PDF), and two in My Library that OpenAlex lacks.
    const CO = [["Bellamy", "Iris"], ["Okafor", "Ngozi"], ["Lindqvist", "Tore"], ["Castellane", "Mireille"], ["Tamsworth", "Rufus"], ["Yardley", "Ottilie"], ["Dunmore", "Casper"],
        ["Ellingboe", "Sunniva"], ["Abernathy", "Lysander"], ["Zeller", "Philippa"], ["Quill", "Bartholomew"], ["Vasquez-Thorne", "Imelda"], ["Ashgrove", "Petronella"], ["Pemberton", "Ignatius"]];
    const VEN = ["Journal of Imaginary Flows", "Letters on Drops", "Annals of Thin Films", "Bubble Physics", "Proceedings of the Nowhere Society", "Splash", "Interfaces of Tomorrow"];
    const YEARS = [1998, 2001, 2003, 2004, 2006, 2007, 2007, 2009, 2010, 2010, 2011, 2012, 2012, 2013, 2013, 2014, 2014, 2015, 2015, 2015, 2016, 2016, 2017, 2017, 2017, 2018, 2018, 2018,
        2019, 2019, 2019, 2019, 2020, 2020, 2021, 2021, 2021, 2022, 2022, 2023, 2023, 2024, 2024, 2025];
    const TITLES = ["Drops on a cold plate", "How a film breaks", "Rings under a falling drop", "Bubbles that stay", "The splash of a slow jet", "Waves on a thin sheet", "Air caught under a drop"];
    const P = YEARS.map((year, i) => {
        const co = [...new Set([i % 3, (i * 5) % 14, (i * 3 + 1) % 14, (i * 7 + 2) % 14, ...(i % 4 ? [] : [13])])].slice(0, 1 + (i % 5));
        return { i, id: "W88160" + (100 + i), doi: "10.5555/wv-sc-" + i, title: "WV-TEST sc " + TITLES[i % 7] + ", part " + (i + 1), year, venue: VEN[(i * i + i) % 7 === 0 ? 0 : (i * 3) % 7], co, lib: i % 5 !== 0 && i % 5 !== 3, pdf: i % 5 === 1 };
    });
    const N = { oa: P.filter((p) => !p.lib).length, lib: P.filter((p) => p.lib).length + 2, pdf: P.filter((p) => p.pdf).length };
    N.all = N.oa + N.lib;
    const SELF = ["Winterfold", "Ada"];

    before(async function () {
        colls.length = made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe", "_wvPeopleWfPick", "_wvPeopleWfClear",
            "_wvPeopleLibIndexBuild", "_wvPeopleViewOf", "_wvPeopleUtabSet", "_wvPeopleScopeSync", "_wvPeopleScopeSum"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1720, 1250);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        const L = Zotero.Libraries.userLibraryID;
        for (const name of ["WV-TEST sc Drops", "WV-TEST sc Films", "WV-TEST sc To read"]) {
            const c = new Zotero.Collection();
            /** @type {any} */ (c).libraryID = L;
            c.name = name;
            await c.saveTx();
            colls.push(c);
        }
        const file = PathUtils.join(PathUtils.tempDir, "wv-sc.pdf");
        await IOUtils.writeUTF8(file, wvT.minimalPDFBytes());
        const add = async (p) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = L;
            it.setField("title", p.title);
            it.setField("date", String(p.year));
            it.setField("publicationTitle", p.venue);
            if (p.doi) it.setField("DOI", p.doi);
            it.setCreators([SELF, ...p.co.map((k) => CO[k])].map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
            it.setCollections([colls[p.i % 2].id, ...(p.i % 7 === 2 ? [colls[2].id] : [])]);
            await it.saveTx();
            made.push(it);
            if (p.pdf) await Zotero.Attachments.importFromFile({ file, parentItemID: it.id, contentType: "application/pdf" });
        };
        for (const p of P) if (p.lib) await add(p);
        await add({ i: 90, title: "WV-TEST sc A talk OpenAlex lacks", year: 2016, venue: "Meeting of Examples", co: [0, 9] });
        await add({ i: 91, title: "WV-TEST sc Another talk", year: 2026, venue: "Meeting of Examples", co: [] });
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        const person = async (last, first) => { const r = await wv._wvPeopleCreate(last, first); r.check = false; await wv._wvPeopleSave([r]); return r; };
        rec = await person(...SELF);
        other = await person("Harrowgate", "Lux");
        bare = await person("Winterfold", "Ada B.");
        const names = (p) => [SELF, ...p.co.map((k) => CO[k])].map(([l, f]) => f + " " + l);
        const work = (p) => { const a = names(p); return Object.assign({ id: p.id, doi: p.doi, title: p.title, year: p.year, venue: p.venue, authors: a.slice(0, 3), nAuthors: a.length, type: "journalArticle", volume: "", issue: "", pages: "", cited: p.i }, a.length > 3 ? { more: a.slice(3) } : {}); };
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T07:00:00.000Z", raw: {}, worksCount: P.length, works: P.map(work).reverse() });
        await wv._wvPeopleCacheWrite(other.id, { v: 1, date: "2026-12-20T07:00:00.000Z", raw: {}, worksCount: 2, works: [
            // As a cache of before scope140 holds a paper of five authors: the first three only.
            { id: "W8816201", doi: "10.5555/wv-sc-o1", title: "WV-TEST sc other one", year: 2020, venue: "Splash", authors: ["Iris Bellamy", "Rufus Tamsworth", "Tore Lindqvist"], nAuthors: 5, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 },
            { id: "W8816202", doi: "10.5555/wv-sc-o2", title: "WV-TEST sc other two", year: 2021, venue: "Splash", authors: ["Lux Harrowgate", "Iris Bellamy"], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }] });
        await wv._wvPeopleLibIndexBuild();
        await fresh();
    });

    after(async function () {
        try { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); } catch (e) {}
        try { clear(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, other, bare]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        await wvT.erase(...made);
        for (const c of colls) { try { await c.eraseTx(); } catch (e) {} }
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("three chips at the end of the tab row, with a mark of the References each and their numbers; nothing chosen at first; the list's head counts no more", async function () {
        await fresh();
        assert.deepEqual(["all", "lib", "oa"].map((p) => [txt(chip(p).querySelector(".wv-pp-scword")), part(p), chip(p).getAttribute("aria-pressed")]),
            [["All", String(N.all), "true"], ["In Your Libraries", String(N.lib), "false"], ["Only Online", String(N.oa), "false"]]);
        assert.deepEqual(["all", "lib", "oa"].map((p) => chip(p).querySelectorAll(".wv-pp-scmark svg").length), [0, 1, 1], "one mark a part: the green dot, the grey ring");
        const row = head().getBoundingClientRect(), last = chip("oa").getBoundingClientRect();
        assert.isAtMost(last.right, row.right + 0.5, "in the row");
        assert.isAbove(chip("all").getBoundingClientRect().left, Math.max(...Array.from(head().querySelectorAll("[role='tablist'] [role='tab']")).map((t) => t.getBoundingClientRect().right)), "after the tabs");
        assert.include(plain(chip("lib").title), "In your libraries: " + N.lib);
        assert.deepEqual(chip("oa").title.split("\n").slice(0, 2).map(plain), ["Only online: " + N.oa, "From OpenAlex"], "where they come from is in the tooltip");
        const info = q("[data-wv-pp-sec='works'] .wv-pp-wtools");
        assert.isNotOk(info && info.querySelector(".wv-pp-muted"), "no counts sentence in the toolbar");
        assert.notInclude(txt(info), "in your libraries");
        const line = txt(q(LIB + " .wv-pp-wkheadrow"));
        assert.include(line, N.all + " publications");
        assert.include(line, "1998–2026");
        // Where they come from is said beside their number, the whole sum in its tooltip and in All's (MJT 2026-12-25 18:21: "I
        // still don't know where the 1434 publications are from?").
        assert.deepEqual(qa(LIB + " .wv-pp-wkheadrow .wv-pp-wksplit").map((e) => plain(txt(e))), [P.length + " from OpenAlex", N.lib + " in your libraries"]);
        const both = P.filter((p) => p.lib).length, sum = ["From OpenAlex and in your libraries: " + both, "Only from OpenAlex: " + (P.length - both), "Only in your libraries: 2"];
        assert.strictEqual(P.length + 2, N.all, "fixture: the three add up");
        const says = plain(q(LIB + " .wv-pp-wkhead").title).split("\n");
        assert.deepEqual(says.slice(0, 4), ["The publications listed, each counted once", ...sum]);
        assert.match(says[4], /in My Library · \d+ in group libraries$/, "which of your libraries: here");
        assert.deepEqual(plain(chip("all").title).split("\n").slice(1, 5), ["The publications listed, each counted once", ...sum]);
        // The rest of the total, beside it.
        const others = q(LIB + " .wv-pp-wkhead .wv-pp-muted[data-wv-pp-nooa]");
        assert.strictEqual(plain(txt(others)), "+ 2 not in OpenAlex");
        assert.include(plain(others.title), "Only in your libraries: 2");
        // "All" is seen as the current one, with a neutral fill; a part chosen has the accent instead.
        const fill = (p) => win.getComputedStyle(chip(p)).backgroundColor;
        const rest = fill("lib"), all = fill("all");
        assert.notStrictEqual(all, rest, "All looks chosen");
        assert.strictEqual(markInk("lib"), win.getComputedStyle(q("[data-wv-pp-sec='works'] .wv-pp-wmark[data-wv-refs-kind='pdf']")).color, "the green of the list");
        await mouse(chip("lib"));
        await drawnFor(N.lib, "In Your Libraries");
        assert.strictEqual(fill("all"), rest, "a part chosen: All at rest");
        assert.notInclude([rest, all], fill("lib"), "the accent for what filters");
        await mouse(chip("all"));
        await drawnFor(N.all, "All");
    });

    // MJT 2026-12-23 21:29, of a green dot in the choice and a blue square in the chart's legend: "Same name with 2 different
    // colors and shape. Why?"
    it("one thing, one mark: the chart's bars, at rest and under the pointer, and their tooltip have the colours of the choice's dot and ring (the ring's grey darker on the dark page); no second legend", async function () {
        const DARK = "ui.systemUsesDarkTheme";
        await fresh();
        const bar = (oa) => q(LIB + " .wv-pp-wbar" + (oa ? ".wv-pp-wbar-oa" : ":not(.wv-pp-wbar-oa)"));
        const fill = (el) => win.getComputedStyle(el).fill;
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(300);   // fixed-wait: the theme settles.
                // The page drawn again can have its chips and its list before its chart (2026-12-26, a busy disk: no bar to read).
                await until(() => bar(false) && bar(true), dark + ": the chart's bars");
                assert.strictEqual(fill(bar(false)), markInk("lib"), dark + ": yours, the green of the dot");
                // On the dark page the ring's grey, brighter than the green, would take the eye (master 2026-12-23 21:47).
                assert.strictEqual(fill(bar(true)), dark ? "rgb(110, 110, 110)" : markInk("oa"), dark + ": the others, a grey");
                assert.notStrictEqual(markInk("lib"), markInk("oa"));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
        assert.isNull(q(LIB + " .wv-pp-wklegend"), "the choice right above names them");
        const slot = qa(LIB + " .wv-pp-wkslot").find((s) => s.querySelectorAll(".wv-pp-wbar").length === 2);
        const two = Array.from(slot.querySelectorAll(".wv-pp-wbar")), rest = two.map(fill);
        InspectorUtils.addPseudoClassLock(slot, ":hover");
        try {
            const on = two.map(fill);
            assert.notStrictEqual(on[0], rest[0]); assert.notStrictEqual(on[1], rest[1]);
            assert.notStrictEqual(on[0], on[1], "still two parts under the pointer");
        }
        finally { InspectorUtils.removePseudoClassLock(slot, ":hover"); }
        slot.querySelector(".wv-pp-whit").dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, view: win }));
        const line = doc.querySelector("#wv-rich-tip .wv-tip-more"), n = two.map((b) => b.getAttribute("data-wv-pp-n"));
        assert.strictEqual(plain(txt(line)), n[1] + " in your libraries + " + n[0] + " only online");
        assert.deepEqual(Array.from(line.querySelectorAll(".wv-tip-mark")).map((m) => win.getComputedStyle(m).color), [markInk("lib"), markInk("oa")], "the dot and the ring before each");
        slot.closest(".wv-pp-wkchart").dispatchEvent(new win.MouseEvent("mouseleave"));
    });

    it("the page drawn again has its chips with its overview, before the list is read again; never another researcher's, nor over a list become empty", async function () {
        await fresh();
        await mouse(chip("lib"));
        await drawnFor(N.lib, "In Your Libraries");
        // While `fn` runs no list is read: the page is as it is drawn at first.
        const held = async (fn) => {
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleCacheRead"), read = wv._wvPeopleCacheRead;
            let go = () => {};
            const gate = new Promise((r) => { go = () => r(undefined); });
            wv._wvPeopleCacheRead = async function (...a) { await gate; return read.apply(this, a); };
            try { await fn(); }
            finally { go(); if (own) wv._wvPeopleCacheRead = read; else delete wv._wvPeopleCacheRead; }
        };
        await held(async () => {
            const old = main();
            wv._wvPeopleTabRender(win);
            await until(() => main() !== old && q("[data-wv-pp-scn='" + N.lib + "']"), "the overview, the list not read yet");
            assert.strictEqual(rowsOn(), 0, "no list yet");
            assert.deepEqual(["all", "lib", "oa"].map((p) => chip(p) && part(p)), [String(N.all), String(N.lib), String(N.oa)], "the chips");
            assert.strictEqual(chip("lib").getAttribute("aria-pressed"), "true");
            assert.isTrue(main().hasAttribute("data-wv-pp-scoped"), "Whole career is said");
        });
        await until(() => listed() && listed().length === N.lib && rowsOn(), "the list");
        assert.strictEqual(qa(".wv-pp-uhead .wv-pp-scope").length, 1, "once");
        await mouse(chip("all"));
        await drawnFor(N.all, "All");
        // Another researcher's page: no count before its own list is read.
        await held(async () => {
            await open(other);
            assert.deepEqual(qa(".wv-pp-uhead .wv-pp-scope").map(txt), [], "not the counts of the one before");
        });
        await until(() => chip("all") && part("all") === "2", "the other's own");
        // Its list become empty: the chips do not stay.
        const kept = await wv._wvPeopleCacheRead(other.id);
        try {
            await wv._wvPeopleCacheWrite(other.id, Object.assign({}, kept, { works: [], worksCount: 0 }));
            wv._wvPeopleTabRender(win);
            await until(() => !chip("all"), "no chip over an empty list");
            wv._wvPeopleTabRender(win);
            await wvT.sleep(400);   // fixed-wait: a chip that must not come back.
            assert.isNull(chip("all"), "nor at the next redraw");
        }
        finally { await wv._wvPeopleCacheWrite(other.id, kept); }
        await fresh();
    });

    it("In Your Libraries says how much of it all you have, of the years read whole when the list lacks some; in a short row its tooltip alone does", async function () {
        await fresh();
        const pct = () => chip("lib").querySelector(".wv-pp-wkpct"), tip = () => plain(chip("lib").title).split("\n");
        const share = Math.round(100 * N.lib / N.all) + "%";
        assert.strictEqual(plain(txt(pct())), share);
        assert.isTrue(seen(pct()), "in sight");
        assert.strictEqual(part("lib"), String(N.lib), "after the number");
        assert.strictEqual(tip()[1], N.lib + " of " + N.all + " publications (" + share + ")");
        assert.strictEqual(plain(chip("lib").getAttribute("aria-label")), "In Your Libraries " + N.lib + ", " + share);
        assert.isNull(chip("oa").querySelector(".wv-pp-wkpct"), "not on the other: the rest");
        // The row made narrower: the share shows only where it fits, and never moves a chip out of the row.
        const h = head(), states = new Set();
        try {
            for (let px = 1000; px >= 300; px -= 10) {
                h.style.width = px + "px";
                wv._wvPeopleScopeFit(win);
                const r = h.getBoundingClientRect(), p = pct();
                states.add(seen(p));
                assert.isAtMost(q(".wv-pp-uhead .wv-pp-scope").getBoundingClientRect().right, r.right + 1, px + ": in the row");
                assert.strictEqual(tip()[1], N.lib + " of " + N.all + " publications (" + share + ")", px + ": the tooltip says it");
            }
            assert.deepEqual([...states].sort(), [false, true], "shown and hidden by the room");
        }
        finally { h.style.width = ""; wv._wvPeopleScopeFit(win); }
        // One part alone, or a finer choice: the share stays the whole part's.
        await mouse(chip("lib"));
        await drawnFor(N.lib, "In Your Libraries");
        assert.strictEqual(plain(txt(pct())), share, "of them all, whatever is shown");
        wv._wvPeopleWfPick(win, "kind", ["pdf"], null);
        await drawnFor(N.pdf, "with a PDF");
        assert.strictEqual(plain(txt(pct())), share, "a finer choice too");
        // OpenAlex's list read in part, back to 2015 (worksall141): of the years read whole, with your two items it lacks.
        const c = await wv._wvPeopleCacheRead(rec.id);
        try {
            await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, c, { worksCount: 92, worksFrom: 2015 }));
            await fresh();
            const on = P.filter((p) => p.year > 2015), mine = on.filter((p) => p.lib).length + 2, of = on.length + 2, some = Math.round(100 * mine / of) + "%";
            await until(() => pct() && plain(txt(pct())) === some + " since 2016", "of the years read: " + (pct() && plain(txt(pct()))));
            assert.strictEqual(tip()[1], mine + " of " + of + " publications since 2016 (" + some + ")");
            assert.include(tip()[2], P.length + " of OpenAlex’s 92 publications were read, back to 2015");
            // The legend is there for what the choice does not say; in a short row it goes under the line, whose every part stays in sight.
            assert.deepEqual(qa(LIB + " .wv-pp-wklegend > span").map(txt), ["Not read from OpenAlex"]);
            const row = q(LIB + " .wv-pp-wkheadrow"), forms = [];
            for (let px = 900; px >= 200; px -= 20) {
                row.style.width = px + "px";
                const lg = q(LIB + " .wv-pp-wklegend").getBoundingClientRect(), box = q(LIB + " .wv-pp-wkheadclip").getBoundingClientRect();
                const parts = [...row.querySelectorAll(".wv-pp-wkhead > span:not(.wv-pp-wcounts), .wv-pp-wkhead > .wv-pp-wcounts > span")].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
                assert.lengthOf([...row.querySelectorAll(".wv-pp-wkhead > span:not(.wv-pp-wcounts)")], 4, "the number, the years, OpenAlex, your libraries");
                for (const b of parts) {
                    assert.isTrue(b.height > 0 && b.top >= box.top - 0.5 && b.bottom <= box.bottom + 0.5, px + ": a part is in sight, whole");
                    assert.isTrue(b.right <= lg.left + 0.5 || b.bottom <= lg.top + 0.5, px + ": not under the legend");
                    assert.isAtMost(b.right, row.getBoundingClientRect().right + 0.5, px + ": in the row");
                }
                const f = lg.top >= box.bottom - 0.5 ? "under" : "beside";
                if (forms[forms.length - 1] !== f) forms.push(f);
            }
            row.style.width = "";
            assert.deepEqual(forms, ["beside", "under"], "the legend goes under, once");
        }
        finally { await wv._wvPeopleCacheWrite(rec.id, c); await fresh(); await until(() => pct() && tip()[1] === N.lib + " of " + N.all + " publications (" + share + ")", "the list whole again"); }
    });

    it("every number of the overview is the number the list shows, whatever is chosen", async function () {
        for (const p of ["all", "lib", "oa"]) {
            await fresh();
            if (p !== "all") await mouse(chip(p));
            await drawnFor(N[p], p);
            const plus = q(LIB + " .wv-pp-cochips .wv-pp-wkplus");
            if (plus) { await mouse(plus); await until(() => q(LIB + " [data-wv-pp-wk='coauthors'][data-wv-pp-wkopen]"), "every co-author"); }
            const bars = qa(LIB + " .wv-pp-wkslot[data-wv-pp-year]").filter((s) => s.querySelector(".wv-pp-wbar"));
            const sum = bars.reduce((n, s) => n + Array.from(s.querySelectorAll(".wv-pp-wbar")).reduce((k, b) => k + Number(b.getAttribute("data-wv-pp-n")), 0), 0);
            assert.strictEqual(sum, N[p], p + ": the bars hold every paper");
            const byYear = bars.map((s) => {
                const y = s.getAttribute("data-wv-pp-year");
                return { what: "year " + y, sel: LIB + " .wv-pp-wkslot[data-wv-pp-year='" + y + "'] .wv-pp-whit", n: Array.from(s.querySelectorAll(".wv-pp-wbar")).reduce((k, b) => k + Number(b.getAttribute("data-wv-pp-n")), 0) };
            });
            const co = qa(LIB + " .wv-pp-cochip").map((c) => ({ what: c.getAttribute("data-wv-pp-coauthor"), sel: LIB + " .wv-pp-cochip[data-wv-pp-coauthor='" + c.getAttribute("data-wv-pp-coauthor") + "']", n: nOf(c) || 1 }));
            const ven = qa(LIB + " [data-wv-pp-wk='venues'] .wv-pp-wkrow").map((r, i) => ({ what: txt(r), at: ["venues", i], n: nOf(r) }));
            const col = qa(LIB + " [data-wv-pp-wk='collections'] .wv-pp-wkrow").map((r, i) => ({ what: txt(r), at: ["collections", i], n: nOf(r) }));
            assert.isAbove(byYear.length, 5, p); assert.isAbove(co.length, 9, p); assert.isAbove(ven.length, 4, p);
            if (p === "oa") assert.strictEqual(col.length, 0, "papers only on OpenAlex are in no collection"); else assert.strictEqual(col.length, 3);
            // One order in every choice: the most papers first, then by name.
            for (const [what, l] of /** @type {Array<[string, any[]]>} */ ([["co-authors", co.map((x) => [x.what, x.n])], ...["venues", "collections"].map((k) => [k, qa(LIB + " [data-wv-pp-wk='" + k + "'] .wv-pp-wkrow").map((r) => [txt(r.querySelector(".wv-pp-wkname")), nOf(r)])])])) {
                const key = (s) => String(s).toLowerCase();
                assert.deepEqual(l, l.slice().sort((a, b) => (b[1] - a[1]) || (key(a[0]) < key(b[0]) ? -1 : 1)), p + ": the order of the " + what);
            }
            const bad = [];
            for (const x of /** @type {any[]} */ ([...byYear, ...co, ...ven, ...col])) {
                const el = () => (x.sel ? q(x.sel) : qa(LIB + " [data-wv-pp-wk='" + x.at[0] + "'] .wv-pp-wkrow")[x.at[1]]);
                const at = () => until(el, p + ", " + x.what + ": on the page");
                await mouse(await at());
                const ok = await wvT.waitFor(() => (listed() && listed().length === x.n ? true : null), 1500, 20);
                if (!ok) bad.push(x.what + " says " + x.n + ", the list shows " + (listed() || []).length);
                await mouse(await at());
                await until(() => listed() && listed().length === N[p], p + ", " + x.what + ": clicked again");
            }
            assert.deepEqual(bad, [], p);
        }
    });

    it("a co-author who signs fifth counts, with papers in your libraries and with papers only on OpenAlex", async function () {
        await fresh();
        const fifth = P.filter((p) => p.co.length > 2 && p.co.indexOf(p.co[p.co.length - 1]) >= 2);
        const k = fifth.find((p) => !p.lib).co.slice(-1)[0], key = CO[k].join(", ");
        const plus = q(LIB + " .wv-pp-cochips .wv-pp-wkplus");
        if (plus) await mouse(plus);
        for (const p of ["all", "oa"]) {
            if (p !== "all") await mouse(chip(p));
            await drawnFor(N[p], p);
            const want = P.filter((x) => x.co.includes(k) && (p === "all" || !x.lib)).length + (p === "all" && [0, 9].includes(k) ? 1 : 0);
            assert.strictEqual(nOf(q(LIB + " .wv-pp-cochip[data-wv-pp-coauthor='" + key + "']")) || 1, want, p + ": " + key);
        }
    });

    it("the chips and the funnel's Library criterion are one: both ways, a finer choice said as it is; Alt+click hides; All clears; the keyboard stays", async function () {
        await fresh();
        await mouse(chip("lib"));
        await drawnFor(N.lib, "In Your Libraries");
        assert.deepEqual(kinds(), [["nopdf", "pdf"], []]);
        assert.strictEqual(chip("lib").getAttribute("aria-pressed"), "true");
        assert.strictEqual(chip("lib").dataset.selected, "true");
        assert.strictEqual(says(), "Library is In Your Libraries", "the list's chip in the same words");
        assert.isTrue(q("[data-wv-pp-wfunnel]").classList.contains("wv-pp-funnel-active"), "the funnel's dot");
        assert.isNull(q(LIB + " .wv-pp-wklegend"), "one part: no legend");
        assert.isNull(q(LIB + " .wv-pp-wbar-oa"), "nor a second colour");
        await mouse(chip("lib"));
        await drawnFor(N.all, "the same again");
        await mouse(chip("oa"), { altKey: true });
        await drawnFor(N.lib, "Alt+click hides");
        assert.deepEqual(kinds(), [[], ["web"]]);
        assert.strictEqual(chip("oa").dataset.excluded, "true");
        assert.strictEqual(says(), "Library is not Only Online");
        await mouse(chip("oa"));
        await drawnFor(N.all, "a click on the hidden one brings it back");
        assert.deepEqual(kinds(), [[], []]);
        await mouse(chip("oa"), { altKey: true });
        await drawnFor(N.lib, "hidden again");
        await mouse(chip("all"));
        await drawnFor(N.all, "All");
        assert.deepEqual(kinds(), [[], []]);
        // From the funnel: the papers with a PDF only.
        wv._wvPeopleWfPick(win, "kind", ["pdf"], null);
        await drawnFor(N.pdf, "with a PDF");
        assert.strictEqual(plain(part("lib")), String(N.lib), "its number stays");
        assert.include(plain(chip("lib").title), "Shown now: " + N.pdf + " of " + N.lib);
        assert.strictEqual(says(), "Library is In your libraries, with its PDF", "a mark alone in its own words");
        assert.strictEqual(chip("lib").getAttribute("aria-pressed"), "mixed");
        assert.lengthOf(chip("lib").querySelectorAll(".wv-pp-scmark"), 1, "its one mark");
        await mouse(chip("lib"));
        await drawnFor(N.lib, "the whole part");
        await mouse(chip("all"));
        await drawnFor(N.all, "All again");
        chip("oa").focus();
        chip("oa").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        await drawnFor(N.oa, "Enter");
        assert.strictEqual(doc.activeElement, chip("oa"), "the keyboard on the same chip");
        await mouse(chip("all"));
    });

    it("the figures stay while a part is chosen; the Notes tab hides the chips, the list's own chip says the choice", async function () {
        await fresh();
        assert.isFalse(main().hasAttribute("data-wv-pp-scoped"));
        await mouse(chip("lib"));
        await drawnFor(N.lib, "In Your Libraries");
        assert.isTrue(main().hasAttribute("data-wv-pp-scoped"));
        assert.isTrue(seen(q(".wv-pp-idfig")), "the figures, of all the works (their tooltip says so: people-idfigs.spec.js)");
        wv._wvPeopleUtabSet(win, "notes");
        await until(() => !seen(chip("lib")), "no chips over the notes");
        assert.strictEqual(listed().length, N.lib, "the list keeps the choice");
        assert.isTrue(seen(q("[data-wv-pp-wfkey='kind'][data-state='in']")), "the list's own chip says it");
        wv._wvPeopleUtabSet(win, "overview");
        await until(() => seen(chip("lib")), "the chips back");
        assert.strictEqual(chip("lib").getAttribute("aria-pressed"), "true");
        await mouse(chip("all"));
    });

    it("another researcher keeps the choice, as the list's Library criterion; an old lookup says its papers count with three authors; a researcher never looked up has no chips", async function () {
        await fresh();
        await mouse(chip("oa"));
        await drawnFor(N.oa, "Only Online");
        await open(other);
        await until(() => chip("oa") && total() === 2, "the other's papers");
        assert.strictEqual(chip("oa").getAttribute("aria-pressed"), "true", "kept");
        assert.strictEqual(q(LIB + " [data-wv-pp-scshort]").getAttribute("data-wv-pp-scshort"), "1");
        assert.include(plain(q(LIB + " [data-wv-pp-scshort]").title), "first three authors");
        await mouse(chip("all"));
        await open(bare);
        await until(() => q(LIB) && !q("[data-wv-pp-scwait]") && q(LIB).childElementCount, "the block of a researcher never looked up");
        assert.isNull(chip("all"), "nothing to choose");
        await fresh();
    });

    const tabs = () => [...head().querySelectorAll("[role='tablist'] [role='tab']")];
    /** Two sources with another PhD year each: the page has its third tab, Sources disagree; `on` false: gone again. */
    const third = async (on) => {
        const L = (value, source) => ({ fact: "phd.year", value, source, status: source === "orcid" ? "confirmed" : "suggested", url: "https://" + source + ".example/x", date: "2026-12-20" });
        rec.lines = rec.lines.filter((l) => l.fact !== "phd.year");
        if (on) rec.lines.push(L("1992", "orcid"), L("1993", "wikidata"));
        await wv._wvPeopleSave([rec]);
        await fresh();
        assert.deepEqual(tabs().map((t) => t.getAttribute("data-wv-pp-ptabof")), on ? ["overview", "notes", "disagree"] : ["overview", "notes"], "the tabs");
    };
    /** The upper right column `px` wide, as when its handle is dragged (its tabs are drawn by its width); 0: as it was. */
    const column = (px) => { const t = /** @type {HTMLElement} */ (head().closest(".wv-pp-track-main")); t.style.minWidth = t.style.maxWidth = px ? px + "px" : ""; };
    /** The tabs and the chips: inside the row, none over another; the long tab's name whole while the chips are beside it. */
    const rowHolds = (what) => {
        const h = head(), r = h.getBoundingClientRect(), how = h.getAttribute("data-wv-pp-scw");
        const parts = [...tabs(), ...["all", "lib", "oa"].map(chip)].filter(seen).map((e) => e.getBoundingClientRect());
        assert.strictEqual(parts.length, tabs().length + 3, what + ": all there");
        for (const b of parts) { assert.isAtMost(b.right, r.right + 1, what + " " + how + ": in the row"); assert.isAtLeast(b.left, r.left - 1, what + ": in the row"); }
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
            const a = parts[i], b = parts[j];
            assert.isFalse(a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5, what + " " + how + ": one over another");
        }
        for (const t of tabs()) { const lab = t.querySelector(".wv-pp-ptablab"); if (seen(lab)) assert.isAtMost(lab.scrollWidth, lab.clientWidth + 1, what + " " + how + ": \"" + txt(lab) + "\" whole"); }
        return how;
    };

    it("with the third tab, Sources disagree: the same row at every width: the chips lose their words, then the tab its name, then the chips take a line of their own; right again after another tab", async function () {
        const got = [];
        try {
            await third(true);
            for (const w of [1720, 1300, 1000, 760, 640]) {
                win.resizeTo(w, 1250);
                await wvT.sleep(400);   // fixed-wait: the layout and its ResizeObserver.
                await fresh();
                got.push(win.innerWidth + " " + Math.round(head().clientWidth) + " " + rowHolds(String(w)));
            }
            win.resizeTo(1720, 1250);
            await wvT.sleep(400);   // fixed-wait: the layout and its ResizeObserver.
            await fresh();
            const forms = [];
            for (let px = 1000; px >= 260; px -= 20) {
                column(px);
                await wvT.sleep(120);   // fixed-wait: its ResizeObserver.
                const at = rowHolds(px + " px"), lab = tabs()[2].querySelector(".wv-pp-ptablab");
                assert.isTrue(at !== "line" || !seen(lab), px + ": the chips change line last");
                const how = at === "marks" && !seen(lab) ? "tight" : at;   // a narrow column has it without its name already
                if (forms[forms.length - 1] !== how) forms.push(how);
            }
            assert.deepEqual(forms, ["words", "marks", "tight", "line"], "one after the other");
            // Made wide while Sources disagree is on screen: the words are back with the Overview.
            wv._wvPeopleUtabSet(win, "disagree");
            assert.strictEqual(win.getComputedStyle(chip("all")).visibility, "hidden", "the chips are the Overview's: their place kept, not seen");
            column(1000);
            await wvT.sleep(200);   // fixed-wait: its ResizeObserver.
            wv._wvPeopleUtabSet(win, "overview");
            assert.strictEqual(rowHolds("back, wide"), "words");
            wv._wvPeopleUtabSet(win, "notes");
            column(300);
            await wvT.sleep(200);   // fixed-wait: its ResizeObserver.
            wv._wvPeopleUtabSet(win, "overview");
            assert.strictEqual(rowHolds("back, narrow"), "line");
            column(0);
            Zotero.debug("[wv-scope] three tabs, widths: " + got.join(", "));
        }
        finally { win.resizeTo(1720, 1250); await wvT.sleep(400); await third(false); }   // fixed-wait: the layout.
    });

    it("the words go when the row is short, then the chips take a line of their own; nothing over the edge or over another", async function () {
        const got = [];
        try {
            for (const w of [1720, 1300, 1000, 760, 600]) {
                win.resizeTo(w, 1250);
                await wvT.sleep(400);   // fixed-wait: the layout and its ResizeObserver.
                await fresh();
                const how = rowHolds(String(w));
                got.push(win.innerWidth + " " + how);
                assert.strictEqual(seen(chip("lib").querySelector(".wv-pp-scword")), how === "words", w + ": the words");
                assert.isTrue(seen(chip("lib").querySelector(".wv-scope-count-n")), w + ": the numbers stay");
            }
            // The row alone made narrower (a third tab, the column dragged): the words go, then the line of its own; back.
            await fresh();
            const h = head(), forms = [];
            const at = async (px) => {
                h.style.width = px + "px";
                await wvT.sleep(200);   // fixed-wait: its ResizeObserver.
                const how = h.getAttribute("data-wv-pp-scw"), a = h.querySelector("[role='tab']").getBoundingClientRect(), c = chip("all").getBoundingClientRect();
                if (forms[forms.length - 1] !== how) forms.push(how);
                assert.strictEqual(c.bottom <= a.top + 1, how === "line", px + " " + how + ": a line of its own over the tabs");
                assert.isTrue(["all", "lib", "oa"].every((p) => seen(chip(p).querySelector(".wv-scope-count-n"))), px + ": the numbers");
                assert.isAtMost(chip("oa").getBoundingClientRect().right, h.getBoundingClientRect().right + 1, px + ": in the row");
            };
            // Where each form starts depends on the font: narrower by 30 px at a time, then wider again.
            // Down to where the line of its own has come, and two steps more: under 300 px with a narrow font (GitHub's Windows).
            const widths = [];
            for (let px = 1050; px >= 120 && forms[forms.length - 1] !== "line"; px -= 30) { widths.push(px); await at(px); }
            for (const px of [1, 2].map((i) => widths[widths.length - 1] - 30 * i)) { widths.push(px); await at(px); }
            for (const px of widths.slice(0, -1).reverse()) await at(px);
            assert.deepEqual(forms, ["words", "marks", "line", "marks", "words"]);
            h.style.width = "";
            Zotero.debug("[wv-scope] widths: " + got.join(", "));
        }
        finally { win.resizeTo(1720, 1250); await wvT.sleep(400); }   // fixed-wait: the layout.
    });

    it("pictures (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "scope-shots"); } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme";
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        const shot = async (name) => {
            await wvT.sleep(400);   // fixed-wait: the theme's repaint.
            const r = root().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), r.width, r.height), 2, "white");
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + ".png"), new Uint8Array(await blob.arrayBuffer()));
        };
        try {
            for (const w of [1720, 1000, 640]) {
                win.resizeTo(w, 1250);
                await wvT.sleep(500);   // fixed-wait: the layout.
                for (const p of ["all", "lib", "oa"]) {
                    await fresh();
                    if (p !== "all") await mouse(chip(p));
                    await drawnFor(N[p], p);
                    for (const dark of w === 1720 || p === "all" ? [0, 1] : [0]) {
                        Services.prefs.setIntPref(DARK, dark);
                        await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50);
                        await shot(w + "-" + p + "-" + (dark ? "dark" : "light"));
                    }
                    Services.prefs.setIntPref(DARK, 0);
                }
            }
            // The narrowest forms, the column made narrower.
            for (const [name, px] of /** @type {Array<[string, number]>} */ ([["narrow-marks", 440], ["narrow-line", 300]])) {
                win.resizeTo(1720, 1250);
                await wvT.sleep(400);   // fixed-wait: the layout.
                await fresh();
                await mouse(chip("lib"));
                await drawnFor(N.lib, name);
                const up = /** @type {HTMLElement} */ (head().parentElement);
                up.style.maxWidth = px + "px";
                await wvT.sleep(300);   // fixed-wait: its ResizeObserver.
                await shot(name + "-light");
                up.style.maxWidth = "";
            }
            // The row with its third tab, Sources disagree, at the three widths, both themes; then the column at 560, 470 and 300 px.
            await third(true);
            for (const [w, px] of [[1720, 0], [1000, 0], [640, 0], [1720, 560], [1720, 470], [1720, 300]]) {
                win.resizeTo(w, 1250);
                await wvT.sleep(500);   // fixed-wait: the layout.
                await fresh();
                column(px);
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50);
                    await shot("three-tabs-" + (px ? "column-" + px : w) + "-" + (dark ? "dark" : "light"));
                    rowHolds("the picture " + w + " " + px);
                }
                Services.prefs.setIntPref(DARK, 0);
                column(0);
            }
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            win.resizeTo(1720, 1250);
            await wvT.sleep(300);   // fixed-wait: the layout.
            await third(false);
        }
    });
});
