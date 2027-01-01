/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The lists of a set of papers (src/modules/set-lists.ts, src/lib/set-lists.ts; threelists142, MJT 2026-12-25 08:07): under
// Zotero's "12 items selected" and "43 items in this view", what several of the papers cite (In Common), what cites them
// (Citing Papers); for a collection the first shows what is missing from it, and a switch the rest (master, 2026-12-25 08:52).
//
// The fixture, all invented: a collection "Drops" with eleven papers S0..S10; S0..S8 have a PDF with a numbered list, S9 and
// S10 none. They cite W0..W9 (WORKS: how many of them cite each). W0..W3 are in the library and not in the collection; W4..W9
// nowhere. INNER: two papers of the set are cited by others of it. C0 and C1, outside the collection, cite papers of it. S0..S5 have a DOI; OpenAlex is a stub (wv._wvPeopleGet).
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/set-lists/<state>-<light|dark>-z<major>.png.

describe("Weavero — the lists of a collection or of several items", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme", KINDS = ["common", "citers"];
    const made = [], saved = [];
    let wv, L, win, zp, coll, S = [], W = [], C = [], fp = "", calls = [];

    // [author, year, title, journal, the papers of the set citing it]
    /** @type {any[]} */
    const WORKS = [
        ["Adlerby", 1998, "Rim growth of a droplet hitting a frozen pond", "J. Test Mech. 310, 11-40", [0, 1, 2, 3, 4, 5, 6]],
        ["Brisketh", 2003, "Splash thresholds on roughened copper plates", "Phys. Rev. Test 12, 044001", [0, 1, 2, 3, 4]],
        ["Corvane", 2009, "Entrapped air rings beneath viscous droplets", "J. Test Mech. 640, 205-230", [2, 5, 7]],
        ["Dunmorel", 2011, "Spreading laws of shear thinning paint drops", "Test Fluids 23, 082101", [6, 8]],
        ["Eskerby", 2001, "Crown formation in shallow layers of oil", "J. Test Mech. 427, 73-105", [0, 1, 3, 5, 6, 8]],
        ["Farrowin", 2006, "High speed imaging of the first contact time", "Exp. Test 41, 9-22", [1, 2, 4, 7]],
        ["Gildenhu", 2013, "Rebound of cold droplets from waxed leaves", "Soft Test 9, 772-790", [3, 4, 8]],
        ["Halvorne", 2015, "Bubble bursting at the surface of brine", "Phys. Rev. Test 24, 013602", [0, 7]],
        ["Ingelram", 1993, "Capillary retraction of thin liquid lamellae", "Test Fluids 5, 1106-1112", [5, 8]],
        ["Jorvanel", 2018, "Acoustic signature of a falling raindrop", "J. Test Acoust. 143, 55-61", [6]],
    ];
    /** @type {any[]} */
    const SET = [
        ["Kestrane", 2016, "Droplet impact on a rotating disc"], ["Lindquor", 2017, "Fingering of a spreading metal drop"],
        ["Mirabeth", 2018, "Cushioning by air under a soft sphere"], ["Nordvale", 2018, "Ejecta sheets on inclined wet glass"],
        ["Oakhurne", 2019, "Oblique impacts on a moving film"], ["Penhalig", 2020, "Trapped bubbles in inkjet landing"],
        ["Quarrelm", 2021, "Emulsion drops against a heated wall"], ["Rosvalde", 2022, "Breakup of a ligament in cross wind"],
        ["Silvanor", 2023, "Drop on demand printing of thick inks"], ["Tarquine", 2005, "Notes on the wetting of dry sand"],
        ["Ulverstn", 1987, "An old study of ripples on mercury"],
    ];
    /** [the paper of the set cited, the papers of the set citing it] */
    /** @type {any[]} */
    const INNER = [[0, [2, 4, 6]], [1, [3, 5]]];
    const doiOf = (i) => "10.5555/wv-set-" + i;

    const line = (a, y, t, j) => [a + ", J. & Second, K. " + y + " " + t + ".", j + "."];
    /** Two pages: a body, then "References" and a numbered list (as test/cited-by.spec.js builds its own). */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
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
    async function article([name, year, title], doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", String(year));
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-set-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    /** What the libraries hold that the lists must never change by themselves. */
    async function fingerprint() {
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, dateModified, synced FROM items ORDER BY itemID");
        const parts = rows.map((r) => [r.itemID, r.version, r.dateModified, r.synced].join(":"));
        for (const t of ["itemData", "itemTags", "itemRelations", "itemCreators", "collectionItems", "deletedItems"]) parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t));
        return parts.join("|");
    }

    const until = (f, what, ms = 15000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const pane = () => zp.itemPane;
    const host = () => Array.from(pane().querySelectorAll(".wv-sl")).find((h) => !h.hidden && h.getBoundingClientRect().width > 0);
    const sec = (k) => host().querySelector('collapsible-section[data-pane="wv-sl-' + k + '"]');
    const rows = (k) => Array.from(sec(k).querySelectorAll(".wv-sl-row"));
    const countOf = (row) => row.querySelector(".wv-sl-n").textContent;
    const said = (k) => sec(k).querySelector(".wv-sl-said");
    const act = (k, id) => sec(k).querySelector('[data-wv-sl-act="' + id + '"]');
    const press = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const counted = (k) => until(() => sec(k).open && rows(k).length && said(k) && !/…$/.test(said(k).textContent), k + " counted");
    const fold = () => { for (const h of pane().querySelectorAll(".wv-sl collapsible-section")) h.open = false; };
    const openOnly = async (k) => { for (const x of KINDS) if (sec(x)) sec(x).open = x === k; await counted(k); };

    async function showCollection() {
        await zp.collectionsView.selectCollection(coll.id);
        await zp.itemsView.waitForLoad();
        zp.itemsView.selection.clearSelection();
        await until(() => host() && wv._wvSlSetOf(pane()).coll, "the collection's lists shown");
    }
    async function showItems(items) {
        await zp.collectionsView.selectCollection(coll.id);
        await zp.itemsView.waitForLoad();
        await zp.itemsView.selectItems(items.map((x) => x.id));
        await until(() => host() && !wv._wvSlSetOf(pane()).coll, "the selected items' lists shown");
    }

    /** The item pane, light and dark. */
    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "set-lists");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = pane().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    const oaWork = (n, title, year, who, doi) => ({ id: "https://openalex.org/W77000" + n, doi: doi ? "https://doi.org/" + doi : null, display_name: title, publication_year: year,
        primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [{ author: { display_name: who } }] });
    const ONLINE = [
        oaWork(1, "A review of droplets meeting surfaces", 2025, "Mette-Jane Thoranel", "10.5555/wv-set-on-1"),
        oaWork(2, "Learning splash shapes from video", 2024, "Vera Wexcombe", "10.5555/wv-set-on-2"),
        oaWork(3, "Raindrops on photovoltaic glass", 2026, "Yorick Zellman", "10.5555/wv-set-on-3"),
    ];
    /** Paper i's citing papers on OpenAlex: the review cites them all. */
    const citing = (i) => [ONLINE[0], ...(i % 2 ? [ONLINE[1]] : []), ...(i === 4 ? [ONLINE[2]] : [])];
    let gate = /** @type {Promise<void> | null} */ (null), refuse = false;

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        this.timeout(300000);   // Above its own two waits for Cited By's pass, 120 s each.
        C.length = S.length = W.length = saved.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvSlOn", "_wvSlPlace", "_wvSlAsk", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        zp = win.ZoteroPane;
        for (const p of KINDS.flatMap((k) => ["panes.wv-sl-" + k + ".open", "weavero.listSort.set" + k])) saved.push([p, Zotero.Prefs.get(p)]);
        // A rerun alone finds them open: after() cleared their pref, and Zotero opens a section without one and keeps that
        // (true). Both are put back: another spec may have taken the lists off since, and then there is none here to fold.
        for (const k of KINDS) Zotero.Prefs.set("panes.wv-sl-" + k + ".open", false);
        fold();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        for (let i = 0; i < SET.length; i++) S.push(await article(SET[i], i < 6 ? doiOf(i) : ""));
        for (const w of WORKS.slice(0, 4)) W.push(await article(w));
        C.push(await article(["Vandermi", 2024, "WV-SET a later paper on both droplets"]), await article(["Wolfensn", 2022, "WV-SET a second later paper on films"]));
        for (let i = 0; i < 9; i++) await pdfOf(S[i], WORKS.filter((w) => w[4].includes(i)).map(line_).concat(INNER.filter((x) => x[1].includes(i)).map(([n]) => line(SET[n][0], SET[n][1], SET[n][2], "J. Test Mech. 9, 1-9"))));
        await pdfOf(C[0], [0, 1, 2].map((i) => line(SET[i][0], SET[i][1], SET[i][2], "J. Test Mech. 9, 1-9")));
        await pdfOf(C[1], [line(SET[1][0], SET[1][1], SET[1][2], "J. Test Mech. 9, 1-9")]);
        coll = new Zotero.Collection();
        coll.libraryID = Zotero.Libraries.userLibraryID;
        coll.name = "Drops";
        await coll.saveTx();
        await Zotero.DB.executeTransaction(async () => { await coll.addItems(S.map((x) => x.id)); });
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            if (gate && calls.length > 2) await gate;   // one paper's two requests are answered, the next paper's wait
            await wvT.sleep(10);   // fixed-wait: a network answer's delay
            if (refuse) throw Object.assign(new Error("HTTP 429"), { status: 429 });
            const u = decodeURIComponent(url), d = /doi:.*wv-set-(\d+)/.exec(u), c = /cites:W8800(\d+)/.exec(u);
            if (d) return { id: "https://openalex.org/W8800" + d[1], doi: "https://doi.org/" + doiOf(d[1]), cited_by_count: citing(Number(d[1])).length };
            const list = c ? citing(Number(c[1])) : [];
            return { meta: { count: list.length, next_cursor: null }, results: list };
        };
        await wv._wvCbOnlineLoad(S[0]);
        await wv._wvCbOnlineLoad(S[1]);
        calls = [];
        fp = await fingerprint();
        if (pane().collapsed) pane().collapsed = false;
    });
    const line_ = (w) => line(w[0], w[1], w[2], w[3]);

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        try { fold(); await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) {}
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        try { if (coll) await coll.eraseTx(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("a collection: two folded sections under Zotero's own words, nothing counted before one is open", async function () {
        const runs = [];
        const proto = Object.getPrototypeOf(wv);
        wv._wvSlRun = function (st) { runs.push(st); return proto._wvSlRun.call(this, st); };
        try {
            await showCollection();
            assert.deepEqual(KINDS.map((k) => sec(k).getAttribute("label")), ["Missing from This Collection", "Citing Papers"]);
            assert.deepEqual(KINDS.map((k) => sec(k).open), [false, false], "folded at first");
            const msg = host().parentElement;
            // (Zotero 10 may leave its count at "No items": drawn before the list was loaded.)
            assert.match(msg.textContent, /items in this view/, "Zotero's own words stay: " + msg.textContent.slice(0, 80));
            assert.isAbove(host().getBoundingClientRect().height, 40);
            await wvT.sleep(600);   // fixed-wait: longer than the wait before a count (300 ms), to see that none is made.
            assert.lengthOf(runs, 0, "nothing counted");
            assert.lengthOf(calls, 0, "nothing asked");
            const icons = KINDS.map((k) => win.getComputedStyle(sec(k).querySelector(".head .title"), "::before").backgroundImage);
            assert.strictEqual(new Set(icons).size, 2, "two icons");
            const heads = KINDS.map((k) => sec(k).querySelector(":scope > .head").getBoundingClientRect().height);
            assert.isBelow(Math.max(...heads), 36, "one line each while there is nothing to show: " + heads);
            await shot("folded");
            sec("common").open = true;
            await counted("common");
            assert.lengthOf(runs, 1, "one count");
            assert.strictEqual(sec("common").getAttribute("label"), "9 Missing", "a collection opens on what is missing from it");
        }
        finally { delete wv._wvSlRun; }
    });

    /** The switch under the title: pressed, the works that are in the collection are shown too. */
    const missing = async (on) => {
        if ((act("common", "inside").getAttribute("aria-pressed") === "false") !== on) press(act("common", "inside"));
        await until(() => act("common", "inside").getAttribute("aria-pressed") === String(!on), "the works in the collection " + (on ? "hidden" : "shown"));
    };

    it("In Common: the works two or more of the papers cite, the most cited first; what was read is said", async function () {
        await showCollection();
        await openOnly("common");
        await missing(false);
        assert.strictEqual(sec("common").getAttribute("label"), "11 In Common");
        assert.deepEqual(rows("common").map((r) => countOf(r).match(/\d+/)[0]), ["7", "6", "5", "4", "3", "3", "3", "2", "2", "2", "2"]);
        const inside = rows("common").filter((r) => countOf(r).includes("In This Collection"));
        assert.deepEqual(inside.map(countOf), ["Cited by 3 of 11 · In This Collection", "Cited by 2 of 11 · In This Collection"], "two of them are papers of the collection");
        assert.include(inside[0].textContent, SET[0][2]);
        assert.isNull(inside[0].querySelector(".wv-sl-file"), "nothing to file");
        assert.lengthOf(rows("common").filter((r) => r.querySelector(".wv-sl-file")), 4, "yours that are not in it: each can be filed");
        assert.strictEqual(act("common", "inside").textContent, "2 in This Collection");
        assert.include(act("common", "inside").title, "hide the works that are in “Drops”");
        assert.include(rows("common")[0].textContent, WORKS[0][2]);
        assert.include(rows("common")[1].textContent, WORKS[4][2], "one that is in no library, as its list writes it");
        assert.strictEqual(countOf(rows("common")[0]), "Cited by 7 of 11");
        assert.include(rows("common")[0].querySelector(".wv-sl-n").title, SET[0][2], "which ones: in the tooltip");
        assert.strictEqual(said("common").textContent, "References read in 9 of 11");
        assert.include(said("common").title, "2 have no PDF.");
        await shot("common");
    });

    const groups = () => Array.from(sec("common").querySelectorAll(".wv-sl-group")).map((g) => [g.querySelector(".wv-sl-h").textContent, g.querySelectorAll(".wv-sl-row").length]);

    it("a collection opens on what is missing from it, one list, the most cited first whoever has it; the switch shows the rest, and stays as left", async function () {
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await showCollection();
        await openOnly("common");
        await missing(true);
        assert.deepEqual(groups(), [["", 9], ["", 0]], "one list, no heading");
        assert.deepEqual(rows("common").map((r) => [Number(countOf(r).match(/\d+/)[0]), !!r.querySelector(".wv-sl-file")]),
            [[7, true], [6, false], [5, true], [4, false], [3, false], [3, true], [2, false], [2, true], [2, false]], "by count; of two alike, the newest first");
        assert.isTrue(Array.from(sec("common").querySelectorAll(".wv-sl-h")).every((h) => !h.getBoundingClientRect().height));
        assert.isEmpty(rows("common").filter((r) => countOf(r).includes("In This Collection")));
        assert.strictEqual(sec("common").getAttribute("label"), "9 Missing", "the head counts what is shown");
        assert.strictEqual(act("common", "inside").textContent, "2 More in This Collection", "and the line says why a known work is not there");
        assert.include(act("common", "inside").title, "already in “Drops”");
        rows("common")[1].setAttribute("data-wv-refs-sel", "");
        await shot("missing");
        const label = sec("common").getAttribute("label");
        sec("common").setAttribute("label", "11 In Common");
        await shot("missing-other-head");
        sec("common").setAttribute("label", label);
        rows("common")[1].removeAttribute("data-wv-refs-sel");
        await missing(false);
        assert.deepEqual(groups(), [["", 11], ["", 0]]);
        assert.strictEqual(sec("common").getAttribute("label"), "11 In Common");
        await zp.itemsView.selectItems([S[0].id]);
        await until(() => !host(), "one item: its own pane");
        zp.itemsView.selection.clearSelection();
        await until(() => host() && act("common", "inside") && act("common", "inside").getAttribute("aria-pressed") === "true", "still pressed after an item of it was looked at");
        await missing(true);
    });

    it("the same button files a paper in the collection and takes it out; nothing else is written", async function () {
        await showCollection();
        await openOnly("common");
        await missing(true);
        const btn = () => rows("common")[0].querySelector(".wv-sl-file");
        assert.strictEqual(btn().textContent, "Drops");
        assert.strictEqual(btn().title, "Add this paper to the collection “Drops”");
        press(btn());
        await until(() => coll.hasItem(W[0]) && btn().getAttribute("data-wv-sl-file") === "out", "filed, and its row stays");
        assert.include(btn().title, "Click to take it out again");
        await until(() => countOf(rows("common")[0]) === "Cited by 7 of 12 · In This Collection", "counted again with it");
        assert.isAbove(btn().getBoundingClientRect().width, 20, "its button is seen without the pointer on the row");
        assert.strictEqual(win.getComputedStyle(btn()).visibility, "visible");
        assert.isTrue(Array.from(btn().parentElement.children).every((x) => x === btn() || !x.getBoundingClientRect().width), "and alone");
        assert.strictEqual(sec("common").querySelector(".wv-refs-chips").textContent.replace(/\D/g, ""), "35", "the tiles count what is missing: 3 and 5");
        assert.strictEqual(act("common", "inside").textContent, "3 More in This Collection");
        assert.strictEqual(sec("common").getAttribute("label"), "8 Missing");
        await shot("filed");
        press(btn());
        await until(() => !coll.hasItem(W[0]) && btn().getAttribute("data-wv-sl-file") === "in", "out again");
        assert.isFalse(W[0].deleted, "the paper itself stays");
        await until(() => countOf(rows("common")[0]) === "Cited by 7 of 11" && sec("common").getAttribute("label") === "9 Missing", "the numbers of before");
        // A folded list says no number of a collection that has changed since.
        sec("common").open = false;
        await Zotero.DB.executeTransaction(async () => { await coll.addItem(W[0].id); });
        await until(() => sec("common").getAttribute("label") === "Missing from This Collection", "no old number");
        await Zotero.DB.executeTransaction(async () => { await coll.removeItem(W[0].id); });
    });

    const key = (el, k, more = {}) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...more }));
    const filing = async (menu) => until(() => { const m = win.document.getElementById(menu); return m && m.state === "open" && m.querySelector('[data-wv-sl-act="file"]'); }, "the menu has the entry");
    const run = async (mi) => { const pop = mi.closest("menupopup"); mi.dispatchEvent(new win.Event("command", { bubbles: true })); if (pop.isConnected) pop.hidePopup(); await until(() => !pop.isConnected || pop.state === "closed", "the menu closed"); };
    async function byKeys() {
        await showCollection();
        await openOnly("common");
        await missing(true);
        for (let i = 0; i < 30 && Services.focus.activeWindow !== win; i++) { win.focus(); await wvT.sleep(100); }   // fixed-wait: polled. A row has the focus only in the window in front.
        const stops = rows("common").filter((r) => r.getAttribute("tabindex") === "0");
        assert.isAbove(stops.length, 0, "Tab stops at the list");
        rows("common")[0].focus();
        assert.isTrue(rows("common")[0].matches(":focus"), "the row has the keys");
        assert.isAbove(rows("common")[0].querySelector(".wv-sl-file").getBoundingClientRect().width, 20, "the row the keys are on shows its button");
        key(rows("common")[0], "ArrowDown");
        assert.strictEqual(win.document.activeElement, rows("common")[1], "the arrows go down the list");
        assert.isNull(rows("common")[1].querySelector(".wv-sl-file"), "one that is not yours has no button to file it");
        key(win.document.activeElement, "ArrowDown");
        key(win.document.activeElement, "F10", { shiftKey: true });
        let mi = await filing("wv-row-menu");
        assert.strictEqual(mi.getAttribute("label"), "Add to “Drops”");
        await run(mi);
        await until(() => coll.hasItem(W[1]) && countOf(rows("common")[2]).endsWith("of 12 · In This Collection"), "filed by the menu, counted again");
        const there = () => win.document.activeElement === rows("common")[2], has = () => { const e = win.document.activeElement; return e ? e.localName + "#" + e.id + "." + e.className : "nothing"; };
        assert.isTrue(there(), "the keys stay on the row, not on " + has());
        key(win.document.activeElement, "ContextMenu");
        mi = await filing("wv-row-menu");
        assert.strictEqual(mi.getAttribute("label"), "Remove from “Drops”");
        await run(mi);
        await until(() => !coll.hasItem(W[1]) && /of 11$/.test(countOf(rows("common")[2])), "out again");
        wv._wvRmSelectOne(rows("common")[0]);   // as a click does: focus() alone leaves the list's current row where the keys last were
        key(rows("common")[0], "ArrowDown", { shiftKey: true });
        key(win.document.activeElement, "ArrowDown", { shiftKey: true });
        assert.lengthOf(rows("common").filter((r) => r.hasAttribute("data-wv-refs-sel")), 3, "three rows selected, two of them yours");
        key(win.document.activeElement, "F10", { shiftKey: true });
        mi = await filing("wv-rm-menu");
        assert.deepEqual(rows("common").map((r) => r.hasAttribute("data-wv-refs-sel")).slice(0, 4), [true, true, true, false], "the first three");
        assert.strictEqual(mi.getAttribute("label"), "Add 2 Papers to “Drops”");
        await run(mi);
        await until(() => coll.hasItem(W[0]) && coll.hasItem(W[1]), "both filed");
        try { await until(() => sec("common").getAttribute("label") === "7 Missing", "the head after it"); }
        catch (e) { assert.fail("both filed, the list then: " + JSON.stringify({ view: pane().getAttribute("view-type"), data: (pane().data || []).length, host: !!host(), label: host() && sec("common").getAttribute("label"), said: host() && said("common") && said("common").textContent, counts: host() && rows("common").map(countOf) })); }
        await Zotero.DB.executeTransaction(async () => { await coll.removeItems([W[0].id, W[1].id]); });
        await until(() => sec("common").getAttribute("label") === "9 Missing", "taken out elsewhere: missing again");
        assert.isFalse(W[0].deleted || W[1].deleted);
    }
    it("without a mouse: the arrows reach a row, its menu files the paper by name; the keys stay on the row; several at once", async function () {
        try { await byKeys(); }
        finally {
            // A try that failed half way leaves a paper in the collection: eight cases after it were red with it.
            const left = [W[0], W[1]].filter((x) => coll.hasItem(x));
            if (left.length) {
                await Zotero.DB.executeTransaction(async () => { await coll.removeItems(left.map((x) => x.id)); });
                await wvT.waitFor(() => (host() && sec("common").getAttribute("label") === "9 Missing") || null, 15000, 50);
                if (host() && rows("common")[0]) wv._wvRmSelectOne(rows("common")[0]);   // the row its keys were on, for the next try
            }
        }
    });

    // The list is counted again as soon as the paper is in the collection, the filing not over yet: drawn without its row, then
    // with it again, the keys nowhere (2026-12-28, 2026-12-29).
    it("a filing slow to end, or one that fails: the paper's row stays or goes as it should, and the keys stay in the list", async function () {
        const had = Object.prototype.hasOwnProperty.call(wv, "_wvDropItemsIntoCollections"), own = wv._wvDropItemsIntoCollections;
        const label = () => sec("common").getAttribute("label"), title = W[1].getField("title");
        const at = () => rows("common").findIndex((r) => r.textContent.includes(title)), keysAt = () => rows("common").indexOf(win.document.activeElement);
        const file = async () => {
            for (let i = 0; i < 30 && Services.focus.activeWindow !== win; i++) { win.focus(); await wvT.sleep(100); }   // fixed-wait: polled. A row has the focus only in the window in front.
            wv._wvRmSelectOne(rows("common")[2]);   // as a click does: a row that never had the focus has no tabindex, focus() alone does nothing on it
            assert.deepEqual([at(), keysAt()], [2, 2], "fixture: the keys are on the third row, the paper's");
            key(win.document.activeElement, "F10", { shiftKey: true });
            await run(await filing("wv-row-menu"));
        };
        const back = async () => {
            if (coll.hasItem(W[1])) await Zotero.DB.executeTransaction(async () => { await coll.removeItems([W[1].id]); });
            await until(() => label() === "9 Missing" && at() === 2, "as before");
        };
        await showCollection();
        await openOnly("common");
        await missing(true);
        await until(() => label() === "9 Missing", "fixture: nine");
        try {
            let end;
            const gate = new Promise((r) => { end = r; });
            wv._wvDropItemsIntoCollections = async function (...a) { await own.apply(this, a); await gate; };
            try {
                await file();
                await until(() => coll.hasItem(W[1]) && label() === "8 Missing", "in the collection, counted again, the filing not over");
                assert.deepEqual([at(), keysAt()], [2, 2], "slow: its row stays, with the keys");
            }
            finally { end(); }
            await until(() => rows("common")[2].querySelector('[data-wv-sl-file="out"]'), "over: its button takes it out again");
            assert.deepEqual([at(), keysAt()], [2, 2], "over: the row and the keys where they were");
            await back();

            let failed = 0;
            wv._wvDropItemsIntoCollections = async function () { failed++; throw new Error("WV-TEST not filed"); };
            await file();
            await until(() => failed, "tried");
            await wvT.sleep(500);   // fixed-wait: the drawing after it
            assert.isFalse(coll.hasItem(W[1]));
            assert.deepEqual([at(), keysAt(), label()], [2, 2, "9 Missing"], "not filed: still missing, its row and the keys stay");
            assert.isOk(rows("common")[2].querySelector('[data-wv-sl-file="in"]'), "and its button can be pressed again");

            const after = rows("common")[3].textContent;
            wv._wvDropItemsIntoCollections = async function (...a) { await own.apply(this, a); await until(() => label() === "8 Missing", "counted again"); failed++; throw new Error("WV-TEST filed, then failed"); };
            await file();
            await until(() => failed === 2 && at() === -1, "in the collection, and not known as filed from here: not missing any more");
            assert.strictEqual(keysAt(), 2, "the keys are on the row that took its place");
            assert.strictEqual(rows("common")[2].textContent.slice(0, 20), after.slice(0, 20), "the next paper's");
            await back();
        }
        finally {
            if (had) wv._wvDropItemsIntoCollections = own; else delete wv._wvDropItemsIntoCollections;
            if (coll.hasItem(W[1])) await Zotero.DB.executeTransaction(async () => { await coll.removeItems([W[1].id]); });
        }
    });

    it("opened before the index of your libraries is there: counted when it comes, not left empty", async function () {
        await showItems([S[0], S[1]]);
        await showCollection();
        fold();
        let asked = 0;
        wv._wvRefsIndexEnsure = async () => { asked++; return null; };
        try {
            sec("common").open = true;
            await until(() => asked, "the count asked for the index");
            await wvT.sleep(100);   // fixed-wait: the count that gives nothing ends.
            assert.lengthOf(rows("common"), 0);
            assert.strictEqual(sec("common").getAttribute("label"), "Missing from This Collection", "no number while nothing was counted");
        }
        finally { delete wv._wvRefsIndexEnsure; }
        wv._wvSlStale();
        await until(() => sec("common").getAttribute("label") === "9 Missing", "counted now");
        fold();
    });

    it("Citing Papers: one row a paper, newest first, OpenAlex's kept answers beside your PDFs', nothing asked", async function () {
        calls = [];
        await showCollection();
        await openOnly("citers");
        assert.lengthOf(calls, 0, "nothing asked");
        const n = rows("citers").map(countOf);
        assert.lengthOf(n, 9);
        assert.include(n[8], "In This Collection", "papers of the collection that cite others of it");
        assert.deepEqual([n[0], ...n.slice(1, 3).sort(), n[3]], ["Cites 2 of 11", "Cites 1 of 11", "Cites 3 of 11", "Cites 1 of 11"], "2025, two of 2024, 2022: " + rows("citers").map((r) => r.textContent).join(" | "));
        assert.strictEqual(sec("citers").getAttribute("label"), "9 Citing Papers");
        assert.strictEqual(said("citers").textContent, "OpenAlex asked for 2 of 11, 5 have no DOI");
        assert.include(said("citers").title, "Your PDFs’ reference lists give 7 citing papers.");
        assert.include(said("citers").title, "5 papers have no DOI");
        assert.strictEqual(act("citers", "ask").textContent, "Ask for the Other 4");
        await shot("citers");
    });

    it("OpenAlex does not answer for a set that is no longer shown: not said on the one that is", async function () {
        // Both sets are selected papers: from Zotero 11 on a collection has a box of its own, where nothing would be said of these.
        await showItems(S.slice(0, 6));
        await openOnly("citers");
        await until(() => / of 6/.test(said("citers").textContent) && act("citers", "ask"), "fixture: some to ask for");
        const waits = [], get = wv._wvPeopleGet, ask = wv._wvSlAsk, own = Object.prototype.hasOwnProperty.call(wv, "_wvSlAsk"), no = () => Object.assign(new Error("HTTP 500"), { status: 500 });
        let gone = false, asked = null;
        wv._wvPeopleGet = () => (gone ? Promise.reject(no()) : new Promise((_y, n) => { waits.push(() => n(no())); }));
        wv._wvSlAsk = function (...a) { return (asked = ask.apply(this, a)); };
        try {
            press(act("citers", "ask"));
            await until(() => waits.length, "fixture: asked");
            await showItems([S[0], S[1], S[2]]);
            await until(() => said("citers") && /2 of 3/.test(said("citers").textContent), "another set, while it is asked");
            const was = said("citers").textContent;
            gone = true;
            for (const w of waits) w();
            await asked;
            // Whatever draws the list next would say it.
            for (const x of sec("citers").querySelectorAll("*")) wv._wvSlRedraw(x);
            assert.strictEqual(said("citers").textContent, was);
        }
        finally {
            wv._wvPeopleGet = get;
            if (own) wv._wvSlAsk = ask; else delete wv._wvSlAsk;
            wv._wvOaHold = null;
            wv._wvCbOnlineForget();   // the paper not answered for is asked again; the answers kept on disk stay.
        }
    });

    it("the button asks for the others, one after the other; Stop ends it; what came stays", async function () {
        await showCollection();
        await openOnly("citers");
        calls = [];
        // The second paper's answer comes after Stop, however slow the machine: with a delay of 1.5 s instead, two or
        // more were there before it while the picture was written (25 Dec 2026).
        let open = () => {};
        gate = new Promise((ok) => { open = () => ok(); });
        try {
            press(act("citers", "ask"));
            await until(() => act("citers", "stop") && /^Asking OpenAlex: 1 of 4/.test(said("citers").textContent), "one answered", 30000);
            assert.deepEqual(said("citers").title.replace(/[\u2066-\u2069]/g, "").split("\n").slice(0, 3), ["Asks which papers cite 4 of your papers.", "Sent: DOIs, OpenAlex’s own identifiers, and your OpenAlex key if you set one. Nothing else.", "Stop keeps the answers that have come."]);
            await shot("asking");
            press(act("citers", "stop"));
            // Said at once, while the second answer is still waited for.
            await until(() => said("citers").textContent === "Stopping…" && !act("citers", "stop"), "being stopped, was " + said("citers").textContent);
            open();
            await until(() => act("citers", "ask"), "stopped");
            const left = Number((/\d+/.exec(act("citers", "ask").textContent) || [1])[0]), n = calls.length;   // one left: "Ask for the Other One"
            assert.isBelow(left, 4);
            assert.isAbove(left, 0);
            await wvT.sleep(400);   // fixed-wait: the next paper would be asked at once, to see that no more is asked.
            assert.lengthOf(calls, n, "no request after Stop");
        }
        finally { open(); gate = null; }
        press(act("citers", "ask"));
        await until(() => said("citers").textContent === "OpenAlex asked for 6 of 11, 5 have no DOI" && !act("citers", "ask"), "all asked, no button left");
        assert.strictEqual(sec("citers").getAttribute("label"), "10 Citing Papers");
        assert.include(rows("citers").map((r) => r.textContent).join("\n"), "Cites 6 of 11", "the review, once");
        assert.isTrue(calls.every((u) => !/@|mailto|key/i.test(u)), "no address, no key");
    });

    it("a work only OpenAlex listed that comes to your library is yours in the open list, and none of yours once it is gone", async function () {
        const proto = Object.getPrototypeOf(wv);
        let box = null, it = null;
        await showCollection();
        fold();
        wv._wvSlRun = function (st) { box = st; return proto._wvSlRun.call(this, st); };
        const row = () => box.calc.citers.find((r) => r.co && /^Learning splash shapes/.test(box.calc.co.get(r.co).title));
        try {
            await openOnly("citers");
            await until(() => box && box.calc && row(), "listed");
            assert.lengthOf(row().ids, 0, "in no library");
            calls = [];
            it = await article(["Wexcombe", 2024, "Learning splash shapes from video"], "10.5555/wv-set-on-2");
            await until(() => row().ids.includes(it.id), "yours");
            await wvT.erase(it);
            made.splice(made.indexOf(it), 1);
            it = null;
            await until(() => !row().ids.length, "in no library again");
            assert.lengthOf(calls, 0, "nothing asked");
        }
        finally { delete wv._wvSlRun; if (it) { await wvT.erase(it); made.splice(made.indexOf(it), 1); } fold(); }
    });

    it("several selected items are the set; nothing is missing from them", async function () {
        await showItems([S[0], S[1], S[2]]);
        await openOnly("common");
        assert.deepEqual(rows("common").map(countOf), ["Cited by 3 of 3", "Cited by 3 of 3", "Cited by 2 of 3", "Cited by 2 of 3"]);
        assert.strictEqual(sec("common").getAttribute("label"), "4 In Common");
        assert.isNull(act("common", "inside"), "no collection, nothing missing from it");
        await shot("selected");
        await showItems([S[7], S[9]]);
        await until(() => /No work is cited by two or more/.test(sec("common").querySelector(".wv-sl-empty").textContent), "an empty list says why");
        assert.lengthOf(rows("common"), 0, "no row of the set before");
    });

    // Zotero centers what these boxes hold with pack="center", !important in Gecko's xul.css: longer than the box, a centered column
    // starts above its top, where no scroll goes ("I cannot scroll to the top", MJT 2026-12-26).
    const MSG = { items: "#batch-edit-prompt-message", collection: "#zotero-item-pane-message-box" };
    const boxOf = (p) => { const h = Array.from(p.querySelectorAll(".wv-sl")).find((x) => !x.hidden && x.getBoundingClientRect().width > 0); return h ? h.parentElement : null; };
    /** Where the words in `el` begin and end: Zotero's box of the message fills the room round them. */
    const wordsOf = (el) => {
        const l = [el, ...el.querySelectorAll("*")].filter((x) => Array.from(x.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())).map((x) => x.getBoundingClientRect()).filter((r) => r.height);
        assert.isAbove(l.length, 0, "words in " + el.id);
        return { top: Math.min(...l.map((r) => r.top)), bottom: Math.max(...l.map((r) => r.bottom)) };
    };
    /** `box` made lower than what it holds: its first and its last element can both be scrolled into it, whole. */
    async function bothEnds(box, msg, what) {
        const was = box.style.maxHeight;
        try {
            box.style.maxHeight = "240px";
            const first = box.querySelector(msg), top = () => box.getBoundingClientRect().top, end = () => box.getBoundingClientRect().bottom;
            const last = Array.from(box.querySelectorAll(".wv-sl-row")).pop();
            assert.isAbove(last.getBoundingClientRect().bottom - wordsOf(first).top, box.clientHeight + 100, what + ", fixture: longer than the box");
            box.scrollTop = 0;
            assert.isAtLeast(wordsOf(first).top, top() - 0.5, what + ": at the top, Zotero's message is whole");
            assert.isAtMost(wordsOf(first).bottom, end(), what + ": and in sight");
            box.scrollTop = box.scrollHeight;
            assert.isAbove(box.scrollTop, 100, what + ": it scrolls");
            assert.isAtMost(last.getBoundingClientRect().bottom, end() + 0.5, what + ": at the end, the last row is whole");
            assert.isAtLeast(last.getBoundingClientRect().top, top(), what + ": and in sight");
            box.scrollTop = 0;
        }
        finally { box.style.maxHeight = was; }
    }

    it("longer than the pane: the top and the end can both be reached; folded, Zotero's words stay in the middle", async function () {
        for (const what of ["items", "collection"]) {
            await (what === "items" ? showItems(S) : showCollection());
            for (const k of KINDS) { sec(k).open = true; await counted(k); }
            const box = boxOf(pane());
            await bothEnds(box, MSG[what], what);
            fold();
            await until(() => box.getAttribute("data-wv-sl") === "folded", what + ": folded");
            const at = () => {
                const r = box.getBoundingClientRect(), first = wordsOf(box.querySelector(MSG[what])), h = host().getBoundingClientRect();
                const button = what === "items" ? box.querySelector("#batch-edit-prompt-enable").getBoundingClientRect() : null;
                return { above: first.top - r.top, below: h.top - (button && button.height ? button.bottom : first.bottom), foot: r.bottom - h.bottom, box: r.height, lists: h.height };
            };
            // Zotero folds a section in 0.2 s (_collapsibleSection.scss): the room comes back meanwhile.
            const ok = await wvT.waitFor(() => { const m = at(); return (m.above > 30 && Math.abs(m.above - m.below) <= 24 && Math.abs(m.foot) <= 24) || null; }, 5000, 50);
            assert.isOk(ok, what + ": room above the message, as much below, the lists at the foot: " + JSON.stringify(at()));
        }
    });

    it("Zotero's own pack comes back when the lists go: one paper after several, the setting off; each window for itself", async function () {
        const box = pane().querySelector("#batch-edit-prompt"), pack = () => box.getAttribute("pack");
        await zp.collectionsView.selectCollection(coll.id);
        await zp.itemsView.waitForLoad();
        await zp.itemsView.selectItems([S[0].id]);
        await until(() => !host(), "one paper: no lists");
        assert.strictEqual(pack(), "center", "fixture: Zotero's own");
        await showItems(S);
        assert.strictEqual(pack(), "start", "with the lists");
        await zp.itemsView.selectItems([S[0].id]);
        await until(() => pack() === "center", "one paper after several");
        await showItems(S);
        await wvT.withPref("weavero.referencesSetLists", false, async () => { await until(() => pack() === "center", "the setting off"); });
        await until(() => pack() === "start", "and on again");

        const before = Zotero.getMainWindows(), w = await wvT.openMainWindow();
        assert.isOk(w, "a second window");
        try {
            const z = w.ZoteroPane;
            // Zotero 10 puts the new window's own first place back a moment after its lists are ready.
            if (!wvT.nativeWindows()) await z.collectionsView.waitForLoad();
            await z.collectionsView.selectCollection(coll.id);
            await z.itemsView.waitForLoad();
            await z.itemsView.selectItems(S.map((x) => x.id));
            if (z.itemPane.collapsed) z.itemPane.collapsed = false;
            const b2 = await until(() => { const b = boxOf(z.itemPane); return b && b.id === "batch-edit-prompt" ? b : null; }, "the lists in the second window")
                .catch((e) => { throw new Error(e.message + "; selected there: " + z.collectionsView.getRow(z.collectionsView.selection.focused)?.getName() + ", " + z.getSelectedItems().length + " items"); });
            for (const x of b2.querySelectorAll(".wv-sl collapsible-section")) x.open = true;
            await until(() => b2.querySelectorAll(".wv-sl-row").length > 6 && Array.from(b2.querySelectorAll(".wv-sl-said")).every((e) => !/…$/.test(e.textContent)), "counted there");
            await bothEnds(b2, MSG.items, "second window");
            wv._wvUnwireMainEntry(w, "set-lists");
            assert.strictEqual(b2.getAttribute("pack"), "center", "turned off there");
            assert.isFalse(b2.hasAttribute("data-wv-sl-pack"), "nothing of ours left on it");
            assert.strictEqual(pack(), "start", "the first window as it was");
        }
        finally { await wvT.closeMainWindowsBut(before); fold(); }
    });

    it("narrow: no head is cut", async function () {
        const p = pane(), was = p.getAttribute("width"), style = p.style.width;
        await showCollection();
        for (const k of KINDS) sec(k).open = true;
        await counted("citers");
        try {
            p.setAttribute("width", "320"); p.style.width = "320px";
            await wvT.sleep(500);   // fixed-wait: the heads are fitted after the resize.
            await shot("narrow");
            for (const k of KINDS) { const t = sec(k).querySelector(".head .title"); assert.isAtMost(t.scrollWidth, t.clientWidth + 1, k + "'s title is whole"); }
            assert.isAtMost(host().scrollWidth, host().clientWidth + 1, "nothing wider than the pane");
        }
        finally { if (was === null) p.removeAttribute("width"); else p.setAttribute("width", was); p.style.width = style; fold(); }
    });

    it("a wide pane: a head is one line", async function () {
        const p = pane(), was = p.getAttribute("width"), style = p.style.width;
        await showCollection();
        await openOnly("common");
        try {
            p.setAttribute("width", "560"); p.style.width = "560px"; p.style.minWidth = "560px";
            await until(() => p.getBoundingClientRect().width >= 555, "the pane is wide");
            await wvT.sleep(500);   // fixed-wait: the heads are fitted after the resize.
            await shot("wide");
            assert.strictEqual(sec("common").querySelector(":scope > .head").getAttribute("data-wv-sh"), "1");
        }
        finally { if (was === null) p.removeAttribute("width"); else p.setAttribute("width", was); p.style.width = style; p.style.minWidth = ""; fold(); }
    });

    // An index that moves on for other papers (a Cited by pass tells the lists every 3 s; until 2026-12-26 each time read the
    // lists of the whole set from the disk again) says nothing about this set.
    it("counted again only when something it was made from changed, and only when it is seen", async function () {
        const user = Zotero.Libraries.userLibraryID, BASE = 1640000000, ATT = 1740000000, N = 40, written = [], TOLD = 4000;   // STALE_MS and a second.
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        await until(() => !wv._wvCbRunning, "no pass of its own under way", 60000);
        await wv._wvCbFlush();
        const was = { ix: wv._wvCbIx, rix: wv._wvRefsIx, keys: wv._wvCbEntKeys, run: wv._wvSlRun, ent: wv._wvSlEntries };
        let on = false, tab = null, files = 0, counts = 0, box = null, passes = 0;
        const rec = (i, s, c) => ({ s, src: "ft", p: BASE + i, l: user, g: 1, c });
        const list = (i) => ["[1] A. Heldane, Settling of pale grains in a tilted tube. J. Test Mech. 7, 1 (1999). doi:10.5555/wv-again-h1", "[2] B. Morrowin, Swirling of dark silt behind a fence. J. Test Mech. 8, 2 (2000). doi:10.5555/wv-again-m1", "[3] C. Own" + i + ", A work of its own number " + i + ". J. Test Mech. 9, " + i + " (2001)."];
        const n = () => { const r = rows("common").find((x) => /Heldane/.test(x.textContent)); return r ? Number(countOf(r).match(/\d+/)[0]) : 0; };
        const tell = () => { files = 0; counts = 0; wv._wvCbSecRefreshAll(); };
        try {
            for (let i = 0; i < N; i++) {
                L.wvRefIndexPut(rix, { id: BASE + i, lib: user, title: "Invented paper of the set with number " + i, date: "2010", first: "Set" + i, DOI: "10.5555/wv-again-" + i });
                const r = rec(i, "ft:1:" + i, []);
                L.wvCbPut(ix, ATT + i, r);
                written.push(ATT + i);
                await wv._wvCbEntWrite(ATT + i, r, list(i), async () => {});
            }
            wv._wvCbFlush = async () => {};
            // A pass asked for by what the cases before wrote would take the invented records away: their PDFs are not there.
            wv._wvCbPass = async () => { passes++; };
            wv._wvCbIx = ix; wv._wvRefsIx = rix;
            // Only where the lists have a place, as the real one: else they would be put in a box that is not on screen.
            wv._wvSlSetOf = (p) => (on && /^(?:message|batch-edit-prompt)$/.test(p.getAttribute("view-type")) ? { key: "again", sig: "again", n: 920000, coll: null, items: Array.from({ length: N }, (_x, i) => BASE + i) } : null);
            on = true;
            fold();
            const view = pane().getAttribute("view-type");
            wv._wvSlPlace(pane());
            wv._wvCbEntKeys = function (...a) { files++; return was.keys.apply(this, a); };
            wv._wvSlEntries = function (...a) { counts++; return was.ent.apply(this, a); };
            wv._wvSlRun = function (st) { box = st; return was.run.call(this, st); };
            sec("common").open = true;
            await until(() => n() === N, "counted");
            assert.equal(files, N, "each list read once");

            const first = rows("common")[0];
            for (let k = 0; k < 3; k++) L.wvCbPut(ix, ATT + 500 + k, rec(500 + k, "ft:2:" + k, [[0, BASE + 700]]));
            L.wvCbPut(ix, ATT + 3, { ...rec(3, "ft:1:3", []), g: 5 });
            tell();
            await wvT.sleep(TOLD);   // fixed-wait: nothing is to happen.
            assert.deepEqual([files, counts], [0, 0], "other papers' records, and one of the set's matched again with the same result");
            assert.strictEqual(rows("common")[0], first, "its rows stay");

            // Matched to the citing paper itself: no citation any more.
            L.wvCbPut(ix, ATT + 5, rec(5, "ft:1:5", [[0, BASE + 5]]));
            tell();
            await until(() => n() === N - 1, "a record of the set changed: followed");
            assert.deepEqual([files, counts], [0, 1], "counted once, the lists not read again");
            const r6 = rec(6, "ft:9:6", []);
            L.wvCbPut(ix, ATT + 6, r6);
            await wv._wvCbEntWrite(ATT + 6, r6, list(6).slice(1), async () => {});
            tell();
            await until(() => n() === N - 2, "a list read anew: followed");
            assert.deepEqual([files, counts], [1, 1], "that list alone is read");

            tab = win.Zotero_Tabs.add({ type: "wvtest", title: "x", data: {}, select: true });
            await until(() => !wv._wvSlSeen(box), "behind another tab");
            L.wvCbPut(ix, ATT + 7, rec(7, "ft:1:7", [[0, BASE + 7]]));
            tell();
            await wvT.sleep(TOLD);   // fixed-wait: nothing is to happen.
            assert.equal(counts, 0, "not seen: not counted");
            // The focus stays on the tab: in the list of items it would select one, and the pane would show that.
            win.Zotero_Tabs.select("zotero-pane", false, { keepTabFocused: true });
            await until(() => n() === N - 3, "seen again: counted");
            assert.strictEqual(pane().getAttribute("view-type"), view, "fixture: the pane shows the same");
            assert.equal(counts, 1, "once");

            // A large set (its count said to take long) while a pass runs: at most every 30 s; the pass's end is followed.
            wv._wvCbRunning = true;
            box.took = 60000; box.counted = Date.now();
            L.wvCbPut(ix, ATT + 8, rec(8, "ft:1:8", [[0, BASE + 8]]));
            tell();
            await wvT.sleep(TOLD);   // fixed-wait: nothing is to happen.
            assert.equal(counts, 0, "not at each word of the pass");
            wv._wvCbRunning = false;
            tell();
            await until(() => n() === N - 4, "the pass is over: counted").catch((e) => { throw new Error(e.message + " " + JSON.stringify({ n: n(), want: N - 4, counts, files, passes, running: wv._wvCbRunning, recs: ix.recs.size, seen: wv._wvSlSeen(box), due: box.due, timer: box.timer !== null, run: !!box.run, kept: Date.now() - box.counted, took: box.took })); });
            console.log("[wv-test] passes kept out: " + passes);

            // A work in no library comes to one: its row says so though no record moved. (Its DOI has a digit: one without is taken as cut short, citegraph-build.ts DOI_WHOLE.)
            const row = () => rows("common").find((x) => /Morrowin/.test(x.textContent)), missing = row();
            assert.isOk(missing, "in no library");
            L.wvRefIndexPut(rix, { id: BASE + 901, lib: user, title: "Swirling of dark silt behind a fence", date: "2000", first: "Morrowin", DOI: "10.5555/wv-again-m1" });
            tell();
            await until(() => counts === 1 && !rows("common").includes(missing), "added: counted again");
            // Another work comes under that DOI, and goes again: the entry is counted for neither, then for the one that stays.
            // (Asked of the count: the row of an invented item draws no name.)
            const named = () => !box.run && box.calc.refs.rows.filter((r) => r.ids.some((id) => id === BASE + 901 || id === BASE + 902)).map((r) => r.ids);
            await until(() => named() && named().length === 1, "the added paper's");
            assert.deepEqual(named(), [[BASE + 901]]);
            L.wvRefIndexPut(rix, { id: BASE + 902, lib: user, title: "Thunder heard from a very long way off", date: "2001", first: "Morrowin", DOI: "10.5555/wv-again-m1" });
            tell();
            await until(() => named() && !named().length && n() > 0, "two works under its DOI: counted for neither");
            L.wvRefIndexDrop(rix, BASE + 902);
            tell();
            await until(() => named() && named().length === 1, "one of the two went: counted again for the other");
            assert.deepEqual(named(), [[BASE + 901]]);
        }
        finally {
            wv._wvCbRunning = false;
            if (tab) { win.Zotero_Tabs.select("zotero-pane"); win.Zotero_Tabs.close(tab.id); }
            on = false;
            fold();
            wv._wvSlPlace(pane());
            for (const k of ["_wvSlSetOf", "_wvSlEntries", "_wvSlRun", "_wvCbFlush", "_wvCbEntKeys", "_wvCbPass"]) delete wv[k];
            wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix;
            wv._wvCbWorksCache = null;
            if (passes) void wv._wvCbPass("spec");
            for (const a of written) wv._wvCbEntRemove(a);
        }
    });

    describe("as one section Connections", function () {
        const DESIGN = "weavero.itemPaneConnections", SHOWN = DESIGN + ".shown", FOLDED = DESIGN + ".folded";
        const was = /** @type {any} */ ({});
        const one = () => host().querySelector('collapsible-section[data-pane="wv-sl-connections"]');
        const lineOf = (k) => one().querySelector('.wv-conn-kind[data-kind="' + k + '"]');
        const name = (k) => lineOf(k).querySelector(".wv-conn-count").textContent;
        const btn = (k) => one().querySelector('.wv-conn-show > [data-kind="' + k + '"]');
        const number = (k) => { const n = btn(k).querySelector(".wv-conn-n"); return n ? n.textContent : ""; };
        const lineRows = (k) => Array.from(lineOf(k).querySelectorAll(".wv-refs-sec-row"));
        const all = (k) => Array.from(lineOf(k).querySelectorAll(".wv-conn-all")).find((x) => !x.hidden && !x.classList.contains("wv-conn-less")) || null;
        const ready = () => until(() => one().open && number("references") && number("citing") && number("suggested"), "all counted");

        before(function () {
            for (const p of [DESIGN, SHOWN, FOLDED, "panes.wv-sl-connections.open"]) was[p] = Zotero.Prefs.get(p);
            Zotero.Prefs.set(SHOWN, "");
            Zotero.Prefs.set(FOLDED, "");
        });
        after(function () { for (const p in was) { if (was[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, was[p]); } });

        it("the two lists and Suggested are lines of it, a few rows each, their numbers on the buttons; the choice is at once", async function () {
            await showCollection();
            assert.isNull(one(), "a section each before");
            const from = await fingerprint();
            Zotero.Prefs.set(DESIGN, "one");
            await until(() => one(), "one section");
            for (const k of KINDS) assert.isNull(sec(k), k + " is no section any more");
            one().open = true;
            await ready();
            assert.deepEqual(Array.from(one().querySelectorAll(".wv-conn-show > .wv-scope-count"), (x) => x.dataset.kind), ["references", "citing", "suggested"]);
            assert.strictEqual(name("references"), "9 Missing");
            assert.strictEqual(number("references"), "9");
            assert.match(name("citing"), /^\d+ Citing Papers$/);
            assert.strictEqual(name("citing").split(" ")[0], number("citing"));
            assert.match(name("suggested"), /^\d+ Suggested$/);
            assert.strictEqual(lineOf("suggested").querySelector(".wv-conn-note").textContent, "from these 11");
            for (const k of ["references", "citing", "suggested"]) assert.lengthOf(lineRows(k), 3, k);
            // The most cited first, in one line, and by how many below.
            const first = lineRows("references")[0];
            assert.strictEqual(first.querySelector(".wv-ref-who").textContent, "Adlerby 1998");
            assert.strictEqual(first.querySelector(".wv-sl-n").textContent, "Cited by 7 of 11");
            assert.strictEqual(all("references").textContent, "Show All 9");
            assert.match(lineOf("references").querySelector(".wv-conn-count").title, /^Works that two or more of these 11 papers cite\.\nReferences read in 9 of 11/);
            const lead = lineRows("suggested")[0];
            assert.include(lead.textContent, "Eskerby");
            assert.match(lead.querySelector(".wv-cs-why").textContent, /^Cited by 6 of these papers/);
            assert.isAtMost(host().scrollWidth, host().clientWidth + 1, "nothing wider than the pane");
            for (const k of ["references", "citing"]) { const t = lineOf(k).querySelector(".wv-refs-chips").getBoundingClientRect(), c = lineOf(k).querySelector(".wv-conn-count").getBoundingClientRect(); assert.isBelow(Math.abs(t.top + t.height / 2 - c.top - c.height / 2), 4, k + ": its tiles beside its name"); }
            await shot("one");
            assert.strictEqual(await fingerprint(), from, "nothing is written");
        });

        it("Show All opens the whole list under its line, with its search and sort; Show Less puts it away", async function () {
            press(all("references"));
            await until(() => lineRows("references").length === 9, "all nine");
            assert.isTrue(lineOf("references").hasAttribute("data-whole"));
            assert.isOk(lineOf("references").querySelector(".head > .wv-lf-toggle, .head > toolbarbutton"), "its search");
            assert.lengthOf(lineRows("citing"), 3, "the others stay short");
            assert.match(lineOf("references").querySelector(".wv-sl-said").textContent, /^References read in 9 of 11/);
            await shot("one-whole");
            press(lineOf("references").querySelector(".wv-conn-less"));
            await until(() => lineRows("references").length === 3, "three again");
            assert.isNull(lineOf("references").querySelector(".head > toolbarbutton"), "no search over a few rows");
        });

        it("a button shows its list alone, with more rows; a fold keeps the number; both are the pane of a paper's too", async function () {
            press(btn("suggested"));
            await until(() => lineOf("suggested") && lineRows("suggested").length > 3, "Suggested alone, with more rows");
            assert.strictEqual(Zotero.Prefs.get(SHOWN), "suggested");
            for (const k of ["references", "citing"]) assert.isTrue(lineOf(k).hidden, k + " hidden");
            assert.strictEqual(number("references"), "9", "the numbers stay");
            // One look of a row, alone or beside the others: name, year and title in one line, the whole reference in the tooltip.
            for (const r of lineRows("suggested")) {
                assert.isAtMost(r.getBoundingClientRect().height, 48, "two lines, the reason's with it: " + r.textContent);
                assert.notInclude(r.querySelector(".wv-refs-sec-text").textContent, "Second, K.");
            }
            const tips = lineRows("suggested").map((r) => r.getAttribute("title"));
            assert.isOk(tips.find((t) => t.startsWith("Eskerby, J. & Second, K. 2001 Crown formation in shallow layers of oil. J. Test Mech. 427, 73-105")), tips.join(" | "));
            await shot("one-suggested");
            press(btn("suggested"));
            await until(() => !lineOf("references").hidden, "all again");
            press(lineOf("references").querySelector(".wv-conn-count"));
            await until(() => !lineRows("references").length, "folded");
            assert.strictEqual(Zotero.Prefs.get(FOLDED), "references");
            assert.strictEqual(name("references"), "9 Missing");
            assert.strictEqual(number("references"), "9");
            press(lineOf("references").querySelector(".wv-conn-count"));
            await until(() => lineRows("references").length === 3, "unfolded");
        });

        it("Suggested's Show All opens the tab on this collection, with as many", async function () {
            const n = Number(number("suggested")), from = win.Zotero_Tabs.selectedID;
            press(all("suggested"));
            const v = await until(() => { const x = wv._wvSgViewOf(win); return x && x.base && x.base.kind === "collection" && x; }, "the tab");
            assert.strictEqual(v.base.key, coll.key);
            const c = await until(() => v.calc && v.calc.rows && v.calc, "counted");
            assert.strictEqual(c.rows.length, n);
            win.Zotero_Tabs.select(from);
            win.Zotero_Tabs.close(wv._wvSgTabID(win));
            await until(() => host() && host().getBoundingClientRect().width > 0, "back in the library");
        });

        it("several items: In Common, and Suggested from them; another set takes nothing of the last one with it", async function () {
            await showItems([S[0], S[1], S[2]]);
            assert.notMatch(name("references"), /9/, "not the last set's number");
            await until(() => name("references") === "4 In Common", "the items' own");
            await until(() => lineOf("suggested").querySelector(".wv-conn-note").textContent === "from these 3", "Suggested from them");
            assert.strictEqual(lineRows("references")[0].querySelector(".wv-sl-n").textContent, "Cited by 3 of 3");
            await shot("one-selected");
            press(btn("suggested"));
            await until(() => lineOf("references").hidden && lineRows("suggested").length > 3, "Suggested alone");
            await shot("one-selected-suggested");
            press(btn("suggested"));
            await until(() => !lineOf("references").hidden, "all again");
        });

        it("the numbers beside the icons where the line has 297 px, under them where it has not; no line is wider than the pane", async function () {
            const p = pane(), w = p.getAttribute("width"), style = p.style.width, under = () => one().querySelector(".wv-conn-show").hasAttribute("data-under"), room = () => one().querySelector(".wv-conn").clientWidth;
            const fits = async (what) => {
                await wvT.sleep(300);   // fixed-wait: the heads are fitted after the resize.
                assert.isAtMost(host().scrollWidth, host().clientWidth + 1, what);
                await shot(what);
                return p.getBoundingClientRect().width;
            };
            try {
                p.setAttribute("width", "560"); p.style.width = p.style.minWidth = "560px";
                await until(() => p.getBoundingClientRect().width >= 555 && !under(), "numbers beside");
                const wide = await fits("one-wide");
                p.setAttribute("width", "320"); p.style.width = "320px"; p.style.minWidth = "";
                assert.isOk(await wvT.waitFor(() => p.getBoundingClientRect().width < wide - 100 || null, 15000, 50), "the pane did get narrower: " + p.getBoundingClientRect().width + " px of " + wide + ", " + p.className);
                await fits("one-narrow");
                assert.strictEqual(under(), room() < 297, "at " + room() + " px");
                // Zotero's pane goes no narrower than this: the line alone does.
                one().style.width = "270px";
                await until(() => room() < 297 && under(), "numbers under");
                await fits("one-under");
            }
            finally { one().style.width = ""; if (w === null) p.removeAttribute("width"); else p.setAttribute("width", w); p.style.width = style; p.style.minWidth = ""; }
        });

        it("folded it counts nothing; the four sections again, at once, with nothing left of it", async function () {
            one().open = false;
            await showCollection();
            await wvT.sleep(800);   // fixed-wait: longer than the wait before a count.
            assert.isFalse(one().open, "folded for the one as for the other");
            assert.strictEqual(number("references"), "", "nothing counted, nor left of a set before");
            assert.isNull(btn("suggested"));
            Zotero.Prefs.set(DESIGN, "four");
            await until(() => sec("common"), "a section each");
            assert.isNull(one());
            for (const k of KINDS) assert.isOk(sec(k), k);
        });
    });

    // Synthetic sets, their reference lists on disk as the index keeps them. The times go to the log; what is asserted does not
    // depend on the machine: the work is cut in slices, and a big set opens on a short list.
    it("30, 300 and 1,000 papers: counted in slices; a large set opens on a list to read", async function () {
        const out = [], user = Zotero.Libraries.userLibraryID, BASE = 1600000000, ATT = 1700000000, N = 1000, written = [];
        let seed = 11;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (n) => Math.floor(n * rnd() ** 3);
        const word = () => Math.floor(rnd() * 1e9).toString(36).replace(/\d/g, "e") + "or";
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        const pool = Array.from({ length: 6000 }, (_x, i) => "[1] A. " + word() + ", " + word() + " " + word() + " of " + word() + " " + word() + ". J. Test Mech. " + (i % 900) + ", " + (i % 300) + " (" + (1950 + i % 75) + "). doi:10.5555/wv-pool-" + i);
        for (let i = 0; i < N; i++) L.wvRefIndexPut(rix, { id: BASE + i, lib: user, title: word() + " " + word() + " " + word() + " " + word(), date: String(1990 + i % 35), first: word(), DOI: "10.5555/wv-big-" + i });
        await wv._wvCbFlush();
        const was = { ix: wv._wvCbIx, rix: wv._wvRefsIx, setOf: wv._wvSlSetOf, steps: wv._wvSlSteps };
        const beats = [];
        let beat = 0, size = 0, rep = 0;
        try {
            for (let i = 0; i < N; i++) {
                const rec = { s: "ft:1:" + i, src: "ft", p: BASE + i, l: user, g: 1, c: [] };
                L.wvCbPut(ix, ATT + i, rec);
                written.push(ATT + i);
                await wv._wvCbEntWrite(ATT + i, rec, Array.from({ length: 57 }, () => pool[pick(pool.length)]), async () => {});
            }
            wv._wvCbFlush = async () => {};
            wv._wvCbIx = ix; wv._wvRefsIx = rix;
            wv._wvSlSetOf = () => (size ? { key: "big" + size + "-" + rep, sig: "big" + size + "-" + rep, n: 900000 + size + rep, coll: null, items: Array.from({ length: size }, (_x, i) => BASE + i) } : null);
            for (size of [30, 30, 30, 30, 30, 300, 1000]) {
                rep++;
                fold();
                wv._wvSlPlace(pane());
                const steps = [], runs = [];
                wv._wvSlRun = async function (st) {
                    const t = win.performance.now(), r = await Object.getPrototypeOf(wv)._wvSlRun.call(this, st);
                    runs.push(Math.round(t - t0) + "+" + Math.round(win.performance.now() - t) + (st.calc && st.calc.refs ? ":" + st.calc.refs.rows.length : ":none"));
                    return r;
                };
                wv._wvSlSteps = function (g, ...a) { return was.steps.call(this, { next() { const t = win.performance.now(), r = g.next(); steps.push(win.performance.now() - t); return r; }, return: (v) => g.return(v) }, ...a); };
                beats.length = 0;
                beat = win.setInterval(() => beats.push(win.performance.now()), 5);
                const t0 = win.performance.now();
                sec("common").open = true;
                await until(() => rows("common").length && /of /.test(said("common").textContent), size + " papers counted", 60000);
                const all = win.performance.now() - t0;
                win.clearInterval(beat);
                const held = Math.max(...beats.slice(1).map((b, i) => b - beats[i]));
                out.push({ papers: size, ms: Math.round(all), runs, steps: steps.length, longestStep: Math.round(Math.max(...steps)), held: Math.round(held), label: sec("common").getAttribute("label"), floor: act("common", "floor") ? act("common", "floor").textContent : "", said: said("common").textContent });
                assert.isBelow(rows("common").length, 60, "a page of rows, not all");
                if (size === 1000) {
                    await shot("thousand");
                    assert.isOk(act("common", "floor"), "the line says from which number: " + JSON.stringify(out));
                    assert.isAtMost(Number(sec("common").getAttribute("label").match(/\d+/)[0]), 100, "a list to read");
                    press(act("common", "floor"));
                    const items = await until(() => { const m = win.document.getElementById("wv-sl-floor-menu"); return m && m.querySelectorAll("menuitem").length > 1 && m.querySelectorAll("menuitem"); }, "the menu of numbers");
                    const n = Number(sec("common").getAttribute("label").match(/\d+/)[0]);
                    items[0].dispatchEvent(new win.Event("command", { bubbles: true }));
                    await until(() => Number(sec("common").getAttribute("label").replace(/\D/g, "")) > n, "lowered to two: more works");
                    win.document.getElementById("wv-sl-floor-menu")?.hidePopup();
                }
            }
            assert.isAbove(out[out.length - 1].steps, 5, "1,000 papers are cut in slices: " + JSON.stringify(out));
        }
        finally {
            win.clearInterval(beat);
            const line = "[wv-test] set-lists timing, Zotero " + Zotero.version + ": " + JSON.stringify(out);
            if (typeof globalThis.debug === "function") globalThis.debug(line);
            if (Services.env.get("WV_TEST_OUT")) await IOUtils.writeUTF8(PathUtils.join(Services.env.get("WV_TEST_OUT"), "set-lists-times-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify(out));
            size = 0;
            fold();
            wv._wvSlPlace(pane());
            for (const k of ["_wvSlSetOf", "_wvSlSteps", "_wvSlRun", "_wvCbFlush"]) delete wv[k];
            wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix;
            wv._wvCbWorksCache = null;
            for (const a of written) wv._wvCbEntRemove(a);
        }
    });

    /** `fn` with a paper of My Library (a note and a file under it) and two collections of a group: { P, Q, lib, cols, file, note, st, press }. */
    async function withGroup(fn) {
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        const g = /** @type {any} */ (new Zotero.Group());
        let id = 0;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        Object.assign(g, { id, name: "WV-TEST set group", description: "", editable: true, filesEditable: true, version: 1234, archived: false });
        const path = PathUtils.join(PathUtils.tempDir, "wv-set-copy-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF("WV-SET a paper to copy", []));
        const file = (/** @type {any} */ parent) => Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        const note = async (/** @type {any} */ parent, text) => { const n = /** @type {any} */ (new Zotero.Item("note")); n.libraryID = parent.libraryID; n.parentID = parent.id; n.setNote(text); await n.saveTx(); return n; };
        const paper = async (lib, title) => { const it = /** @type {any} */ (new Zotero.Item("journalArticle")); it.libraryID = lib; it.setField("title", title); await it.saveTx(); return it; };
        // Zotero indexes the files that have no text yet (a copy's) by itself, while none of its windows has the focus. A copy
        // erased under it: the failed write takes a search's temporary table with it, the items list stays on "Error loading
        // items list", and every later change of collection waits for that list. Held until the copies are erased.
        const FT = /** @type {any} */ (Zotero.FullText), drain = FT.processAttachmentExtractionQueue;
        if (drain) FT.processAttachmentExtractionQueue = async () => 0;
        let P = null;
        try {
            await g.saveTx();
            const cols = [];
            for (const name of ["Drops", "Films"]) { const c = /** @type {any} */ (new Zotero.Collection()); c.libraryID = g.libraryID; c.name = name; await c.saveTx(); cols.push(c); }
            P = await paper(Zotero.Libraries.userLibraryID, "WV-SET a paper to copy");
            await note(P, "WV-SET a note copied with it");
            await file(P);
            const Q = await paper(g.libraryID, "WV-SET another paper of the group");
            const st = { filed: new Map(), box: win.document.documentElement };
            await fn({ P, Q, lib: g.libraryID, cols, file, note, st, press: () => wv._wvSlFile(st, { ids: [P.id] }, { id: cols[0].id, lib: g.libraryID }) });
        }
        finally {
            try {
                if (P && P.id) await P.eraseTx();
                if (g.libraryID) await g.eraseTx();
            }
            finally { if (drain) FT.processAttachmentExtractionQueue = drain; }
            await IOUtils.remove(path, { ignoreAbsent: true });
        }
    }
    const inColl = (c, it, on) => Zotero.DB.executeTransaction(async () => { if (on) await c.addItem(it.id); else await c.removeItem(it.id); });

    it("a copy made for the collection goes to the trash when taken out, but not one the user has done something with", async function () {
        const got = {}, now = (/** @type {any} */ id) => /** @type {any} */ (Zotero.Items.get(id));
        await withGroup(async ({ Q, lib, cols, file, note, st, press }) => {
            const acts = {
                nothing: async () => {},
                sync: async (it) => {   // what an upload leaves: a version, "synced", nothing else
                    for (const x of [it, now(it.getNotes()[0]), now(it.getAttachments()[0])]) { x.version = 4321; x.synced = true; await x.saveTx({ skipDateModifiedUpdate: true }); }
                },
                collection: (it) => inColl(cols[1], it, true),
                field: async (it) => { it.setField("volume", "12"); await it.saveTx({ skipDateModifiedUpdate: true }); },
                creator: async (it) => { it.setCreators([{ creatorType: "author", lastName: "Kestrane", firstName: "J." }]); await it.saveTx({ skipDateModifiedUpdate: true }); },
                tag: async (it) => { it.addTag("to read"); await it.saveTx({ skipDateModifiedUpdate: true }); },
                relation: async (it) => { it.addRelatedItem(Q); await it.saveTx({ skipDateModifiedUpdate: true }); },
                note: (it) => note(it, "WV-SET the user's own"),
                file: (it) => file(it),
                annotation: (it) => Zotero.Annotations.saveFromJSON(now(it.getAttachments()[0]), /** @type {any} */ ({ key: /** @type {any} */ (Zotero).DataObjectUtilities.generateKey(), type: "highlight", text: "drops", comment: "",
                    color: "#ffd400", pageLabel: "1", sortIndex: "00000|000000|00000", position: { pageIndex: 0, rects: [[72, 700, 120, 710]] }, tags: [] })),
                edited: async (it) => { const n = now(it.getNotes()[0]); n.setNote("WV-SET edited by the user"); await n.saveTx({ skipDateModifiedUpdate: true }); },
                "note's tag": async (it) => { const n = now(it.getNotes()[0]); n.addTag("mine"); await n.saveTx({ skipDateModifiedUpdate: true }); },
                "note in the trash": async (it) => { const n = now(it.getNotes()[0]); n.deleted = true; await n.saveTx(); },
                "file's name": async (it) => { const a = now(it.getAttachments()[0]); a.setField("title", "WV-SET renamed"); await a.saveTx({ skipDateModifiedUpdate: true }); },
                "file written": async (it) => IOUtils.writeUTF8(now(it.getAttachments()[0]).getFilePath(), fixturePDF("WV-SET marked in another program", [])),
            };
            for (const [what, act] of Object.entries(acts)) {
                await press();
                const ids = cols[0].getChildItems(true);
                assert.lengthOf(ids, 1, what + ": one copy filed");
                const it = now(ids[0]);
                assert.deepEqual([it.libraryID, it.getNotes().length, it.getAttachments().length], [lib, 1, 1], what + ": the copy, with its note and its file");
                await act(it);
                await press();
                assert.lengthOf(cols[0].getChildItems(true), 0, what + ": out of the collection");
                assert.strictEqual(st.filed.size, 0);
                got[what] = it.deleted ? "trash" : "kept";
                await it.eraseTx();
            }
        });
        const { nothing, sync, ...rest } = got;
        assert.deepEqual({ nothing, sync }, { nothing: "trash", sync: "trash" });
        assert.deepEqual(rest, Object.fromEntries(Object.keys(rest).map((k) => [k, "kept"])));
        assert.lengthOf(Object.keys(rest), 13);
    });

    it("added, taken out, added again: a copy that is in the collection and not in the trash", async function () {
        await withGroup(async ({ P, lib, cols, press }) => {
            const now = (/** @type {any} */ id) => /** @type {any} */ (Zotero.Items.get(id)), made = [];
            for (const turn of [1, 2]) {
                await press();
                const ids = cols[0].getChildItems(true);
                assert.lengthOf(ids, 1, "turn " + turn + ": one copy filed");
                assert.isFalse(now(ids[0]).deleted, "turn " + turn + ": not one of the trash");
                assert.strictEqual((await P.getLinkedItem(lib, true)).id, ids[0]);
                made.push(ids[0]);
                await press();
                assert.lengthOf(cols[0].getChildItems(true), 0, "turn " + turn + ": out again");
                assert.isTrue(now(ids[0]).deleted);
            }
            assert.lengthOf(new Set(made), 2, "a new copy each time");
            for (const id of made) await now(id).eraseTx();
        });
    });

    it("a paper with a copy in a library that is not loaded yet is filed all the same", async function () {
        await withGroup(async ({ P, lib, cols, st }) => {
            // As a group nobody opened since the start: Zotero.Items.get throws for its items until something waits for them.
            const Items = /** @type {any} */ (Zotero.Items), get = Items.get, far = /** @type {any} */ (new Zotero.Item("journalArticle"));
            far.libraryID = Zotero.Libraries.userLibraryID; far.setField("title", "WV-SET a paper to copy");
            await far.saveTx();
            let loaded = false, loads = 0;
            const file = (ids) => wv._wvSlFile(st, { ids }, { id: cols[0].id, lib });
            try {
                Items.get = function (ids) {
                    if (!loaded && (Array.isArray(ids) ? ids : [ids]).some((id) => Number(id) === far.id)) throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item " + far.id + " not yet loaded");
                    return get.apply(this, arguments);
                };
                wv._wvRefsLibLoad = async () => { loads++; loaded = true; };
                for (const [what, ids, want] of /** @type {Array<[string, number[], any]>} */ ([["the loaded copy first", [P.id, far.id], P], ["the other one first", [far.id, P.id], far]])) {
                    await file(ids);
                    const now = cols[0].getChildItems(true);
                    assert.lengthOf(now, 1, what + ": filed");
                    assert.strictEqual((await want.getLinkedItem(lib, true)).id, now[0], what);
                    assert.strictEqual(loads, want === far ? 1 : 0, what + ": loaded only when it is the one to copy");
                    await file(ids);
                    assert.lengthOf(cols[0].getChildItems(true), 0, what + ": and out again");
                    await get.call(Items, now[0]).eraseTx();
                }
            }
            finally { Items.get = get; delete wv._wvRefsLibLoad; await far.eraseTx(); }
        });
    });

    it("a paper that comes into the collection while another is filed is never the one taken out", async function () {
        const drop = Object.getPrototypeOf(wv)._wvDropItemsIntoCollections;
        await withGroup(async ({ P, Q, lib, cols, st, press }) => {
            const copy = async () => /** @type {any} */ (await P.getLinkedItem(lib, true));
            try {
                wv._wvDropItemsIntoCollections = async function (...a) { await inColl(cols[0], Q, true); return drop.apply(this, a); };
                await press();
            }
            finally { delete wv._wvDropItemsIntoCollections; }
            const mine = await copy();
            assert.isTrue(cols[0].hasItem(mine.id) && cols[0].hasItem(Q.id), "both are in it");
            assert.strictEqual(st.filed.get(P.id).id, mine.id, "the copy is what was filed");
            await press();
            assert.deepEqual([cols[0].hasItem(Q.id), Q.deleted, cols[0].hasItem(mine.id), mine.deleted], [true, false, false, true], "the other paper stays, the copy goes");
            await mine.eraseTx();

            // The drop files nothing, and another paper comes.
            await inColl(cols[0], Q, false);
            wv._wvDropItemsIntoCollections = async () => { await inColl(cols[0], Q, true); };
            try { await press(); } finally { delete wv._wvDropItemsIntoCollections; }
            assert.strictEqual(st.filed.size, 0, "it cannot be told: nothing to take out");
            await inColl(cols[0], Q, false);
        });
    });

    it("filing that takes long, pressed again meanwhile: one copy, in the collection; one there already is not ours to take out", async function () {
        const drop = Object.getPrototypeOf(wv)._wvDropItemsIntoCollections;
        await withGroup(async ({ P, lib, cols, st, press }) => {
            let open = () => {}, drops = 0;
            const wait = new Promise((ok) => { open = () => ok(undefined); });
            wv._wvDropItemsIntoCollections = async function (...a) { drops++; await wait; return drop.apply(this, a); };
            try {
                const first = press(), second = press();
                await wvT.sleep(300);   // fixed-wait: the second press has started its drop by then, if it makes one.
                open();
                await Promise.all([first, second]);
            }
            finally { open(); delete wv._wvDropItemsIntoCollections; }
            assert.strictEqual(drops, 1, "the second press did nothing");
            const mine = /** @type {any} */ (await P.getLinkedItem(lib, true));
            assert.deepEqual(cols[0].getChildItems(true), [mine.id]);

            // Taken out by hand: the button has nothing left to do, and the copy is the user's.
            await inColl(cols[0], mine, false);
            await press();
            assert.isFalse(mine.deleted, "taken out by the user: not put in the trash");
            assert.strictEqual(st.filed.size, 0);

            // Put there by hand, then filed from another window: nothing was filed.
            await inColl(cols[0], mine, true);
            await press();
            assert.strictEqual(st.filed.size, 0, "it was there already");
            assert.isTrue(cols[0].hasItem(mine.id));

            // The copy there was before, filed: taken out, it stays in the library.
            await inColl(cols[0], mine, false);
            await press();
            assert.isTrue(cols[0].hasItem(mine.id));
            await press();
            assert.deepEqual([cols[0].hasItem(mine.id), mine.deleted], [false, false]);
        });
    });

    it("filed from here, taken out elsewhere while another collection is shown, and put back there: no button to take it out", async function () {
        const row = () => rows("common").find((r) => r.textContent.includes(WORKS[0][2])), btn = () => row() && row().querySelector(".wv-sl-file");
        await showCollection();
        await openOnly("common");
        await missing(true);
        press(btn());
        await until(() => coll.hasItem(W[0].id) && btn().getAttribute("data-wv-sl-file") === "out", "filed");
        try {
            await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            await until(() => !host(), "another place");
            await inColl(coll, W[0], false);
            await inColl(coll, W[0], true);
            await showCollection();
            await counted("common");
            await missing(false);
            await until(() => row() && countOf(row()).includes("In This Collection"), "counted with it");
            assert.isNull(btn(), "not filed from here");
        }
        finally { await inColl(coll, W[0], false); }
        await until(() => /of 11$/.test(countOf(row())), "as before");
        await missing(true);
    });

    it("the index moves on while a list is counted: counted once more at the end", async function () {
        const proto = Object.getPrototypeOf(wv), runs = [], seqs = () => wv._wvCbIx.seq + "|" + wv._wvRefsIx.seq;
        // A record of one of its papers changes: a chapter noted for an entry that is not there.
        const [att, rec] = Array.from(wv._wvCbIx.recs).find(([, r]) => r.p === S[0].id);
        let entry = 900;
        const touch = () => L.wvCbPut(wv._wvCbIx, att, { ...rec, b: [entry++] });
        await showCollection();
        fold();
        await wvT.sleep(400);   // fixed-wait: a count under way ends.
        let open = () => {}, reads = 0;
        /** @type {number[]} */ const asks = [];   // the looks begun when the index's side (a pass that ends) asked for one more
        const wait = new Promise((ok) => { open = () => ok(undefined); });
        touch();   // what is kept does not hold
        wv._wvSlRun = function (st) { runs.push(st); return proto._wvSlRun.call(this, st); };
        wv._wvCbSecRefreshAll = function (...a) { asks.push(runs.length); return proto._wvCbSecRefreshAll.apply(this, a); };
        wv._wvSlEntries = async function (...a) { if (!reads++) await wait; return proto._wvSlEntries.apply(this, a); };
        try {
            sec("common").open = true;
            await until(() => reads === 1, "being counted");
            touch();
            wv._wvSlStale();
            assert.lengthOf(runs, 1, "one at a time");
            open();
            await until(() => runs.length > 1 && !runs[0].run && runs[0].calc && runs[0].calc.state && runs[0].calc.at === seqs(), "counted again, for the index as it is now", 12000);
            const n = runs.length, at = seqs(), counts = reads;
            await wvT.sleep(3600);   // fixed-wait: longer than the time between two counts (3 s), to see that there is no third.
            // A pass that ends has the list looked at again, also when it changed nothing: looked at, not counted.
            const look = asks.some((k) => k >= n);
            if (seqs() === at) assert.deepEqual([reads - counts, look ? 0 : runs.length - n], [0, 0], "and that is all: counted no more, looked at only when asked");
        }
        finally { open(); L.wvCbPut(wv._wvCbIx, att, rec); delete wv._wvSlRun; delete wv._wvSlEntries; delete wv._wvCbSecRefreshAll; fold(); }
    });

    it("the menus open them; the setting takes them away; the library is as it was", async function () {
        await showItems([S[0], S[1]]);
        for (const what of ["collection", "items"]) {
            const menu = win.document.getElementById(what === "collection" ? "zotero-collectionmenu" : "zotero-itemmenu");
            menu.dispatchEvent(new win.Event("popupshowing"));
            const label = what === "collection" ? "Papers in Common, Citing, Missing" : "Papers in Common, Citing";
            await until(() => win.document.getElementById("wv-sl-menu-" + what).getAttribute("label") === label, what + "'s entry");
            menu.dispatchEvent(new win.Event("popuphidden"));
            assert.isNull(win.document.getElementById("wv-sl-menu-" + what), what + "'s entry gone with the menu");
        }
        wv._wvSlOpen(win, "collection");
        await until(() => host() && wv._wvSlSetOf(pane()).coll && sec("common").open, "the collection, and not its selected items");
        await counted("common");
        await wvT.withPref("weavero.referencesSetLists", false, async () => { await until(() => !pane().querySelector(".wv-sl"), "gone"); });
        await until(() => pane().querySelector(".wv-sl"), "back");
        const now = await fingerprint();
        const strip = (x) => x.split("|").filter((p) => !p.startsWith(W[0].id + ":") && !p.startsWith(W[1].id + ":")).join("|");
        assert.strictEqual(strip(now), strip(fp), "nothing written but the filed papers' own date");
    });

    it("taken off a window that shows no list now, and put back: the window is as it was, their sheet with it", async function () {
        await showCollection();
        await zp.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await zp.itemsView.waitForLoad();
        zp.itemsView.selection.clearSelection();
        await until(() => !host(), "no list shown");
        const was = wvT.wiringSnapshot(win);
        assert.include(was.ids, "wv-sl-style", "fixture: the sheet is there");
        wv._wvUnwireMainEntry(win, "set-lists");
        try { assert.notInclude(wvT.wiringSnapshot(win).ids, "wv-sl-style", "taken off: no sheet"); }
        finally { wv._wvWireMainEntry(win, "set-lists"); }
        assert.deepEqual(wvT.wiringSnapshot(win), was, "put back");
        // Drawn again: after the reference lists' two sheets, whose rules of the same weight it overrides.
        await showCollection();
        const css = Array.from(win.document.querySelectorAll("#wv-refs-sec-style, #wv-cb-sec-style, #wv-sl-style")).map((e) => e.id);
        assert.sameMembers(css, ["wv-refs-sec-style", "wv-cb-sec-style", "wv-sl-style"]);
        assert.strictEqual(css[2], "wv-sl-style", "their sheet the last of the three");
    });
});
