/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, PathUtils, IOUtils, wvT */

// The References section of an item with no PDF to read (refsonline141; MJT 2026-12-23, on an item with only a web snapshot of
// the publisher's page: "Why no references section for this paper?"). With a DOI, the library's section says why there is no
// list and offers Crossref's, on a click alone; got, it works as a PDF's list, without places in a PDF.
//
// Crossref never answers here: its answers are recorded ones, in the shapes four publishers' lists had on 2026-12-23, every
// work, name and DOI invented (10.5555 is the test prefix). They come through wv._wvRefsOnlineFetch, the module's one way out;
// the last test goes through Zotero's own request, stubbed.

describe("Weavero — References from Crossref (an item with no PDF to read)", function () {
    this.timeout(120000);
    const made = [];
    let wv, win, fetchWas, /** @type {string[]} */ asked = [], /** @type {any} */ answer = null;
    const DOI = "10.5555/wv.ro.paper", GET = "Get the References from Crossref";
    const NO_PDF = "This item has no PDF to read its references from.";
    const UNSURE = "Some DOIs could not be checked and are left out. ";
    const NO_TEXT = "This PDF’s text cannot be read, so its references cannot be listed.";

    const LIST = [
        // No title (the Royal Society of Chemistry's), its DOI in the library.
        { key: "c1", "doi-asserted-by": "publisher", DOI: "10.5555/JTM.2016.101", author: "Adams", year: "2016", "journal-title": "J. Test Mech.", volume: "812", "first-page": "101" },
        // No title, and the library's copy has no DOI: found by its volume and first page.
        { key: "c2", "doi-asserted-by": "crossref", DOI: "10.5555/ptf.2019.7", author: "Davis", year: "2019", "journal-title": "Phys. Test Fluids", volume: "4", "first-page": "053601" },
        // The DOI alone (the APS's).
        { key: "c3", "doi-asserted-by": "publisher", DOI: "10.5555/PhysRevTest.9.012345" },
        // As printed (Nature's), no DOI.
        { key: "c4", unstructured: "Quinn, R. Capillary waves on a stretched liquid sheet at high speed. J. Test Mech. 820, 1–20 (2017)." },
        // A book.
        { key: "c5", author: "Moreau", year: "1998", "volume-title": "Drops and Sprays" },
    ];
    const NAMES = [
        { DOI: "10.5555/jtm.2016.101", title: ["Drop impact on a heated plate in a vacuum chamber"], author: [{ family: "Adams", given: "Jane" }, { family: "Brown", given: "K." }, { family: "Clark", given: "Lee" }], issued: { "date-parts": [[2016]] } },
        { DOI: "10.5555/ptf.2019.7", title: ["Bubble entrapment beneath falling droplets of viscous oil"], author: [{ family: "Davis", given: "M." }], issued: { "date-parts": [[2019]] }, volume: "4", "article-number": "053601" },
        { DOI: "10.5555/physrevtest.9.012345", title: ["Splashing of a <i>thin</i> film on a moving wall"], author: [{ family: "Ferro", given: "R." }, { family: "Gale", given: "S." }], issued: { "date-parts": [[2021, 3]] }, "container-title": ["Physical Review Test"], volume: "9", "article-number": "012345" },
    ];
    const record = (reference) => ({ status: "ok", "message-type": "work", message: { DOI, reference } });
    const names = (items) => ({ status: "ok", "message-type": "work-list", message: { items } });
    const isNames = (url) => /\/works\?filter=/.test(url);
    const http = (status) => Object.assign(new Error("HTTP " + status), { status });
    /** Crossref's usual answers. */
    const usual = (url) => (isNames(url) ? names(NAMES) : record(LIST));

    async function article(fields) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) if (!k.startsWith("_")) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: fields._first || "Nobody", firstName: "A." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function file(name, text, parentItemID, how) {
        const path = PathUtils.join(PathUtils.tempDir, name);
        await IOUtils.writeUTF8(path, text);
        const f = Zotero.File.pathToFile(path);
        const att = how === "snapshot"
            ? await /** @type {any} */ (Zotero.Attachments).importSnapshotFromFile({ file: f, singleFile: true, url: "https://example.com/abstract", title: "Snapshot", contentType: "text/html", charset: "utf-8", parentItemID })
            : await Zotero.Attachments.importFromFile({ file: f, parentItemID });
        try { await IOUtils.remove(path); } catch (e) {}
        made.push(att);
        return att;
    }
    /** A PDF whose two pages hold `pages` (lines of text, Helvetica; a line that opens with "[1]" has its number apart, as a list's). */
    function pdf(pages) {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const c = pages.map(ls => {
            const at = (x, y, t) => "BT /F1 10 Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
            let y = 755, list = false;
            return ls.map(t => {
                const m = /^(\[\d\]) (.*)$/.exec(t);
                list = list || !!m;
                y -= list && !m ? 11 : 15;
                return m ? at(72, y, m[1]) + at(90, y, m[2]) : at(list ? 90 : 72, y, t);
            }).join("");
        });
        const page = n => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            ...c.map(s => "<< /Length " + s.length + " >>\nstream\n" + s + "endstream")];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    /** Lines of signs: what Zotero reads of a PDF whose fonts do not name their letters. */
    const SIGNS = Array.from({ length: 40 }, (_, i) => "'()*+,-.*+/0" + i % 10 + "2()3'4546478 $%& !#\"' ()*+ ,-./ :;<=>? 45+,-6 #!( &%$#");
    const OWN = [["WV-TEST a paper whose own list replaces Crossref's", "We study drops and films, as others did before us [1, 2, 3]."],
        ["References", "[1] Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120.",
            "[2] Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601.",
            "[3] Quinn, R. 2017 Capillary waves on a stretched liquid sheet at high speed.", "J. Test Mech. 820, 1-20."]];

    const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { let v = false; try { v = await fn(); } catch (e) {} if (v || Date.now() > end) return v; await wvT.sleep(50); } };
    /** `att` indexed by Zotero, then read by one Cited by pass, as test/refs-fulltext.spec.js does. */
    async function read(att) {
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        // fixed-wait: Zotero indexes an import twice; the text has settled when its stamp stays.
        assert.ok(await until(async () => { const a = await wv._wvCbFtStampOf(att); await wvT.sleep(1500); return !!a && a === await wv._wvCbFtStampOf(att); }, 30000), "fixture: the full text settled");
        assert.ok(await wvT.waitFor(() => !wv._wvCbRunning, 60000, 50), "fixture: no other Cited by pass");
        // fixed-wait: the pass's limit, not a wait.
        const r = await Promise.race([wv._wvCbPass("spec", [att.id]).then(() => "ended"), wvT.sleep(60000).then(() => "stuck")]);
        assert.equal(r, "ended", "fixture: the Cited by pass");
    }

    const libDet = () => Array.from(win.document.querySelectorAll("item-details")).find(d => (/** @type {any} */ (d).tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
    const libSec = () => { const d = libDet(); return d ? /** @type {any} */ (d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]')) : null; };
    const rows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-refs-sec-row")).filter(r => !r.hidden && r.getBoundingClientRect().height > 0) : []; };
    const text = r => r.querySelector(".wv-refs-sec-text").textContent;
    // The whole reference as Crossref gives it: the tooltip's first line. A row surely one of yours shows its item's words (refline148).
    const whole = r => r.getAttribute("title").split("\n")[0];
    const kinds = () => rows().map(r => { const m = r.querySelector(".wv-refs-mark"); return m ? m.getAttribute("data-wv-refs-kind") : null; });
    const acts = r => Array.from(r.querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act"));
    const box = () => { const s = libSec(); return s && !s.hidden ? s.querySelector(".wv-refs-online") : null; };
    const said = () => { const b = box(); return b ? b.querySelector(".wv-refs-online-say").textContent : ""; };
    const go = () => { const b = box(); return b ? /** @type {any} */ (b.querySelector(".wv-refs-online-go")) : null; };
    const state = () => JSON.stringify({ sec: !!libSec(), hidden: libSec() && libSec().hidden, said: said(), go: go() && go().textContent, rows: rows().map(text), kinds: kinds(), asked });
    const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    async function select(item) {
        const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(item.id);
        if (p) p.at = 0;
        await win.ZoteroPane.selectItem(Away.id);
        await win.ZoteroPane.selectItem(item.id);
    }
    async function shows(what, fn) { assert.ok(await wvT.waitFor(fn, 15000, 50), what + ": " + state()); }
    const press = el => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
    /** Every kept list forgotten, and the pane drawn without it: Zotero does not draw a section again for an item it takes for drawn. */
    async function forget() { await wv._wvRefsOnlineForget(); wv._wvRefsSecRefreshFor(null); }
    /** The list got for `item` by a press, all of it. */
    async function got(item) {
        await select(item);
        await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
        press(go());
        await shows("the whole list", () => rows().length === 5 && go().getAttribute("data-wv-refs-online") === "again" && /^From Crossref/.test(said()) && /Splashing/.test(text(rows()[2])));
    }

    let Away, A, P;

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsOnlineFetch", "_wvRefsOnlineGo", "_wvRefsOnlineForget", "_wvRefsOnlineDrop", "_wvRefsLibCtx", "_wvRefsIndexEnsure", "_wvRefsFlush", "_wvCbPass"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { wvT.lib().wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        fetchWas = wv._wvRefsOnlineFetch;
        await wv._wvRefsOnlineForget();
        Away = await article({ title: "WV-TEST an item with no DOI at all", date: "2020" });
        A = await article({ title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", DOI: "10.5555/jtm.2016.101", _first: "Adams" });
        await file("wv-ro-a-" + Date.now() + ".pdf", wvT.minimalPDFBytes(), A.id);
        await article({ title: "Bubble entrapment beneath falling droplets of viscous oil", date: "2019", volume: "4", pages: "053601", publicationTitle: "Phys. Test Fluids", _first: "Davis" });
        P = await article({ title: "WV-TEST a paper with only its publisher's page", date: "2026", DOI, _first: "Tester" });
        await file("wv-ro-snapshot.html", "<!doctype html><title>Abstract</title><p>An abstract, and no reference list.</p>", P.id, "snapshot");
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        win.Zotero_Tabs.select("zotero-pane");
    });

    beforeEach(async function () {
        await forget();
        asked = [];
        answer = usual;
        // The instance's own, over the prototype's.
        wv._wvRefsOnlineFetch = async (url) => { asked.push(url); return answer(url); };
    });

    afterEach(function () {
        const m = win.document.getElementById("wv-refs-menu");
        if (m) m.hidePopup();
    });

    after(async function () {
        try { delete wv._wvRefsOnlineFetch; if (wv._wvRefsOnlineFetch !== fetchWas) wv._wvRefsOnlineFetch = fetchWas; } catch (e) {}
        try { await wv._wvRefsOnlineForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        // fixed-wait: the erased items reach the index's queue before its flush.
        await wvT.sleep(200);
        try { await wv._wvRefsFlush(); } catch (e) {}
        await wvT.waitFor(() => !wv._wvCbRunning, 60000, 50);
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("an item with only a web snapshot: the section shows, says why there is no list and offers Crossref's; nothing is asked before the click", async function () {
        await select(P);
        await shows("the line", () => said() === NO_PDF && go().textContent === GET);
        assert.equal(rows().length, 0, "no row");
        assert.equal(go().getAttribute("role"), "button");
        assert.equal(go().getAttribute("tabindex"), "0", "reached by the keyboard");
        assert.equal(box().querySelector(".wv-refs-online-say").getAttribute("role"), "status", "what comes is read out");
        const cs = libSec().querySelector("collapsible-section");
        assert.equal(JSON.parse(cs.dataset.l10nArgs).state, "none", "the header counts nothing");
        assert.isFalse(!!cs.empty, "not an empty section: it opens on the line");
        // Looked at again, and another item between: still nothing.
        await select(P);
        await shows("the line again", () => said() === NO_PDF);
        // fixed-wait: nothing says that no request is coming.
        await wvT.sleep(800);
        assert.deepEqual(asked, [], "nothing asked by itself");
    });

    it("the click: the paper, then the missing titles in one more request; the first list is shown before its titles come", async function () {
        let give;
        const held = new Promise(res => { give = res; });
        answer = async (url) => { if (isNames(url)) await held; return usual(url); };
        await select(P);
        await shows("the offer", () => go());
        press(go());
        await shows("the list, its titles still to come", () => rows().length === 5 && /Asking/.test(go().textContent));
        assert.include(text(rows()[2]), "10.5555/physrevtest.9.012345", "the DOI alone, meanwhile");
        press(go());
        give();
        await shows("the titles", () => /Splashing of a thin film on a moving wall/.test(text(rows()[2])));
        assert.equal(asked.length, 2, "two requests, a press meanwhile asks nothing: " + asked.join(" "));
        assert.equal(asked[0], "https://api.crossref.org/works/" + DOI);
        assert.include(asked[1], "filter=doi:10.5555/jtm.2016.101,doi:10.5555/ptf.2019.7,doi:10.5555/physrevtest.9.012345&", "each once, by its DOI");
        assert.notMatch(asked.join(" "), /mailto|@/, "no address");
        assert.equal(said(), "From Crossref, " + today() + ".", "whose list, and its day");
        assert.ok(libSec().querySelector(".wv-refs-sec-list").compareDocumentPosition(box()) & 4, "the last line under the list, as Citing Papers'");
        assert.equal(go().textContent, "Ask Again");
        const cs = libSec().querySelector("collapsible-section");
        assert.deepEqual(JSON.parse(cs.dataset.l10nArgs), { state: "counted", total: 5 }, "the header counts them");
    });

    it("the dots: by DOI; by the volume and first page where your copy has no DOI; a ring for the others, with Add and the globe", async function () {
        await got(P);
        assert.deepEqual(kinds(), ["pdf", "nopdf", "web", "web", "web"], state());
        assert.deepEqual(acts(rows()[2]), ["add", "web"], "a DOI: Add, Open in Browser");
        assert.deepEqual(acts(rows()[3]), acts(rows()[4]), "none: the same buttons as a PDF's reference without one");
        assert.include(text(rows()[2]), "Ferro and Gale 2021 ", "the authors and the year it came without");
        assert.include(whole(rows()[0]), "Adams, J., Brown, K. & Clark, L. (2016). Drop impact", "all the authors, not the first alone");
        assert.match(text(rows()[0]), /^Adams 2016 Drop impact/, "yours: its item's words");
        assert.include(text(rows()[3]), "Capillary waves on a stretched liquid sheet", "as printed");
        assert.include(text(rows()[4]), "Drops and Sprays");
        const chip = k => libSec().querySelector('.wv-refs-chips .wv-scope-count[data-kind="' + k + '"]');
        assert.deepEqual(["pdf", "nopdf", "web"].map(k => chip(k) && chip(k).querySelector(".wv-scope-count-n").textContent), ["1", "1", "3"], "the counts by kind");
        press(chip("web"));
        await shows("the filter: the three you do not have", () => rows().length === 3);
        press(chip("web"));
        await shows("off again", () => rows().length === 5);
    });

    it("the head and the numbers as a PDF's list: the sort and the search, on a short list too; the paper's order, and its own numbers where Crossref gives them", async function () {
        const YEARS = [2011, 2019, 1998, 2021, 2005, 2016, 1987, 2014, 2009];
        answer = () => record(YEARS.map((y, i) => ({ key: "r" + i, unstructured: "[" + (i + 1) + "] Quinn, R. Test waves of kind " + i + " on a stretched sheet. J. Test Mech. " + (i + 10) + ", 1–20 (" + y + ").", year: String(y) })));
        const drawn = el => !!el && win.getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
        const head = sel => libSec().querySelector("collapsible-section > .head > " + sel);
        const labels = () => rows().map(r => { const l = r.querySelector(".wv-refs-sec-label"); return l ? l.textContent : ""; });
        const inOrder = YEARS.map((_, i) => "[" + (i + 1) + "]");
        const was = Zotero.Prefs.get("weavero.listSort.references");
        const pick = async field => {
            press(head(".wv-lf-sortbox > .wv-lf-sortdrop"));
            const m = await wvT.waitFor(() => { const x = win.document.getElementById("wv-lf-sort-menu"); return x && x.state === "open" ? x : null; }, 5000, 20);
            assert.ok(m, "the sort's menu");
            m.querySelector('menuitem[data-wv-lf-field="' + field + '"]').doCommand();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-lf-sort-menu"), 3000, 20), "its menu closed");
        };
        try {
            Zotero.Prefs.set("weavero.listSort.references", "paper");
            await select(P);
            await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
            press(go());
            await shows("nine references", () => rows().length === 9);
            assert.equal(asked.length, 1, "given as printed: no second request");
            assert.deepEqual(labels(), inOrder, "the paper's own order and numbers");
            assert.ok(await wvT.waitFor(() => drawn(head(".wv-lf-sortbox")) && drawn(head("toolbarbutton.wv-lf-toggle")), 5000, 50), "the sort and the search in the head");
            await pick("year");
            await shows("newest first", () => labels()[0] === "[4]" && labels()[8] === "[7]");
            await pick("paper");
            await shows("the paper's order again", () => labels().join() === inOrder.join());
        }
        finally { Zotero.Prefs.set("weavero.listSort.references", was); }
        answer = usual;
        press(go());
        await shows("five references", () => rows().length === 5);
        assert.ok(await wvT.waitFor(() => drawn(head(".wv-lf-sortbox")) && drawn(head("toolbarbutton.wv-lf-toggle")), 5000, 50), "five: both still there, as for a PDF's");
    });

    it("the References section, or all of References, turned off in Settings: no offer; on again, it is back", async function () {
        for (const k of ["weavero.referencesSection", "weavero.enableReferences"]) {
            await select(P);
            await shows("the offer", () => go());
            const was = Zotero.Prefs.get(k);
            try {
                Zotero.Prefs.set(k, false);
                assert.ok(await wvT.waitFor(() => !go(), 8000, 50), k + " off: no offer: " + state());
                await win.ZoteroPane.selectItem(Away.id);
                await win.ZoteroPane.selectItem(P.id);
                // fixed-wait: nothing says that no section is coming.
                await wvT.sleep(600);
                assert.notOk(go(), k + " off, selected again: " + state());
            }
            finally { Zotero.Prefs.set(k, was === undefined ? true : was); }
            assert.ok(await wvT.waitFor(() => wv._wvRefsSecKey, 8000, 50), "the section registered again");
        }
        await wv._wvRefsIndexEnsure();
        await select(P);
        await shows("back", () => said() === NO_PDF && go());
        assert.deepEqual(asked, [], "nothing asked");
    });

    // refsonline141b: 43 of 43 DOIs of the first real list were Crossref's own finding, one of them another work's.
    it("a DOI Crossref found that is another work's: no dot for your copy of that one, its title and DOI nowhere; the row is a reference without a DOI", async function () {
        const wrong = { key: "c1", "doi-asserted-by": "crossref", DOI: "10.5555/JTM.2016.101", author: "Adams", year: "2014", "journal-title": "Comput. Test Eng.", volume: "98", "first-page": "41" };
        const right = { key: "c2", "doi-asserted-by": "crossref", DOI: "10.5555/ptf.2019.7", author: "Davis", year: "2019", "journal-title": "Phys. Test Fluids", volume: "4", "first-page": "053601" };
        answer = url => (isNames(url) ? names([{ ...NAMES[0], volume: "16", page: "41-52", "container-title": ["Journal of Test Mechanics"] }, { ...NAMES[1], volume: "4", "article-number": "053601" }]) : record([wrong, right, LIST[4]]));
        await select(P);
        await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
        press(go());
        await shows("the whole list", () => rows().length === 3 && /^From Crossref/.test(said()) && /Bubble entrapment/.test(text(rows()[1])));
        assert.equal(text(rows()[0]), "Adams 2014 Adams, Comput. Test Eng. 98, 41 (2014).", "the publisher's words alone");
        assert.deepEqual(kinds(), ["web", "nopdf", "web"], state());
        assert.deepEqual(acts(rows()[0]), acts(rows()[2]), "the buttons of a reference without a DOI");
        assert.equal(asked.length, 2, "no request more: " + asked.join(" "));
        const st = wv._wvRefsOnlineOf(DOI);
        assert.notInclude(JSON.stringify([st.ans.refs, st.entries]).toLowerCase(), "10.5555/jtm.2016.101", "kept nowhere");
    });

    // refsonline141d (independent review, 2026-12-23): such a DOI was never compared when the entry came as printed.
    it("the same for a reference given as printed: its words alone until its DOI is checked, and for good when it is another work's", async function () {
        const by = { "doi-asserted-by": "crossref" };
        const TEXTS = ["Adams, J. Dictionaries learnt from large maps. Comput. Test Eng. 98, 41–52 (2014).", "Davis, M. Bubble entrapment beneath falling droplets of viscous oil. Phys. Test Fluids 4, 053601 (2019).", "Ferro, R. & Gale, S. Splashing of a thin film on a moving wall. Phys. Rev. Test 9, 012345 (2021)."];
        // The first is your own copy's DOI, found for another paper of an Adams; the third is not in Crossref's answer.
        const list = [
            { key: "p1", ...by, DOI: "10.5555/JTM.2016.101", author: "J Adams", year: "2014", "journal-title": "Comput. Test Eng.", volume: "98", "first-page": "41", unstructured: TEXTS[0] },
            { key: "p2", ...by, DOI: "10.5555/ptf.2019.7", author: "M Davis", year: "2019", "journal-title": "Phys. Test Fluids", volume: "4", "first-page": "053601", unstructured: TEXTS[1] },
            { key: "p3", ...by, DOI: "10.5555/PhysRevTest.9.012345", author: "R Ferro", year: "2021", unstructured: TEXTS[2] },
        ];
        let give;
        const held = new Promise(res => { give = res; });
        answer = async url => {
            if (!isNames(url)) return record(list);
            await held;
            return names([{ ...NAMES[0], volume: "812", page: "101-120", "container-title": ["Journal of Test Mechanics"] }, { ...NAMES[1], volume: "4", "article-number": "053601" }]);
        };
        await select(P);
        await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
        press(go());
        await shows("the first answer", () => rows().length === 3 && /Asking/.test(go().textContent));
        assert.deepEqual(rows().map(whole), TEXTS, "no DOI before the check");
        assert.equal(kinds()[0], "web", "no dot for your copy of the other work: " + state());
        give();
        await shows("the second answer", () => rows().length === 3 && go().textContent === "Ask Again");
        assert.deepEqual(rows().map(whole), [TEXTS[0], TEXTS[1] + " doi:10.5555/ptf.2019.7", TEXTS[2]], "the DOI that was checked, alone");
        assert.deepEqual(kinds(), ["web", "nopdf", "web"], state());
        assert.equal(asked.length, 2, "two requests: " + asked.join(" "));
        assert.include(asked[1], "filter=doi:10.5555/jtm.2016.101,doi:10.5555/ptf.2019.7,doi:10.5555/physrevtest.9.012345&");
        assert.equal(said(), UNSURE + "From Crossref, " + today() + ".", "the third one's work is missing from the answer");
        // From its file: the same.
        wv._wvRefsOnlineDrop();
        await select(P);
        await shows("kept", () => rows().length === 3 && said() === UNSURE + "From Crossref, " + today() + ".");
        assert.deepEqual(rows().map(whole), [TEXTS[0], TEXTS[1] + " doi:10.5555/ptf.2019.7", TEXTS[2]]);
    });

    // refsonline141e (independent review j6-rest 3): the list looked complete, for 30 days.
    it("references given as printed, and the check of their DOIs fails: said, kept so, nothing asked by itself; Ask Again repeats the check", async function () {
        const TEXT = "Davis, M. Bubble entrapment beneath falling droplets of viscous oil. Phys. Test Fluids 4, 053601 (2019).", ALL = "From Crossref, " + today() + ".";
        const list = [{ key: "p1", "doi-asserted-by": "crossref", DOI: "10.5555/ptf.2019.7", author: "M Davis", year: "2019", "journal-title": "Phys. Test Fluids", volume: "4", "first-page": "053601", unstructured: TEXT }];
        answer = url => { if (isNames(url)) throw http(500); return record(list); };
        await select(P);
        await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
        press(go());
        await shows("the line, over the list", () => said() === UNSURE + ALL && rows().length === 1 && go().textContent === "Ask Again");
        assert.equal(whole(rows()[0]), TEXT, "no DOI");
        // The next visit, after a restart: from its file.
        wv._wvRefsOnlineDrop();
        await select(P);
        await shows("kept", () => said() === UNSURE + ALL && rows().length === 1);
        // fixed-wait: nothing says that no request is coming.
        await wvT.sleep(500);
        assert.equal(asked.length, 2, "nothing asked by itself: " + asked.join(" "));
        answer = url => (isNames(url) ? names([NAMES[1]]) : record(list));
        press(go());
        await shows("checked", () => said() === ALL && whole(rows()[0]) === TEXT + " doi:10.5555/ptf.2019.7");
        assert.equal(asked.length, 4);
    });

    // refsonline141e (j6-rest 2): the author's name alone was enough.
    it("a DOI Crossref found that is the other paper of an author of that name: the title given is not outvoted by the name", async function () {
        const mine = { key: "c1", "doi-asserted-by": "crossref", DOI: "10.5555/JTM.2016.101", author: "Adams", year: "2014", "article-title": "Dictionaries learnt from large maps", "journal-title": "J. Test Mech.", volume: "810" };
        answer = url => (isNames(url) ? names([{ ...NAMES[0], volume: "812", page: "101-120", "container-title": ["Journal of Test Mechanics"] }]) : record([mine]));
        await select(P);
        await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
        press(go());
        await shows("the list", () => rows().length === 1 && go().textContent === "Ask Again");
        assert.equal(text(rows()[0]), "Adams 2014 Adams (2014). Dictionaries learnt from large maps. J. Test Mech. 810.", "not the other paper's authors, nor its DOI");
        assert.deepEqual(kinds(), ["web"], "no dot for your copy of the other paper: " + state());
        assert.equal(said(), "From Crossref, " + today() + ".", "checked: nothing to say");
    });

    // refsonline141c: Crossref announced 42 works and sent 41.
    it("an asked work that Crossref's answer leaves out: said when its row has no title, not when the publisher gave one; Ask Again puts it right", async function () {
        const ALL = "From Crossref, " + today() + ".", LESS = "Crossref did not send the titles that are missing. " + ALL;
        answer = url => (isNames(url) ? names(NAMES.slice(0, 2)) : record(LIST));
        await select(P);
        await shows("the offer", () => go() && go().getAttribute("data-wv-refs-online") === "get");
        press(go());
        await shows("the line, over the list", () => said() === LESS && rows().length === 5 && go().textContent === "Ask Again");
        assert.include(text(rows()[2]), "10.5555/physrevtest.9.012345", "its row, as the publisher gave it");
        // From its file: the same line.
        wv._wvRefsOnlineDrop();
        await select(P);
        await shows("kept", () => said() === LESS && rows().length === 5);
        assert.equal(asked.length, 2, "nothing asked for that: " + asked.join(" "));
        answer = usual;
        press(go());
        await shows("whole", () => said() === ALL && /Splashing of a thin film/.test(text(rows()[2])));
        // The same answer, the title there already.
        answer = url => (isNames(url) ? names(NAMES.slice(0, 2)) : record(LIST.map((r, i) => (i === 2 ? { ...r, "article-title": "Splashing of a thin film on a moving wall" } : r))));
        press(go());
        await shows("asked again", () => asked.length === 6 && !/Asking/.test(go().textContent) && rows().length === 5);
        assert.equal(said(), ALL, "a row with its title needs no line");
    });

    it("the ring's menu: Add, Open in Browser with the DOI's address; no Cited on, no Go to the Reference", async function () {
        await got(P);
        press(rows()[2].querySelector(".wv-refs-mark"));
        const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(menu, "the menu");
        const web = menu.querySelector('[data-wv-refs-act="web"]');
        assert.ok(web, "Open in Browser");
        assert.include(web.getAttribute("tooltiptext"), "doi.org/10.5555/physrevtest.9.012345");
        assert.ok(Array.from(menu.querySelectorAll("menuitem, menu")).some(m => /^Add to/.test(m.getAttribute("label") || "")), "Add");
        assert.notMatch(menu.textContent + Array.from(menu.querySelectorAll("[label]")).map(m => m.getAttribute("label")).join("|"), /Cited on|Go to the Reference/);
        menu.hidePopup();
        assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), "closed");
        assert.equal(asked.length, 2, "nothing more asked");
    });

    it("kept: shown again without asking, from the disk too; Ask Again asks, and a failure leaves the list", async function () {
        await got(P);
        assert.ok(await until(async () => { return (await IOUtils.getChildren(PathUtils.join(wvT.lib().wvStoreDir(), "refs-online"))).length === 1; }, 10000), "one file");
        // Out of the memory (sixty others looked at since, or a restart): the file is what is left.
        wv._wvRefsLibProbes.get(P.id).at = Date.now();
        wv._wvRefsOnlineDrop();
        wv._wvRefsSecRefreshFor(null);
        await shows("fixture: drawn without it", () => go().getAttribute("data-wv-refs-online") === "get" && !rows().length);
        await select(P);
        await shows("the kept list", () => rows().length === 5 && /^From Crossref/.test(said()));
        assert.equal(asked.length, 2, "not asked again");
        assert.include(text(rows()[2]), "Splashing of a thin film", "with its titles");
        answer = () => { throw http(503); };
        press(go());
        await shows("the failure said", () => said() === "Crossref answered with an error (HTTP 503). From Crossref, " + today() + ".");
        assert.equal(rows().length, 5, "the list stays");
        answer = (url) => (isNames(url) ? names(NAMES) : record(LIST.slice(0, 2)));
        press(go());
        await shows("the new list", () => rows().length === 2 && said() === "From Crossref, " + today() + ".");
    });

    it("no answer, a paper Crossref does not have, a list it does not give, titles that do not come: each said", async function () {
        answer = () => { throw Object.assign(new Error("no answer"), { status: 0 }); };
        await select(P);
        await shows("the offer", () => go());
        press(go());
        await shows("not reached", () => said() === "Crossref cannot be reached." && go().textContent === GET);
        answer = () => { throw http(404); };
        press(go());
        await shows("not known there", () => said() === "Crossref does not have this paper (" + today() + ")." && go().textContent === "Ask Again");
        answer = () => record(undefined);
        press(go());
        await shows("no list there", () => said() === "Crossref lists no references for this paper (" + today() + ")." && !rows().length);
        await forget();
        answer = (url) => { if (isNames(url)) throw http(500); return record(LIST); };
        await select(P);
        await shows("the offer again", () => go() && go().textContent === GET);
        press(go());
        await shows("the titles missing", () => said() === "Crossref did not send the titles that are missing. From Crossref, " + today() + "." && rows().length === 5);
        // Your own copy's title stands in: the row is found, whatever Crossref left out.
        assert.include(text(rows()[0]), "Drop impact on a heated plate in a vacuum chamber", state());
        assert.deepEqual(kinds().slice(0, 2), ["pdf", "nopdf"], "matched without a title");
    });

    it("a linked address alone counts as no PDF; an item without a DOI, a note and a feed's item have no such section", async function () {
        const W = await article({ title: "WV-TEST a paper with a linked address", date: "2026", DOI: "10.5555/wv.ro.linked", _first: "Tester" });
        made.push(await Zotero.Attachments.linkFromURL({ url: "https://example.com/paper.pdf", parentItemID: W.id, title: "A link", contentType: "application/pdf" }));
        await select(W);
        await shows("the line", () => said() === NO_PDF);
        await win.ZoteroPane.selectItem(Away.id);
        assert.ok(await wvT.waitFor(() => !box(), 5000, 50), "no DOI: no section: " + state());
        assert.equal(wv._wvRefsOnlineDoi(P), DOI);
        assert.equal(wv._wvRefsOnlineDoi({ isRegularItem: () => true, isFeedItem: true, getField: () => DOI }), "", "a feed's item");
        const note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        await note.saveTx();
        made.push(note);
        assert.equal(wv._wvRefsOnlineDoi(note), "", "a note");
        // The DOI written since: looked at again at once.
        Away.setField("DOI", "10.5555/wv.ro.away");
        await Away.saveTx();
        await win.ZoteroPane.selectItem(P.id);
        await win.ZoteroPane.selectItem(Away.id);
        await shows("a DOI now: the line", () => said() === NO_PDF && box().getAttribute("data-wv-refs-doi") === "10.5555/wv.ro.away");
        Away.setField("DOI", "");
        await Away.saveTx();
        await win.ZoteroPane.selectItem(P.id);
        await win.ZoteroPane.selectItem(Away.id);
        assert.ok(await wvT.waitFor(() => !box(), 5000, 50), "and taken out: " + state());
    });

    it("a PDF whose text cannot be read: that line, and Crossref's list on a click", async function () {
        const S = await article({ title: "WV-TEST a paper whose text cannot be read", date: "2023", DOI: "10.5555/wv.ro.signs", _first: "Tester" });
        const att = await file("wv-ro-signs-" + Date.now() + ".pdf", pdf([SIGNS, SIGNS.map((t, i) => t.slice(5 + i % 7) + t.slice(0, 5 + i % 7))]), S.id);
        await read(att);
        await select(S);
        await shows("the line", () => said() === NO_TEXT && go().textContent === GET);
        assert.equal(libSec().querySelectorAll(".wv-refs-sec-approx").length, 0, "said once");
        press(go());
        await shows("the list", () => rows().length === 5 && /^From Crossref/.test(said()));
    });

    it("a PDF added: Crossref's list stays until the PDF's own is read, then gives way to it", async function () {
        const Q = await article({ title: "WV-TEST a paper whose own list replaces Crossref's", date: "2024", DOI: "10.5555/wv.ro.later", _first: "Tester" });
        await got(Q);
        const att = await file("wv-ro-own-" + Date.now() + ".pdf", pdf(OWN), Q.id);
        await read(att);
        await select(Q);
        await shows("the PDF's own three", () => rows().length === 3 && !box());
        assert.include(whole(rows()[0]), "Adams, J., Brown, K.", "as the PDF prints it");
        assert.deepEqual(kinds(), ["pdf", "nopdf", "web"]);
    });

    // refsonline141d: Weavero asks Crossref once a second, and the 5 s a lookup is given counted that wait.
    it("seven references looked up at once (Add, Open in Browser): the last waits over 5 s for its turn and is answered as the first", async function () {
        const H = /** @type {any} */ (Zotero.HTTP), was = H.request;
        let sent = 0;
        H.request = async (method, url, options) => {
            if (!/api\.crossref\.org/.test(url)) return was.call(H, method, url, options);
            sent++;
            return { status: 200, response: { message: { items: [{ DOI: "10.5555/ptf.2019.7", score: 90, type: "journal-article", title: ["Bubble entrapment beneath falling droplets of viscous oil"], "container-title": ["Physics of Test Fluids"], volume: "4", page: "053601", author: [{ family: "Davis", given: "M.", sequence: "first" }], issued: { "date-parts": [[2019]] } }] } } };
        };
        const t0 = Date.now();
        try {
            const all = await Promise.all(Array.from({ length: 7 }, () => wv._wvRefsCrossrefDoi("Davis, M. 2019 Bubble entrapment beneath falling droplets of viscous oil. Phys. Test Fluids 4, 053601.")));
            assert.deepEqual(all, Array.from({ length: 7 }, () => ({ doi: "10.5555/ptf.2019.7", error: false, said: "M. Davis 2019, Bubble entrapment beneath falling droplets of viscous oil, Physics of Test Fluids 4", doubt: false })));
        }
        finally { H.request = was; }
        assert.equal(sent, 7);
        assert.isAbove(Date.now() - t0, 5500, "fixture: the last one waited longer than the limit");
    });

    it("the request itself: to Crossref alone, without cookies, no address and no name in it", async function () {
        delete wv._wvRefsOnlineFetch;
        if (wv._wvRefsOnlineFetch !== fetchWas) wv._wvRefsOnlineFetch = fetchWas;
        const H = /** @type {any} */ (Zotero.HTTP), was = H.request, seen = [];
        H.request = async (method, url, options) => {
            if (!/api\.crossref\.org/.test(url)) return was.call(H, method, url, options);
            seen.push({ method, url, options });
            return { status: 200, response: usual(url) };
        };
        try { assert.isTrue(await wv._wvRefsOnlineGo("10.5555/wv.ro.request")); }
        finally { H.request = was; }
        assert.deepEqual(seen.map(s => s.method + " " + new URL(s.url).pathname), ["GET /works/10.5555/wv.ro.request", "GET /works"]);
        for (const s of seen) {
            assert.isTrue(s.options.anon, "no cookie, no sign-in");
            assert.deepEqual(s.options.headers, { Accept: "application/json" });
            assert.notMatch(s.url, /mailto|@/);
        }
    });
});
