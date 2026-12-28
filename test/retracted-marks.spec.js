/* global describe, it, before, after, afterEach, assert, Components, Zotero, Services, PathUtils, IOUtils, wvT */

// Retracted papers in Weavero's lists (src/modules/retraction.ts, src/lib/retraction.ts; retract146, MJT 2026-12-26 06:18):
// the citation popup, References, Citing Papers and In Common (one row), the reference's card, a researcher's Publications
// and its funnel. Zotero's list and its server are stand-ins, set on Zotero.Retractions itself: the names used here are the
// private members the module relies on, so the first test is red the day Zotero changes one. Invented papers; nothing goes
// online.
//
// The citing paper is a two-page PDF written here; its four references print their DOI:
//   [1] retracted, in none of your libraries      [2] not retracted, its hash starts like a retracted paper's
//   [3] retracted, an item of your library        [4] nothing
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/retracted/<place>-<light|dark>-z<major>.png.

describe("Weavero — retracted papers are marked in the lists", function () {
    this.timeout(180000);
    const Cu = Components.utils, DARK = "ui.systemUsesDarkTheme", PREF = "retractions.enabled", N = 12;
    const doi = (i) => "10.5555/wv-rt-" + i, NOTICE = "10.5555/wv-rt-notice-1";
    const made = [], asked = [];
    const kept = {}, had = {};
    const MEMBERS = ["_initialized", "_cacheETag", "_cachePrefixList", "_cacheDOIPrefixLength", "_cachePMIDPrefixLength", "_downloadPossibleMatches", "getData"];
    /** Zotero's own upkeep, held still: a second after an item is saved it checks it again and drops what its server does not
     *  confirm (checkQueuedItems), and its setting turned off and on empties all it knows (_handlePrefChange, through these). */
    const UPKEEP = ["init", "_resetState", "_removeAllEntries", "checkQueuedItems", "_checkQueuedItemsInternal", "updateFromServer"];
    let wv, win, doc, R, reader, ir, pv, citing, citingAtt, mine, rec, unroom, citeOverlay, fail = false, n = 0, opened = [], launch, prefWas;

    const ENTRIES = [
        ["Aldermoor, J. & Birchall, K. 2016 Rim growth on a frozen pond.", "J. Test Mech. 812, 101-120. doi:" + doi(1)],
        ["Cotterdam, M. & Dunwick, P. 2019 Bubbles beneath droplets of viscous oil.", "Phys. Rev. Test 4, 053601. doi:" + doi(2)],
        ["Elverstone, R. 2021 Thin films on soft substrates and their slow drainage.", "Annu. Rev. Test 53, 33-58. doi:" + doi(3)],
        ["Farnbeck, S. & Glenmore, T. 2018 Splashing of ethanol on smooth glass.", "Exp. Test Fluids 59, 77. doi:" + doi(4)],
    ];

    const mark = (el) => (el ? el.querySelector(".wv-rt-mark") : null);
    const tipOf = (el) => String((el && el.getAttribute("title")) || "").replace(/[⁨⁩]/g, "");
    const prefixOf = (v) => R._getPrefixString("d", v, 5);
    /** Zotero's list as it would be for these DOIs, a new one each time: what was answered with the last is dropped. */
    const list = (dois) => { R._cachePrefixList = new Set(dois.map(prefixOf)); R._cacheETag = "wv-rt-" + (++n); asked.length = 0; };
    const answered = (ok, what) => wvT.waitFor(() => (ok() ? true : null), 8000, 30).then((v) => assert.isOk(v, what));

    function fixturePDF() {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, t) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        let p1 = put(72, 740, 14, "WV-TEST retracted references"), y = 700;
        for (const t of ["Drops were studied before [1], and bubbles were trapped [2].", "Thin films drain slowly [3], and ethanol splashes [4].", "All four agree [1, 2, 3, 4]."]) { p1 += put(72, y, 10, t); y -= 14; }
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
    async function article(fields, last) {
        const it = new Zotero.Item("journalArticle");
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
        const dir = PathUtils.join(out, "retracted");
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
        try { return Array.from(pv._pdfPages[0].overlays).find((o) => o && o.type === "citation" && o.references && o.references.length === 4) || null; } catch (e) { return null; }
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
            const got = await wvT.waitFor(() => (rows().length === 4 && rows().every((r) => r.querySelector(".wv-refs-ctl, .wv-refs-row-mark")) && ok() ? true : null), 6000, 30);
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
    const webMenu = async (entry) => { wv._wvRefsWebMenu(reader, entry, anchor, [win.screenX + 200, win.screenY + 200]); const m = await openMenu(); assert.isOk(m, "the card's menu"); return m; };

    async function openReader() {
        reader = await wvT.openReaderTab(citingAtt.id);
        assert.isOk(reader, "the citing paper opened");
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => { try { const v = ir._primaryView; return v && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages[0] ? v : null; } catch (e) { return null; } }, 30000);
        citeOverlay = await overlay();
        assert.isOk(citeOverlay, "the citation of the four references");
        assert.isOk(await wvT.waitFor(() => reader._wvRefsMO, 15000, 100), "the reader's page is wired");
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsDecorate", "_wvRefsEntries", "_wvRefsSecRow", "_wvRefsWebMenu", "_wvRefsCard", "_wvCbOnlineRow", "_wvPeopleTabOpen", "_wvPeopleWtProbe"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        R = /** @type {any} */ (Zotero).Retractions;
        unroom = await wvT.room(win, 1500, 1000);
        prefWas = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, true);
        for (const m of [...MEMBERS, ...UPKEEP]) { had[m] = Object.prototype.hasOwnProperty.call(R, m); kept[m] = R[m]; }
        for (const m of UPKEEP) R[m] = async () => {};
        citing = await article({ title: "WV-TEST retracted references", date: "2026", DOI: "10.5555/wv-rt-citing" }, "Hollinsworth");
        mine = await article({ title: "Thin films on soft substrates and their slow drainage", date: "2021", DOI: doi(3), publicationTitle: "Annu. Rev. Test" }, "Elverstone");
        const path = PathUtils.join(PathUtils.tempDir, "wv-rt-citing-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        citingAtt = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: citing.id });
        made.push(citingAtt);
        await IOUtils.remove(path);
        R._initialized = true;
        R._cacheDOIPrefixLength = R._cachePMIDPrefixLength = 5;
        R._downloadPossibleMatches = async (prefixes) => {
            asked.push(Array.from(prefixes));
            if (fail) throw new Error("wv-rt: 404");
            // As the server answers: every paper of those prefixes, by the hash of its DOI, others among them.
            return [
                { doi: R._valueToKey("d", doi(1)), date: "2020-05-04 00:00:00", retractionDOI: NOTICE, reasons: ["Error in Data"], urls: [] },
                { doi: R._valueToKey("d", "10.5555/wv-rt-another"), date: "2019-01-02 00:00:00", retractionDOI: "10.5555/wv-rt-notice-2", reasons: [], urls: [] },
            ];
        };
        R._retractedItems.set(mine.id, R.FLAG_NORMAL);
        R.getData = async function (it) { return it.id === mine.id ? { date: new Date(2022, 2, 9), doi: "10.5555/wv-rt-notice-3", reasons: ["Retract and Replace"], urls: [] } : kept.getData.call(R, it); };
        launch = Object.prototype.hasOwnProperty.call(wv, "_launchURL") ? wv._launchURL : undefined;
        wv._launchURL = (u) => { opened.push(u); };
        anchor = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(anchor);
        list([doi(1), doi(2)]);
        if (wv._wvRefsIx) await wv._wvRefsFlush();
        await openReader();
    });

    after(async function () {
        try { await closePopup(); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        if (anchor) anchor.remove();
        if (launch === undefined) delete wv._launchURL; else wv._launchURL = launch;
        if (R && mine) R._retractedItems.delete(mine.id);
        for (const m of Object.keys(kept)) { if (had[m]) R[m] = kept[m]; else delete R[m]; }
        try { Zotero.Prefs.set(PREF, prefWas); Services.prefs.clearUserPref(DARK); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });
    afterEach(async function () { fail = false; opened = []; if (doc.getElementById("wv-refs-menu")) await closeMenu(); });

    it("what the mark needs of Zotero is there", function () {
        for (const m of ["isRetracted", "getData", "_valueToKey", "_getPrefixString", "_getCachedPrefixLength", "_getItemDOI", "_getItemPMID"]) assert.isFunction(R[m], m);
        assert.isFunction(kept._downloadPossibleMatches, "_downloadPossibleMatches");
        assert.isTrue(had._cachePrefixList && kept._cachePrefixList instanceof kept._cachePrefixList.constructor && typeof kept._cachePrefixList.has === "function", "_cachePrefixList");
        assert.match(prefixOf(doi(1)), /^d[0-9a-f]{5}$/);
        assert.isBoolean(prefWas, "Zotero's setting");
    });

    it("the citation popup: [1] and [3] are marked, [2] and [4] are not; one request, of the first characters of two hashes", async function () {
        list([doi(1), doi(2)]);
        assert.isOk(await openPopup(() => mark(rowFor(0)) && mark(rowFor(2))), "marked: " + JSON.stringify(rows().map((r) => !!mark(r))) + ", asked " + JSON.stringify(asked));
        assert.deepEqual([0, 1, 2, 3].map((k) => !!mark(rowFor(k))), [true, false, true, false]);
        assert.include(tipOf(mark(rowFor(0))), "This paper was retracted on");
        assert.include(tipOf(mark(rowFor(0))), "2020");
        assert.include(tipOf(mark(rowFor(0))), "Retraction Watch");
        const sent = asked.flat();
        assert.lengthOf(asked, 1, JSON.stringify(asked));
        assert.sameMembers(sent, [prefixOf(doi(1)), prefixOf(doi(2))], "yours, and what is not in the list, is not asked");
        for (const k of [0, 1, 2, 3]) assert.lengthOf(rowFor(k).querySelectorAll(".wv-rt-mark"), mark(rowFor(k)) ? 1 : 0);
        await shots("popup", async () => { await openPopup(() => mark(rowFor(0)) && mark(rowFor(2))); const p = popupEl(); return p ? frameRect(p) : null; });
        await closePopup();
    });

    it("References: the mark before the words of the row; your item's says that it was replaced", async function () {
        list([doi(1), doi(2)]);
        win.Zotero_Tabs.select("zotero-pane");
        await win.ZoteroPane.selectItem(citing.id);
        const sec = () => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-references"]');
        const rowAt = (i) => { const s = sec(); return s && s.querySelector('.wv-refs-sec-row[data-wv-refs-entry="' + i + '"]'); };
        wv._wvRefsSecRefreshFor(null);
        await answered(() => mark(rowAt(0)) && mark(rowAt(2)) && tipOf(mark(rowAt(2))).includes("2022"), "both marked");
        assert.deepEqual([0, 1, 2, 3].map((i) => !!mark(rowAt(i))), [true, false, true, false]);
        const m = mark(rowAt(0));
        assert.strictEqual(m.parentNode.firstChild, m, "first in the words");
        const t = doc.createRange();
        t.selectNodeContents(m.nextSibling);
        const a = m.getBoundingClientRect(), b = t.getClientRects()[0];
        assert.isAbove(b.left, a.left, "the words after it");
        assert.isBelow(Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2), 2.5, "on the first line's middle");
        assert.include(tipOf(mark(rowAt(2))), "Retracted and replaced");
        await shots("references", () => { const s = sec(); s.scrollIntoView({ block: "start" }); return s.getBoundingClientRect(); });
    });

    it("Citing Papers and In Common, their one row for a paper found online", async function () {
        list([doi(1), doi(2)]);
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.style.cssText = "position:fixed; left:0; top:0; width:420px; background:var(--material-background); z-index:9999;";
        doc.documentElement.appendChild(box);
        try {
            const W = (i, title) => ({ id: "W881700" + i, doi: doi(i), title, authors: ["Ada Rimstone"], year: "2024", pub: "Journal of Pebbles" });
            for (const i of [1, 2, 4]) wv._wvCbOnlineRow(box, W(i, "WV-TEST citing paper " + i), { doc, ctx: null, words: [] }, null);
            wv._wvCbOnlineRow(box, W(3, "WV-TEST citing paper 3"), { doc, ctx: null, words: [] }, { ids: [mine.id], how: "doi", pdf: false, away: null, others: 0 });
            // As a list drawn again before the answer: its rows are told as well.
            const again = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            box.appendChild(again);
            wv._wvCbOnlineRow(again, W(1, "WV-TEST citing paper 1"), { doc, ctx: null, words: [] }, null);
            const rs = Array.from(box.querySelectorAll(".wv-cb-text")).map((t) => t.closest("[data-wv-cb-work]"));
            assert.lengthOf(rs, 5);
            await answered(() => mark(rs[0]) && mark(rs[4]), "marked");
            assert.deepEqual(rs.map((r) => !!mark(r)), [true, false, false, true, true]);
            assert.lengthOf(asked, 1, JSON.stringify(asked));
        }
        finally { box.remove(); }
    });

    // ---- review147c (2026-12-26): which version is retracted, and a list that is drawn once
    const sec = () => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-references"]');
    const rowAt = (i) => { const s = sec(); return s && s.querySelector('.wv-refs-sec-row[data-wv-refs-entry="' + i + '"]'); };
    const own = (i) => { const r = rowAt(i); return r && r.querySelector(".wv-rt-mark:not([data-wv-rt-pub])"); };
    const redraw = async () => { win.Zotero_Tabs.select("zotero-pane"); await win.ZoteroPane.selectItem(mine.id); await win.ZoteroPane.selectItem(citing.id); wv._wvRefsSecRefreshFor(null); await answered(() => rowAt(3), "the list"); };
    /** `fn` while your library has another version of entry `i`, its title the same and its DOI not. */
    async function withVersion(i, fields, fn) {
        const it = await article(Object.assign({ date: "2016" }, fields), ENTRIES[i][0].split(",")[0]);
        try {
            await wv._wvRefsFlush();
            await redraw();
            await answered(() => { const es = wv._wvRefsDocRows(reader); return es && es.rows[i].hit && es.rows[i].hit.ids.includes(it.id); }, "fixture: matched by its title");
            return await fn(it);
        }
        finally { R._retractedItems.delete(it.id); made.splice(made.indexOf(it), 1); await it.eraseTx(); await wv._wvRefsFlush(); }
    }

    it("your copy has another DOI than the retracted paper cited: the row is marked, and the card of your item says which version", async function () {
        await withVersion(0, { title: "Rim growth on a frozen pond", DOI: "10.48550/arXiv.2101.09001" }, async (it) => {
            list([doi(1)]);
            await redraw();
            await answered(() => own(0), "marked; asked " + JSON.stringify(asked));
            const line = () => {
                const c = wv._wvRefsCard(doc, it, [it], it.libraryID), e = wv._wvRefsDocRows(reader).rows[0];
                wv._wvRefsCardPub(c, e.entry.text, it.id, { ids: [it.id], doi: doi(1) });
                return Array.from(c.querySelectorAll(".wv-rt-line")).map((l) => l.textContent.replace(/[\u2068\u2069]/g, ""));
            };
            assert.lengthOf(line(), 1);
            assert.match(line()[0], /^The version cited here was retracted on .*2020/);
        });
    });

    it("your item is retracted, the version cited is not: no mark", async function () {
        await withVersion(1, { title: "Bubbles beneath droplets of viscous oil", DOI: "10.5555/wv-rt-other-version" }, async (it) => {
            R._retractedItems.set(it.id, R.FLAG_NORMAL);
            list([doi(1), doi(2)]);
            await redraw();
            await answered(() => own(0) && asked.length, "answered");
            assert.isNull(own(1), "the DOI printed is not that of your item");
        });
    });

    it("a list drawn before Zotero's is there is marked when it comes, without being drawn again", async function () {
        list([doi(1)]);
        R._cacheETag = null;
        await redraw();
        const row = rowAt(0);
        // fixed-wait: nothing can come yet.
        await wvT.sleep(300);
        assert.isNull(own(0));
        list([doi(1)]);
        await answered(() => own(0), "marked");
        assert.strictEqual(rowAt(0), row, "the same row");
    });

    it("a mark does not outlive its reason: Zotero's setting, a warning you hid, a new list", async function () {
        list([doi(1)]);
        await redraw();
        await answered(() => own(0) && own(2), "both");
        Zotero.Prefs.set(PREF, false);
        try { await answered(() => !own(0) && !own(2), "off: neither"); }
        finally { Zotero.Prefs.set(PREF, true); }
        await answered(() => own(0) && own(2), "on: both again");
        R._retractedItems.set(mine.id, R.FLAG_HIDDEN);
        try {
            await Zotero.Notifier.trigger("modify", "item", [mine.id]);
            await answered(() => !own(2), "hidden in Zotero");
            assert.isOk(own(0), "the other stays");
        }
        finally { R._retractedItems.set(mine.id, R.FLAG_NORMAL); }
        await Zotero.Notifier.trigger("modify", "item", [mine.id]);
        await answered(() => own(2), "shown again");
        list([]);
        await Zotero.Notifier.trigger("refresh", "item", [citing.id]);
        await answered(() => !own(0), "not in the new list");
    });

    it("the card says when, and a click opens the notice; the card of a reference that is not retracted says nothing", async function () {
        list([doi(1), doi(2)]);
        const es = await wv._wvRefsEntries(citingAtt.id);
        assert.lengthOf(es, 4);
        // The first opening asks; the pointer over the margin's marks does before, in the reader.
        await webMenu(es[0]); await closeMenu();
        await answered(() => asked.length === 1, "asked");
        const m = await webMenu(es[0]), line = m.querySelector(".wv-refs-card .wv-rt-line");
        assert.isOk(line, "the line");
        assert.match(line.textContent.replace(/[⁨⁩]/g, ""), /^Retracted on .*2020/);
        assert.equal(line.getAttribute("role"), "link");
        const lr = line.getBoundingClientRect(), pr = m.getBoundingClientRect();
        assert.isAbove(lr.height, 8);
        assert.isBelow(lr.bottom, pr.bottom, "inside the menu");
        await shots("card", async () => {
            // An open menu is a window of its own: its card copied in the main window.
            const c = m.querySelector(".wv-refs-card").cloneNode(true);
            c.style.cssText = "position:fixed; left:20px; top:20px; width:" + m.querySelector(".wv-refs-card").getBoundingClientRect().width + "px; background:var(--material-popover, Menu); z-index:9999;";
            for (const old of doc.querySelectorAll("[data-wv-rt-shot]")) old.remove();
            c.setAttribute("data-wv-rt-shot", "1");
            doc.documentElement.appendChild(c);
            return c.getBoundingClientRect();
        });
        for (const old of doc.querySelectorAll("[data-wv-rt-shot]")) old.remove();
        line.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        assert.deepEqual(opened, ["https://doi.org/" + NOTICE]);
        assert.isOk(await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 5000, 20), "the menu closed");
        for (const i of [1, 3]) { assert.isNull((await webMenu(es[i])).querySelector(".wv-rt-line"), "[" + (i + 1) + "]"); await closeMenu(); }
    });

    it("the card of your item: as Zotero marks it, and no more once you hid Zotero's warning", async function () {
        const line = () => { const c = wv._wvRefsCard(doc, mine, [mine], mine.libraryID); return c.querySelector(".wv-rt-line"); };
        line();
        await answered(() => /2022/.test((line() || {}).textContent || ""), "its day");
        R._retractedItems.set(mine.id, R.FLAG_HIDDEN);
        try { assert.isNull(line(), "hidden in Zotero"); }
        finally { R._retractedItems.set(mine.id, R.FLAG_NORMAL); }
        assert.isOk(line());
    });

    it("Zotero's setting off: no mark, no request", async function () {
        list([doi(1), doi(2)]);
        Zotero.Prefs.set(PREF, false);
        try {
            assert.isOk(await openPopup(() => rowFor(3)), "the popup");
            // fixed-wait: nothing must come; a request and its marks take one turn.
            await wvT.sleep(400);
            assert.deepEqual(rows().map((r) => !!mark(r)), [false, false, false, false]);
            assert.lengthOf(asked, 0);
        }
        finally { Zotero.Prefs.set(PREF, true); await closePopup(); }
    });

    // Before the cases of a request that fails: their wait of a minute would hide what this one is about.
    it("Zotero's list missing for a while, its next look seconds away: found again, what is drawn is marked at once", async function () {
        list([doi(1)]);
        await redraw();
        await answered(() => own(0), "fixture: marked");
        list([]);
        R._cacheETag = null;
        await redraw();
        // fixed-wait: looked for after 1, 3 and 7 seconds; the next is due after 15.
        await wvT.sleep(8000);
        assert.isNull(own(0));
        list([doi(1)]);
        await Zotero.Notifier.trigger("refresh", "item", [citing.id]);
        assert.isOk(await wvT.waitFor(() => (own(0) ? true : null), 4000, 30), "marked, not after 15 s");
    });

    it("a request that fails marks nothing, and is not sent again at once", async function () {
        list([doi(1), doi(2)]);
        fail = true;
        await openPopup(() => asked.length);
        assert.isOk(await openPopup(() => mark(rowFor(2))), "drawn again, your item marked: " + JSON.stringify(rows().map((r) => !!mark(r))));
        assert.deepEqual([0, 1, 2, 3].map((k) => !!mark(rowFor(k))), [false, false, true, false], "your item's is Zotero's own");
        assert.lengthOf(asked, 1);
        await closePopup();
    });

    it("a request that failed, its next a minute away, keeps no nearer look waiting: Zotero's list gone, then there, marks the row", async function () {
        list([doi(1)]);
        fail = true;
        await redraw();
        await answered(() => asked.length, "asked, and failed");
        fail = false;
        R._cacheETag = null;
        await redraw();
        // fixed-wait: nothing can come yet.
        await wvT.sleep(300);
        assert.isNull(own(0));
        list([doi(1)]);
        await answered(() => own(0), "marked");
    });

    describe("a researcher's Publications", function () {
        const root = () => wv._wvPeopleRootOf(win), q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
        const probe = () => wv._wvPeopleWtProbe(win) || { lines: [], ids: [] };
        const W = (i) => "W8817146" + String(i).padStart(3, "0");
        const rowOf = (i) => doc.getElementById("wv-pp-wtbl-row-" + probe().lines.indexOf(W(i)));
        const popup = () => doc.getElementById("wv-pp-wfilter-popup");
        const tile = () => popup().querySelector("[data-wv-pp-wfkey='retracted']");
        const funnel = async () => { if (!popup()) q("[data-wv-pp-wfunnel]").click(); await answered(() => popup() && popup().querySelector("[data-wv-pp-wfkey]"), "the funnel"); };
        const close = () => { if (popup()) wv._wvPeopleWorksFunnelClose(win); };
        const rest = () => answered(() => probe().ids.length === N && rowOf(1) && !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending, "their page at rest").catch((e) => { const p = probe(), r = root(); throw new Error(e.message + "; " + JSON.stringify({ ids: p.ids.length, lines: p.lines.length, row: !!rowOf(1), libT: !!wv._wvPpLibT, building: !!wv._wvPpLibBuilding, pending: !!wv._wvPpRenderPending, root: r ? r.textContent.slice(0, 300) : null, tab: win.Zotero_Tabs.selectedType })); });

        before(async function () {
            rec = await wv._wvPeopleCreate("Rimstone", "Ada");
            rec.check = false;
            await wv._wvPeopleSave([rec]);
            const ws = [];
            for (let i = 1; i <= N; i++) ws.push({ id: W(i), doi: doi(i), title: i === 3 ? "Thin films on soft substrates and their slow drainage" : "WV-TEST publication " + i, year: 2026 - i, venue: i === 3 ? "Annu. Rev. Test" : "Journal of Pebbles", authors: i === 3 ? ["R. Elverstone", "Ada Rimstone"] : ["Ada Rimstone"], nAuthors: i === 3 ? 2 : 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
            await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: new Date().toISOString(), raw: {}, works: ws, worksCount: N });
            await wv._wvPeopleLibIndexBuild();
        });

        it("the mark in the row, before the title; one request for the list; nothing beside the person's name", async function () {
            fail = false;
            list([doi(1), doi(2)]);
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await rest();
            const both = await wvT.waitFor(() => (mark(rowOf(1)) && mark(rowOf(3)) ? true : null), 8000, 30);
            assert.isOk(both, "marked: " + JSON.stringify([1, 2, 3, 4].map((i) => { const r = rowOf(i), k = r && r.querySelector(".wv-pp-wmark"); return [!!r, !!mark(r), k && k.outerHTML.slice(0, 160)]; })) + ", asked " + JSON.stringify(asked));
            assert.deepEqual([1, 2, 3, 4].map((i) => !!mark(rowOf(i))), [true, false, true, false]);
            assert.lengthOf(asked, 1, JSON.stringify(asked));
            const m = mark(rowOf(1)), t = rowOf(1).querySelector(".wv-pp-wtitle");
            assert.isAtMost(m.getBoundingClientRect().right, t.getBoundingClientRect().left + 0.5, "before the title");
            for (const el of root().querySelectorAll(".wv-rt-mark")) assert.isOk(el.closest(".wv-pp-wtable, .wv-pp-wklatest"), "only in the lists of papers");
            await shots("publications", () => q(".wv-pp-wtable").getBoundingClientRect());
        });

        it("the funnel's Retracted: 2, kept, left out with Alt+click, and its chip", async function () {
            await funnel();
            assert.isOk(tile(), "the tile");
            assert.match(tile().textContent + " " + (tile().getAttribute("aria-label") || tile().title), /Retracted/);
            await shots("funnel", () => popup().getBoundingClientRect());
            tile().dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
            await answered(() => probe().ids.length === 2, "the two");
            assert.sameMembers(probe().ids.slice(), [W(1), W(3)]);
            const chip = q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='retracted']");
            assert.include(chip.textContent, "Retracted");
            await funnel();
            tile().dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: true }));
            await answered(() => probe().ids.length === N - 2, "the others");
            close();
            q("[data-wv-pp-wfclear-all]").click();
            await answered(() => probe().ids.length === N, "all");
        });

        it("closed and opened again at once: the closed page's own redraw leaves the table in the new one", async function () {
            list([doi(1), doi(2)]);
            wv._wvPeopleTabClose(win); wv._wvPeopleTabOpen(win, { personID: rec.id }); await rest();
            const old = q("[data-wv-pp-wfunnel]"), page = old.closest("[data-wv-people]"), box = () => root().querySelector(".wv-pp-wtable");
            assert.isTrue(!!box() && page.contains(box()), "fixture: the page has its table");
            wv._wvPeopleTabClose(win);
            assert.isTrue(page.isConnected, "fixture: Zotero takes the closed page out a moment later");
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            // What a read that ends now does (the marks, the papers' annotations).
            old._wvList.changed();
            assert.isFalse(!!page.querySelector(".wv-pp-wtable"), "not in the closed page");
            await wvT.waitFor(() => (!page.isConnected && box() && rowOf(1) ? true : null), 5000, 30);
            assert.isTrue(!!box() && !!rowOf(1), "the new page has its table and its rows");
        });

        it("an open page looks again when Zotero's list changes: its marks go and come back, the table stays", async function () {
            list([doi(1), doi(2)]);
            wv._wvPeopleTabClose(win); wv._wvPeopleTabOpen(win, { personID: rec.id }); await rest();
            await answered(() => mark(rowOf(1)) && mark(rowOf(3)), "marked");
            const table = root().querySelector(".wv-pp-wtable");
            list([]);
            await Zotero.Notifier.trigger("refresh", "item", [citing.id]);
            await answered(() => rowOf(1) && !mark(rowOf(1)), "not in the new list: no mark");
            assert.isTrue(!!mark(rowOf(3)), "your own item's stays");
            list([doi(1)]);
            await Zotero.Notifier.trigger("refresh", "item", [citing.id]);
            await answered(() => mark(rowOf(1)), "in the list again: marked");
            assert.isTrue(root().querySelector(".wv-pp-wtable") === table && table.isConnected, "the same table, in the page");
        });

        it("none retracted: no tile", async function () {
            R._retractedItems.delete(mine.id);
            list([]);
            try {
                wv._wvPeopleTabClose(win);
                wv._wvPeopleTabOpen(win, { personID: rec.id });
                await rest();
                await funnel();
                assert.isNull(tile());
                assert.isNull(mark(rowOf(1)));
                assert.lengthOf(asked, 0);
            }
            finally { close(); R._retractedItems.set(mine.id, R.FLAG_NORMAL); }
        });
    });

    it("300 rows: the drawing does not wait for the answer", async function () {
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        box.style.cssText = "position:fixed; left:0; top:0; width:420px; height:300px; overflow:auto;";
        doc.documentElement.appendChild(box);
        const draw = () => {
            box.textContent = "";
            const t0 = win.performance.now();
            for (let i = 1; i <= 300; i++) wv._wvCbOnlineRow(box, { id: "W88172" + i, doi: doi(i), title: "WV-TEST citing paper " + i, authors: ["Ada Rimstone"], year: "2024", pub: "Journal of Pebbles" }, { doc, ctx: null, words: [] }, null);
            return win.performance.now() - t0;
        };
        try {
            Zotero.Prefs.set(PREF, false);
            draw();
            const off = Math.min(draw(), draw(), draw());
            Zotero.Prefs.set(PREF, true);
            const first = [], held = [];
            for (let k = 0; k < 3; k++) { list([doi(1), doi(2)]); first.push(draw()); held.push(!!mark(box)); await answered(() => mark(box), "marked after"); }
            const then = Math.min(draw(), draw(), draw());
            Zotero.debug("[wv-test] retracted, 300 rows: off " + off.toFixed(1) + " ms, first " + Math.min(...first).toFixed(1) + " ms, then " + then.toFixed(1) + " ms");
            if (Services.env.exists("WV_TEST_OUT")) {
                const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "retracted");
                await IOUtils.makeDirectory(dir, { createAncestors: true });
                await IOUtils.writeUTF8(PathUtils.join(dir, "300-rows-z" + String(Services.appinfo.version).split(".")[0] + ".json"), JSON.stringify({ off, first, then }));
            }
            assert.deepEqual(held, [false, false, false], "drawn before the answer");
            assert.isTrue(!!mark(box), "and known at the next drawing");
            assert.isBelow(Math.min(...first) - off, 150, "300 hashes, once per list of Zotero's");
        }
        finally { Zotero.Prefs.set(PREF, true); box.remove(); }
    });

    it("the reader closed, its page has none of it left", async function () {
        list([doi(1), doi(2)]);
        win.Zotero_Tabs.select(reader.tabID);
        await openPopup(() => mark(rowFor(0)));
        const d = reader._iframeWindow.document;
        assert.isOk(d.getElementById("wv-rt-style"), "its sheet");
        wv._wvRefsReaderTeardown(reader);
        assert.isNull(d.getElementById("wv-rt-style"));
        assert.isNull(d.querySelector(".wv-rt-mark"));
    });

    it("a reader closed before the answer comes stops no later request", async function () {
        let release = () => {}, sent = 0;
        const gate = new Promise((r) => { release = () => r(undefined); }), answer = R._downloadPossibleMatches;
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(box);
        try {
            // The case before took the references away from its page.
            wvT.closeReaderTab(reader);
            await openReader();
            list([doi(1), doi(2)]);
            const five = { doi: R._valueToKey("d", doi(5)), date: "2020-05-04 00:00:00", retractionDOI: NOTICE, reasons: [], urls: [] };
            R._downloadPossibleMatches = async (p) => { sent++; await gate; return [...await answer(p), five]; };
            assert.isOk(await openPopup(() => sent), "the popup, asked");
            const pop = popupEl();
            wvT.closeReaderTab(reader);
            assert.isOk(await wvT.waitFor(() => { try { return !pop.isConnected; } catch (e) { return true; } }, 10000, 50), "the page is gone");
            release();
            // fixed-wait: the answer is told to the popup that was.
            await wvT.sleep(300);
            // Another paper whose first characters are on Zotero's list.
            list([doi(5)]);
            wv._wvCbOnlineRow(box, { id: "W8817299", doi: doi(5), title: "WV-TEST citing paper", authors: ["Ada Rimstone"], year: "2024", pub: "Journal of Pebbles" }, { doc, ctx: null, words: [] }, null);
            await answered(() => mark(box), "a paper drawn later is marked");
        }
        finally { release(); R._downloadPossibleMatches = answer; box.remove(); }
    });
});
