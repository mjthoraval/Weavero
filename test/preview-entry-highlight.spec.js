/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, Services */

// Link previews mark the whole reference entry, lightly (MJT 2026-11-17, on
// 11.0-beta.4 with a Physical Review Research paper: "the red line is too dark
// ... I would prefer if it could highlight the whole citation rather than just
// the first line"). Zotero's renderer (pdf-renderer.js renderPreviewPage)
// boxes only rects[0] of the destination in #f57b7b with a MULTIPLY fill;
// Weavero renders the picture again with the same geometry and lays a light
// tint over every line of the entry (src/modules/preview-highlight.ts): since
// 2026-12-04 the jump mark (constants.ts WV_JUMP_MARK_*: Zotero's #71ADFD at
// 40 % multiply on a light page, 30 % 'lighter' on a dark one -- MJT, "blue
// both ways"); until then #f57b7b at 25 %, source-over.
//
// The fixture is a two-page PDF written here (Helvetica, one content stream
// per page): a citation "[2]" on page 1 with a PDF link to page 2, and a
// reference list on page 2 whose entry [2] runs over three lines, the last
// one with a DOI under a URI link. The entries sit at one leading, so only
// the next entry's label ends [2]. The popups are driven through the view's
// own `_openOverlayPopup`, as a hover does: an AREA target (the first line of
// [2], what Zotero 11's structure data hands the preview) and Zotero's own
// POINT target of the PDF link.

describe("Weavero — a link preview tints the whole reference entry", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const made = [];
    let wv, reader, ir, pv, appearance = null;

    // Baselines of page 2's lines (PDF points), 9-pt text at an 11-pt leading.
    const Y = { e1: 715, e2a: 704, e2b: 693, e2c: 682, e3: 671, e4: 660 };
    const DOI_URL = "https://doi.org/10.1234/wv.prevhl.2";
    const AREA = [72, 702, 420, 711];   // the first line of [2], label to line end

    function fixturePDF() {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const p1 = line(72, 740, 14, "WV-TEST preview highlight fixture")
            + line(72, 700, 10, "As shown in [2], the preview should tint the whole reference entry.");
        let p2 = line(72, 740, 12, "References");
        const E = [
            ["[1]", ["A. First, Journal of Tests 1, 101, 2020."]],
            ["[2]", ["B. Second, C. Third, and D. Fourth, A long reference entry that runs over",
                "three lines of the list so that every line of it must be tinted in the",
                "preview, doi:10.1234/wv.prevhl.2"]],
            ["[3]", ["E. Fifth, Another Journal of Tests 3, 303, 2022."]],
            ["[4]", ["F. Sixth, Yet Another Journal 4, 404, 2023."]],
        ];
        let y = Y.e1;
        for (const [label, lines] of E) {
            p2 += line(72, y, 9, label);
            for (const t of lines) { p2 += line(90, y, 9, t); y -= 11; }
        }
        p2 += line(90, 60, 9, "Set in Helvetica.");   // Zotero trims the picture to what is on the page: as high as one
        const objs = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R /Annots [8 0 R] >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R /Annots [9 0 R] >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream",
            "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
            // The citation's own link: an /XYZ destination, which Zotero turns
            // into a POINT ([x, y, x, y], pdf-view.js _getPositionFromDestination).
            "<< /Type /Annot /Subtype /Link /Rect [128 697 140 709] /Border [0 0 0] /Dest [4 0 R /XYZ 72 713 0] >>",
            // The DOI on [2]'s last line ("preview, " is 36 pt wide at 9 pt).
            "<< /Type /Annot /Subtype /Link /Rect [125 680 222 690] /Border [0 0 0] /A << /S /URI /URI (" + DOI_URL + ") >> >>",
        ];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    const state = () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } };
    const popupImg = () => reader._iframeWindow.document.querySelector(".preview-popup .inner img");

    async function close() {
        pv._onSetOverlayPopup(null);
        await wvT.waitFor(() => !state(), 5000, 50);
        await wvT.sleep(150);
    }

    /** What a hover does once the delayer fires: pdf-view's
     *  `_openOverlayPopup` (Zotero 11). Zotero 10.0.8 has no such method (its
     *  hover handler does it inline): the same two steps by hand, the
     *  renderer's picture handed to `_onSetOverlayPopup` with the overlay. */
    async function fire(overlay) {
        const rwin = reader._iframeWindow;
        // version: 11.0-beta.11 desktop (reader 3fd95ec2) opens a popup only for an overlay ON the page
        // (`_pdfPages[pi].overlays.includes(overlay)`): the made-up targets here take the Zotero 10 route, which
        // hands the popup to the same `_onSetOverlayPopup` Weavero wraps.
        if (typeof pv._openOverlayPopup === "function" && !(pv._options && pv._options.linkScan)) {
            pv._openOverlayPopup(Cu.cloneInto(overlay, rwin));
            return;
        }
        const o = Cu.cloneInto(overlay, rwin);
        const pic = Cu.waiveXrays(await pv._pdfRenderer.renderPreviewPage(o.destinationPosition));
        pv._onSetOverlayPopup(Cu.cloneInto(Object.assign({}, overlay, {
            rect: Array.from(pv.getClientRect(Cu.cloneInto(overlay.position.rects[0], rwin), overlay.position.pageIndex)).map(Number), image: String(pic.image), width: pic.width, height: pic.height, x: pic.x, y: pic.y,
        }), rwin));
    }

    /** Zotero 11 drops a hover's popup still rendering, and closes an open one,
     *  when a page's structure data lands (pdf-view.js _handleDocumentPageData
     *  -> _resetSemanticOverlayState bumps `_overlayRevision` and sets the popup
     *  to null). Reproduced on 11.0-beta.4 by calling that reset: right after
     *  the hover no popup ever opened, once it was up it closed before its link
     *  zones (2026-11-20) -- the two CI-only failures of this spec, on the beta
     *  jobs only (Ubuntu: "the preview popup opened" null; every platform: no
     *  zone over the DOI in one picture). True when that happened since `rev`. */
    const droppedByZotero = (rev) => typeof pv._overlayRevision === "number" && pv._overlayRevision !== rev;

    /** What is there instead of the popup's picture (Zotero 10, trial1202f and g full runs
     *  2026-12-03: nothing for 15 s at the file's first hover, green alone): the state's popup,
     *  whether Weavero's reference card took the link (refs-cards.ts _wvRefsCardSwap) since the
     *  hover, the citation areas page 1 has. */
    function whyNone(t0) {
        try {
            const s = state(), last = wv._wvRefsCardLast;
            const overlays = (pv._pdfPages && pv._pdfPages[0] && pv._pdfPages[0].overlays) || [];
            return "popup: " + (s ? String(s.type) + (s.image ? " with a picture" : " without a picture") + (s._wvRefsCard ? ", Weavero's card" : "") : "none")
                + "; Weavero's card took a link " + (last && last.itemID === reader.itemID && last.at >= t0 ? "then" : "not then")
                + "; page 1 overlays: " + Array.from(overlays).map((o) => String(o.type)).join(",");
        }
        catch (e) { return "state unreadable: " + e; }
    }

    /** Hover-open `overlay` (chrome object) and wait for the popup and its
     *  link zones. Only when a wait FAILS and Zotero dropped or closed the
     *  popup meanwhile (droppedByZotero) is the hover made again, as the
     *  user's pointer would; every other loss fails, and an open that
     *  succeeds is never repeated. */
    async function open(overlay) {
        for (let attempt = 1; ; attempt++) {
            await close();
            const rev = pv._overlayRevision;
            const t0 = Date.now();
            await fire(overlay);
            const again = (got) => !got && droppedByZotero(rev) && attempt < 3;
            const st = await wvT.waitFor(() => { const s = state(); return s && s.image ? s : null; }, 15000, 50);
            if (again(st)) continue;
            assert.isOk(st, "the preview popup opened" + (st ? "" : " -- " + whyNone(t0)));
            const img = await wvT.waitFor(() => { const i = popupImg(); return i && i.clientWidth && i.getAttribute("src") === st.image ? i : null; }, 10000, 50);
            if (again(img)) continue;
            assert.isOk(img, "the popup shows the picture");
            const zone = await wvT.waitFor(() => {
                for (const z of reader._iframeWindow.document.querySelectorAll(".preview-popup .wv-preview-linkzone")) if (z.title === DOI_URL) return z;
                return null;
            }, 5000, 50);
            if (again(zone)) continue;
            return {
                image: String(st.image), width: Number(st.width), height: Number(st.height), x: Number(st.x), y: Number(st._wvPlY ?? st.y),   // cut to its room, it is told another (preview-figure.ts)
                cw: img.clientWidth,
                zone: zone ? { left: parseFloat(zone.style.left), top: parseFloat(zone.style.top), width: parseFloat(zone.style.width), height: parseFloat(zone.style.height) } : null,
            };
        }
    }

    /** The picture's pixels (decoded in the main window). */
    async function pixels(src) {
        const win = Zotero.getMainWindow();
        const im = new win.Image();
        im.src = src;
        await im.decode();
        const c = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const ctx = c.getContext("2d");
        ctx.drawImage(im, 0, 0);
        return { w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data };
    }

    /** PDF point (page 2) -> picture pixel, by renderPreviewPage's own
     *  geometry, anchored on the popup's x / y (the centre of the target). */
    async function mapper(popup, targetRect, pageNumber = 2) {
        const iwin = pv._iframeWindow;
        const app = iwin.PDFViewerApplication;
        const page = Cu.waiveXrays(await app.pdfDocument.getPage(pageNumber));
        const dpr = reader._iframeWindow.devicePixelRatio;
        const viewer = app.pdfViewer;
        const cur = viewer._currentScale;
        let scale = dpr * (cur > 1 ? 1 + (cur - 1) * 1.8 : cur);
        const vp1 = page.getViewport(Cu.cloneInto({ scale: 1 }, iwin));
        const max = Math.sqrt(viewer.maxCanvasPixels / (vp1.width * vp1.height));
        if (scale > max) scale = max;
        const vp = Cu.waiveXrays(page.getViewport(Cu.cloneInto({ scale }, iwin)));
        const pt = (x, y) => { const p = Cu.waiveXrays(vp.convertToViewportPoint(x, y)); return [p[0], p[1]]; };
        const a = pt(targetRect[0], targetRect[1]), b = pt(targetRect[2], targetRect[3]);
        const tx = (a[0] + b[0]) / 2 - popup.x * dpr, ty = (a[1] + b[1]) / 2 - popup.y * dpr;
        return { dpr, at: (x, y) => { const p = pt(x, y); return [Math.round(p[0] - tx), Math.round(p[1] - ty)]; } };
    }

    /** The background of a line, tinted or not: of the row through its middle
     *  between x0 and x1 (PDF), the brightest pixel -- the darkest on a dark
     *  page, whose text is light. */
    function lineBackground(px, map, baseline, x0, x1, dark) {
        const [ax, ay] = map.at(x0, baseline + 3);
        const [bx] = map.at(x1, baseline + 3);
        let best = null;
        for (let x = Math.max(0, ax); x <= Math.min(px.w - 1, bx); x++) {
            const i = (ay * px.w + x) * 4;
            const p = [px.data[i], px.data[i + 1], px.data[i + 2]];
            const s = p[0] + p[1] + p[2], b = best ? best[0] + best[1] + best[2] : null;
            if (!best || (dark ? s < b : s > b)) best = p;
        }
        return best;
    }
    // The jump mark on a white page: #71ADFD at 40 % multiply = rgb(198, 222, 254).
    const tinted = (p) => p && p[2] >= 240 && p[2] - p[0] >= 35 && p[1] - p[0] >= 10 && p[2] - p[1] >= 15 && p[0] >= 170;
    const white = (p) => p && p[0] >= 245 && p[1] >= 245 && p[2] >= 245;
    const show = (p) => p ? "rgb(" + p.join(",") + ")" : "none";
    /** The B - R rise the jump mark gives a page of colour `ref`, by the reader's
     *  recipe (page.js _pushHighlight; constants.ts WV_JUMP_MARK_*): #71ADFD at
     *  40 % multiply on a light page, 30 % additive on a dark one. */
    function markRise(ref, dark) {
        const m = markColour(ref, dark);
        return (m[2] - m[0]) - (ref[2] - ref[0]);
    }
    /** The colour that recipe gives a page of colour `ref`, channel by channel. */
    function markColour(ref, dark) {
        const C = [113, 173, 253];
        return dark
            ? ref.map((v, i) => Math.min(255, v + 0.3 * C[i]))
            : ref.map((v, i) => v * 0.6 + 0.4 * v * C[i] / 255);
    }

    let ctxWas = null;
    /** The area target of [2]'s first line (what Zotero 11's structure data
     *  hands the preview), a fresh object per open. */
    const areaTarget = () => ({ type: "internal-link", source: "sdt", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] },
        destinationPosition: { pageIndex: 1, rects: [AREA] } });

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPrevHlWanted", "_wvPrevHlBuild", "_wvPrevHlEntryFromLines", "_wvPrevHlFromPageData", "_wvWirePreviewLinkZones"]) wvT.method(m);
        // The reader's item pane as a fresh profile has it, collapsed (zoteroPane.xhtml): the
        // preview is drawn at the reader's page-width scale, and a spec that left the pane open
        // (pane-lock.spec.js until 2026-11-27) made the DOI glyphs too small for the zone check
        // (13 dark pixels, dev.99 triage). Put back in after().
        const mw = Zotero.getMainWindow();
        ctxWas = !!mw.ZoteroContextPane.collapsed;
        mw.ZoteroContextPane.collapsed = true;
        const path = PathUtils.join(PathUtils.tempDir, "wv-prevhl-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        made.push(await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) }));
        try { await IOUtils.remove(path); } catch (e) {}
        reader = await wvT.openReaderTab(made[0].id);
        assert.ok(reader, "the reader opened");
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => {
            try {
                const v = ir._primaryView;
                return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2
                    && v._pdfPages && v._pdfPages[0] && v._wvWraps && v._wvWraps._onSetOverlayPopup ? v : null;
            } catch (e) { return null; }
        }, 30000);
        assert.isOk(pv, "the PDF view is up and its popup callback wrapped");
        // Zotero 11 gives the fixture's "[2]" a reference card of its own (structure
        // data, on page 2) under the PDF's link, and since WV-TEMP-134867 a hover there
        // shows that card instead of the link's picture. These cases are about the
        // picture: the stand-in is off here, and its own case turns it back on.
        wv._wvCitCardFor = () => null;
        // A white page whatever the runner's desktop theme (the pixel checks
        // read white and tinted backgrounds).
        appearance = { forced: pv._forcedColorScheme, light: pv._lightTheme };
        pv.setLightTheme(null);
        pv.setColorScheme("light");
        await wvT.waitFor(() => !pv._iframeWindow.theme, 5000, 50);
        // Zotero 11's structure data for both pages first: when it lands it
        // resets the page's overlays and drops or closes a popup (see
        // droppedByZotero). Settled on this machine by now; on GitHub's runners
        // it came during the first cases. Bounded: a Zotero without it goes on.
        const settled = () => {
            const dd = pv._documentData;
            if (!dd || !dd._semanticPages || typeof pv._resetSemanticOverlayState !== "function") return "no structure data here";
            const busy = dd._semanticEntries ? dd._semanticEntries.size : 0;
            return dd._semanticDocument && dd._semanticPages[0] && dd._semanticPages[1] && !busy ? "settled" : null;
        };
        const t0 = Date.now();
        const how = await wvT.waitFor(settled, 60000, 50);
        wvT.trace("[preview-entry-highlight] structure data: " + (how || "not settled") + " after " + (Date.now() - t0) + " ms");
    });

    after(async function () {
        if (wv) delete wv._wvCitCardFor;
        try { await close(); } catch (e) {}
        try { if (appearance) { pv.setLightTheme(appearance.light || null); pv.setColorScheme(appearance.forced || null); } } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        try { if (ctxWas !== null) Zotero.getMainWindow().ZoteroContextPane.collapsed = ctxWas; } catch (e) {}
        await wvT.sleep(300);
        await wvT.erase(...made);
    });

    it("an area target: every line of the entry under a light tint, the entries around it untouched", async function () {
        const target = areaTarget();
        const off = await wvT.withPref("weavero.previewEntryHighlight", false, () => open(target));
        const on = await wvT.withPref("weavero.previewEntryHighlight", true, () => open(target));
        await close();
        assert.notEqual(on.image, off.image, "Weavero's picture replaced Zotero's");
        for (const k of ["width", "height", "x", "y"]) assert.approximately(on[k], off[k], 0.01, "the popup's " + k + " is Zotero's");
        await assertEntryTinted(on, "found by " + wv._wvPrevHlLastInfo.how);
    });

    /** [2]'s three lines tinted, lightly, [1] and [3] untouched -- each row
     *  sampled within its line's own text (past its end the page is white). */
    async function assertEntryTinted(popup, why) {
        const px = await pixels(popup.image);
        const map = await mapper(popup, rectsOfPopup(popup));
        const bg = {
            e1: lineBackground(px, map, Y.e1, 90, 240),
            e2a: lineBackground(px, map, Y.e2a, 90, 370),
            e2b: lineBackground(px, map, Y.e2b, 90, 335),
            e2c: lineBackground(px, map, Y.e2c, 90, 215),
            e3: lineBackground(px, map, Y.e3, 90, 270),
        };
        const seen = why + ": " + Object.entries(bg).map(([k, p]) => k + " " + show(p)).join("; ");
        for (const k of ["e2a", "e2b", "e2c"]) assert.isTrue(tinted(bg[k]), "line " + k + " of [2] tinted, lightly; " + seen);
        for (const k of ["e1", "e3"]) assert.isTrue(white(bg[k]), "entry " + k + " untouched; " + seen);
        assert.isAbove(bg.e2a[0], 170, "light, a 40 % mark, not a solid #71ADFD box (R 113); " + seen);
    }
    const rectsOfPopup = (popup) => popup.target || AREA;

    /** Run `fn` with the reader's page data out of the entry finder's reach
     *  (Zotero 11's structure data knows the fixture's entry and answers
     *  first), so a later source answers. */
    async function withoutPageData(fn) {
        wv._wvPrevHlFromPageData = () => null;
        try { return await fn(); }
        finally { delete wv._wvPrevHlFromPageData; }
    }

    it("no page data: the text geometry finds the entry, label to label", async function () {
        const target = { type: "internal-link", source: "sdt", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] },
            destinationPosition: { pageIndex: 1, rects: [AREA] } };
        const got = await withoutPageData(() => wvT.withPref("weavero.previewEntryHighlight", true, () => open(target)));
        await close();
        const info = wv._wvPrevHlLastInfo;
        assert.equal(info.how, "text:bracket");
        await assertEntryTinted(got, "text geometry (last build: " + JSON.stringify(info.rects.map(r => r.map(Math.round))) + ")");
    });

    it("the gate off leaves Zotero's picture: the first line boxed dark, the rest of the entry unmarked", async function () {
        // Its own popup, not the first test's (macOS release CI, 1.3.0 beta 4: the first test failed
        // under load and this one then failed on its leftover state).
        const off = await wvT.withPref("weavero.previewEntryHighlight", false, () => open(areaTarget()));
        await close();
        const px = await pixels(off.image);
        const map = await mapper(off, AREA);
        const a = lineBackground(px, map, Y.e2a, 90, 400), b = lineBackground(px, map, Y.e2b, 90, 380);
        assert.isBelow(a[1], 160, "Zotero's multiply box on the first line: " + show(a));
        assert.isTrue(white(b), "the second line unmarked: " + show(b));
    });

    it("the link zones land on the DOI in Weavero's picture as in Zotero's", async function () {
        // On GitHub's runners with the Zotero beta one of the two pictures had no
        // zone over the DOI (1.2.0 gate: Ubuntu twice, Windows twice): Zotero
        // closed the popup when the page's structure data landed (open(),
        // droppedByZotero), before the zones went in.
        // Its own two popups, not the first test's (macOS release CI, 1.3.0 beta 4: the first test
        // failed under load and this one then failed on its leftover state).
        const off = await wvT.withPref("weavero.previewEntryHighlight", false, () => open(areaTarget()));
        const on = await wvT.withPref("weavero.previewEntryHighlight", true, () => open(areaTarget()));
        await close();
        assert.isOk(on && on.zone, "a zone over the DOI in Weavero's popup");
        assert.isOk(off && off.zone, "and in Zotero's");
        for (const k of ["left", "top", "width", "height"]) assert.approximately(on.zone[k], off.zone[k], 0.5, "zone " + k);
        // The zone holds the DOI's glyphs: dark pixels inside it, on the tint.
        const px = await pixels(on.image);
        const k = on.width / on.cw * (px.w / on.width);
        let dark = 0;
        const x0 = Math.round(on.zone.left * k), x1 = Math.round((on.zone.left + on.zone.width) * k);
        const y0 = Math.round(on.zone.top * k), y1 = Math.round((on.zone.top + on.zone.height) * k);
        for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
                const i = (y * px.w + x) * 4;
                if (px.data[i] + px.data[i + 1] + px.data[i + 2] < 300) dark++;
            }
        }
        assert.isAbove(dark, 20, "text under the zone");
    });

    it("a point target (Zotero's own PDF link) is left as Zotero draws it", async function () {
        let link = null;
        for (const o of Array.from(pv._pdfPages[0].overlays || [])) {
            if (o.type === "internal-link" && o.source === "annotation") link = o;
        }
        // Zotero 11 makes an overlay of the citation's PDF link (pdf-page-data.mjs
        // buildAnnotationLinkOverlays). Zotero 10.0.8 keeps none in its page
        // data (its citation overlay covers the link): the overlay Zotero 11
        // makes, written out.
        const plain = link ? JSON.parse(pv._iframeWindow.JSON.stringify(link))
            : { type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] },
                destinationPosition: { pageIndex: 1, rects: [[72, 713, 72, 713]] } };
        const r = plain.destinationPosition.rects[0];
        assert.isTrue(r[0] === r[2] && r[1] === r[3], "its destination is a point: " + r);
        // Weavero must not redraw it: no build, the popup handed on as Zotero made it. (Compared by
        // what Weavero does, not by pixels: two renders of the same page by Zotero itself need not
        // be identical byte for byte -- 2026-11-17, an intermittent failure of the old
        // `b.image === a.image` on Zotero 11 with nothing of Weavero's in the path.)
        let builds = 0;
        const realBuild = wv._wvPrevHlBuild;
        wv._wvPrevHlBuild = function () { builds++; return realBuild.apply(this, arguments); };
        let b;
        try {
            b = await wvT.withPref("weavero.previewEntryHighlight", true, () => open(plain));
        }
        finally { delete wv._wvPrevHlBuild; }
        await close();
        assert.equal(builds, 0, "Weavero built no picture for a point target");
        assert.isFalse(wv._wvPrevHlWanted(Cu.cloneInto(Object.assign({}, plain, { image: b.image }), pv._iframeWindow)), "not one Weavero redraws");
        assert.match(b.image, /^data:image\/png/, "Zotero's own picture shown");
    });

    it("the arrow of a figure's preview, moved for it, is not the next preview's", async function () {
        const D = reader._iframeWindow.document, sheet = () => D.getElementById("wv-prevfig-arrow");
        const w = pv._iframeWindow.innerWidth;
        wv._wvPrevFigPlace(reader, pv, Cu.cloneInto({ _wvFigure: true, rect: [2, 300, 12, 310], width: w / 2, height: 60 }, pv._iframeWindow));
        assert.isOk(sheet(), "fixture: a preview at the view's edge moves its arrow");
        const was = sheet().textContent;
        // Words that name nothing and a point: handed on as Zotero made it.
        wv._wvPrevHlFigure = () => null;
        try {
            await open({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] }, destinationPosition: { pageIndex: 1, rects: [[72, 713, 72, 713]] } });
            assert.notEqual(sheet() && sheet().textContent, was, "an arrow of its own");
        }
        finally { delete wv._wvPrevHlFigure; await close(); }
    });

    // MJT 2026-12-30 22:19, on a link to a section: "Still coming on top of the mouse position". Zotero puts a preview with no room under nor
    // over the link beside it, then back into the view: on the link, and on the pointer.
    it("a preview higher than the room under and over its link is not on the link: near the left, in the middle, near the right; one place, one size", async function () {
        const rwin = reader._iframeWindow, D = rwin.document, says = {};
        // The link half-way down the view, where neither side has the 60 % of it a preview may take.
        const clientOf = (r) => Array.from(pv.getClientRect(Cu.cloneInto(r, rwin), 0)).map(Number), half = pv._iframeWindow.innerHeight / 2;
        let y = 780;
        while (y > 20 && clientOf([72, y, 80, y + 12])[1] < half - 8) y -= 4;
        const box = (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
        try {
            for (const [name, x] of /** @type {Array<[string, number]>} */ ([["left", 60], ["middle", 290], ["right", 500]])) for (const kind of ["entry", "point"]) {
                const link = [x, y, x + 60, y + 12], to = kind === "entry" ? AREA : [72, 713, 72, 713], seen = [];
                await close();
                let on = true;
                const step = () => { if (!on) return; const p = D.querySelector(".preview-popup"), s = p ? box(p).map(Math.round).join() : ""; if (s && seen[seen.length - 1] !== s) seen.push(s); rwin.requestAnimationFrame(step); };
                rwin.requestAnimationFrame(step);
                let got;
                try { got = await open({ type: "internal-link", source: kind === "entry" ? "sdt" : "annotation", position: { pageIndex: 0, rects: [link] }, destinationPosition: { pageIndex: 1, rects: [to] } }); await wvT.sleep(300); /* fixed-wait: a second placing would have come */ }
                finally { on = false; }
                const pop = D.querySelector(".preview-popup"), inner = pop.querySelector(".inner"), f = pv._iframeWindow.frameElement.getBoundingClientRect(), c = clientOf(link), at = [c[0] + f.left, c[1] + f.top, c[2] + f.left, c[3] + f.top], b = box(pop), who = name + " " + kind;
                const room = Math.max(at[1] - f.top, f.bottom - at[3]);
                says[who] = { link: at.map(Math.round), popup: b.map(Math.round), view: [f.left, f.top, f.right, f.bottom].map(Math.round), image: Math.round(got.height), scroll: inner.scrollTop, y: got.y, seen };
                const all = JSON.stringify(says[who]);
                assert.isAbove(Math.min(got.height, 0.6 * f.height), room, who + ": fixture, too high for either side " + all);
                assert.isFalse(meet(b, at), who + ": off its link " + all);
                assert.isTrue(b[0] >= f.left - 1 && b[1] >= f.top - 1 && b[2] <= f.right + 1 && b[3] <= f.bottom + 1, who + ": in the view " + all);
                assert.isAbove(b[3] - b[1], 0.8 * (room - 20), who + ": as high as the room " + all);
                const target = got.y - inner.scrollTop;
                assert.isTrue(target >= 0 && target <= inner.clientHeight / 2, who + ": the place it leads to near its top, at " + target + " " + all);
                assert.lengthOf(seen, 1, who + ": one place, one size " + all);
            }
        }
        finally { await close(); }
    });

    // Review of the placing, 2026-12-30: one box round both parts left a preview 68 px, or 18.
    it("a link broken over two columns, or two pages: its preview is clear of the part under the pointer, at its size", async function () {
        const rwin = reader._iframeWindow, D = rwin.document, clientOf = (r, p) => Array.from(pv.getClientRect(Cu.cloneInto(r, rwin), p)).map(Number), H = pv._iframeWindow.innerHeight;
        /** The PDF height whose client top is about `at` of the view. */
        const yAt = (at) => { let y = 780; while (y > 20 && clientOf([72, y, 80, y + 12], 0)[1] < at * H) y -= 4; return y; };
        const low = [60, yAt(0.8), 200, yAt(0.8) + 12], high = [330, yAt(0.1), 430, yAt(0.1) + 12];
        const viewer = pv._iframeWindow.PDFViewerApplication.pdfViewer, top = viewer.container.scrollTop;
        try {
            for (const [name, position, on, page] of /** @type {Array<[string, any, number[], number]>} */ ([
                ["the foot of a column", { pageIndex: 0, rects: [low, high] }, low, 0], ["the head of the next", { pageIndex: 0, rects: [low, high] }, high, 0],
                ["the next page", { pageIndex: 0, rects: [low], nextPageRects: [[60, 700, 120, 712]] }, [60, 700, 120, 712], 1]])) {
                await close();
                if (page) {
                    // The foot of page 1 and the head of page 2, both in view.
                    viewer.container.scrollTop = viewer._pages[1].div.offsetTop - 0.5 * H;
                    await wvT.sleep(300);   // fixed-wait: the view follows its scroll
                    position.rects = [[60, yAt(0.2), 200, yAt(0.2) + 12]];
                }
                // As Zotero asks at each move of the pointer.
                pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: page, rects: [[on[0] + 5, on[1] + 5, on[0] + 5, on[1] + 5]] }, pv._iframeWindow));
                await open({ type: "internal-link", source: "sdt", position, destinationPosition: { pageIndex: 1, rects: [AREA] } });
                const b = D.querySelector(".preview-popup").getBoundingClientRect(), f = pv._iframeWindow.frameElement.getBoundingClientRect(), c = clientOf(on, page), at = [c[0] + f.left, c[1] + f.top, c[2] + f.left, c[3] + f.top], all = name + " " + JSON.stringify({ popup: [b.left, b.top, b.right, b.bottom].map(Math.round), at: at.map(Math.round) });
                assert.isFalse(b.left < at[2] && b.right > at[0] && b.top < at[3] && b.bottom > at[1], "off it: " + all);
                assert.isAbove(b.height, 0.5 * H, "as high as a preview is: " + all);
            }
        }
        finally { pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[5, 5, 5, 5]] }, pv._iframeWindow)); await close(); viewer.container.scrollTop = top; }
    });

    it("the PDF's own link on an entry: tinted in time though the figures are not read yet", async function () {
        let builds = 0;
        const realBuild = wv._wvPrevHlBuild;
        wv._wvPrevHlFigure = () => ({ kind: "equation", n: "" });
        wv._wvPrevFig = () => new Promise(() => {});
        wv._wvPrevHlBuild = function () { builds++; return realBuild.apply(this, arguments); };
        try {
            await wvT.withPref("weavero.previewEntryHighlight", true, () => open({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] }, destinationPosition: { pageIndex: 1, rects: [AREA] } }));
            assert.equal(builds, 1, "Weavero's picture was begun before the preview came");
        }
        finally { delete wv._wvPrevHlFigure; delete wv._wvPrevFig; delete wv._wvPrevHlBuild; await close(); }
    });

    it("a close while the picture renders drops the held preview", async function () {
        const target = { type: "internal-link", source: "sdt", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] },
            destinationPosition: { pageIndex: 1, rects: [AREA] } };
        await close();
        let heldAtClose = null;
        let holds = 0;
        // The close comes at the very moment Weavero starts holding Zotero's popup -- in the
        // same task, not after a poll: a 2 ms poll ran ~1 s late in a runner window that was not
        // in front (Firefox throttles a background window's timers), by when the picture was
        // ready and the popup shown (2026-11-17, an intermittent failure on Zotero 11).
        const realHold = wv._wvPrevHlHold;
        wv._wvPrevHlHold = function () {
            holds++;
            const r = realHold.apply(this, arguments);
            heldAtClose = !state();
            // As the pointer leaving does: the delayer's close sets null.
            pv._onSetOverlayPopup(null);
            return r;
        };
        try {
            await wvT.withPref("weavero.previewEntryHighlight", true, async () => {
                fire(target);
                await wvT.waitFor(() => holds > 0, 15000, 20);
                await wvT.sleep(2500);
            });
        }
        finally { delete wv._wvPrevHlHold; }
        assert.equal(holds, 1, "Weavero held Zotero's popup once");
        assert.isTrue(heldAtClose, "the popup was still held when the close came");
        assert.isNull(state(), "no popup shown after the close");
    });

    // The preview is rendered by the view's own pdf.js, which paints the page
    // in the reader's appearance (canvas.js beginDrawing: `window.theme`), so
    // Weavero's picture is themed as Zotero's is. The jump mark is drawn as the
    // reader draws it on that page (page.js _pushHighlight: 40 % multiply on a
    // light page, 30 % additive on a dark one), a visible blue, and light: never
    // a solid box. Computed 2026-12-04: sepia #F4ECD8 -> rgb(190, 206, 215),
    // B - R up by 54; dark #2E3440 -> rgb(80, 104, 140), B - R up by 42.
    it("on a dark and a sepia page the entry still reads under the jump mark, Zotero's blue", async function () {
        const iwin = pv._iframeWindow;
        const target = { type: "internal-link", source: "sdt", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] },
            destinationPosition: { pageIndex: 1, rects: [AREA] } };
        const was = { forced: pv._forcedColorScheme, light: pv._lightTheme, dark: pv._darkTheme };
        const THEMES = [
            { scheme: "dark", theme: { id: "wv-test-dark", label: "Dark", background: "#2E3440", foreground: "#D8DEE9" } },
            { scheme: "light", theme: { id: "wv-test-sepia", label: "Sepia", background: "#F4ECD8", foreground: "#5B4636" } },
        ];
        try {
            for (const { scheme, theme } of THEMES) {
                if (scheme === "dark") pv.setDarkTheme(Cu.cloneInto(theme, iwin));
                else pv.setLightTheme(Cu.cloneInto(theme, iwin));
                pv.setColorScheme(scheme);
                await wvT.waitFor(() => iwin.theme && iwin.theme.background === theme.background, 5000, 50);
                assert.equal(iwin.theme && iwin.theme.background, theme.background, theme.label + " page");
                const got = await wvT.withPref("weavero.previewEntryHighlight", true, () => open(target));
                await close();
                const dark = scheme === "dark";
                const px = await pixels(got.image);
                const map = await mapper(got, AREA);
                const ref = lineBackground(px, map, Y.e1, 90, 260, dark);
                const seen = (p) => theme.label + ": " + show(p) + " against " + show(ref);
                // "Light, no solid box": the B - R rise stays near what the jump
                // mark's recipe gives on THIS page (rise(ref)), at most 1.5 x it.
                // The G check it replaces (G >= 0.6 x the page's) could not fail
                // for any #71ADFD box: its G is 173 (code review 2026-12-04).
                // Computed in Python, mark (113, 173, 253):
                //   sepia (244, 236, 216), 40 % multiply: rise 53.7, bound 1.5 x 53.7 = 80.5;
                //     a 100 % multiply gives 134.2, an opaque box 168 -- both > 80.5.
                //   dark (46, 52, 64), 30 % additive: rise 42.0, bound 1.5 x 42.0 = 63.0;
                //     a 100 % additive box gives 78, an opaque box 122 -- both > 63.0.
                const want = markRise(ref, dark);
                // And each channel near the recipe's colour on THIS page: the rise
                // alone cannot tell blue from grey on sepia, whose own B - R is
                // negative (-28), so any neutral box, black included, rose by 28 and
                // passed (pre-merge review 2026-12-04). Tolerance 12: three times the
                // 4 the untouched line [3] is allowed below (rendering noise).
                // Computed in Python, max |p - m| over the channels:
                //   sepia, m (189.7, 205.6, 215.3): the mark rounded 0.4, +-4 noise 4.4;
                //     opaque black 215.3, grey 128 87.3, grey at the page's G 46.3,
                //     100 % multiply 81.5, 100 % additive (clamped white) 65.3, opaque
                //     #71ADFD 76.7 -- all > 12 (the nearest 3.9 x it).
                //   dark, m (79.9, 103.9, 139.9): the mark rounded 0.1, +-4 noise 4.1;
                //     opaque black 139.9, grey 128 48.1, 100 % multiply 76.4, 100 %
                //     additive 121.1, opaque #71ADFD 113.1 -- all > 12.
                const m = markColour(ref, dark);
                const TOL = 12;
                for (const y of [Y.e2a, Y.e2b, Y.e2c]) {
                    const p = lineBackground(px, map, y, 90, 220, dark);
                    const rise = (p[2] - p[0]) - (ref[2] - ref[0]);
                    assert.isAtLeast(rise, 15, "line at " + y + " tinted blue, " + seen(p));
                    assert.isAtMost(rise, 1.5 * want, "line at " + y + " light, no solid box (the mark's rise here: " + want.toFixed(1) + "), " + seen(p));
                    const off = Math.max(...p.map((v, i) => Math.abs(v - m[i])));
                    assert.isAtMost(off, TOL, "line at " + y + " the mark's colour here, rgb(" + m.map((v) => v.toFixed(1)).join(",") + ") within " + TOL + " per channel, " + seen(p));
                }
                const p3 = lineBackground(px, map, Y.e3, 90, 260, dark);
                assert.isAtMost(Math.abs((p3[2] - p3[0]) - (ref[2] - ref[0])), 4, "[3] untouched, " + seen(p3));
            }
        }
        finally {
            try { pv.setLightTheme(was.light || null); } catch (e) {}
            try { pv.setDarkTheme(was.dark || null); } catch (e) {}
            try { pv.setColorScheme(was.forced || null); } catch (e) {}
        }
    });

    it("a 'matched' target: the entry's own rects", async function () {
        const rects = [[72, 702, 380, 711], [90, 691, 342, 700], [90, 680, 222, 689]];
        const target = { type: "internal-link", source: "matched", position: { pageIndex: 0, rects: [[128, 697, 140, 709]] },
            destinationPosition: { pageIndex: 1, rects } };
        const got = await withoutPageData(() => wvT.withPref("weavero.previewEntryHighlight", true, () => open(target)));
        await close();
        assert.equal(wv._wvPrevHlLastInfo.how, "matched");
        await assertEntryTinted(Object.assign(got, { target: rects[0] }), "matched rects");
    });

    // MJT 2026-11-17: "The link to Figure 4(b) highlights a full paragraph of
    // the main text" -- Zotero 11's matcher had sent the link to the paragraph
    // it is written in. Here: a 'matched' destination on page 1 holding the
    // citation's own link. Zotero boxes that line dark; Weavero shows the page
    // with no mark.
    it("a destination that holds the link itself: the PDF's own link on that spot previewed (WV-TEMP-134821)", async function () {
        // #65 / forum 134821 is Zotero 11's text matcher sending a link to its own
        // paragraph; Zotero 10 previewed the figure right (upstream register #65). On
        // 10.0.8 the stand-in finds no PDF link at this spot and keeps the "self-link"
        // fallback (the page with no mark, measured 2026-11-19, full run + alone): the
        // own-link half is Zotero 11's.
        const own = [128, 697, 140, 709];
        // 11.0-beta.11 desktop scans like Zotero 10 (reader 3fd95ec2, composeLegacyLinks): it drops
        // the PDF's link on "[2]" under its own card, so the stand-in finds no PDF link there either.
        // Skipped only when that link is really gone from page 1.
        const pdfLinkHere = () => Array.from(pv._pdfPages[0].overlays || []).some(o => o.type === "internal-link"
            && o.source !== "matched" && o.source !== "sdt"
            && Array.from(o.position.rects).some(r => Math.min(r[2], own[2]) > Math.max(r[0], own[0]) && Math.min(r[3], own[3]) > Math.max(r[1], own[1])));
        if (parseInt(String(Zotero.version), 10) < 11) this.skip();   // version: Zotero 10
        if (pv._options && pv._options.linkScan && !pdfLinkHere()) this.skip();   // version: 11.0-beta.11+ (no PDF link left on the spot)
        // The fixture's page 1 has its own link annotation on these words ([128 697 140
        // 709] -> page 2): that one is previewed instead of the matched paragraph.
        const dest = [72, 697, 430, 710];
        const target = { type: "internal-link", source: "matched", position: { pageIndex: 0, rects: [own] },
            destinationPosition: { pageIndex: 0, rects: [dest] } };
        const zot = await wvT.withPref("weavero.previewEntryHighlight", false, () => open(target)).catch(() => null);
        wv._wvPrevHlLastInfo = null;
        const got = await wvT.withPref("weavero.previewEntryHighlight", true, () => openNoZone(target));
        await close();
        assert.equal(wv._wvPrevHlLastInfo && wv._wvPrevHlLastInfo.how, "own-link (WV-TEMP-134821)", "the PDF's own link taken");
        if (zot) assert.notEqual(got.image, zot.image, "not Zotero's picture of the matched paragraph");
    });

    it("a destination that holds the link itself, no link of the PDF's there: the page with no mark", async function () {
        const own = [128, 697, 140, 709];
        const dest = [72, 697, 430, 710];   // page 1's line "As shown in [2], ..."
        const target = { type: "internal-link", source: "matched", position: { pageIndex: 0, rects: [own] },
            destinationPosition: { pageIndex: 0, rects: [dest] } };
        const zot = await wvT.withPref("weavero.previewEntryHighlight", false, () => open(target)).catch(() => null);
        // As on a page whose words have no link annotation of their own.
        wv._wvPrevHlSelfLinkAlt = () => null;
        let got;
        try { got = await wvT.withPref("weavero.previewEntryHighlight", true, () => openNoZone(target)); }
        finally { delete wv._wvPrevHlSelfLinkAlt; }
        await close();
        assert.equal(wv._wvPrevHlLastInfo.how, "self-link", "found the link inside its own destination");
        assert.lengthOf(wv._wvPrevHlLastInfo.rects, 0, "nothing marked");
        const px = await pixels(got.image);
        const map = await mapper(got, dest, 1);
        const bg = lineBackground(px, map, 700, 72, 420);
        assert.isTrue(white(bg), "the link's own line unmarked: " + show(bg));
        if (zot) assert.notEqual(got.image, zot.image, "not Zotero's boxed picture");
    });

    // WV-TEMP-134867 (register #67, forum 134867): Zotero 11 builds a reference card for
    // a citation the PDF also links, with a different box, and the hover takes the
    // smaller of the two -- one citation opened the card on its digits and the PDF
    // link's page picture at its edges (Gupta & Kumar 2020, plain 11.0-beta.4). Here a
    // card is laid over the fixture's own link on "[2]" (2 pt narrower on the right,
    // 1 pt lower), its reference on page 2.
    it("a PDF link over a reference card: the card wherever the pointer rests, a link going elsewhere keeps its picture (WV-TEMP-134867)", async function () {
        delete wv._wvCitCardFor;   // the describe's stub off: the real stand-in
        wvT.method("_wvCitCardFor");
        wvT.method("_wvCitCardSwap");
        const rwin = reader._iframeWindow;
        const ovs = pv._pdfPages[0].overlays;
        // The PDF's own link on "[2]" ([128 697 140 709]): found by its box -- Zotero 10.0.8
        // gives its links no `source`, Zotero 11 'annotation'.
        const onTwo = (o) => { try { const r = o.position.rects[0]; return Math.abs(r[0] - 128) < 1 && Math.abs(r[2] - 140) < 1 && Math.abs(r[1] - 697) < 1; } catch (e) { return false; } };
        const link = Array.from(ovs).find(o => o.type === "internal-link" && o.source !== "matched" && o.source !== "sdt" && onTwo(o));
        // Zotero 10.0.8 builds no overlay for the PDF's link where it has a card of its
        // own (measured 2026-11-19: page 1 holds the card alone), so it never had two
        // popups on one citation: the card is all there is.
        // version: 11.0-beta.11 desktop scans like Zotero 10 (reader 3fd95ec2, composeLegacyLinks drops an
        // internal link under a card of its own): the same checks of Zotero's page hold there.
        if (!link && (parseInt(String(Zotero.version), 10) < 11 || (pv._options && pv._options.linkScan))) {
            const crossesTwo = (o) => { try { return Array.from(o.position.rects).some(r => Math.min(r[2], 140) > Math.max(r[0], 128) && Math.min(r[3], 709) > Math.max(r[1], 697)); } catch (e) { return false; } };
            const seen = JSON.stringify(Array.from(ovs).map(o => o.type + " " + JSON.stringify(o.position && o.position.rects)));
            assert.isOk(Array.from(ovs).some(o => o.type === "citation" && crossesTwo(o)), "Zotero 10: its own card on [2]; page 1: " + seen);
            assert.notOk(Array.from(ovs).some(o => o.type === "internal-link" && crossesTwo(o)), "Zotero 10: no link overlay under it; page 1: " + seen);
            return;
        }
        assert.ok(link, "fixture: the PDF's own link on [2]; page 1 has " + JSON.stringify(Array.from(ovs).map(o => o.type + "/" + o.source)));
        const linkOverlay = JSON.parse(JSON.stringify(link));
        const CARD = [128, 697, 138, 708];
        const text = "B. Second, C. Third, and D. Fourth, A long reference entry that runs over";
        const card = (refPage) => ({ type: "citation", source: "sdt", wvTest: 134867, position: { pageIndex: 0, rects: [CARD] },
            references: [{ position: { pageIndex: refPage, rects: [AREA] }, text, chars: [...text].map(c => ({ c })) }] });
        // Zotero's own cards on page 1 are set aside, so the test card alone meets the link.
        const theirs = Array.from(ovs).filter(o => o.type === "citation");
        const without = () => { for (let i = ovs.length - 1; i >= 0; i--) if (ovs[i].type === "citation") ovs.splice(i, 1); };
        without();
        ovs.push(Cu.cloneInto(card(1), rwin));
        try {
            // Zotero's own pick, the hover's: the card on the digits, the PDF link at the
            // right edge (only the link there). TRIPWIRE: when the edge no longer gives the
            // link, Zotero settled forum 134867 -- retire WV-TEMP-134867 (upstream-check).
            if (typeof pv._getSelectableOverlay === "function") {
                const pick = (x, y) => { const o = pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[x, y, x, y]] }, rwin)); return o ? o.type : null; };
                assert.equal(pick(133, 702), "citation", "Zotero: the digits give the card");
                assert.equal(pick(139.2, 702), "internal-link",
                    "TRIPWIRE: Zotero still picks the PDF link at the citation's edge; if this fails, Zotero fixed forum 134867 -- retire WV-TEMP-134867");
            }
            // What the edge opens, the PDF link's popup: Weavero shows the card.
            // `persistent`: what zotero/reader#265 puts on a popup a click keeps open.
            await close();
            await fire({ ...linkOverlay, persistent: true });
            const st = await wvT.waitFor(() => { const s = state(); return s && s.type ? s : null; }, 15000, 50);
            assert.equal(st && st.type, "citation", "the card, not the page picture");
            assert.lengthOf(Array.from(st.references || []), 1, "the card's reference");
            assert.equal(st.references[0].text, text, "its text");
            assert.notOk(st.image, "no picture left on the popup");
            assert.isTrue(st.persistent, "still kept open");
            const shown = await wvT.waitFor(() => rwin.document.querySelector(".citation-popup"), 5000, 50);
            assert.ok(shown, "the card is drawn");
            // A link going elsewhere (the card's reference not on the link's destination
            // page, as an affiliation mark Zotero took for a citation): its picture stays.
            without();
            ovs.push(Cu.cloneInto(card(0), rwin));
            await close();
            await fire(linkOverlay);
            const st2 = await wvT.waitFor(() => { const s = state(); return s && s.image ? s : null; }, 15000, 50);
            assert.equal(st2 && st2.type, "internal-link", "the PDF link's own picture");
        }
        finally {
            try { await close(); } catch (e) {}
            without();
            for (const o of theirs) ovs.push(o);
            wv._wvCitCardFor = () => null;
        }
    });

    /** As `open`, without waiting for the DOI's link zone (page 1 has none). */
    async function openNoZone(overlay) {
        for (let attempt = 1; ; attempt++) {
            await close();
            const rev = pv._overlayRevision;
            await fire(overlay);
            const st = await wvT.waitFor(() => { const s = state(); return s && s.image ? s : null; }, 15000, 50);
            if (!st && droppedByZotero(rev) && attempt < 3) continue;
            assert.isOk(st, "the preview popup opened");
            return { image: String(st.image), width: Number(st.width), height: Number(st.height), x: Number(st.x), y: Number(st.y) };
        }
    }
});

// The entry finder alone, on synthetic text lines (PDF space, y up).
describe("Weavero — the reference entry around a preview's target", () => {
    let wv;
    before(function () {
        wv = wvT.plugin();
        wvT.method("_wvPrevHlEntryFromLines");
        wvT.method("_wvPrevHlFromPageData");
    });
    const L = (text, x0, base, x1, fs = 9) => ({ text, rect: [x0, base - 2, x1 || x0 + 300, base + 7], fs, rot: 0 });
    const tops = (res) => res.rects.map(r => r[3]);

    it("bracket labels: the entry ends at the next label", () => {
        const lines = [L("[1] A. First", 72, 715), L("[2] B. Second, a long", 72, 704), L("continued line", 90, 693), L("end doi", 90, 682), L("[3] E. Fifth", 72, 671)];
        const res = wv._wvPrevHlEntryFromLines(lines, [72, 702, 400, 711]);
        assert.deepEqual(tops(res), [711, 700, 689]);
        assert.equal(res.how, "text:bracket");
    });

    it("numbered labels ('24.') and parenthesised ones ('(24)')", () => {
        for (const [a, b] of [["23. A", "24. B"], ["(23) A", "(24) B"]]) {
            const lines = [L(a, 72, 704), L("more", 90, 693), L(b, 72, 682)];
            assert.lengthOf(wv._wvPrevHlEntryFromLines(lines, [72, 702, 400, 711]).rects, 2, a);
        }
    });

    it("author-year with a hanging indent: back at the margin is the next entry", () => {
        const lines = [L("Smith, J. 2020 A title", 72, 704), L("that goes on", 84, 693), L("and on.", 84, 682), L("Jones, K. 2021", 72, 671)];
        const res = wv._wvPrevHlEntryFromLines(lines, [72, 702, 400, 711]);
        assert.lengthOf(res.rects, 3);
        assert.equal(res.how, "text:indent");
    });

    it("neither label nor hanging indent: only the target line", () => {
        const lines = [L("Smith, J. 2020 A title", 72, 704), L("Jones, K. 2021", 72, 693)];
        const res = wv._wvPrevHlEntryFromLines(lines, [72, 702, 400, 711]);
        assert.lengthOf(res.rects, 1);
        assert.equal(res.how, "target-lines");
    });

    it("one column: a line higher up (the next column) or after a gap ends the entry", () => {
        const colJump = [L("[2] B. Second", 72, 104), L("next column top", 320, 700)];
        assert.lengthOf(wv._wvPrevHlEntryFromLines(colJump, [72, 102, 300, 111]).rects, 1, "column jump");
        const gap = [L("[2] B. Second", 72, 704), L("after a blank", 90, 680)];
        assert.lengthOf(wv._wvPrevHlEntryFromLines(gap, [72, 702, 300, 711]).rects, 1, "gap");
    });

    it("a destination holding the hovered link on the same page is the link's own block", () => {
        wvT.method("_wvPrevHlHoldsLink");
        const popup = { position: { pageIndex: 3, rects: [[471, 502, 492, 511]] } };
        // The 2026-11-17 case: "Fig. 4(b)" matched to the paragraph it sits in.
        const para = [[313, 510, 558, 520], [313, 499, 558, 509], [313, 488, 558, 498]];
        assert.isTrue(wv._wvPrevHlHoldsLink(popup, 3, para), "same page, a line crossing the link");
        assert.isFalse(wv._wvPrevHlHoldsLink(popup, 4, para), "another page");
        assert.isFalse(wv._wvPrevHlHoldsLink(popup, 3, [[50, 640, 295, 648]]), "elsewhere on the page");
        assert.isFalse(wv._wvPrevHlHoldsLink({}, 3, para), "no position");
    });

    // WV-TEMP-134821 (register #65): a 'matched' link whose target is the paragraph it
    // sits in, with the PDF's own link on the same spot -> the PDF's own link previewed.
    it("a link matched to its own text, the PDF's own link on that spot: the preview of the PDF's link (WV-TEMP-134821)", async () => {
        wvT.method("_wvPrevHlSelfLinkAlt");
        wvT.method("_wvPrevHlHold");
        const own = { type: "internal-link", source: "annotation", position: { pageIndex: 3, rects: [[471, 502, 492, 511]] }, destinationPosition: { pageIndex: 3, rects: [[0, 420, 0, 420]] } };
        const other = { type: "internal-link", source: "annotation", position: { pageIndex: 3, rects: [[50, 640, 80, 648]] }, destinationPosition: { pageIndex: 5, rects: [[0, 100, 0, 100]] } };
        const rendered = [];
        const pv = {
            _overlayRevision: 7, _destroyed: false, _wvPrevHlSeq: 1,
            _pdfPages: { 3: { overlays: [other, own] } },
            _pdfRenderer: { renderPreviewPage: (pos) => { rendered.push(pos); return Promise.resolve({ image: "data:image/png;base64,AA", width: 11, height: 12, x: 3, y: 4 }); } },
        };
        const matched = () => ({ type: "internal-link", source: "matched", image: "data:image/png;base64,ZZ",
            position: { pageIndex: 3, rects: [[471, 502, 492, 511]] },
            destinationPosition: { pageIndex: 3, rects: [[313, 510, 558, 520], [313, 499, 558, 509]] } });
        // The alternative: the PDF's own link crossing the spot, not another one.
        assert.strictEqual(wv._wvPrevHlSelfLinkAlt(pv, matched()), own, "the PDF's own link on the spot");
        const elsewhere = matched(); elsewhere.destinationPosition = { pageIndex: 4, rects: [[72, 600, 300, 610]] };
        assert.isNull(wv._wvPrevHlSelfLinkAlt(pv, elsewhere), "a matched target elsewhere: left to Zotero");
        const fromPdf = matched(); fromPdf.source = "annotation";
        assert.isNull(wv._wvPrevHlSelfLinkAlt(pv, fromPdf), "a popup of the PDF's own link: nothing to replace");
        // Through the hold: Zotero's renderer on the PDF link's destination, handed on.
        const p = matched();
        const got = await new Promise((res) => { wv._wvPrevHlHold(null, pv, p, 1, res); setTimeout(() => res(null), 2000); });
        assert.ok(got, "the popup handed on");
        assert.deepEqual(rendered, [own.destinationPosition], "rendered for the PDF's own destination");
        assert.strictEqual(got.destinationPosition, own.destinationPosition, "its destination");
        assert.strictEqual(got.image, "data:image/png;base64,AA", "its picture");
    });

    // WV-TEMP-134821, the other page (MJT 2026-12-05, Backhaus et al. 2011 PRL: "A reference to
    // a figure still highlights a full paragraph"): "[see Fig. 1(d)]" on page 3, Zotero's
    // matched link to the page-2 paragraph holding "Figures 1(b)–1(d)", the PDF's own link on
    // the same digits to a point above FIG. 1. A stand-in view, as above; the paper's strings.
    it("a matched figure link to another page's paragraph is not tinted: the PDF's own link, else no mark", async () => {
        for (const m of ["_wvPrevHlObjLinkMissed", "_wvPrevHlOwnLinkAt", "_wvPrevHlHold"]) wvT.method(m);
        /** One line of characters from x, y (5 pt each, a space 3 pt), as pdf.js gives them. */
        const lineAt = (s, x, y) => {
            const out = [];
            for (const c of Array.from(s)) {
                if (c === " ") { if (out.length) out[out.length - 1].spaceAfter = true; x += 3; continue; }
                out.push({ c, rect: [x, y, x + 5, y + 9], spaceAfter: false, lineBreakAfter: false });
                x += 5;
            }
            out[out.length - 1].lineBreakAfter = true;
            return out;
        };
        const span = (chars, s) => {
            const t = chars.map((c) => c.c).join("");
            const i = t.indexOf(s.replace(/ /g, ""));
            const cs = chars.slice(i, i + s.replace(/ /g, "").length);
            return [Math.min(...cs.map((c) => c.rect[0])), Math.min(...cs.map((c) => c.rect[1])), Math.max(...cs.map((c) => c.rect[2])), Math.max(...cs.map((c) => c.rect[3]))];
        };
        const refLine = lineAt("thickens and becomes unstable [see Fig. 1(d)]. For large H", 52, 390);
        const para = lineAt("The development of the flow and mixture concentration is visualized", 325, 707);
        const caption = lineAt("FIG. 1. (a) Schematic illustration of the Hele-Shaw cell", 52, 482);
        const d = span(refLine, "1(d)");
        const own = { type: "internal-link", source: "annotation", position: { pageIndex: 2, rects: [[d[0] - 0.2, d[1] - 0.4, d[2] + 0.2, d[3] + 0.6]] }, destinationPosition: { pageIndex: 1, rects: [[52, 504, 52, 504]] } };
        const rendered = [];
        const pv = {
            _overlayRevision: 3, _destroyed: false, _wvPrevHlSeq: 1,
            _pdfPages: { 1: { chars: para.concat(caption), overlays: [] }, 2: { chars: refLine, overlays: [own] } },
            _pdfRenderer: { renderPreviewPage: (pos) => { rendered.push(pos); return Promise.resolve({ image: "data:image/png;base64,AA", width: 11, height: 12, x: 3, y: 4 }); } },
        };
        const matched = (dest) => ({ type: "internal-link", source: "matched", image: "data:image/png;base64,ZZ",
            position: { pageIndex: 2, rects: [d] }, destinationPosition: dest });
        const PARA = { pageIndex: 1, rects: [[325, 707, 560, 716], [315, 695, 560, 704]] };
        const CAP = { pageIndex: 1, rects: [[52, 482, 297, 491], [52, 470, 297, 479]] };
        assert.isTrue(await wv._wvPrevHlObjLinkMissed(pv, matched(PARA)), "\"Fig. 1(d)\" -> a body paragraph: missed");
        assert.isFalse(await wv._wvPrevHlObjLinkMissed(pv, matched(CAP)), "\"Fig. 1(d)\" -> FIG. 1's caption: right");
        const fromPdf = matched(PARA); fromPdf.source = "annotation";
        assert.isFalse(await wv._wvPrevHlObjLinkMissed(pv, fromPdf), "the PDF's own link: not judged");
        // The self-target rule does not apply (another page): the new rule does.
        assert.isNull(wv._wvPrevHlSelfLinkAlt(pv, matched(PARA)), "not a self-target");
        assert.strictEqual(wv._wvPrevHlOwnLinkAt(pv, matched(PARA)), own, "the PDF's own link on the spot");
        // Through the hold: Zotero's renderer on the PDF link's destination, handed on.
        const p = matched(PARA);
        // fixed-wait: the hold's own budget is WV_PREVHL_HOLD_MS (1.5 s); 2 s is "never handed on".
        const got = await new Promise((res) => { wv._wvPrevHlHold(null, pv, p, 1, res); setTimeout(() => res(null), 2000); });
        assert.ok(got, "the popup handed on");
        assert.deepEqual(rendered, [own.destinationPosition], "rendered for the PDF's own destination");
        assert.strictEqual(got.destinationPosition, own.destinationPosition, "its destination");
        assert.strictEqual(got.image, "data:image/png;base64,AA", "its picture");
        assert.match(String(wv._wvPrevHlLastInfo && wv._wvPrevHlLastInfo.how), /off its caption/, "the figure-link rule took it");
        // No PDF link on the spot: the page is drawn with no mark (the build is asked for none).
        pv._pdfPages[2].overlays = [];
        const asked = [];
        wv._wvPrevHlBuild = function (_reader, _view, _popup, noMark) { asked.push(!!noMark); return Promise.resolve(null); };
        try {
            pv._wvPrevHlSeq = 2;
            // fixed-wait: as above.
            await new Promise((res) => { wv._wvPrevHlHold(null, pv, matched(PARA), 2, res); setTimeout(() => res(null), 2000); });
        }
        finally { delete wv._wvPrevHlBuild; }
        assert.deepEqual(asked, [true], "built with no mark");
    });

    // Review of cites1205 (2026-12-05): the net runs on every matched hover, and a caption line it
    // did not recognise made a right link "missed" (its tint lost, or the PDF's own point link
    // shown instead). Caption first lines of the 325-paper corpus, each a matched link's right
    // destination; the supplementary series only against a reference of the same series.
    it("a matched figure / table link on a caption written as the corpus writes it is right: not missed", async () => {
        wvT.method("_wvPrevHlObjLinkMissed");
        const lineAt = (s, x, y) => {
            const out = [];
            for (const c of Array.from(s)) {
                if (c === " ") { if (out.length) out[out.length - 1].spaceAfter = true; x += 3; continue; }
                out.push({ c, rect: [x, y, x + 5, y + 9], spaceAfter: false, lineBreakAfter: false });
                x += 5;
            }
            out[out.length - 1].lineBreakAfter = true;
            return out;
        };
        const span = (chars, s) => {
            const t = chars.map((c) => c.c).join("");
            const i = t.indexOf(s.replace(/ /g, ""));
            const cs = chars.slice(i, i + s.replace(/ /g, "").length);
            return [Math.min(...cs.map((c) => c.rect[0])), Math.min(...cs.map((c) => c.rect[1])), Math.max(...cs.map((c) => c.rect[2])), Math.max(...cs.map((c) => c.rect[3]))];
        };
        const missed = (ref, part, cap) => {
            const refLine = lineAt(ref, 52, 390);
            const pv = { _pdfPages: { 1: { chars: lineAt(cap, 52, 482), overlays: [] }, 2: { chars: refLine, overlays: [] } } };
            return wv._wvPrevHlObjLinkMissed(pv, { type: "internal-link", source: "matched", position: { pageIndex: 2, rects: [span(refLine, part)] },
                destinationPosition: { pageIndex: 1, rects: [[52, 482, 500, 491]] } });
        };
        const right = [
            ["as shown in Table 1, the means", "Table 1", "Table 1—Descriptive Statistics"],
            ["the phase diagram (Fig. 1a) of", "1a", "Fig. 1 a, Phase diagram for an aqueous solution"],
            ["the set-up (Fig. 1) is", "1", "Fig. 1 a Experimental set-up"],
            ["the splash (Fig. 5c) grows", "5c", "Fig. 5a-d. The splash evolution"],
            ["as in Fig. 3 here", "3", "FIG. 3·"],
            ["see Table 7 for it", "7", "T a b l e 7 . C o m p a r i s o n"],
            ["see Supplementary Fig. 1 for it", "1", "Supplementary Figure 1. Sketch of the set-up"],
            ["see Extended Data Fig. 1 for it", "1", "Extended Data Fig. 1 | Phase diagram"],
        ];
        for (const [ref, part, cap] of right) assert.isFalse(await missed(ref, part, cap), JSON.stringify(ref) + " -> " + JSON.stringify(cap) + ": right");
        // Still missed: a body line, and a main figure's reference on another series' caption.
        assert.isTrue(await missed("see Fig. 1 for it", "1", "Figure 1 a and b show the drop"), "a body line");
        assert.isTrue(await missed("see Fig. 1 for it", "1", "Supplementary Figure 1. Sketch of the set-up"), "Figure 1 is not Supplementary Figure 1");
    });

    // The same review: what the cite-zones layer judged with proof -- its own links to the caption
    // found for the number (`_wvCiteAdded`), Zotero's matched links it found on that caption
    // (`_wvCzOnCaption`) -- is trusted, never read again; the popup carries the overlay's keys
    // (pdf-view.js _openOverlayPopup, `{ ...overlay, rect }`).
    it("what cite-zones judged is trusted: its own links and the matched links it found on their caption", async () => {
        wvT.method("_wvPrevHlObjLinkMissed");
        const chars = [];
        let x = 52;
        for (const c of Array.from("unstable [see Fig. 1(d)]. For")) {
            if (c === " ") { chars[chars.length - 1].spaceAfter = true; x += 3; continue; }
            chars.push({ c, rect: [x, 390, x + 5, 399], spaceAfter: false, lineBreakAfter: false });
            x += 5;
        }
        const i = chars.map((c) => c.c).join("").indexOf("1(d)");
        const d = [chars[i].rect[0], 390, chars[i + 3].rect[2], 399];
        // A destination line no caption rule knows: the regex alone would call it missed.
        const body = Array.from("The development of the flow").filter((c) => c !== " ").map((c, k) => ({ c, rect: [325 + 5 * k, 707, 330 + 5 * k, 716] }));
        const pv = { _pdfPages: { 1: { chars: body, overlays: [] }, 2: { chars, overlays: [] } } };
        const popup = (extra) => Object.assign({ type: "internal-link", source: "matched", position: { pageIndex: 2, rects: [d] },
            destinationPosition: { pageIndex: 1, rects: [[325, 707, 560, 716]] } }, extra);
        assert.isTrue(await wv._wvPrevHlObjLinkMissed(pv, popup({})), "unmarked: judged by its line, missed");
        assert.isFalse(await wv._wvPrevHlObjLinkMissed(pv, popup({ _wvCiteAdded: true })), "Weavero's own link: trusted");
        assert.isFalse(await wv._wvPrevHlObjLinkMissed(pv, popup({ _wvCzOnCaption: true })), "proven on its caption: trusted");
    });

    it("no line on the target: none found", () => {
        assert.isNull(wv._wvPrevHlEntryFromLines([L("[1] A", 72, 704)], [72, 400, 300, 409]));
    });

    it("page data: a citation's reference or a matched link holding the target wins, the smallest first", () => {
        const pages = {
            0: { overlays: [
                { type: "external-link", position: { pageIndex: 0, rects: [[1, 1, 2, 2]] } },
                { type: "citation", references: [{ position: { pageIndex: 1, rects: [[72, 702, 400, 711], [90, 691, 400, 700]] } }] },
                { type: "internal-link", source: "matched", destinationPosition: { pageIndex: 1, rects: [[72, 600, 400, 711]] } },
            ] },
        };
        const res = wv._wvPrevHlFromPageData(pages, 1, [[72, 702, 420, 711]]);
        assert.equal(res.how, "page-data:citation");
        assert.lengthOf(res.rects, 2);
        assert.isNull(wv._wvPrevHlFromPageData(pages, 2, [[72, 702, 420, 711]]), "another page: nothing");
    });
});
