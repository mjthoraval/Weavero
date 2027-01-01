/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// capcite369 (MJT 2026-12-30: in a figure's caption only the PDF's own "(2017)" was blue, the names black, and there was
// no reference card, while the same citation in the text had all three). Zotero 11's link scan misses such a citation
// in the text and in the caption alike; Weavero added it in the text only. A PDF of its own: the same citation in a
// sentence, in a caption with the PDF's own link on its year, and in a caption without one. The matcher:
// test/unit/cite-aside.unit.ts.

describe("Weavero — a citation in a figure's caption (capcite369)", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    const CITE = "Orbel & Tamsin (2015)", CW = 6;   // Courier 10: 6 points a character
    /** @type {Array<[number, string]>} Height on the page, text. */
    const LINES = [
        [700, "The drop spreads as in " + CITE + " on a wet tray."],
        [500, "Figure 1. Width of the drop, data of " + CITE + "."],
        [300, "Figure 2. Height of the drop, data of " + CITE + "."],
    ];
    const ENTRY = "Orbel, A. & Tamsin, B. 2015 Beads in a tray. J. Trays 1, 1-9.";
    const LIST = [{ text: ENTRY, rects: [[1, 72, 698, 540, 710]] },
        { text: "Quill, C. 2012 Wet trays. J. Trays 6, 1-9.", rects: [[1, 72, 678, 540, 690]] },
        { text: "Yates, F. 2013 Dry trays. J. Trays 7, 1-9.", rects: [[1, 72, 658, 540, 670]] }];
    /** The box of `s` on line `k`. */
    const box = (k, s) => { const x = 72 + CW * LINES[k][1].indexOf(s); return [x, LINES[k][0] - 2, x + CW * s.length, LINES[k][0] + 8]; };
    const YEAR = box(1, "2015");
    let wv, reader, pv, dd, g, att;

    function pdf() {
        const esc = (s) => s.replace(/[()\\]/g, "\\$&"), show = (y, s) => "BT /F1 10 Tf 72 " + y + " Td (" + esc(s) + ") Tj ET\n";
        const p1 = LINES.map(([y, s]) => show(y, s)).join(""), p2 = LIST.map((e) => show(e.rects[0][2] + 2, e.text)).join("");
        const page = (c, a) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + c + " 0 R" + a + " >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            page(6, " /Annots [8 0 R]"), page(7, ""), "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
            "<< /Type /Annot /Subtype /Link /Rect [" + YEAR.join(" ") + "] /Border [0 0 0] /Dest [4 0 R /XYZ 72 710 0] >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const at = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + at + "\n%%EOF\n";
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvCzFix", "_wvWireCiteZones", "_wvLinkClickTarget"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-citecaption-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(att.id);
        const ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => (ir._primaryView && ir._primaryView._iframeWindow ? ir._primaryView : null), 20000);
        assert.isOk(pv, "the reader's view");
        // version: Zotero 10 takes these citations from its structure data itself (no _documentData): nothing of Weavero's there.
        if (!pv._documentData) {
            if (parseInt(String(Zotero.version), 10) >= 11) wvT.absent("the reader view's _documentData");
            this.skip();   // version: Zotero 10
            return;
        }
        dd = pv._documentData;
        g = Cu.getGlobalForObject(dd);
        await wvT.waitFor(() => (wvT.lib().wvWrapLayers(dd, "_composePage").some((l) => l.layer === "citeZones") ? true : null), 10000);
        assert.isOk(await wvT.waitFor(() => dd._semanticDocument && dd._semanticPages[0] && dd.pages[0] && dd.pages[0].chars && dd.pages[0].chars.length, 40000), "page 1 with its structure data");
    });

    after(async function () {
        try { if (wv && wv._wvRefsEntriesNow && att) wv._wvRefsEntriesNow.delete(att.id); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
        if (att) await wvT.erase(att);
    });

    /** Page 1 composed by Zotero with its two captions marked as such (what Zotero's model makes of so short a page is
     *  not the subject), then `fn` with the page in its place. */
    async function onPage(fn) {
        if (!wv._wvRefsEntriesNow) wv._wvRefsEntriesNow = new Map();
        const was = dd._semanticPages[0], old = pv._pdfPages[0];
        dd._semanticPages[0] = Cu.cloneInto({ pageIndex: 0, overlays: [], textFlowRects: { auxiliary: [1, 2].map((k) => [60, LINES[k][0] - 3, 600, LINES[k][0] + 9]) } }, g);
        // The paper's list as refs.ts keeps it, set right before the page is made: the reader's own read may replace it.
        wv._wvRefsEntriesNow.set(att.id, LIST);
        try {
            const page = Cu.waiveXrays(dd._composePage(0, dd._basicPages[0]));
            pv._pdfPages[0] = page;
            return await fn(page);
        }
        finally { dd._semanticPages[0] = was; pv._pdfPages[0] = old; }
    }
    const over = (page, b) => { const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return Array.from(page.overlays).filter((o) => Array.from(o.position.rects).some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3])); };

    it("in the text, in a caption with the PDF's own link on the year, in one without: the whole citation, one link", async function () {
        await onPage((page) => {
            const aux = Array.from(page.chars).filter((c) => c.flowClass === "auxiliary").map((c) => c.c).join("");
            assert.strictEqual(aux, (LINES[1][1] + LINES[2][1]).replace(/ /g, ""), "the fixture: the two captions, and they alone");
            assert.isOk(Array.from(dd._basicPages[0].overlays).some((o) => o.type === "internal-link" && Math.abs(o.position.rects[0][0] - YEAR[0]) < 1), "the fixture: the PDF's own link on the year of Figure 1");
            const fails = [];
            LINES.forEach((_l, k) => {
                const whole = box(k, CITE), names = over(page, box(k, "Orbel")), year = over(page, box(k, "2015")), end = over(page, box(k, "5)"));
                const o = names[0];
                if (names.length !== 1 || year.length !== 1 || end.length !== 1 || year[0] !== o || end[0] !== o) { fails.push("line " + k + ": " + [names.length, year.length, end.length] + " links on the names, the year, the bracket"); return; }
                const r = Array.from(o.position.rects[0], Number);
                if (o.type !== "citation" || o.references.length !== 1 || o.references[0].text !== ENTRY) fails.push("line " + k + ": " + o.type);
                if (Math.abs(r[0] - whole[0]) > 1 || Math.abs(r[2] - whole[2]) > 1) fails.push("line " + k + ": from " + r[0] + " to " + r[2] + ", not " + whole[0] + " to " + whole[2]);
            });
            assert.deepEqual(fails, []);
        });
    });

    it("the whole citation is given the citation colour in both captions", async function () {
        const Page = Cu.waiveXrays(pv._pages[0]).constructor;
        if (typeof Page.getTextColorRegions !== "function") wvT.absent("the page's getTextColorRegions");
        await onPage((page) => {
            const rs = Array.from(Page.getTextColorRegions(page, 0), (r) => Array.from(r.rect, Number)), fails = [];
            LINES.forEach((_l, k) => {
                const w = box(k, CITE), here = rs.filter((r) => r[1] < w[3] && r[3] > w[1]);
                if (here.length !== 1 || Math.abs(here[0][0] - w[0]) > 1 || Math.abs(here[0][2] - w[2]) > 1) fails.push("line " + k + ": " + JSON.stringify(here));
            });
            assert.deepEqual(fails, []);
        });
    });

    it("the pointer on the names or on the year of a caption's citation: its one card, a click to its entry", async function () {
        await wv._wvRefsIndexEnsure();
        const ir = Cu.waiveXrays(reader._internalReader), doc = reader._iframeWindow.document;
        for (const k of [1, 2]) {
            await onPage(async () => {
                const hits = ["Orbel", "Tamsin", "2015"].map((s) => { const b = box(k, s), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return Cu.waiveXrays(pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[x, y, x, y]] }, g))); });
                assert.isOk(hits[0], "Figure " + k + ": something under the names");
                assert.isTrue(hits.every((h) => h === hits[0]), "Figure " + k + ": the same on the names and on the year");
                const t = wv._wvLinkClickTarget(pv, hits[0]);
                assert.deepEqual(t && JSON.parse(JSON.stringify(t.position)), { pageIndex: 1, rects: [LIST[0].rects[0].slice(1)] }, "Figure " + k + ": the entry");
                try {
                    await pv._openOverlayPopup(hits[0]);
                    const s = await wvT.waitFor(() => { const x = ir._state.primaryViewOverlayPopup; return x && x.type === "citation" ? x : null; }, 10000, 50);
                    assert.isOk(s, "Figure " + k + ": the citation's popup");
                    assert.deepEqual(Array.from(s.references, (r) => String(r.text)), [ENTRY]);
                    assert.isOk(await wvT.waitFor(() => doc.querySelector(".citation-popup [class*='wv-refs']"), 10000, 50), "Figure " + k + ": Weavero's rows on it");
                    assert.lengthOf(doc.querySelectorAll(".citation-popup"), 1, "Figure " + k + ": one card");
                }
                finally {
                    try { pv._onSetOverlayPopup(null); } catch (e) {}
                    await wvT.waitFor(() => !doc.querySelector(".citation-popup"), 5000, 50);
                }
            });
        }
    });
});
