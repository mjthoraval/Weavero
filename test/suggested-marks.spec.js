/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */
// The marks on the rows of the Suggested tab: Zotero's for a retracted paper, and the one of a preprint that was published
// (src/modules/pubver.ts). Which preprints were published is asked after the user's press on Ask OpenAlex only, in one request, and not
// with "Ask OpenAlex for citing papers automatically" off.
//
// Fixture (all invented): two papers whose PDFs cite the same four works, in none of the libraries as printed: a preprint
// published since, a retracted paper, a preprint whose published version IS in the library, a preprint never published.
// OpenAlex is a stub (wv._wvPeopleGet), Zotero's list of retractions another: no request leaves.

describe("Weavero — the marks in the Suggested tab", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", ax = (i) => "2101.9000" + i, pub = (i) => "10.5555/wv-mk-pub-" + i, BAD = "10.5555/wv-mk-bad-1";
    const made = [], P = [];
    let wv, L, win, calls = [], auto = false, backList = null, size = null;

    const ENTRIES = [
        ["Aldermoor, J. & Birchall, K. 2021 Rim growth on a frozen pond.", "arXiv:" + ax(1) + "."],
        ["Cotterdam, M. & Dunwick, P. 2020 Bubbles beneath droplets of viscous oil.", "J. Test Mech. 12, 101. doi:" + BAD],
        ["Elverstone, R. 2021 Thin films on soft substrates.", "arXiv:" + ax(3) + "."],
        ["Farnbeck, S. & Glenmore, T. 2021 Splashing of ethanol on smooth glass.", "arXiv:" + ax(4) + "."],
    ];
    /** OpenAlex's one work with the two places of a paper. */
    const work = (i, title, last) => ({ doi: "https://doi.org/" + pub(i), display_name: title, publication_year: 2023,
        primary_location: { landing_page_url: "https://doi.org/" + pub(i), version: "publishedVersion", source: { type: "journal", display_name: "Journal of Test Mechanics" } },
        locations: [{ landing_page_url: "https://doi.org/" + pub(i) }, { landing_page_url: "http://arxiv.org/abs/" + ax(i) }],
        biblio: { volume: "7", first_page: "70" + i }, authorships: [{ author: { display_name: "R. " + last } }] });
    const PUBLISHED = [work(1, "Rim growth on a frozen pond in winter", "Aldermoor"), work(3, "The drainage of thin films on soft substrates", "Elverstone")];

    function fixturePDF(title) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, z, t) => "BT /F1 " + z + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        ENTRIES.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(name, year, title, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", String(year));
        it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "R." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(item) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-mk-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title")));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    /** Zotero's list of retractions, holding BAD alone (as test/published-versions.spec.js fakes it). */
    function fakeList() {
        const R = /** @type {any} */ (Zotero).Retractions, names = ["_initialized", "_cacheETag", "_cachePrefixList", "_cacheDOIPrefixLength", "_cachePMIDPrefixLength", "_downloadPossibleMatches", "init", "_resetState", "_removeAllEntries", "checkQueuedItems", "_checkQueuedItemsInternal", "updateFromServer"];
        const own = {}, kept = {}, was = Zotero.Prefs.get("retractions.enabled");
        for (const k of names) { own[k] = Object.prototype.hasOwnProperty.call(R, k); kept[k] = R[k]; }
        for (const k of names.slice(6)) R[k] = async () => {};
        Zotero.Prefs.set("retractions.enabled", true);
        R._initialized = true;
        R._cacheDOIPrefixLength = R._cachePMIDPrefixLength = 5;
        R._cachePrefixList = new Set([R._getPrefixString("d", BAD, 5)]);
        R._cacheETag = "wv-mk-1";
        R._downloadPossibleMatches = async () => [{ doi: R._valueToKey("d", BAD), date: "2024-05-04 00:00:00", retractionDOI: "10.5555/wv-mk-notice-1", reasons: [], urls: [] }];
        return () => {
            for (const k of names) { if (own[k]) R[k] = kept[k]; else delete R[k]; }
            Zotero.Prefs.set("retractions.enabled", was);
        };
    }

    const until = (f, what, ms = 15000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const view = () => wv._wvSgViewOf(win), box = () => win.document.querySelector("#tabs-deck > [data-wv-suggested]"), q = (s) => box().querySelector(s);
    const rows = () => Array.from(box().querySelectorAll(".wv-sg-list .wv-sg-row"));
    const rowOf = (i) => rows().find((r) => r.textContent.includes(ENTRIES[i][0].split(" 20")[1].slice(3, 24)));
    const pv = (i) => { const r = rowOf(i); return r ? r.querySelector(".wv-pv-mark") : null; }, rt = (i) => { const r = rowOf(i); return r ? r.querySelector(".wv-rt-mark") : null; };
    const idle = (what) => until(() => view() && !view().busy && view().settled && view().calc && view().calc.rows && !/…$/.test(q(".wv-sg-count").textContent), what, 60000);
    const press = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const asksPub = () => calls.filter((u) => /10\.48550/.test(decodeURIComponent(u)));

    async function shot(name) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "suggested-marks");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = box().getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvSgOpen", "_wvSgClose", "_wvSgViewOf", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget", "_wvCbOaAuto"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        backList = fakeList();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        P.push(await article("Kestrane", 2023, "WV-MK droplets on a rotating disc", "10.5555/wv-mk-1"), await article("Lindquor", 2024, "WV-MK fingering of a metal drop", "10.5555/wv-mk-2"));
        await article("Elverstone", 2023, "The drainage of thin films on soft substrates", pub(3));
        for (const p of P) await pdfOf(p);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        wv._wvCbOaAuto = () => auto;
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(10);   // fixed-wait: a network answer's delay
            const u = decodeURIComponent(url);
            if (/10\.48550/.test(u)) return { results: PUBLISHED.filter((w) => u.includes(w.locations[1].landing_page_url.slice(-10))) };
            const dois = u.match(/10\.5555\/wv-mk-\d+/g) || [];
            return { results: dois.map((d) => ({ id: "https://openalex.org/W7700" + d.slice(14), doi: "https://doi.org/" + d, related_works: [] })) };
        };
        await wvT.room(win, 1100, 700);
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvSgClose(win); } catch (e) {}
        try { delete wv._wvCbOaAuto; delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        try { if (backList) backList(); } catch (e) {}
        try { await wvT.room(win, size[0], size[1]); } catch (e) {}
        const dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero");
        for (const f of ["suggested.json", "suggested-tabs.json"]) await IOUtils.remove(PathUtils.join(dir, f), { ignoreAbsent: true });
        await IOUtils.remove(PathUtils.join(dir, "suggested"), { ignoreAbsent: true, recursive: true });
        await wvT.erase(...made.slice().reverse());
    });

    it("a retracted paper has Zotero's mark; nothing is asked of OpenAlex by opening the tab", async function () {
        wv._wvSgOpen(win, { base: { kind: "items", lib: Zotero.Libraries.userLibraryID, keys: P.map((p) => p.key) } });
        await idle("counted");
        assert.lengthOf(rows(), 4, rows().map((r) => r.textContent).join(" | "));
        const m = await until(() => rt(1), "the retracted paper is marked");
        assert.match(m.getAttribute("title"), /retracted/i);
        for (const i of [0, 2, 3]) assert.isNull(rt(i), ENTRIES[i][0]);
        for (const i of [0, 1, 2, 3]) assert.isNull(pv(i), "not known yet: " + ENTRIES[i][0]);
        assert.lengthOf(calls, 0);
    });

    /** Its menu open, the line of the similar papers. */
    async function menu() {
        press(q('[data-wv-sg="ask"]'));
        const m = await until(() => Array.from(win.document.querySelectorAll("menupopup, panel")).find((x) => x.state === "open" || x.state === "showing"), "its menu");
        const mi = Array.from(m.querySelectorAll("menuitem")).find((x) => x.getAttribute("label").startsWith("Find Similar"));
        return { m, mi, tip: mi.getAttribute("tooltiptext").replace(/[\u2068\u2069]/g, "") };
    }
    it("the automatic question off: the preprints are neither asked for nor counted", async function () {
        const { m, tip } = await menu();
        m.hidePopup();
        await until(() => !m.isConnected || m.state === "closed", "closed");
        assert.match(tip, /Up to 2 requests/);
        await view().askPublished(view().calc);
        await wvT.sleep(300);   // fixed-wait: nothing is to come.
        assert.lengthOf(calls, 0);
    });

    it("the press on Ask OpenAlex asks once which preprints were published: marked, and the one you have is no suggestion of a missing paper", async function () {
        auto = true;
        const { m, mi, tip } = await menu();
        mi.dispatchEvent(new win.Event("command", { bubbles: true }));
        if (m.isConnected) m.hidePopup();
        // The papers, the works similar to them, and the preprints.
        assert.match(tip, /Up to 3 requests/, "the one more is counted");
        const mark = await until(() => pv(0), "the published preprint is marked");
        await idle("counted again");
        assert.match(mark.getAttribute("title").replace(/[\u2068\u2069]/g, ""), /Journal of Test Mechanics, 2023/);
        assert.isNull(pv(3), "never published: no mark");
        assert.isOk(rt(1), "the retraction's mark stays");
        await until(() => !rowOf(2) || rowOf(2).hasAttribute("data-wv-cb-inlib"), "its published version is yours");
        await until(() => view().map.state.scene.spots.some((s) => s.name === "Elverstone 2023"), "on the map by its item's name, as in the list, not by the year of the preprint");
        assert.lengthOf(asksPub(), 1);
        auto = false;
        assert.lengthOf(calls, 2);
        for (const u of calls) assert.notMatch(decodeURIComponent(u), /mailto|api_key|Aldermoor|Kestrane|pond|droplet/i);
        await shot("marks");
    });

    it("kept: opened again, the marks are there and nothing is asked", async function () {
        const n = calls.length;
        wv._wvSgClose(win);
        await until(() => !box(), "closed");
        wv._wvSgOpen(win, { base: { kind: "items", lib: Zotero.Libraries.userLibraryID, keys: P.map((p) => p.key) } });
        await idle("counted");
        await until(() => pv(0) && rt(1), "both marks");
        assert.lengthOf(calls, n);
    });

    it("in the item pane's one section Connections, the same marks and the paper you have; nobody is asked", async function () {
        const n = calls.length, zp = win.ZoteroPane, PREF = "weavero.itemPaneConnections", was = [PREF, PREF + ".folded", PREF + ".shown", "weavero.suggestedTab"].map((k) => /** @type {[string, any]} */ ([k, Zotero.Prefs.get(k)]));
        const sec = () => Array.from(zp.itemPane.querySelectorAll("item-details item-pane-custom-section")).find((x) => String(x.dataset.pane).endsWith("-weavero-connections"));
        const here = () => Array.from(sec().querySelectorAll('.wv-conn-kind[data-kind="suggested"] .wv-cs-row')), row = (i) => here().find((r) => r.textContent.includes(ENTRIES[i][0].split(" 20")[1].slice(3, 24)));
        wv._wvSgClose(win);
        try {
            win.Zotero_Tabs.select("zotero-pane");
            Zotero.Prefs.set("weavero.suggestedTab", true);
            Zotero.Prefs.clear(PREF + ".folded");
            Zotero.Prefs.set(PREF + ".shown", "suggested");
            if (zp.itemPane.collapsed) zp.itemPane.collapsed = false;
            Zotero.Prefs.set(PREF, "one");
            await zp.selectItem(P[0].id);
            const chip = await until(() => sec().querySelector('.wv-conn-show > [data-kind="suggested"]'), "its icon");
            if (!chip.dataset.selected) press(chip);
            await until(() => here().length === 4, "the four works", 60000);
            const mark = await until(() => row(0).querySelector(".wv-pv-mark"), "the published preprint is marked");
            assert.match(mark.getAttribute("title").replace(/[\u2068\u2069]/g, ""), /Journal of Test Mechanics, 2023/);
            assert.isOk(await until(() => row(1).querySelector(".wv-rt-mark"), "the retracted paper is marked"));
            assert.isNull(row(3).querySelector(".wv-pv-mark"), "never published: no mark");
            // Its published version is an item: drawn as that item.
            const yours = here().find((r) => r.hasAttribute("data-wv-cb-inlib"));
            assert.match(yours.textContent, /The drainage of thin films/);
            for (const r of here()) assert.isAtMost(r.getBoundingClientRect().height, 48, "two lines");
            assert.lengthOf(calls, n);
            const out = Services.env.get("WV_TEST_OUT");
            if (out) {
                const dir = PathUtils.join(out, "suggested-marks"), DARK = "ui.systemUsesDarkTheme";
                await IOUtils.makeDirectory(dir, { createAncestors: true });
                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
                    // At once: the pane may scroll back in between.
                    row(0).scrollIntoView({ block: "center" });
                    const r = sec().getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
                    const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    c.getContext("2d").drawImage(bmp, 0, 0);
                    await IOUtils.write(PathUtils.join(dir, "section-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await (await new Promise((res) => c.toBlob(res, "image/png"))).arrayBuffer()));
                }
                Services.prefs.clearUserPref(DARK);
            }
        }
        finally { for (const [k, v] of was) { if (v === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, v); } }
    });
});
