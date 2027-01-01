/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The sections the text names, treated like its figures (modules/outline-sections.ts, outline-marks.ts, outline-links.ts, outline-reading.ts;
// branch seclinks369, 2026-12-30), and how many places name each line of the Outline tab. The PDF is made here; its structure is Zotero's own.
// What is read as a section and what is not: test/unit/doc-sections.unit.ts.

describe("Weavero \u2014 the sections the text names: marks, words, links, and the counts of the Outline tab", function () {
    this.timeout(180000);
    const Cu = Components.utils, VIEW = "extensions.zotero.weavero.outlineView";
    const LINES = ["Drops falling on soft solids spread, splash or bounce depending on the impact speed and the", "stiffness of the substrate. We study the first instants of the impact with high-speed imaging"];
    const SAID = "of drops, as described in Section 2 below. The set-up is shown in figure 1. Smith's Section 1 is another.", TITLE = "2. Methods", OWN = [138.1, 672];
    let wv, att, reader, ir, idoc, viewWas;
    /** `own`: another paper, whose "Appendix A" is blue and the PDF's own link, with the appendix at its end. */
    function pdf(own) {
        const text = (font, x, y, size, t) => "BT /" + font + " " + size + " Tf " + x + " " + y + " Td (" + t.replace(/[\\()]/g, "\\$&") + ") Tj ET\n";
        const lines = (y, l) => l.map((t, i) => text("F1", 72, y - 13 * i, 10, t)).join("");
        const p = [text("F2", 72, 720, 14, "1. Introduction") + lines(698, LINES.concat(SAID)) + "0.2 0.4 0.8 rg 150 400 300 180 re f\n" + text("F1", 72, 370, 9, "Figure 1. The set-up. A drop falls on a gel."),
            lines(720, LINES) + text("F2", 72, 600, 14, TITLE) + lines(578, LINES),
            text("F2", 72, 720, 14, "3. Results") + lines(698, LINES)];
        if (own) {
            // Helvetica's own widths: "The proof is in " is 66.1 points wide at 10 points, "Appendix A" 51.1.
            p[0] = text("F2", 72, 720, 14, "1. Introduction") + lines(698, LINES) + text("F1", 72, 672, 10, "The proof is in") + "0 0 1 rg\n" + text("F1", OWN[0], OWN[1], 10, "Appendix A") + "0 g\n" + text("F1", 192.1, 672, 10, "of this paper, and it is short.");
            p[2] += text("F2", 72, 500, 14, "Appendix A. Proofs") + lines(478, LINES);
        }
        const o = [];
        o[1] = "<< /Type /Catalog /Pages 2 0 R /Outlines 11 0 R >>";
        o[2] = "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>";
        for (let i = 0; i < 3; i++) {
            o[3 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R >> >> /Contents " + (8 + i) + " 0 R >>";
            o[8 + i] = "<< /Length " + p[i].length + " >>\nstream\n" + p[i] + "endstream";
        }
        if (own) {
            o[1] = "<< /Type /Catalog /Pages 2 0 R >>";   // no bookmarks: the outline is Weavero's
            o[3] = o[3].replace(/>>$/, "/Annots [15 0 R] >>");
            o[15] = "<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [" + [OWN[0], OWN[1] - 3, OWN[0] + 51.1, OWN[1] + 9].join(" ") + "] /Dest [5 0 R /XYZ 72 515 0] >>";
        }
        o[6] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[7] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        o[11] = "<< /Type /Outlines /First 12 0 R /Last 14 0 R /Count 3 >>";
        o[12] = "<< /Title (1. Introduction) /Parent 11 0 R /Next 13 0 R /Dest [3 0 R /XYZ 72 735 0] >>";
        o[13] = "<< /Title (" + TITLE + ") /Parent 11 0 R /Prev 12 0 R /Next 14 0 R /Dest [4 0 R /XYZ 72 615 0] >>";
        o[14] = "<< /Title (3. Results) /Parent 11 0 R /Prev 13 0 R /Dest [5 0 R /XYZ 72 735 0] >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + o[i] + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    const page = () => { const v = ir._primaryView; return { v, app: v._iframeWindow.PDFViewerApplication, doc: v._iframeWindow.document }; };
    const marked = () => page().doc.querySelector(".wv-olv-marks")._wvOlvM.marked;
    const section = () => marked().find((o) => o.kind === "section");
    const composed = () => typeof page().v._documentData?._composePage === "function";
    const links = (b) => Array.from((page().v._pdfPages[b[0]] || {}).overlays || []).filter((q) => q.type === "internal-link" && q.position && Array.from(q.position.rects).some((z) => z[0] < b[3] && z[2] > b[1] && z[1] < b[4] && z[3] > b[2]));
    const menu = () => reader._window.document.getElementById("wv-refs-menu");
    const tree = () => idoc.querySelector(".wv-outline-reader-view .wv-outline-list");
    const row = (title) => Array.from(tree().querySelectorAll(".wv-outline-row")).find((r) => r.querySelector(".wv-outline-label").textContent === title);
    const count = (el) => el.querySelector(":scope > .wv-olv-named");
    // A closed one is kept under another id (refs.ts refsMenuIdle).
    const shut = async () => { menu().hidePopup(); assert.ok(await wvT.waitFor(() => !menu(), 5000), "the menu is closed"); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOlvSecsRead", "_wvOlvCounts", "_wvDlOutlineSaved"]) wvT.method(m);
        viewWas = Zotero.Prefs.get(VIEW, true);
        Zotero.Prefs.set(VIEW, "section", true);
        const path = PathUtils.join(PathUtils.tempDir, "wv-sections-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader");
        ir = Cu.waiveXrays(reader._internalReader);
        idoc = reader._iframeWindow.document;
        assert.ok(await wvT.waitFor(() => { try { return page().app.pdfViewer.pagesCount === 3; } catch (e) { return false; } }, 30000), "the PDF");
        assert.ok(await wvT.waitFor(() => page().doc.querySelectorAll(".wv-olv-mark").length === 2, 30000), "the page's marks: the figure's and the section's");
    });

    // A case that fails with its menu open must not leave it: every key of the files after this one went to it (2026-12-31).
    afterEach(function () { const m = /** @type {any} */ (Zotero.getMainWindow().document.getElementById("wv-refs-menu")); if (m) m.hidePopup(); });
    after(async function () {
        if (viewWas === undefined) Zotero.Prefs.clear(VIEW, true); else Zotero.Prefs.set(VIEW, viewWas, true);
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
        await wvT.erase(att);
    });

    it("the heading has its mark, before it; the words have their colour; another work's section has none", async function () {
        const o = section(), m = page().doc.querySelector(".wv-olv-mark[data-kind=section]");
        assert.equal(o.label, TITLE);
        assert.equal(o.page, 1);
        assert.lengthOf(o.refs, 1);
        assert.lengthOf(marked().filter((x) => x.kind === "section"), 1, "not \"Smith's Section 1\"");
        const pg = page().app.pdfViewer._pages[1], r = pg.div.getBoundingClientRect(), b = m.getBoundingClientRect(), left = r.left + pg.div.clientLeft + pg.viewport.convertToViewportPoint(o.rect[0], o.rect[3])[0];
        assert.isBelow(b.right, left + 0.5, "before the heading");
        assert.equal(page().v._iframeWindow.getComputedStyle(m).color, "rgb(173, 74, 0)");
        assert.ok(await wvT.waitFor(() => !!page().doc.querySelector(".wv-olv-letters > canvas") || page().app.pdfViewer._pages[o.refs[0].page].coloredTextRegions?.length >= 1, 15000), "the words");   // Zotero 10, Zotero 11
    });

    it("the words are a link to the heading on Zotero 11, a quarter down the view, and the mark's list says where one came from", async function () {
        const { v, app } = page(), box = app.pdfViewer.container, o = section(), b = o.refs[0].boxes[0];
        box.scrollTop = app.pdfViewer._pages[b[0]].div.offsetTop;
        if (!await wvT.waitFor(() => links(b).length > 0, 20000)) {
            assert.isFalse(composed(), "a link on the words");
            this.skip();   // Zotero 10 makes no link on such words (outline-links.ts); listed in 000-helpers.spec.js
        }
        assert.lengthOf(links(b), 1);
        const from = app.pdfViewer._pages[b[0]], at = from.viewport.convertToViewportPoint((b[1] + b[3]) / 2, (b[2] + b[4]) / 2), r = from.div.getBoundingClientRect(), w = v._iframeWindow;
        const x = r.left + from.div.clientLeft + at[0], y = r.top + from.div.clientTop + at[1], el = w.document.elementFromPoint(x, y) || w.document.body;
        const ev = (T, t, more) => el.dispatchEvent(new w[T](t, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, more), w)));
        ev("PointerEvent", "pointerdown", { buttons: 1 });
        ev("MouseEvent", "mousedown", { buttons: 1 });
        ev("PointerEvent", "pointerup", { buttons: 0 });
        const to = app.pdfViewer._pages[1], top = () => to.div.offsetTop + to.div.clientTop + to.viewport.convertToViewportPoint(0, o.rect[3])[1] - box.scrollTop;
        assert.ok(await wvT.waitFor(() => Math.abs(top() - box.clientHeight / 4) < 12, 8000), Math.round(top()) + " of " + box.clientHeight);
        assert.isTrue(page().doc.querySelector(".wv-olv-mark[data-kind=section]").hasAttribute("data-wv-came"), "its ring");
    });

    it("the Outline tab: a count on the lines the text names alone, its click the list and nothing else", async function () {
        ir.toggleSidebar(true);
        ir.setSidebarView("outline");
        assert.ok(await wvT.waitFor(() => !!tree() && !!row(TITLE) && !!count(row(TITLE)), 30000), "the count on the section's line");
        const el = count(row(TITLE));
        assert.equal(el.textContent, "1");
        for (const t of ["1. Introduction", "3. Results"]) assert.isNull(count(row(t)), t);
        const page0 = row(TITLE).querySelector(".wv-outline-page");
        if (page0) assert.equal(el.nextElementSibling, page0, "before the page");
        const box = page().app.pdfViewer.container;
        box.scrollTop = page().app.pdfViewer._pages[2].div.offsetTop;
        const y = box.scrollTop;   // read back: a last page shorter than the view stops before its top (the pane beside the PDF open, 2026-12-31)
        el.click();
        assert.ok(await wvT.waitFor(() => menu() && menu().state === "open", 8000), "the list");
        assert.lengthOf(menu().querySelectorAll("menuitem"), 1);
        await wvT.sleep(400);   // fixed-wait: longer than the outline's own jump, and its search's render (150 ms), take to start
        assert.isTrue(el.isConnected, "the line is not drawn again under its menu");
        assert.isBelow(Math.abs(box.scrollTop - y), 2, "the page stays");
        assert.isFalse(row(TITLE).classList.contains("wv-outline-selected"), "the line is not selected");
        el.dispatchEvent(new idoc.defaultView.PointerEvent("pointerdown", { button: 0, bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: "mouse" }));
        el.click();
        assert.ok(await wvT.waitFor(() => !menu(), 5000), "a second click closes it");
        // Drawn again: one count, not two.
        await wv._wvReaderRenderOutline(reader, idoc);
        assert.ok(await wvT.waitFor(() => !!count(row(TITLE)), 8000), "after another render");
        assert.lengthOf(tree().querySelectorAll(".wv-olv-named"), 1);
    });

    it("the row's right-click menu, by the menu key too, has the places with their sentences; a section nothing names has none", async function () {
        const ctx = () => idoc.getElementById("wv-bm-reader-ctxmenu"), sayings = () => (ctx() ? Array.from(ctx().querySelectorAll(".wv-olv-saying"), (x) => x.textContent) : []);
        const right = (r) => { const b = r.getBoundingClientRect(); r.querySelector(".wv-outline-label").dispatchEvent(new idoc.defaultView.MouseEvent("auxclick", { button: 2, bubbles: true, cancelable: true, clientX: b.left + 20, clientY: b.top + 5 })); };
        right(row(TITLE));
        assert.ok(await wvT.waitFor(() => sayings().length === 1, 5000), "one place: " + sayings());
        assert.include(sayings()[0], "Section 2");
        wv._wvCloseReaderBmContextMenu(idoc);
        right(row("3. Results"));
        await wvT.sleep(200);   // fixed-wait: a menu opens at once
        assert.lengthOf(sayings(), 0);
        wv._wvCloseReaderBmContextMenu(idoc);
        row(TITLE).click();
        row(TITLE).focus();
        row(TITLE).dispatchEvent(new idoc.defaultView.KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }));
        assert.ok(await wvT.waitFor(() => sayings().length === 1, 5000), "the menu key");
        wv._wvCloseReaderBmContextMenu(idoc);
    });

    it("the sections come after the figures, which stay as they were; a reader that closes ends the reading", async function () {
        const says = wv._wvOlvSecsSays;
        assert.isAtLeast(says.slices, 1);
        const objs = await wv._wvPrevFigObjs(reader), fig = objs.figures[0];
        assert.equal(marked().find((o) => o.kind === "figure"), fig, "the page's figure is the one known");
        // A stand-in that is closed already: nothing is read for it.
        let read = 0;
        const real = wv._wvOlvRead;
        wv._wvOlvRead = async () => { read++; return null; };
        try { await wv._wvOlvSecsRead("a reader that is closed", { stamp: "x", objs: Promise.resolve({ figures: [], tables: [], equations: [] }) }, { id: att.id }); }
        finally { delete wv._wvOlvRead; if (wv._wvOlvRead !== real) wv._wvOlvRead = real; }
        assert.equal(read, 0);
    });

    it("a line the user renamed keeps its count, and the text its link's end", async function () {
        const src = await wv._wvReaderFetchOutline(reader), lib = att.libraryID, key = att.key;
        await wv._wvOutlineEnsureCurated(lib, key, src.source, src.tree);
        try {
            const e = wv._wvOutlineDoc(lib, key).entries.find((x) => x.title === TITLE);
            await wv._wvOutlineRenameEntry(lib, key, e.id, "What I call it");
            await wv._wvReaderRenderOutline(reader, idoc);
            assert.ok(await wvT.waitFor(() => !!row("What I call it") && !!count(row("What I call it")), 8000), "by its place");
            assert.lengthOf(tree().querySelectorAll(".wv-olv-named"), 1);
            assert.equal(section().label, TITLE);
        }
        finally { await wv._wvOutlineRevert(lib, key); await wv._wvReaderRenderOutline(reader, idoc); }
    });

    it("the graphical view: the section's row has its count, and keeps it when the outline is drawn again", async function () {
        const list = () => idoc.querySelector(".wv-olv-list"), sec = () => Array.from(list().querySelectorAll(".wv-olv-sec")).find((r) => r.querySelector(".wv-olv-name").textContent === TITLE);
        const tile = (v) => idoc.querySelector(".wv-olv-tab[data-view=" + v + "]");
        wv._wvOlvMode(reader, "graph");
        try {
            for (const v of ["section", "figure"]) if (!tile(v).hasAttribute("data-selected")) tile(v).click();
            assert.ok(await wvT.waitFor(() => !list().hidden && !!sec() && !!count(sec()), 8000), "the count");
            const r = sec();
            await wv._wvReaderRenderOutline(reader, idoc);
            await wvT.sleep(300);   // fixed-wait: the counts come after a render, once the text is read
            assert.equal(sec(), r, "fixture: the same row, the list having nothing new");
            assert.ok(count(sec()), "still there");
        }
        finally { wv._wvOlvMode(reader, "text"); }
    });

    it("a figure's line has its count", async function () {
        idoc.querySelector(".wv-olv-tab[data-view=figure]").click();
        assert.ok(await wvT.waitFor(() => !!tree().querySelector(".wv-outline-obj"), 8000), "the figure's line");
        const line = tree().querySelector(".wv-outline-obj");
        assert.equal(count(line).textContent, "1");
        count(line).click();
        assert.ok(await wvT.waitFor(() => menu() && menu().state === "open", 8000), "the list");
        assert.isFalse(line.classList.contains("wv-olv-active"), "the line itself is not pressed");
        await shut();
    });

    it("Reading Mode: the mark, the colour, and a click that goes to the heading", async function () {
        const sdt = () => ir._primarySDTView, layer = () => wv._wvOlvRmLayer(sdt());
        await ir._setReadingMode(true, true);
        await sdt().initializedPromise;
        const hit = () => (layer() && layer()._wvOlvR ? Array.from(layer()._wvOlvR.hits.values()).flat().find((h) => h.o.kind === "section") : null);
        assert.ok(await wvT.waitFor(() => !!hit() && Array.from(sdt()._iframeWindow.CSS.highlights.keys()).map(String).includes("wv-olv-section"), 20000), "the words found and coloured");
        assert.ok(await wvT.waitFor(() => !!layer().querySelector(".wv-olv-mark[data-kind=section]:not([hidden])"), 8000), "the mark");
        assert.equal(String(hit().range), "Section 2");
        wv._wvOlvJump(reader, hit().o, "here", undefined, sdt());
        const here = sdt()._iframeWindow.document.querySelector("[data-wv-olv-here]");
        assert.ok(here && here.textContent.includes("Methods"), "the heading is framed");
        await ir._setReadingMode(true, false);
    });

    /** The reader in front, its Outline tab shown: another reader was, or Reading Mode. */
    const front = async () => {
        reader._window.Zotero_Tabs.select(reader.tabID);
        ir.toggleSidebar(true);
        ir.setSidebarView("outline");
        assert.ok(await wvT.waitFor(() => !!tree() && !!row(TITLE) && !!count(row(TITLE)) && !!idoc.querySelector(".wv-olv-tab[data-view=figure]:not([data-reading])"), 30000), "the Outline tab");
    };
    /** The colours of the page's picture in the box `b` ([page, x1, y1, x2, y2]) of `pg`: the paper's, the most frequent, and the letters', the
     *  farthest from it; and their contrast (WCAG). */
    const inkOf = (pg, b) => {
        const c = pg.div.querySelector("canvas"), k = c.width / pg.div.clientWidth, p = pg.viewport.convertToViewportPoint(b[1], b[4]), q = pg.viewport.convertToViewportPoint(b[3], b[2]);
        const d = c.getContext("2d").getImageData(Math.round(p[0] * k), Math.round(p[1] * k), Math.round((q[0] - p[0]) * k), Math.round((q[1] - p[1]) * k)).data, n = new Map();
        for (let i = 0; i < d.length; i += 4) { const h = [d[i], d[i + 1], d[i + 2]].join(); n.set(h, (n.get(h) || 0) + 1); }
        const paper = [...n].sort((x, y) => y[1] - x[1])[0][0].split(",").map(Number), far = (h) => h.split(",").reduce((a, v, i) => a + (Number(v) - paper[i]) ** 2, 0);
        const ink = [...n.keys()].sort((x, y) => far(y) - far(x))[0].split(",").map(Number), lum = (v) => v.map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
        const [hi, lo] = [lum(ink), lum(paper)].sort((x, y) => y - x), hex = (v) => "#" + v.map((x) => x.toString(16).padStart(2, "0")).join("");
        return { ink, paper: hex(paper), letters: hex(ink), contrast: Math.round((hi + 0.05) / (lo + 0.05) * 100) / 100 };
    };
    // The measure takes the strongest pixel: letters drawn small have no pixel of their full colour, black ones neither. So the page is drawn
    // at one size, whatever stands beside it, and put back after.
    const drawn = (pg) => { const c = pg.div.querySelector("canvas"); return pg.renderingState === 3 && !!c && c.width >= pg.viewport.width * 0.98; };
    const large = () => { const vw = page().app.pdfViewer, was = vw.currentScaleValue; vw.currentScale = 1.5; return () => { vw.currentScaleValue = was; }; };
    /** A page that large is wider than its room: moved to the left until these words are in sight, for the picture. */
    const inSight = (...boxes) => { const box = page().app.pdfViewer.container, end = page().v._iframeWindow.frameElement.getBoundingClientRect().left + box.getBoundingClientRect().left + box.clientWidth; box.scrollLeft += Math.max(0, Math.ceil(Math.max(...boxes.map((b) => whereIs(b).right)) + 10 - end)); };

    it("on Zotero's Dark page the words are a light amber, told from a figure's; 4.5:1 at least (Zotero 11)", async function () {
        const { v, app } = page(), pg = app.pdfViewer._pages[0], was = { forced: v._forcedColorScheme, light: v._lightTheme, dark: v._darkTheme }, words = (k) => marked().find((o) => o.kind === k).refs[0].boxes[0];
        if (!pg.setTextColorRegions) return;   // Zotero 10: a box over the letters, its own colour (outline-marks.ts)
        await front();
        const back = large();
        app.pdfViewer.container.scrollTop = 0;
        const theme = Cu.cloneInto({ id: "wv-test", label: "t", background: "#2E3440", foreground: "#D8DEE9" }, v._iframeWindow), says = {};
        try {
            v.setDarkTheme(theme);
            v.setColorScheme("dark");
            const read = () => { says.section = inkOf(pg, words("section")); says.figure = inkOf(pg, words("figure"));
                // The reader's own blue, on the same line: "Section 1", of another's work.
                const f = words("figure");
                says.link = inkOf(pg, [0, 436, f[2], 479, f[4]]);
                return says; };
            assert.ok(await wvT.waitFor(() => { try { if (!drawn(pg)) return false; const s = read(); return s.section.paper === "#2e3440" && s.section.ink[0] > s.section.ink[2] + 80 && s.figure.ink[2] > s.figure.ink[1] && s.link.ink[2] > s.link.ink[0] + 40; } catch (e) { return false; } }, 20000, 200), JSON.stringify(says));
            assert.isAtLeast(says.section.contrast, 4.5);
            Zotero.debug("[Weavero test] words on the Dark page: " + JSON.stringify(says));
            inSight(words("section"), words("figure"));
            await shot("page-dark-theme", says, null, [["the section's words", words("section"), AMBER], ["the figure's words", words("figure")]]);
        }
        finally { back(); v.setLightTheme(was.light || null); v.setDarkTheme(was.dark || null); v.setColorScheme(was.forced || null); }
    });

    it("on a white page and on a Sepia one with black letters the words are an orange, told from the text and from a figure's; 4.5:1 at least (Zotero 11)", async function () {
        const { v, app } = page(), pg = app.pdfViewer._pages[0], was = { forced: v._forcedColorScheme, light: v._lightTheme }, words = (k) => marked().find((o) => o.kind === k).refs[0].boxes[0];
        if (!pg.setTextColorRegions) return;   // Zotero 10: a box over the letters, its own colour (outline-marks.ts)
        await front();
        const back = large();
        app.pdfViewer.container.scrollTop = 0;
        try {
            v.setColorScheme("light");
            for (const [name, paper] of [["white", "#ffffff"], ["sepia-black", "#f4ecd8"]]) {
                v.setLightTheme(name === "white" ? null : Cu.cloneInto({ id: "wv-test", label: "t", background: paper, foreground: "#000000" }, v._iframeWindow));
                let says = null;
                assert.ok(await wvT.waitFor(() => { try { if (!drawn(pg)) return false; says = { section: inkOf(pg, words("section")), figure: inkOf(pg, words("figure")) }; const [r, g, b] = says.section.ink; return says.section.paper === paper && r > g + 60 && g > b + 40 && says.figure.ink[2] > says.figure.ink[1]; } catch (e) { return false; } }, 20000, 200), name + ": " + JSON.stringify(says));
                assert.isAtLeast(says.section.contrast, 4.5, name + ": " + JSON.stringify(says));
                inSight(words("section"), words("figure"));
                await shot("page-" + name, says, null, [["the section's words", words("section"), AMBER], ["the figure's words", words("figure")]]);
            }
        }
        finally { back(); v.setLightTheme(was.light || null); v.setColorScheme(was.forced || null); }
    });

    it("the narrowest Outline tab, a long title and a count of three figures: the title gives way, the page number stays whole", async function () {
        await front();
        ir.setSidebarWidth(180);
        try {
            await wvT.sleep(300);   // fixed-wait: the sidebar's own layout
            await asLong(async (r) => {
                const label = r.querySelector(".wv-outline-label"), num = r.querySelector(".wv-outline-page"), box = (el) => el.getBoundingClientRect(), pane = box(tree());
                assert.isAtMost(box(num).right, pane.left + tree().clientWidth + 0.5, "the page number is in the pane");
                assert.isAtMost(num.scrollWidth, Math.ceil(box(num).width) + 1, "whole");
                assert.isAtMost(box(count(r)).right, box(num).left + 0.5, "the count before it");
                assert.isAtMost(box(label).right, box(count(r)).left + 0.5, "the title before the count");
                assert.isAbove(box(label).height, 30, "on several lines");
            });
        }
        finally { ir.setSidebarWidth(240); }
    });

    /** `had` for a reading asked by hand: the figures are known, the sections are not. */
    const fresh = () => ({ stamp: "none", objs: Promise.resolve(/** @type {any} */ ({ figures: [], tables: [], equations: [] })) });

    it("a first opening: the headings the PDF prints; nothing is computed, no worker starts, no file is written", async function () {
        const had = fresh(), saved = wv._wvDlOutlineSaved, compute = wv._wvDlCompute, whole = wv._wvDlOutline;
        let asked = 0, made = 0;
        wv._wvDlOutlineSaved = async () => { asked++; return null; };
        wv._wvDlCompute = async () => { made++; return null; };
        wv._wvDlOutline = async () => { made++; return null; };
        try { await wv._wvOlvSecsRead(reader._instanceID, had, att); }
        finally { for (const [k, f] of [["_wvDlOutlineSaved", saved], ["_wvDlCompute", compute], ["_wvDlOutline", whole]]) { delete wv[k]; if (wv[k] !== f) wv[k] = f; } }
        assert.equal(asked, 1, "the saved outline is asked for");
        assert.equal(made, 0);
        assert.deepEqual((await had.objs).sections.map((o) => o.label), [TITLE]);
    });

    it("the structure is read once, for the figures and the sections, a page drawn late too", async function () {
        const read = wv._wvOlvRead, stamp = wv._wvOutlineSdtStamp, drawn = wv._wvOlvDrawn;
        let reads = 0;
        // Another state of the document each time, so that it is read anew.
        const opened = async (state) => {
            reads = 0;
            wv._wvOutlineSdtStamp = async () => state;
            await wv._wvPrevFigObjs(reader);
            const b = wvT.budget(20000);
            let objs = null;
            do { await wvT.sleep(50); objs = await wv._wvPrevFigObjs(reader); } while (!(objs && objs.sections) && !b.over());
            assert.deepEqual(objs.sections.map((o) => [o.label, o.refs.length]), [[TITLE, 1]]);
            assert.lengthOf(objs.figures, 1);
            return reads;
        };
        wv._wvOlvRead = function () { reads++; return read.apply(this, arguments); };
        try {
            assert.equal(await opened("wv-test-a"), 1, "one reading for both");
            let asked = 0;
            wv._wvOlvDrawn = () => ++asked > 7;
            assert.equal(await opened("wv-test-b"), 1, "a page drawn late: read when it is there");
            assert.isAbove(asked, 7, "fixture: it waited");
        }
        finally {
            for (const [k, f] of [["_wvOlvRead", read], ["_wvOutlineSdtStamp", stamp], ["_wvOlvDrawn", drawn]]) { delete wv[k]; if (wv[k] !== f) wv[k] = f; }
            const b = wvT.budget(20000);
            let objs = null;
            do { await wvT.sleep(50); objs = await wv._wvPrevFigObjs(reader); } while (!(objs && objs.sections) && !b.over());
            await wv._wvOlvMarks(reader);
        }
    });

    it("a reader that closes while its text is read: nothing more is read, nothing is kept", async function () {
        // A stand-in among the open readers, taken out in the middle.
        const all = /** @type {any[]} */ (Zotero.Reader._readers), fake = { _instanceID: "wv-test-closing", _internalReader: {} }, had = fresh(), real = { _wvOlvRead: wv._wvOlvRead, _wvOlvDrawn: wv._wvOlvDrawn, _wvDlOutlineSaved: wv._wvDlOutlineSaved, _wvOlvMarks: wv._wvOlvMarks };
        const s = await real._wvOlvRead.call(wv, att.id, () => false);
        assert.ok(s, "fixture: the structure");
        let pulls = 0, marks = 0;
        // Its blocks are counted; the reader goes at the second.
        const content = new Proxy(Array.from({ length: 4000 }, (_x, i) => s.content[i % s.content.length]), { get: (t, k) => { if (typeof k === "string" && /^\d+$/.test(k) && ++pulls === 2) { const at = all.indexOf(fake); if (at >= 0) all.splice(at, 1); } return t[k]; } });
        wv._wvOlvDrawn = () => true;
        wv._wvDlOutlineSaved = async () => null;
        wv._wvOlvRead = async () => ({ content });
        wv._wvOlvMarks = async () => { marks++; };
        all.push(fake);
        try { await wv._wvOlvSecsRead(fake._instanceID, had, att); }
        finally {
            const at = all.indexOf(fake);
            if (at >= 0) all.splice(at, 1);
            for (const [k, f] of Object.entries(real)) { delete wv[k]; if (wv[k] !== f) wv[k] = f; }
        }
        assert.isAbove(pulls, 1, "fixture: the reading had begun");
        assert.equal(marks, 0, "no page is marked");
        assert.isUndefined((await had.objs).sections);
    });

    it("the figures do not wait for the sections, and a late pass of theirs takes no section away", async function () {
        const { v, doc } = page(), full = await wv._wvPrevFigObjs(reader), figures = { figures: full.figures, tables: full.tables, equations: full.equations }, kinds = () => Array.from(doc.querySelectorAll(".wv-olv-mark"), (m) => m.getAttribute("data-kind")).sort();
        assert.deepEqual(kinds(), ["figure", "section"], "fixture");
        assert.isTrue(await wv._wvOlvMarksIn(reader, v, figures));
        assert.deepEqual(kinds(), ["figure", "section"], "drawn already: they stay");
        wv._wvOlvMarksClearIn(doc);
        try {
            // Known already, not drawn yet.
            assert.isTrue(await wv._wvOlvMarksIn(reader, v, figures));
            assert.deepEqual(kinds(), ["figure"], "the figures at once");
        }
        finally { await wv._wvOlvMarks(reader); }
        assert.deepEqual(kinds(), ["figure", "section"], "then both");
    });

    // MJT 2026-12-30 12:41, a paper of his: "Appendix A" in the PDF's own blue, with the PDF's own link.
    it("words with the PDF's own colour and link: dark amber letters, no second link, the mark, the count, the preview", async function () {
        const path = PathUtils.join(PathUtils.tempDir, "wv-sections-own-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf(true));
        const att2 = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        const rd = await wvT.openReaderTab(att2.id);
        try {
            const ir2 = Cu.waiveXrays(rd._internalReader), v = () => ir2._primaryView, W = () => v()._iframeWindow, idoc2 = rd._iframeWindow.document;
            assert.ok(await wvT.waitFor(() => { try { return W().PDFViewerApplication.pdfViewer.pagesCount === 3; } catch (e) { return false; } }, 30000), "the PDF");
            const layer = () => W().document.querySelector(".wv-olv-marks");
            assert.ok(await wvT.waitFor(() => !!W().document.querySelector(".wv-olv-mark[data-kind=section]"), 30000), "the heading's mark");
            const o = layer()._wvOlvM.marked.find((x) => x.kind === "section"), b = o.refs[0].boxes[0], pg = W().PDFViewerApplication.pdfViewer._pages[0];
            assert.equal(o.label, "Appendix A. Proofs");
            assert.equal(o.page, 2);
            assert.isBelow(Math.abs(b[1] - OWN[0]), 3, "the blue words");
            const over = () => Array.from((v()._pdfPages[0] || {}).overlays || []).filter((q) => q.type === "internal-link" && q.position && Array.from(q.position.rects).some((z) => z[0] < b[3] && z[2] > b[1] && z[1] < b[4] && z[3] > b[2]));
            assert.ok(await wvT.waitFor(() => over().length > 0, 20000), "the PDF's own link");
            assert.lengthOf(over(), 1);
            assert.isNotOk(over()[0]._wvOlvLink, "it is the PDF's");
            // Zotero 10 cannot colour the letters: a box over them (outline-marks.ts).
            if (pg.setTextColorRegions) {
                const seen = () => {
                    const c = pg.div.querySelector("canvas"), k = c.width / pg.div.clientWidth, p = pg.viewport.convertToViewportPoint(b[1], b[4]), q = pg.viewport.convertToViewportPoint(b[3], b[2]);
                    const d = c.getContext("2d").getImageData(Math.round(p[0] * k), Math.round(p[1] * k), Math.round((q[0] - p[0]) * k), Math.round((q[1] - p[1]) * k)).data, n = { blue: 0, amber: 0 };
                    // The smoothed edge of an amber letter on white may be bluish; its red is never under the amber's own, 138.
                    for (let i = 0; i < d.length; i += 4) { if (d[i] < 110 && d[i + 2] > d[i] + 40) n.blue++; else if (d[i] > d[i + 2] + 80) n.amber++; }
                    return n;
                };
                assert.ok(await wvT.waitFor(() => { const n = seen(); return n.amber > 20 && !n.blue; }, 15000), "amber letters, none blue: " + JSON.stringify(seen()));
            }
            if (typeof v()._openOverlayPopup === "function") {
                const popup = () => ir2._state.primaryViewOverlayPopup;
                assert.ok(await wvT.waitFor(() => { if (popup() && popup().image) return true; if (!popup()) v()._openOverlayPopup(over()[0]); return false; }, 15000, 500), "the preview, with its picture");
                assert.equal(popup().type, "internal-link");
                assert.equal(popup().destinationPosition.pageIndex, 2);
                v()._onSetOverlayPopup(null);
            }
            ir2.toggleSidebar(true);
            ir2.setSidebarView("outline");
            const line = () => Array.from(idoc2.querySelectorAll(".wv-outline-row")).find((x) => x.querySelector(".wv-outline-label").textContent.startsWith("Appendix A"));
            assert.ok(await wvT.waitFor(() => !!line() && !!count(line()), 30000), "the count on its line");
            assert.equal(count(line()).textContent, "1");
        }
        finally {
            try { wvT.closeReaderTab(rd); } catch (e) {}
            await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
            await wvT.erase(att2);
        }
    });

    /** Where a thing is in the reader's frame: an element of reader.html or of the pdf.js page, or a box of the PDF ([page, x1, y1, x2, y2]). */
    const whereIs = (x) => {
        if (!Array.isArray(x) && x.ownerDocument === idoc) return x.getBoundingClientRect();
        const { app, v } = page(), f = v._iframeWindow.frameElement.getBoundingClientRect();
        if (!Array.isArray(x)) { const r = x.getBoundingClientRect(); return { left: f.left + r.left, top: f.top + r.top, right: f.left + r.right, bottom: f.top + r.bottom }; }
        const pg = app.pdfViewer._pages[x[0]], d = pg.div.getBoundingClientRect(), p = pg.viewport.convertToViewportPoint(x[1], x[4]), q = pg.viewport.convertToViewportPoint(x[3], x[2]), l = f.left + d.left + pg.div.clientLeft, t = f.top + d.top + pg.div.clientTop;
        return { left: l + p[0], top: t + p[1], right: l + q[0], bottom: t + q[1] };
    };
    const AMBER = (r, g, b) => r > b + 60 && r > g + 15 && g > b;
    /** A picture of the reader (`part`: left, top, width, height in it), and what was measured; only when WV_TEST_OUT names a folder. It must hold
     *  each of `holds` ([name, thing, colour?]): inside it, drawn, and in its colour. */
    async function shot(name, says, part, holds) {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "sections-shots"); } catch (e) {}
        if (!dir) return;
        // The reader's own frame: the item pane's attachment preview is a reader.html too (attachmentPreview.js), and comes first in the window.
        const win = reader._window, frame = reader._iframe, f = frame.getBoundingClientRect(), [l, t, w, h] = part || [0, 0, Math.min(1000, f.width), Math.min(420, f.height)], K = 2;
        assert.isTrue(f.width + 1 >= l + w && f.height + 1 >= t + h, name + ": within the reader: " + [f.width, f.height, l, t, w, h].join());
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"), g = c.getContext("2d"), b = wvT.budget(10000);
        let wrong = [];
        for (;;) {
            const bmp = await wvT.picture(win, new win.DOMRect(f.left + l, f.top + t, w, h), K);
            c.width = bmp.width; c.height = bmp.height;
            g.drawImage(bmp, 0, 0);
            wrong = holds.flatMap(([what, thing, colour]) => {
                const r = whereIs(thing), at = [r.left - l, r.top - t, r.right - l, r.bottom - t];
                if (at[0] < 0 || at[1] < 0 || at[2] > w + 0.5 || at[3] > h + 0.5 || at[2] - at[0] < 2 || at[3] - at[1] < 2) return [what + " is not in the picture: " + at.map(Math.round).join()];
                const d = g.getImageData(Math.round(at[0] * K), Math.round(at[1] * K), Math.round((at[2] - at[0]) * K), Math.round((at[3] - at[1]) * K)).data, seen = new Set();
                let n = 0;
                for (let i = 0; i < d.length; i += 4) { seen.add([d[i], d[i + 1], d[i + 2]].join()); if (colour && colour(d[i], d[i + 1], d[i + 2])) n++; }
                return seen.size < 4 ? [what + " is not drawn"] : colour && n < 20 ? [what + " has not its colour: " + n + " pixels"] : [];
            });
            if (!wrong.length || b.over()) break;
            await wvT.sleep(90);
        }
        const file = PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0]);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(file + ".png", Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0)));
        if (says) await IOUtils.writeUTF8(file + ".json", JSON.stringify(says));
        assert.deepEqual(wrong, [], name);
    }
    /** A line of the Outline tab, whole: for `shot`. */
    const lineOf = (r) => [["the title", r.querySelector(".wv-outline-label")], ["the count", count(r)], ["the count's mark", count(r).querySelector("svg"), AMBER], ["the page number", r.querySelector(".wv-outline-page")]];
    const LONG = "2.4.1. Methods for the impact of drops on incompressible viscoelastic substrates of finite thickness";
    /** `fn` while the section's line has a long title, a count of three figures and a page of four. */
    const asLong = async (fn) => {
        const r = row(TITLE), its = [r.querySelector(".wv-outline-label"), count(r).querySelector("span"), r.querySelector(".wv-outline-page")], had = its.map((x) => x.textContent);
        try { [LONG, "128", "1234"].forEach((x, i) => { its[i].textContent = x; }); await fn(r); }
        finally { had.forEach((x, i) => { its[i].textContent = x; }); }
    };

    // Pictures for the design review: only when WV_TEST_OUT names a folder (.claude/rules/tests.md), as
    // <WV_TEST_OUT>/sections-shots/<what>-<light|dark>-<width of the sidebar>-z<major>.png.
    it("pictures of the page and of the Outline tab, light and dark, normal and narrowest (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "sections-shots"); } catch (e) {}
        if (!dir) return;
        await front();
        const win = reader._window, DARK = "ui.systemUsesDarkTheme", had = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null;
        const kinds = ["section", "figure"], tile = (v) => idoc.querySelector(".wv-olv-tab[data-view=" + v + "]"), wide = idoc.documentElement.clientWidth, high = idoc.documentElement.clientHeight;
        try {
            for (const v of kinds) if (!tile(v).hasAttribute("data-selected")) tile(v).click();
            wv._wvOutlineSetAllExpanded(reader, idoc, true);
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 5000, 50), tone);
                for (const w of [240, 180]) {
                    ir.setSidebarWidth(w);
                    assert.ok(await wvT.waitFor(() => tree().querySelectorAll(".wv-olv-named").length >= 2, 8000), "the counts");
                    await wvT.sleep(800);   // fixed-wait: layout, the theme's repaint and the page's letters
                    const part = [0, 0, w + 20, Math.min(420, high)];
                    await shot("outline-" + tone + "-" + w, null, part, lineOf(row(TITLE)));
                    await asLong((r) => shot("outline-long-title-" + tone + "-" + w, null, part, lineOf(r)));
                }
                ir.setSidebarWidth(240);
                const { app, doc } = page(), o = section(), words = o.refs[0].boxes[0], heading = [o.page, ...o.rect];
                for (const [name, box] of [["words", words], ["heading", heading]]) {
                    const pg = app.pdfViewer._pages[box[0]];
                    // The sidebar's new width moves the page a moment later (seen on Zotero 10): scrolled again until it stays in view.
                    for (const till = wvT.budget(15000); ;) {
                        app.pdfViewer.container.scrollTop = pg.div.offsetTop + pg.viewport.convertToViewportPoint(0, box[4])[1] - 120;
                        await wvT.waitFor(() => pg.renderingState === 3, 10000);
                        await wvT.sleep(1200);   // fixed-wait: the reader colours the letters after the page is drawn
                        const r = whereIs(box);
                        if ((r.top > 45 && r.bottom < Math.min(420, high)) || till.over()) break;
                    }
                    await shot("page-" + name + "-" + tone + "-240", null, [240, 0, wide - 240, Math.min(420, high)], name === "words" ? [["the section's words", words, AMBER]]
                        : [["the heading", heading], ["its mark", doc.querySelector(".wv-olv-mark[data-kind=section]"), AMBER]]);
                }
            }
        }
        finally {
            if (had === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had);
            ir.setSidebarWidth(240);
        }
    });
});
