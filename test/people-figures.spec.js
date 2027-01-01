/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// Nothing between the search field of a researcher's list and its column headings (ptoolsline360; MJT 2026-12-29 23:16: "Bad design",
// "the position of the search box in the researcher tab is wrong"): the citation figures, how many publications are not in OpenAlex
// and how far the list was read were a line there. On the page they are at the Overview's head, the figures a small table; a list
// without an Overview (the Grants, the Publications' own window) says them on the tabs' line or at its foot. The numbers of
// people-ptools.ts alone: test/unit/people-ptools.unit.ts. An invented researcher; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/figures/<state>-<light|dark>-z<major>.png, on a tree of before too.

describe("Weavero — Researchers: a list's search field stands right on its column headings", function () {
    this.timeout(180000);
    let wv, lib, win, saved, unroom = null;
    const undo = [], launched = [];
    const DARK = "ui.systemUsesDarkTheme", ID = "p-fig-1", ORCID = "0000-0002-1825-0097", OA = "A5088360001", GS = "wvFigAAAAAAJ", D = "2026-12-22";
    const PREFS = ["weavero.people.psplit.state", "weavero.people.psplit"], WIDTHS = [1500, 1000, 620];
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\s+/g, " ").trim();
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const R = (el) => el.getBoundingClientRect();
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 10000, 40).then((r) => assert.isOk(r, typeof what === "function" ? what() : what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const main = () => q(".wv-pp-main[data-wv-pp-record='" + ID + "']");
    const figs = (s) => q("[data-wv-pp-sec='ids'] .wv-pp-idfig" + (s || ""));   // on their sources' rows (people-idfigs.spec.js)
    const FIRST = { works: ".wv-pp-wtable", tree: ".wv-pp-treepane .wv-pp-lt-row", grants: ".wv-pp-gtable" };
    const WORKS = 60, OWN = 3;

    const wide = async (px) => { wvT.pageWidth(win, px); await wvT.sleep(450); };   // fixed-wait: the container queries, the tools' fit, the table's own.
    /** The pixels between the line that holds the tools of `tab` in `sec` and the headings of its list, and what the tools stand on. */
    const between = (sec, tab, list) => {
        const tb = sec.querySelector(".wv-pp-ptool[data-wv-pp-toolsof='" + tab + "']"), line = sec.querySelector(":scope > .wv-pp-sectitle");
        assert.isTrue(seen(tb) && seen(list), "fixture: the tools and the list of " + tab);
        const on = tb.parentElement === line;
        return { gap: Math.round((R(list).top - R(on ? line : tb).bottom) * 10) / 10, on };
    };
    const words = (sec) => Array.from(sec.querySelectorAll(".wv-pp-stats, .wv-pp-wread:not([hidden]), [data-wv-pp-nooa].wv-pp-muted")).filter(seen);
    const shot = async (state, w = win, el = main) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "figures");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(450);   // fixed-wait: the theme settles before the picture.
            const r = R(el());
            const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(r.left, r.top, r.width, r.height), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(300);   // fixed-wait: the theme of before.
    };
    const fresh = async (tab = "works") => {
        for (const p of PREFS) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        const v = wv._wvPeopleViewOf(win);
        if (v) v.ptab = null;
        wv._wvPeopleTabOpen(win, { personID: ID });
        wv._wvPeopleTabRender(win);
        await until(() => main() && seen(q(".wv-pp-wtable .row")) && qa(".wv-pp-stats").length === 3, "the page, with the figures of three sources");
        wv._wvPeoplePtabSet(win, tab);
        await until(() => seen(q(FIRST[tab])), tab + ": its content");
        await wvT.sleep(250);   // fixed-wait: the tools' fit after the tab's first drawing.
    };
    const popped = async () => {
        const w = wv._wvPpPopOpen(win);
        await until(() => w._wvPpPopReady && w.document.querySelector(".wv-pp-wtable .row") && w.document.querySelectorAll(".wv-pp-stats").length === 3, "the window, with the figures of three sources");
        return w;
    };
    const back = async (w) => { wv._wvPpPopClose(win); await until(() => w.closed && seen(q(".wv-pp-wtable .row")), "the list back in the page"); };
    const winTo = async (w, px) => {
        await until(() => { if (Math.abs(w.innerWidth - px) < 4) return true; w.resizeTo(px + w.outerWidth - w.innerWidth, 720); return false; }, "the window " + px + " px wide");
        await wvT.sleep(400);   // fixed-wait: as the page's.
    };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeoplePtabSet", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleCacheWrite", "_wvPeopleViewOf", "_wvPeoplePsplitSet", "_wvPpPopOpen", "_wvPpPopClose"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, Math.max(win.outerWidth, 1800), Math.max(win.outerHeight, 1050));
        stub("_wvPeopleGet", async () => ({}));
        stub("_launchURL", (u) => { launched.push(u); });
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        const r = lib.wvPpNewRecord(ID, "Thoranel", "Mette-Jane"), mine = (fact, value) => ({ fact, value, source: "me", status: "chosen", date: D });
        r.followed = true;
        r.check = false;
        r.lines = [mine("orcid", ORCID), mine("openalex", OA), mine("scholar", GS),
            ...[["advisor", "Ansel Orr", "2006"], ["student", "Brandvold, Teo", "2014"], ["student", "Idowu-Hale, Bram", "2016"]].map(([k, value, years]) => ({ fact: "link." + k, value, years, source: "orcid", status: "confirmed", date: D }))];
        db.people.push(r);
        const VEN = ["Journal of Imaginary Flows", "Annals of Small Drops", "Transactions on Pebbles"], CO = ["Ze Bee", "Ola Cee", "Osric Quillfeather"];
        await wv._wvPeopleCacheWrite(ID, { v: 1, date: D + "T07:00:00.000Z",
            raw: { openalex: { [OA]: { id: "https://openalex.org/" + OA, cited_by_count: 7204, summary_stats: { h_index: 38, i10_index: 84 } } } }, worksCount: WORKS,
            works: Array.from({ length: WORKS }, (_x, i) => ({ id: "W99360" + (100 + i), doi: "10.5555/wv-fig-" + i, title: "WV-TEST fig paper on drops, number " + (i + 1), year: 2025 - (i % 24), venue: VEN[i % 3], authors: ["Mette-Jane Thoranel", CO[i % 3]], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: 400 - 6 * i })),
            s2: { id: "88360001", name: "", url: "https://www.semanticscholar.org/author/88360001", h: 36, cites: 6900, papers: 58, date: "2026-12-20" },
            scholar: { user: GS, name: "Mette-Jane Thoranel", h: 41, i10: 97, cites: 8120, date: "2026-12-21" },
            epmc: { date: D, by: ORCID, total: OWN, from: 0, works: Array.from({ length: OWN }, (_x, i) => ({ src: "MED", id: "4900000" + i, doi: "10.5555/wv-fig-own-" + i, pmid: "4900000" + i, title: "WV-TEST fig found elsewhere " + (i + 1), year: 2021 - i, venue: "Annals of Small Drops", by: "Thoranel MJ", pre: false })) },
            grants: Array.from({ length: 40 }, (_x, i) => ({ id: "G36" + i, name: "Invented grant on films number " + (i + 1), no: "N-" + (1000 + i), by: "Ministry of Weather", n: 1 + (i % 5) })),
            awards: { date: D, oa: [OA], orcid: ORCID, read: 200, total: 320, from: 2009 } });
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wvT.pageWidth(win, 0); } catch (e) {}
        try { if (wv._wvPpPopOf(win)) wv._wvPpPopClose(win); } catch (e) {}
        for (const p of PREFS) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    for (const tab of ["works", "grants"]) {
        it("the " + (tab === "works" ? "Publications, with the figures of three sources" : "Grants, read in part") + ": the headings right under the line of the search field, wide and narrow", async function () {
            await fresh(tab);
            const told = [];
            try {
                for (const px of WIDTHS) {
                    await wide(px);
                    const at = between(q(".wv-pp-bpane"), tab, q(FIRST[tab]));
                    told.push(px + " px: " + at.gap + (at.on ? "" : " under the tabs"));
                }
                for (const t of told) assert.isAtMost(Number(/: (-?[\d.]+)/.exec(t)[1]), 10, "nothing between the tools' line and the headings -- " + told.join(", "));
            }
            finally { wvT.pageWidth(win, 0); }
        });
    }

    it("the family tree: the same", async function () {
        await fresh("tree");
        try { for (const px of WIDTHS) { await wide(px); assert.isAtMost(between(q(".wv-pp-bpane"), "tree", q(FIRST.tree)).gap, 14, px + " px"); } }
        finally { wvT.pageWidth(win, 0); }
    });

    it("the Publications in their own window: the same; its figures are there, the page's stay on their rows", async function () {
        await fresh();
        const w = await popped();
        try {
            const sec = () => w.document.querySelector("[data-wv-pp-sec='works']"), told = [];
            for (const px of [1400, 1000, 620]) {
                await winTo(w, px);
                const list = sec().querySelector(".wv-pp-wtable"), at = between(sec(), "works", list), all = words(sec());
                told.push(px + " px: " + at.gap);
                assert.isAtMost(at.gap, 10, "nothing between the tools' line and the headings -- " + told.join(", "));
                assert.lengthOf(all.filter((e) => e.classList.contains("wv-pp-stats")), 3, px + " px: the three sources");
                const footed = Array.from(sec().querySelectorAll(".wv-pp-tfoot .wv-pp-stats"));
                for (const k of footed.length ? ["h", "i10", "cites"] : []) {
                    const ends = footed.map((r) => r.querySelector("[data-wv-pp-stat='" + k + "']")).filter(Boolean).map((e) => R(e).right);
                    assert.isAtMost(Math.max(...ends) - Math.min(...ends), 1, px + " px: " + k + " of each source under the others' " + ends);
                }
                const L = R(list), title = R(sec().querySelector(":scope > .wv-pp-sectitle"));
                for (const e of all) {
                    assert.isTrue(R(e).bottom <= title.bottom + 0.5 || R(e).top >= L.bottom - 0.5, px + " px: on the title's line or at the list's foot: " + plain(e.textContent));
                    assert.isTrue(R(e).bottom <= w.innerHeight + 0.5 && R(e).left >= L.left - 1, px + " px: in the window");
                }
            }
            await until(() => qa("[data-wv-pp-sec='ids'] .wv-pp-idfig").filter(seen).length === 3, "the page's own, on their sources' rows");
        }
        finally { await back(w); }
    });

    it("how many are not in OpenAlex stands beside the count; a part chosen: the number of the whole list goes; the figures stay through each redraw, the keys with them", async function () {
        await fresh();
        const no = () => q(".wv-pp-overview .wv-pp-wkhead [data-wv-pp-nooa]");
        assert.strictEqual(plain(no().textContent), "+ " + OWN + " not in OpenAlex");
        assert.include(no().title, "Europe PMC", "where from, in its tooltip");
        const chip = (p) => q(".wv-pp-scope [data-wv-pp-part='" + p + "']");
        figs(".wv-pp-gs").focus();
        chip("oa").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win }));
        await until(() => main().hasAttribute("data-wv-pp-scoped") && !seen(no()), "a part");
        assert.isFalse(seen(no()), "not beside the number of one part");
        assert.lengthOf(qa(".wv-pp-idfig").filter(seen), 3);
        chip("all").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win }));
        await until(() => !main().hasAttribute("data-wv-pp-scoped") && seen(no()), "all again");
        figs(".wv-pp-gs").focus();
        wv._wvPeoplePaneWorksRedraw(win, q(".wv-pp-overview [data-wv-pp-libitems]"), ID);
        assert.strictEqual(win.document.activeElement, figs(".wv-pp-gs"), "the block drawn again: the keys where they were");
        const was = figs();
        wv._wvPeopleTabRender(win);
        assert.lengthOf(qa(".wv-pp-idfig"), 3, "the page drawn again: at once, not once the list is read");
        await until(() => figs() && figs() !== was && seen(q(".wv-pp-wtable .row")), "and the new ones after");
        assert.lengthOf(qa(".wv-pp-idfig"), 3);
    });

    const SRC = { openalex: "[data-wv-pp-metrics]", s2: ".wv-pp-s2", scholar: ".wv-pp-gs" };

    it("the page drawn again whole: a source's link that has the keys has them after", async function () {
        await wide(1500);
        await fresh();
        const lost = [];
        for (const k of Object.keys(SRC)) {
            const was = figs(SRC[k]), page = main();
            was.focus();
            assert.strictEqual(win.document.activeElement, was, "fixture: the keys on " + k);
            wv._wvPeopleTabRender(win);
            await until(() => main() && main() !== page && seen(q(".wv-pp-wtable .row")) && figs(SRC[k]) && figs(SRC[k]) !== was && qa(".wv-pp-stats").length === 3, k + ": drawn again, the list and the figures");
            await wvT.sleep(150);   // fixed-wait: the end of the list's drawing.
            if (win.document.activeElement !== figs(SRC[k])) lost.push(k);
        }
        assert.deepEqual(lost, [], "the keys lost");
    });

    it("more of OpenAlex's list read: the keys stay on its link, made anew with the new figures", async function () {
        await fresh();
        const box = qa(".wv-pp-bpane *").find((e) => typeof e._wvWorksMore === "function"), was = figs(SRC.openalex);
        assert.isOk(box, "fixture: the list that can grow");
        was.focus();
        assert.strictEqual(win.document.activeElement, was, "fixture: the keys on it");
        await box._wvWorksMore();
        assert.notStrictEqual(figs(SRC.openalex), was, "fixture: made anew");
        assert.strictEqual(win.document.activeElement, figs(SRC.openalex));
    });

    it("pictures: the page wide, narrow, with its Overview folded, a part chosen, the Grants, the window", async function () {
        // Without WV_TEST_OUT the same states are gone through and waited for; shot() writes no picture.
        await fresh();
        try {
            await wide(1500); await shot("page-wide");
            await wide(1000); await shot("page-1000");
            await wide(620); await shot("page-narrow");
            await wide(1500);
            wv._wvPeoplePsplitSet(win, "max");
            await wvT.sleep(400);   // fixed-wait: the fold's layout.
            await shot("page-folded");
            wv._wvPeoplePsplitSet(win, "");
            q(".wv-pp-scope [data-wv-pp-part='oa']").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win }));
            await until(() => main().hasAttribute("data-wv-pp-scoped"), "a part");
            await shot("page-part");
            q(".wv-pp-scope [data-wv-pp-part='all']").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win }));
            await fresh("grants");
            await wide(1500); await shot("grants-wide");
            await wide(620); await shot("grants-narrow");
            await fresh("tree");
            await wide(1000); await shot("tree-1000");
        }
        finally { wvT.pageWidth(win, 0); wv._wvPeoplePsplitSet(win, ""); }
        await fresh();
        const w = await popped();
        try { for (const px of [1100, 620]) { await winTo(w, px); await shot("window-" + px, w, () => w.document.querySelector(".wv-pp-popwin")); } }
        finally { await back(w); }
    });
});
