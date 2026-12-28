/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Overview's chart (src/modules/connections-overview.ts) with a few very old works in it: they are one bar at the left, the axis
// cut after it, and the years that follow keep an even scale (oldbar357, MJT 2026-12-27: "The very old papers make the timeline
// difficult to read"). The rule is the Year filter's (lib/conn-filter.ts wvCfOldest; test/unit/conn-filter.unit.ts has its numbers).
//
// All invented: P (Quillmere 2012) has a PDF that prints 34 references of 1882 to 2012, four of them before 1993; 186 works of
// 2012 to 2026 cite it on OpenAlex (a stub, wv._wvPeopleGet). NEAR (Rostrand 2012) has the same without the four.

describe("Weavero — the Overview's bar of the oldest works", function () {
    this.timeout(240000);
    const CONN = "weavero-connections", PREF = "weavero.itemPaneConnections", ONLINE = "weavero.citedByOnlineAuto", DARK = "ui.systemUsesDarkTheme";
    const REFS = { 1882: 1, 1963: 1, 1981: 1, 1990: 1, 1993: 1, 1994: 1, 1995: 2, 1997: 1, 1998: 1, 1999: 1, 2000: 1, 2002: 3, 2003: 2, 2004: 1, 2005: 2, 2006: 1, 2008: 1, 2009: 1, 2010: 1, 2011: 6, 2012: 4 };
    const CITING = { 2012: 7, 2013: 7, 2014: 12, 2015: 10, 2016: 16, 2017: 19, 2018: 13, 2019: 19, 2020: 10, 2021: 18, 2022: 10, 2023: 13, 2024: 11, 2025: 8, 2026: 13 };
    const made = [], saved = [];
    let wv, L, win, zp, P, NEAR, pane, had;

    /** `n` made-up family names, each once: two syllables of three lists. */
    const NAMES = [];
    for (const a of ["Bran", "Cor", "Del", "Fen", "Gar", "Hol"]) for (const b of ["wick", "mere", "stow", "by", "thorpe", "ling", "grave", "combe"]) NAMES.push(a + b);
    const list = (o) => Object.entries(o).flatMap(([y, n]) => Array.from({ length: Number(n) }, () => Number(y)));
    const refs = (years) => years.map((y, i) => [NAMES[i] + ", J. & Second, K. " + y + " Notes on splashes of kind " + NAMES[i].toLowerCase() + ".", "J. Test Mech. " + (100 + i) + ", 1-" + (2 + i) + "."]);
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of ["We study drops [2] and films [4], as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."]) { p1 += put(72, y, 10, t); y -= 14; }
        // Two pages of references, as many as a page holds on each.
        const pages = [p1];
        for (let i = 0; i < entries.length; i += 24) {
            let p = i ? "" : put(72, 740, 12, "References");
            y = 715;
            entries.slice(i, i + 24).forEach(([a, c], k) => { p += put(72, y, 9, "[" + (i + k + 1) + "]") + put(90, y, 9, a); y -= 11; p += put(90, y, 9, c); y -= 15; });
            pages.push(p);
        }
        const first = 4, objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_, i) => (first + i) + " 0 R").join(" ") + "] /Count " + pages.length + " >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            ...pages.map((_, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (first + pages.length + i) + " 0 R >>"),
            ...pages.map((p) => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream")];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function paper(name, doi, years) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", "Splashes seen by " + name);
        it.setField("date", "2012");
        it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        const path = PathUtils.join(PathUtils.tempDir, "wv-oldbar-" + it.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(it.getField("title"), refs(years)));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
        return it;
    }

    const until = (f, what, now) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, 30000, 50).then((r) => { assert.isOk(r, what + (now ? ", not " + now() : "")); return r; });
    const text = (el) => (el ? String(el.textContent).replace(/[\u2066-\u2069]/g, "").trim() : null);
    const sec = () => Array.from(zp.itemPane.querySelectorAll("item-details item-pane-custom-section")).find((s) => String(s.dataset.pane).endsWith("-" + CONN));
    const q = (x) => { const s = sec(); return s && s.querySelector(".wv-conn-over " + x); }, all = (x) => Array.from(sec().querySelectorAll(".wv-conn-over " + x));
    const slots = () => all(".wv-pp-wkslot"), span = (g) => g.getAttribute("data-wv-pp-year") + "-" + g.getAttribute("data-wv-pp-year-to"), n = (g) => Number(g.getAttribute("data-wv-pp-n"));
    const at = (g) => g.querySelector(".wv-pp-whit").getBoundingClientRect(), places = () => slots().map((g) => Math.round(at(g).left - q(".wv-co-plot").getBoundingClientRect().left)).join();
    const count = (k) => text(sec().querySelector('.wv-conn-kind[data-kind="' + k + '"] .wv-conn-count'));
    const chosen = () => { const l = sec().querySelector(".wv-chosen"); return l && Array.from(l.querySelectorAll(".wv-filter-chip")).map((c) => (c.dataset.excluded ? "-" : "") + (text(c.querySelector(".wv-chip-value")) || c.title)).join(" "); };
    const press = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const clear = async () => { press(sec().querySelector(".wv-chosen-clear")); await until(() => !sec().querySelector(".wv-chosen-clear") && slots().length, "let go", chosen); };
    const wide = async (px) => { pane.setAttribute("width", String(px)); pane.style.width = px + "px"; const was = () => q(".wv-pp-wkchart").getAttribute("data-wv-pp-w"); let w = "", same = 0; await until(() => { const now = was(); same = now === w ? same + 1 : 0; w = now; return same > 8; }, px + " px: drawn"); };
    async function shown(it) { await zp.selectItem(it.id); await until(() => count("references") && slots().reduce((s, g) => s + n(g), 0) === (it === P ? 220 : 216), "all of its works", () => count("references") + ", " + count("citing") + ", " + (slots().reduce((s, g) => s + n(g), 0))); }
    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "oldbar");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            sec().scrollIntoView({ block: "start" });
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = sec().querySelector(".wv-conn-over").getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    before(async function () {
        made.length = 0;
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvPeopleGet", "_wvCbPass", "_wvRefsFlush", "_wvCbKeptForget", "_wvRefsIndexEnsure"]) wvT.method(m);
        win = Zotero.getMainWindow();
        zp = win.ZoteroPane;
        pane = win.document.getElementById("zotero-item-pane");
        had = [pane.getAttribute("width"), pane.style.width];
        for (const p of [PREF, PREF + ".folded", PREF + ".shown", ONLINE, "weavero.suggestedTab"]) saved.push([p, Zotero.Prefs.get(p)]);
        Zotero.Prefs.set("weavero.suggestedTab", false);
        Zotero.Prefs.set(ONLINE, true);
        Zotero.Prefs.set(PREF + ".folded", "");
        Zotero.Prefs.set(PREF + ".shown", "");
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        P = await paper("Quillmere", "10.5555/wv-oldbar-1", list(REFS));
        NEAR = await paper("Rostrand", "10.5555/wv-oldbar-2", list(REFS).filter((y) => y >= 1993));
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        const works = (k) => list(CITING).map((y, i) => ({ id: "https://openalex.org/W79" + k + (1000 + i), doi: "https://doi.org/10.5555/wv-oldbar-" + k + "-" + i, display_name: "A later study number " + i + " of drops", publication_year: y,
            primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [{ author: { display_name: "Ann " + NAMES[i % NAMES.length] } }] }));
        wv._wvPeopleGet = async (url) => {
            const u = decodeURIComponent(url), m = /doi:.*wv-oldbar-([12])/.exec(u), c = /cites:[^&]*78([12])(?!\d)/.exec(u);
            if (m) return { id: "https://openalex.org/W78" + m[1], doi: "https://doi.org/10.5555/wv-oldbar-" + m[1], cited_by_count: 186 };
            return { meta: { count: c ? 186 : 0, next_cursor: null }, results: c ? works(c[1]) : [] };
        };
        if (zp.itemPane.collapsed) zp.itemPane.collapsed = false;
        Zotero.Prefs.set(PREF, "one");
        await zp.selectItem(P.id);
        await until(() => sec(), "the section");
        // In view: what is online is asked for then.
        await until(() => { sec().querySelector('.wv-conn-kind[data-kind="citing"]').scrollIntoView({ block: "center" }); return count("citing") === "186 Citing Papers"; }, "the citing papers", () => count("citing"));
        await shown(P);
    });

    after(async function () {
        try { if (had[0] === null) pane.removeAttribute("width"); else pane.setAttribute("width", had[0]); pane.style.width = had[1]; } catch (e) {}
        try { pane.style.direction = ""; Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        await wvT.erase(...made.slice().reverse());
    });

    for (const px of [900, 370, 270]) it("four works before 1993 are one bar, then a gap, then 1993 to 2026 at one scale; the paper's own year stands there (" + px + " px)", async function () {
        await wide(px);
        const [old, ...rest] = slots(), p = q(".wv-co-plot").getBoundingClientRect();
        assert.strictEqual(span(old) + ":" + n(old), "1882-1992:4");
        assert.strictEqual(span(rest[0]).slice(0, 4) + "-" + span(rest[rest.length - 1]).slice(-4), "1993-2026", "the even part");
        const w = rest.map((g) => at(g).width);
        assert.isBelow(Math.max(...w) - Math.min(...w), 0.6, "even: " + w.map(Math.round));
        assert.isAtLeast(at(rest[0]).left - at(old).right, 8, "the gap");
        assert.lengthOf(all(".wv-pp-wkcut"), 1, "with its mark");
        assert.include(["before 1993", "< 1993"], text(q("[data-wv-pp-before]")));
        if (px === 900) assert.strictEqual(text(q("[data-wv-pp-before]")), "before 1993", "with room: in words");
        const num = q(".wv-pp-wkold"), b = num.getBoundingClientRect();
        assert.strictEqual(text(num), "4");
        assert.approximately((b.left + b.right) / 2, (at(old).left + at(old).right) / 2, 2, "over its bar");
        // By the lines' boxes. macOS' letters have taller and wider ones (GitHub, 2026-12-28: side by side, 1.05 px between them): there the two may share 3 px of the blank over and under the figures, and side by side they only must not touch.
        const blank = Zotero.isMac ? 3 : 0, beside = Zotero.isMac ? 0 : 2;
        for (const g of all(".wv-pp-wkgridlbl")) { const r = g.getBoundingClientRect(); assert.isTrue(r.right + beside < b.left || r.bottom - blank <= b.top || r.top + blank >= b.bottom, "clear of the gridlines' figures: " + JSON.stringify([text(g), r.left, r.right, r.top, r.bottom, b.left, b.top, b.bottom])); }
        const line = q(".wv-co-mark > line").getBoundingClientRect(), own = rest.find((g) => Number(g.getAttribute("data-wv-pp-year")) <= 2012 && Number(g.getAttribute("data-wv-pp-year-to")) >= 2012);
        assert.approximately((line.left + line.right) / 2, (at(own).left + at(own).right) / 2, 1.5, "the dashed line on 2012");
        for (const el of all(".wv-co-way")) assert.isAtLeast(el.getBoundingClientRect().left, at(rest[0]).left - 0.5, text(el) + ": on the even part");
        const said = all(".wv-pp-wkaxis > span:not(.wv-pp-wktick)").map((el) => el.getBoundingClientRect()).sort((x, y) => x.left - y.left);
        said.forEach((r, i) => { assert.isTrue(r.left >= p.left - 0.5 && r.right <= p.right + 0.5, "inside"); if (i) assert.isAtLeast(r.left, said[i - 1].right, "no two on each other"); });
        await shot("after-" + px);
    });

    it("its readout has the years it covers; a click, Shift+click and Alt+click take them all, and no bar moves", async function () {
        await wide(900);
        const old = () => slots()[0], bar = (y) => slots().find((g) => g.getAttribute("data-wv-pp-year") === String(y)), was = places(), hit = old().querySelector(".wv-pp-whit"), r = at(old());
        hit.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true, clientX: r.left + r.width / 2, clientY: r.bottom - 3 }));
        const tip = await until(() => [text(win.document.getElementById("wv-rich-tip"))].find((t) => t && t.includes("1882–1992")), "the readout");
        assert.include(tip, "4 references");
        old().dispatchEvent(new win.MouseEvent("mouseleave", { bubbles: true }));
        press(old());
        await until(() => chosen() === "1882–1992", "the click", chosen);
        assert.strictEqual(count("references"), "4 References");
        assert.strictEqual(places(), was, "the bars stay");
        assert.strictEqual(old().getAttribute("data-wv-pp-fstate"), "in");
        press(bar(1995), { shiftKey: true });
        await until(() => chosen() === "1882–1995", "from it to another", chosen);
        assert.strictEqual(count("references"), "8 References");
        await clear();
        press(bar(1995));
        await until(() => chosen() === "1995", "another", chosen);
        press(old(), { shiftKey: true });
        await until(() => chosen() === "1882–1995", "from another to it", chosen);
        await clear();
        press(old(), { altKey: true });
        await until(() => chosen() === "-1882–1992", "hidden", chosen);
        assert.strictEqual(count("references"), "30 References");
        assert.strictEqual(places(), was, "the bars stay");
        await shot("hidden-900");
        await clear();
    });

    it("right to left: the years still go from left to right, the bar of the oldest first", async function () {
        await wide(370);
        const was = places();
        const turned = () => { const t = q(".wv-conn-twisty").getBoundingClientRect(), o = sec().querySelector(".wv-conn-over").getBoundingClientRect(); return (t.left + t.right) / 2 < (o.left + o.right) / 2; };
        assert.isFalse(turned(), "fixture: the head's arrow at the right before");
        // The pane's own style: `dir` on the window's root turns nothing here.
        const dir = pane.style.direction;
        pane.style.direction = "rtl";
        try {
            await until(turned, "fixture: the head right to left, its arrow at the left");
            await wide(370);
            assert.strictEqual(places(), was);
            assert.isBelow(at(slots()[0]).left, at(slots()[1]).left);
            await shot("rtl-370");
        }
        finally { pane.style.direction = dir; }
    });

    it("without the four, no such bar: as it was", async function () {
        await wide(900);
        await zp.selectItem(NEAR.id);
        await until(() => { sec().querySelector('.wv-conn-kind[data-kind="citing"]').scrollIntoView({ block: "center" }); return count("citing") === "186 Citing Papers"; }, "the citing papers", () => count("citing"));
        await shown(NEAR);
        assert.strictEqual(span(slots()[0]), "1993-1993");
        assert.lengthOf(all(".wv-pp-wkcut, .wv-pp-wkold, [data-wv-pp-before]"), 0);
    });
});
