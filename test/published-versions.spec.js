/* global describe, it, before, after, afterEach, assert, Components, Zotero, Services, PathUtils, IOUtils, wvT */

// The published version of a preprint a reference cites (src/modules/pubver.ts, src/lib/pubver.ts; pubver146, MJT 2026-12-26
// 06:19, "Ok" to "This preprint has a published version."): the mark in References and in the citation popup, the card's line,
// the item of yours it is matched to, and Add, which takes the published version and says so (07:08). OpenAlex is a stand-in
// for _wvCbOaGet, Zotero's lookup a fake Zotero.Translate.Search: invented papers, nothing goes online.
//
// The citing paper is a two-page PDF written here; its six references:
//   [1] a preprint published since, in none of your libraries      [2] a preprint that was not published
//   [3] a preprint whose published version is an item of yours     [4] a preprint published since, itself an item of yours
//   [5] a preprint that prints its journal                         [6] a paper with a DOI
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/published/<place>-<light|dark>-z<major>.png.

describe("Weavero — the published version of a cited preprint", function () {
    this.timeout(180000);
    const Cu = Components.utils, DARK = "ui.systemUsesDarkTheme", N = 6, AUTO = "weavero.citedByOnlineAuto";
    const ax = (i) => "2101.0000" + i, pub = (i) => "10.5555/wv-pv-" + i, BIO = "10.1101/2020.01.01.900002", J = "Journal of Test Mechanics";
    const made = [], asked = [], looked = [], opened = [];
    let wv, win, doc, reader, ir, pv, citing, citingAtt, mine, pre, unroom, citeOverlay, launch, oaGet, es, origSearch, origFind, slow = null, none = /** @type {string[]} */ ([]), bust = "", journals = "", autoWas;

    const ENTRIES = [
        ["Aldermoor, J. & Birchall, K. 2021 Rim growth on a frozen pond.", "arXiv:" + ax(1) + "."],
        ["Cotterdam, M. & Dunwick, P. 2020 Bubbles beneath droplets of viscous oil.", "bioRxiv. https://doi.org/" + BIO],
        ["Elverstone, R. 2021 Thin films on soft substrates.", "arXiv:" + ax(3) + "."],
        ["Farnbeck, S. & Glenmore, T. 2021 Splashing of ethanol on smooth glass.", "arXiv:" + ax(4) + "."],
        ["Harrowgate, L. 2021 Ageing of a wet foam in a box.", "Journal of Test Mechanics 12, 101. arXiv:" + ax(5) + "."],
        ["Inglewood, P. 2018 Breakup of a jet of honey.", "Exp. Test Fluids 59, 77. doi:10.5555/wv-pv-other"],
    ];
    /** OpenAlex's one work with the two places of a paper. */
    const work = (i, title, last) => ({ doi: "https://doi.org/" + pub(i), display_name: title, publication_year: 2023,
        primary_location: { landing_page_url: "https://doi.org/" + pub(i), version: "publishedVersion", source: { type: "journal", display_name: J } },
        locations: [{ landing_page_url: "https://doi.org/" + pub(i) }, { landing_page_url: "http://arxiv.org/abs/" + ax(i) }],
        biblio: { volume: "7", first_page: "70" + i }, authorships: [{ author: { display_name: "R. " + last } }] });
    const WORKS = {
        [ax(1)]: work(1, "Rim growth on a frozen pond in winter", "Aldermoor"), [ax(3)]: work(3, "The drainage of thin films on soft substrates", "Elverstone"),
        [ax(4)]: work(4, "Splashing of ethanol on smooth glass", "Farnbeck"), [ax(5)]: work(5, "Ageing of a wet foam in a box", "Harrowgate"),
        [BIO]: { doi: "https://doi.org/" + BIO, display_name: "Bubbles beneath droplets of viscous oil", publication_year: 2020, primary_location: { landing_page_url: "https://doi.org/" + BIO, version: "submittedVersion", source: { type: "repository", display_name: "bioRxiv" } }, locations: [], biblio: {}, authorships: [] },
    };

    const mark = (el) => (el ? el.querySelector(".wv-pv-mark") : null);
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const tipOf = (el) => plain(el && el.getAttribute("title"));
    const answered = (ok, what) => wvT.waitFor(() => (ok() ? true : null), 8000, 30).then((v) => assert.isOk(v, typeof what === "function" ? what() : what));
    const sec = () => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-references"]');
    const rowAt = (i) => { const s = sec(); return s && s.querySelector('.wv-refs-sec-row[data-wv-refs-entry="' + i + '"]'); };
    const marks = () => ENTRIES.map((_, i) => !!mark(rowAt(i)));
    const MARKED = [true, false, true, true, false, false];
    /** As `answered`, the section kept in view: Zotero's picture of the PDF comes a moment after the item is selected and pushes
     *  it down, and out of view it asks nothing until it is scrolled to. */
    const inSight = (ok, what) => answered(() => { const l = sec() && sec().querySelector(".wv-refs-sec-list"); if (l && !wv._wvCbSecInView(l.parentNode)) sec().scrollIntoView({ block: "start" }); return ok(); }, what);
    async function show() {
        win.Zotero_Tabs.select("zotero-pane");
        await win.ZoteroPane.selectItem(citing.id);
        wv._wvRefsSecRefreshFor(null);
        await answered(() => rowAt(5), "the list");
        // Its rows can be there while Zotero, still drawing the pane, has the section hidden: a scroll to it moves nothing then.
        await answered(() => sec().getBoundingClientRect().height > 0, "the section shown");
        sec().scrollIntoView({ block: "start" });
    }

    function fixturePDF() {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, t) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        let p1 = put(72, 740, 14, "WV-TEST cited preprints"), y = 700;
        for (const t of ["Drops were studied before [1], and bubbles were trapped [2].", "Thin films drain slowly [3], and ethanol splashes [4].", "Foams age [5], and jets break up [6].", "All six agree [1, 2, 3, 4, 5, 6]."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        ENTRIES.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
        const page = (k) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + k + " 0 R >>";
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
    async function article(fields, last, type) {
        const it = new Zotero.Item(type || "journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: last, firstName: "R." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }

    async function png(w, rect, name) {
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        const dir = PathUtils.join(out, "published");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        const bmp = await wvT.picture(w, rect, 2);
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const blob = await new Promise((res) => c.toBlob(res, "image/png"));
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
    }
    /** `rectOf()` of the main window in light and in dark. */
    async function shots(name, rectOf) {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
                const r = await rectOf();
                if (r) await png(win, new win.DOMRect(r.left - 8, r.top - 8, r.width + 16, r.height + 16), name + (dark ? "-dark" : "-light"));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
    }

    // ---- the popup, as test/refs.spec.js opens it
    const popupEl = () => reader._iframeWindow.document.querySelector(".citation-popup");
    const state = () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } };
    const rows = () => { const p = popupEl(); return p ? Array.from(p.querySelectorAll(".reference-row")) : []; };
    const rowFor = (k) => { const st = state(), rs = rows(); if (!st) return null; for (let i = 0; i < st.references.length; i++) if (String(st.references[i].text).includes(ENTRIES[k][0].slice(0, 16))) return rs[i]; return null; };
    const overlay = () => wvT.waitFor(() => {
        try { return Array.from(pv._pdfPages[0].overlays).find((o) => o && o.type === "citation" && o.references && o.references.length === N) || null; } catch (e) { return null; }
    }, 30000, 200);
    async function closePopup() {
        try { pv._onSetOverlayPopup(null); } catch (e) {}
        await wvT.waitFor(() => !state() && !popupEl(), 5000, 50);
    }
    /** Opened and drawn; again when Zotero 11 closed it because it composed the page again. */
    async function openPopup(ok) {
        const end = Date.now() + 20000;
        for (;;) {
            await closePopup();
            if (pv._options && pv._options.linkScan) citeOverlay = (await overlay()) || citeOverlay;
            if (typeof pv._openOverlayPopup === "function") await pv._openOverlayPopup(citeOverlay);
            else {
                const W = Cu.waiveXrays(reader._iframeWindow), popup = W.Object.assign(new W.Object(), citeOverlay);
                popup.rect = Cu.cloneInto(Array.from(pv.getClientRect(citeOverlay.position.rects[0], citeOverlay.position.pageIndex)), W);
                pv._selectedOverlay = citeOverlay;
                pv._onSetOverlayPopup(popup);
            }
            const got = await wvT.waitFor(() => (rows().length === N && rows().every((r) => r.querySelector(".wv-refs-ctl, .wv-refs-row-mark")) && ok() ? true : null), 6000, 30);
            if (got || Date.now() > end) return got;
        }
    }
    const frameRect = (el) => { const f = reader._iframe.getBoundingClientRect(), r = el.getBoundingClientRect(); return new win.DOMRect(f.left + r.left, f.top + r.top, r.width, r.height); };

    const openMenu = () => wvT.waitFor(() => { const m = doc.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 30);
    async function closeMenu() {
        const m = doc.getElementById("wv-refs-menu");
        if (m) m.hidePopup();
        assert.isOk(await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 5000, 20), "the menu closed");
    }
    let anchor;
    const libMenu = async (entry, id) => { wv._wvRefsMenu(reader, [id], "none", anchor, { entry, at: [win.screenX + 200, win.screenY + 200] }); const m = await openMenu(); assert.isOk(m, "the card's menu"); return m; };
    const webMenu = async (entry) => { wv._wvRefsWebMenu(reader, entry, anchor, [win.screenX + 200, win.screenY + 200]); const m = await openMenu(); assert.isOk(m, "the card's menu"); return m; };

    /** Zotero.Translate.Search as lookup.js drives it: saves an item with the identifier it is given. */
    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST fake translator" }]; }
        setTranslator() {}
        async translate(opts) {
            const id = Object.assign({}, this.id), v = id.DOI || id.arXiv;
            looked.push(v);
            if (slow) await slow;
            if (none.includes(v)) return [];
            if (bust === v) throw new Error("WV-TEST a look-up that breaks");
            assert.isFalse(opts.libraryID, "the record alone, which Weavero then saves (add-record.ts)");
            // `journals`: arXiv's page names the journal's DOI, whose record's type it then has, or its own when that could not be had.
            const i = id.arXiv && journals ? pub(Number(v.slice(-1))) : "";
            return [{ itemType: i ? journals : id.arXiv || /^10\.48550/.test(v) ? "preprint" : "journalArticle", title: "WV-TEST added " + v, DOI: i || id.DOI || "10.48550/arXiv." + id.arXiv, creators: [], tags: [], notes: [], attachments: [] }];
        }
    }
    const panel = () => doc.getElementById("wv-am-panel");
    const line = () => { const p = panel(); return p && p.querySelector(".wv-am-pub"); };
    const link = () => { const l = line(); return l && l.querySelector("[data-wv-am='instead']"); };
    const press = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const added = (v) => made.filter((it) => it.getField("title") === "WV-TEST added " + v);
    /** The papers an Add saved gone, its popup closed. */
    async function clean() {
        slow = null; none = []; bust = journals = "";
        const p = panel();
        if (p) { p.hidePopup(); await answered(() => !panel(), "the popup closed"); }
        for (const it of made.filter((x) => String(x.getField("title")).startsWith("WV-TEST added"))) { await it.eraseTx(); made.splice(made.indexOf(it), 1); }
        looked.length = 0;
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsDecorate", "_wvRefsEntries", "_wvRefsWebMenu", "_wvRefsMenu", "_wvRefsAddIds", "_wvCbOaGet", "_wvRefsOnlineForget", "_wvRefsPubChanged", "_wvAmInstead", "_wvAmAddMany"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1500, 1000);
        autoWas = Zotero.Prefs.get(AUTO);
        Zotero.Prefs.set(AUTO, false);
        await wv._wvRefsOnlineForget();
        oaGet = Object.prototype.hasOwnProperty.call(wv, "_wvCbOaGet") ? wv._wvCbOaGet : undefined;
        wv._wvCbOaGet = async (url) => {
            const m = /filter=doi:([^&]+)/.exec(url);
            if (!m) throw new Error("wv-pv: not asked here");
            const dois = m[1].split("|").map(decodeURIComponent);
            asked.push(dois);
            return { results: dois.map((d) => WORKS[d.replace("10.48550/arxiv.", "")]).filter(Boolean) };
        };
        launch = Object.prototype.hasOwnProperty.call(wv, "_launchURL") ? wv._launchURL : undefined;
        wv._launchURL = (u) => { opened.push(u); };
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        wv._wvAmLookup = async function (...a) { const r = await Object.getPrototypeOf(wv)._wvAmLookup.apply(this, a); made.push(...r); return r; };
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = async () => false;
        citing = await article({ title: "WV-TEST cited preprints", date: "2026" }, "Hollinsworth");
        mine = await article({ title: "The drainage of thin films on soft substrates", date: "2023", DOI: pub(3), publicationTitle: J }, "Elverstone");
        pre = await article({ title: "Splashing of ethanol on smooth glass", date: "2021", DOI: "10.48550/arXiv." + ax(4) }, "Farnbeck", "preprint");
        const path = PathUtils.join(PathUtils.tempDir, "wv-pv-citing-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        citingAtt = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: citing.id });
        made.push(citingAtt);
        await IOUtils.remove(path);
        anchor = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(anchor);
        if (wv._wvRefsIx) await wv._wvRefsFlush();
        reader = await wvT.openReaderTab(citingAtt.id);
        assert.isOk(reader, "the citing paper opened");
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => { try { const v = ir._primaryView; return v && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages[0] ? v : null; } catch (e) { return null; } }, 30000);
        citeOverlay = await overlay();
        assert.isOk(citeOverlay, "the citation of the six references");
        es = await wv._wvRefsEntries(citingAtt.id);
        assert.lengthOf(es, N);
    });

    after(async function () {
        try { await clean(); } catch (e) {}
        try { await closePopup(); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        if (anchor) anchor.remove();
        if (oaGet === undefined) delete wv._wvCbOaGet; else wv._wvCbOaGet = oaGet;
        if (launch === undefined) delete wv._launchURL; else wv._launchURL = launch;
        if (origSearch) Zotero.Translate.Search = origSearch;
        delete wv._wvAmLookup;
        if (origFind) Zotero.Attachments.addAvailableFile = origFind;
        try { wv._wvAmFoldReset(); } catch (e) {}
        try { if (autoWas === undefined) Zotero.Prefs.clear(AUTO); else Zotero.Prefs.set(AUTO, autoWas); Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { await wv._wvRefsOnlineForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        try { if (unroom) await unroom(); } catch (e) {}
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });
    afterEach(async function () { opened.length = 0; if (doc.getElementById("wv-refs-menu")) await closeMenu(); });

    it("Ask OpenAlex automatically off: nothing asked, no mark", async function () {
        await show();
        // In view, so that the next case is a list already seen.
        await answered(() => wv._wvCbSecInView(sec().querySelector(".wv-refs-sec-list").parentNode), "in view");
        // fixed-wait: nothing must come; a request and its marks take one turn.
        await wvT.sleep(500);
        assert.lengthOf(asked, 0, JSON.stringify(asked));
        assert.deepEqual(marks(), ENTRIES.map(() => false));
    });

    it("References: one request, of the preprints' DOIs alone; [1], [3] and [4] are marked, before their words", async function () {
        Zotero.Prefs.set(AUTO, true);
        await wv._wvRefsOnlineForget();
        win.Zotero_Tabs.select(reader.tabID);
        await show();
        // The list was drawn already: it asks when it is drawn for a new selection.
        await win.ZoteroPane.selectItem(mine.id);
        await show();
        await inSight(() => JSON.stringify(marks()) === JSON.stringify(MARKED), () => "marked: " + JSON.stringify(marks()) + ", asked " + JSON.stringify(asked));
        assert.lengthOf(asked, 1, JSON.stringify(asked));
        assert.sameMembers(asked[0], [1, 3, 4, 5].map((i) => "10.48550/arxiv." + ax(i)).concat(BIO), "no other DOI is sent");
        const m = mark(rowAt(0));
        assert.strictEqual(m.parentNode.firstChild, m, "first in the words");
        assert.include(tipOf(m), "This preprint has a published version: " + J + ", 2023");
        assert.include(tipOf(m), "OpenAlex");
        assert.notInclude(tipOf(m), "in your libraries");
        await shots("references", () => { const s = sec(); s.scrollIntoView({ block: "start" }); return s.getBoundingClientRect(); });
    });

    it("you have the published version: the row is that item's, and the mark says so; you have the preprint: it stays the preprint's", async function () {
        const hit = (i) => wv._wvRefsMatchText(wv._wvRefsIx, es[i].text, [citing.id], citing.libraryID);
        assert.deepEqual(hit(2).ids, [mine.id]);
        assert.isTrue(hit(2).pub);
        assert.include(tipOf(mark(rowAt(2))), "The item in your libraries is the published version.");
        assert.deepEqual(hit(3).ids, [pre.id]);
        assert.isNotOk(hit(3).pub);
        assert.notInclude(tipOf(mark(rowAt(3))), "The item in your libraries");
        assert.isNull(hit(0));
        assert.isOk(rowAt(0).querySelector('[data-wv-refs-act="add"]'), "[1] has Add");
        assert.isNull(rowAt(2).querySelector('[data-wv-refs-act="add"]'), "[3] has not");
    });

    it("known already: drawn again without a request, also from the file of the last session", async function () {
        asked.length = 0;
        wv._wvRefsOnlineDrop();
        await win.ZoteroPane.selectItem(mine.id);
        await show();
        await inSight(() => JSON.stringify(marks()) === JSON.stringify(MARKED), () => JSON.stringify(marks()));
        assert.lengthOf(asked, 0, JSON.stringify(asked));
    });

    it("a request that fails marks nothing, and is not sent again at once", async function () {
        const ok = wv._wvCbOaGet;
        const again = async () => { await win.ZoteroPane.selectItem(mine.id); await show(); };
        await wv._wvRefsOnlineForget();
        let failed = 0;
        try {
            wv._wvCbOaGet = async (url) => { if (/filter=doi:/.test(url)) failed++; throw new Error("wv-pv: no answer"); };
            await again();
            await inSight(() => failed === 1, "asked");
            await again();
            // fixed-wait: nothing must come.
            await wvT.sleep(300);
            assert.equal(failed, 1, "not at once");
            assert.deepEqual(marks(), ENTRIES.map(() => false));
        }
        finally { wv._wvCbOaGet = ok; }
        await wv._wvRefsOnlineForget();
        await again();
        await inSight(() => JSON.stringify(marks()) === JSON.stringify(MARKED), () => JSON.stringify(marks()));
    });

    it("the citation popup: the same three", async function () {
        win.Zotero_Tabs.select(reader.tabID);
        assert.isOk(await openPopup(() => mark(rowFor(0)) && mark(rowFor(3))), "marked: " + JSON.stringify(rows().map((r) => !!mark(r))));
        assert.deepEqual(ENTRIES.map((_, k) => !!mark(rowFor(k))), MARKED);
        for (const k of [0, 2, 3]) assert.lengthOf(rowFor(k).querySelectorAll(".wv-pv-mark"), 1);
        assert.include(tipOf(mark(rowFor(2))), "The item in your libraries is the published version.");
        await shots("popup", async () => { await openPopup(() => mark(rowFor(0))); const p = popupEl(); return p ? frameRect(p) : null; });
        await closePopup();
    });

    /** An open menu is a window of its own: its card copied in the main window. */
    const cardShots = async (name, m) => {
        await shots(name, async () => {
            const c = m.querySelector(".wv-refs-card").cloneNode(true);
            c.style.cssText = "position:fixed; left:20px; top:20px; width:" + Math.max(300, m.querySelector(".wv-refs-card").getBoundingClientRect().width) + "px; background:var(--material-popover, Menu); z-index:9999;";
            for (const old of doc.querySelectorAll("[data-wv-pv-shot]")) old.remove();
            c.setAttribute("data-wv-pv-shot", "1");
            doc.documentElement.appendChild(c);
            return c.getBoundingClientRect();
        });
        for (const old of doc.querySelectorAll("[data-wv-pv-shot]")) old.remove();
    };
    const adds = (m) => Array.from(m.querySelectorAll("[data-wv-am='add']")).map((x) => plain(x.getAttribute("label")));

    it("the card of a paper you do not have: the published version, a click opens it, and Add offers it before the preprint", async function () {
        const m = await webMenu(es[0]), l = m.querySelector(".wv-refs-card .wv-pv-line");
        assert.isOk(l, "the line");
        assert.equal(plain(l.textContent), "Published version: " + J + ", 2023");
        assert.equal(l.getAttribute("role"), "link");
        assert.isAbove(l.getBoundingClientRect().height, 8);
        assert.match(adds(m)[0], /^Add the Published Version to/);
        assert.match(adds(m)[1], /^Add the Preprint to/);
        assert.lengthOf(adds(m), 2);
        await cardShots("card", m);
        press(l);
        assert.deepEqual(opened, ["https://doi.org/" + pub(1)]);
        assert.isOk(await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 5000, 20), "the menu closed");
        for (const i of [1, 4, 5]) {
            const o = await webMenu(es[i]);
            assert.isNull(o.querySelector(".wv-pv-line"), "[" + (i + 1) + "]");
            assert.lengthOf(adds(o), 1);
            assert.match(adds(o)[0], /^Add to/);
            await closeMenu();
        }
    });

    it("the card of your preprint offers the published version; that of your published version says that its preprint is cited", async function () {
        const a = await libMenu(es[3], pre.id);
        assert.include(plain(a.querySelector(".wv-pv-line").textContent), "Published version: " + J);
        assert.lengthOf(adds(a), 1);
        assert.match(adds(a)[0], /^Add the Published Version to/);
        await cardShots("card-yours", a);
        await closeMenu();
        const b = await libMenu(es[2], mine.id);
        assert.equal(plain(b.querySelector(".wv-pv-line").textContent), "The reference cites the preprint of this paper");
        assert.lengthOf(adds(b), 0);
    });

    /** Zotero's list of retracted papers with the published version of [1] alone in it; the returned function puts Zotero's back. */
    function fakeList() {
        const R = /** @type {any} */ (Zotero).Retractions, names = ["_initialized", "_cacheETag", "_cachePrefixList", "_cacheDOIPrefixLength", "_cachePMIDPrefixLength", "_downloadPossibleMatches", "init", "_resetState", "_removeAllEntries", "checkQueuedItems", "_checkQueuedItemsInternal", "updateFromServer"];
        const own = {}, kept = {}, was = Zotero.Prefs.get("retractions.enabled");
        for (const k of names) { own[k] = Object.prototype.hasOwnProperty.call(R, k); kept[k] = R[k]; }
        for (const k of names.slice(6)) R[k] = async () => {};
        Zotero.Prefs.set("retractions.enabled", true);
        R._initialized = true;
        R._cacheDOIPrefixLength = R._cachePMIDPrefixLength = 5;
        R._cachePrefixList = new Set([R._getPrefixString("d", pub(1), 5)]);
        R._cacheETag = "wv-pv-1";
        R._downloadPossibleMatches = async () => [{ doi: R._valueToKey("d", pub(1)), date: "2024-05-04 00:00:00", retractionDOI: "10.5555/wv-pv-notice", reasons: [], urls: [] }];
        return () => {
            for (const k of names) { if (own[k]) R[k] = kept[k]; else delete R[k]; }
            Zotero.Prefs.set("retractions.enabled", was);
        };
    }

    it("the published version retracted: Zotero's mark beside, in the row and on the card", async function () {
        const R = /** @type {any} */ (Zotero).Retractions, back = fakeList();
        try {
            await win.ZoteroPane.selectItem(mine.id);
            await show();
            const bad = () => { const m = mark(rowAt(0)), n = m && m.nextElementSibling; return n && n.classList.contains("wv-rt-mark") ? n : null; };
            await inSight(bad, "marked");
            assert.include(tipOf(bad()), "The published version was retracted.");
            assert.isNull(rowAt(3).querySelector(".wv-rt-mark"), "[4] is not");
            const m = await webMenu(es[0]);
            assert.isOk(m.querySelector(".wv-pv-line .wv-rt-mark"));
            await cardShots("card-retracted", m);
            await closeMenu();

            // Your item is the published version, and retracted: the preprint cited is not (review147c, 2026-12-26).
            R._retractedItems.set(mine.id, 0);
            await win.ZoteroPane.selectItem(mine.id);
            await show();
            const said = () => Array.from(rowAt(2).querySelectorAll(".wv-rt-mark")).map((x) => tipOf(x).split("\n")[0]);
            await inSight(() => said().length, "[3] is marked");
            assert.deepEqual(said(), ["The published version was retracted."]);
            R._retractedItems.delete(mine.id);

            // The popup's row given to another citation before the answer (Zotero keeps the rows).
            R._cachePrefixList = new Set([pub(1), pub(4)].map((d) => R._getPrefixString("d", d, 5)));
            R._cacheETag = "wv-pv-2";
            let release = () => {}, sent = 0;
            const gate = new Promise((r) => { release = () => r(undefined); }), answer = R._downloadPossibleMatches;
            R._downloadPossibleMatches = async (p) => { sent++; await gate; return answer(p); };
            win.Zotero_Tabs.select(reader.tabID);
            const popState = wv._wvRefsPopupState;
            try {
                assert.isOk(await openPopup(() => mark(rowFor(0)) && sent), "the popup, asked");
                const first = rowFor(0), k = rows().indexOf(first);
                // Its row now shows [6], which cites no preprint.
                wv._wvRefsPopupState = function (...a) { const st = popState.apply(this, a); if (!st) return st; const refs = Array.from(st.refs), j = refs.findIndex((r) => String(r.text).includes("Breakup of a jet")); refs[k] = refs[j]; return Object.assign({}, st, { refs }); };
                wv._wvRefsDecorate(reader, popupEl());
                assert.isNull(mark(first), "fixture: the row is another reference's");
                release();
                // fixed-wait: nothing must come.
                await wvT.sleep(400);
                assert.isNull(mark(first), "nor marked by the answer that comes after");
                assert.isNull(first.querySelector(".wv-rt-mark"));
            }
            finally { release(); delete wv._wvRefsPopupState; await closePopup(); }
        }
        finally {
            R._retractedItems.delete(mine.id);
            back();
            await win.ZoteroPane.selectItem(mine.id);
        }
    });

    describe("Add", function () {
        const ids = (i) => wv._wvRefsAddIds(reader, es[i]);
        afterEach(clean);

        it("the row's button adds the published version; its tooltip and the popup say so", async function () {
            await show();
            const b = rowAt(0).querySelector('[data-wv-refs-act="add"]');
            assert.include(tipOf(b), "Published version of the preprint cited here");
            press(b);
            await answered(() => panel() && panel().getAttribute("data-wv-am-state") === "saved", "saved");
            assert.deepEqual(looked, [pub(1)]);
            assert.include(plain(line().textContent), "Published version of the preprint cited here");
            assert.equal(link().textContent, "Add the Preprint Instead");
            const h = panel().querySelector(".wv-am-head").getBoundingClientRect(), l = line().getBoundingClientRect(), it = panel().querySelector(".wv-am-item").getBoundingClientRect();
            assert.isAtLeast(l.top, h.bottom, "under the headline");
            assert.isAtMost(l.bottom, it.top, "over the paper");
            await shots("add", () => {
                // As the menus: the popup is a window of its own.
                for (const old of doc.querySelectorAll("[data-wv-pv-shot]")) old.remove();
                const c = panel().querySelector(".wv-am-box").cloneNode(true), host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                host.id = "wv-am-panel-shot"; host.setAttribute("data-wv-pv-shot", "1");
                host.style.cssText = "position:fixed; left:20px; top:20px; z-index:9999; background:var(--material-popover, Menu);";
                host.appendChild(c); doc.documentElement.appendChild(host);
                const from = panel().querySelectorAll("*"), to = [host.firstChild, ...c.querySelectorAll("*")];
                from.forEach((e, k) => { const s = win.getComputedStyle(e), t = to[k]; if (t && t.style) for (const p of ["display", "flex", "gap", "width", "padding", "font", "color", "flex-direction", "align-items", "min-width", "box-sizing", "white-space"]) t.style.setProperty(p, s.getPropertyValue(p)); });
                return host.getBoundingClientRect();
            });
            for (const old of doc.querySelectorAll("[data-wv-pv-shot]")) old.remove();
        });

        it("Add the Preprint Instead: the same popup, for the preprint; the published version it saved goes to the trash", async function () {
            await wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
            const p = panel(), first = added(pub(1))[0];
            p.querySelector(".wv-am-tags").value = "WV-TEST kept tag";
            press(link());
            await answered(() => first.deleted, "in the trash");
            assert.strictEqual(panel(), p, "the same popup");
            assert.deepEqual(looked, [pub(1), ax(1)]);
            assert.equal(p.getAttribute("data-wv-am-state"), "saved");
            assert.isNull(line(), "the line is gone");
            assert.include(p.querySelector(".wv-am-title").textContent, ax(1));
            assert.isFalse(added(ax(1))[0].deleted);
            assert.deepEqual(added(ax(1))[0].getTags().map((t) => t.tag), ["WV-TEST kept tag"]);
        });

        it("pressed while the published version is being saved: the preprint alone is left, and the popup stays the preprint's", async function () {
            let go; slow = new Promise((r) => { go = r; });
            const end = wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
            await answered(() => looked.length === 1, "under way");
            assert.include(panel().querySelector(".wv-am-title").textContent, "Rim growth on a frozen pond in winter", "what is being added");
            press(link());
            assert.include(panel().querySelector(".wv-am-title").textContent, "WV-TEST as printed");
            go();
            await end;
            await answered(() => added(pub(1))[0] && added(pub(1))[0].deleted, "in the trash");
            assert.isFalse(added(ax(1))[0].deleted);
            assert.include(panel().querySelector(".wv-am-title").textContent, ax(1));
        });

        it("the preprint cannot be added: the published version stays, and the popup says so", async function () {
            await wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
            none = [ax(1)];
            press(link());
            await answered(() => panel().getAttribute("data-wv-am-state") === "failed" && /The published version stays/.test(panel().textContent), () => panel().textContent);
            assert.isFalse(added(pub(1))[0].deleted);
        });

        it("the preprint is added by Try Again: the published version goes to the trash then; one used meanwhile stays, and the popup says so", async function () {
            // The end of a try, where the popup says which paper stays: the paper is marked in memory, `deleted`, before it is
            // saved in the trash and the popup drawn again.
            const orig = wv._wvAmInsteadEnd, own = Object.prototype.hasOwnProperty.call(wv, "_wvAmInsteadEnd");
            let ends = [];
            wv._wvAmInsteadEnd = function (...a) { const e = orig.apply(this, a); ends.push(e); return e; };
            try { for (const used of [false, true]) {
                await wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
                const first = added(pub(1)).find((x) => !x.deleted), p = panel();
                bust = ax(1);
                press(link());
                await answered(() => p.getAttribute("data-wv-am-state") === "failed" && /The published version stays/.test(p.textContent), () => p.textContent);
                assert.isFalse(first.deleted);
                bust = "";
                if (used) {
                    const n = new Zotero.Item("note");
                    n.libraryID = first.libraryID; n.parentID = first.id; n.setNote("<p>WV-TEST read it</p>");
                    await n.saveTx({ skipSelect: true });
                }
                await Promise.all(ends);
                ends = [];
                press(p.querySelector("[data-wv-am='again']"));
                await answered(() => p.getAttribute("data-wv-am-state") === "saved" && first.deleted === !used, () => p.textContent + " / in the trash: " + first.deleted);
                await answered(() => ends.length === 1, "the end of the second try");
                await ends[0];
                assert.strictEqual(first.deleted, !used, "in the trash, once it has ended");
                assert.strictEqual(/The published version stays/.test(p.textContent), used, p.textContent);
                await clean();
            } }
            finally { if (own) wv._wvAmInsteadEnd = orig; else delete wv._wvAmInsteadEnd; }
        });

        it("a note is written on the published version, then the preprint is added at once: both stay, and the popup says so", async function () {
            await wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
            const first = added(pub(1)).find((x) => !x.deleted), p = panel(), n = new Zotero.Item("note");
            n.libraryID = first.libraryID; n.parentID = first.id; n.setNote("<p>WV-TEST read it</p>");
            await n.saveTx({ skipSelect: true });
            press(link());
            await answered(() => p.getAttribute("data-wv-am-state") === "saved" && added(ax(1)).length === 1 && /The published version stays/.test(p.textContent), () => p.textContent);
            assert.isFalse(first.deleted);
            await clean();
        });

        it("the published version was in the library before: said, and never put in the trash", async function () {
            const job = await wv._wvAmAdd(win, { arxiv: ax(3), ref: es[2].text }, "WV-TEST as printed");
            assert.equal(job.state, "duplicate");
            assert.strictEqual(job.item.id, mine.id);
            press(link());
            await answered(() => added(ax(3)).length === 1 && panel().getAttribute("data-wv-am-state") === "saved", "the preprint");
            // fixed-wait: nothing must happen to it.
            await wvT.sleep(300);
            assert.isFalse(mine.deleted);
        });

        const own = (i) => "10.48550/arXiv." + ax(i), kind = (it) => Zotero.ItemTypes.getName(it.itemTypeID);
        for (const type of ["journalArticle", "preprint"]) {
            it("Add the Preprint Instead, arXiv's page naming the journal's DOI (the record a " + type + "): the preprint is added, once, and the published version it saved goes to the trash", async function () {
                await wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
                const first = added(pub(1))[0];
                journals = type;
                press(link());
                await answered(() => panel().getAttribute("data-wv-am-state") === "saved" && first.deleted, () => panel().getAttribute("data-wv-am-state") + ": " + panel().textContent);
                assert.deepEqual(looked, [pub(1), ax(1), own(1)]);
                assert.equal(kind(added(own(1))[0]), "preprint");
                assert.lengthOf(made.filter((x) => String(x.getField("title")).startsWith("WV-TEST added") && !x.deleted), 1, "one paper");
            });
        }

        it("the same, the published version yours before: the preprint is added beside it, and yours is not touched", async function () {
            await wv._wvAmAdd(win, { arxiv: ax(3), ref: es[2].text }, "WV-TEST as printed");
            journals = "journalArticle";
            press(link());
            await answered(() => added(own(3)).length === 1 && panel().getAttribute("data-wv-am-state") === "saved", () => panel().getAttribute("data-wv-am-state") + ": " + panel().textContent);
            // fixed-wait: nothing must happen to it.
            await wvT.sleep(300);
            assert.isFalse(mine.deleted);
        });

        it("the same, arXiv's own record not to be had: nothing added, the published version stays; nor by the reference's words", async function () {
            const orig = wv._wvRefsCrossrefDoi, mineToo = Object.prototype.hasOwnProperty.call(wv, "_wvRefsCrossrefDoi");
            let words = 0;
            wv._wvRefsCrossrefDoi = async () => { words++; return { doi: pub(1), error: false }; };
            try {
                await wv._wvAmAdd(win, ids(0), "WV-TEST as printed");
                journals = "journalArticle"; none = [own(1)];
                press(link());
                await answered(() => panel().getAttribute("data-wv-am-state") === "failed" && /The published version stays/.test(panel().textContent), () => panel().textContent);
                assert.isFalse(added(pub(1))[0].deleted);
                await clean();
                // The reference prints arXiv's DOI, and neither that nor its number gives anything.
                none = [own(1), own(1).toLowerCase(), ax(1)];
                const job = await wv._wvAmAdd(win, { doi: own(1), arxiv: ax(1), ref: es[0].text, cited: true }, "WV-TEST as printed");
                assert.equal(job.state, "failed", looked.join());
                assert.equal(words, 0, "its words would give the published version");
            }
            finally { if (mineToo) wv._wvRefsCrossrefDoi = orig; else delete wv._wvRefsCrossrefDoi; }
        });

        it("the menu's second entry, arXiv's page naming the journal's DOI: the preprint, not the journal's paper", async function () {
            journals = "journalArticle";
            const job = await wv._wvAmAdd(win, Object.assign({}, ids(0), { cited: true }), "WV-TEST as printed");
            assert.equal(job.state, "saved", job.error);
            assert.deepEqual([looked, kind(job.item), job.item.getField("DOI")], [[ax(1), own(1)], "preprint", own(1)]);
        });

        it("the menu's second entry adds the preprint itself", async function () {
            await wv._wvAmAdd(win, Object.assign({}, ids(0), { cited: true }), "WV-TEST as printed");
            assert.deepEqual(looked, [ax(1)]);
            assert.isNull(line());
        });

        it("several at once: the report counts those added as their published version", async function () {
            await wv._wvAmAddMany(win, [0, 1, 5].map((i) => ({ ids: ids(i), hint: es[i].text })));
            assert.sameMembers(looked, [pub(1), BIO, "10.5555/wv-pv-other"]);
            const rep = panel().querySelector(".wv-am-report");
            assert.equal(plain(rep.textContent), "3 added · 1 as the published version");
            assert.isNull(line(), "one line for one paper only");
        });
    });

    it("the reader's page cleaned: it has none of it left, nor when an answer about a retracted paper comes after", async function () {
        const R = /** @type {any} */ (Zotero).Retractions, back = fakeList(), answer = R._downloadPossibleMatches;
        let release = () => {}, sent = 0;
        const gate = new Promise((r) => { release = () => r(undefined); });
        win.Zotero_Tabs.select(reader.tabID);
        try {
            // A list of its own: what was answered in another case is asked again.
            R._cacheETag = "wv-pv-3";
            R._downloadPossibleMatches = async (p) => { sent++; await gate; return answer(p); };
            assert.isOk(await openPopup(() => mark(rowFor(0)) && sent), "the popup, asked");
            const d = reader._iframeWindow.document, row = rowFor(0);
            const left = () => [d.getElementById("wv-pv-style"), d.getElementById("wv-rt-style"), d.querySelector(".wv-pv-mark, .wv-rt-mark")].map((x) => !!x);
            assert.isOk(d.getElementById("wv-pv-style"), "its sheet");
            wv._wvRefsReaderTeardown(reader);
            assert.deepEqual(left(), [false, false, false]);
            release();
            // fixed-wait: nothing must come.
            await wvT.sleep(400);
            assert.isTrue(row.isConnected, "fixture: Zotero's popup is still open");
            assert.deepEqual(left(), [false, false, false], "after the answer");
        }
        finally { release(); back(); }
    });
});
