/* global describe, it, before, after, assert, Zotero, Components, Services, PathUtils, IOUtils, wvT */

// The words that name a figure, a table, an equation or a section in their colour on Zotero 10, whose reader colours no letter: the letters are
// laid over the page's own (src/lib/letter-ink.ts, outline-marks.ts _wvOlvLay, preview-live.ts _wvPlLay; branch z10ink369, 2026-12-30). What
// is measured is the window as drawn: the paper beside a word and behind it, the letters. On Zotero 11 the reader colours letters itself, and
// only a scan's words (a picture, their text unseen over it: the fourth page and the fifth) have theirs laid.
//
// The page is written here: the four kinds in black and in a link's blue, one in the author's red, one on a tinted panel, one over a picture.
// The objects are made up too, handed to the marks in place of what the structure data says.

describe("Weavero \u2014 the words' colour where the reader colours no letter (Zotero 10, a scan)", function () {
    this.timeout(240000);
    const Cu = Components.utils, KINDS = ["figure", "table", "equation", "section"], TEXT = { figure: "figure 2", table: "table 3", equation: "equation (4)", section: "Section 5" }, WIDE = { figure: 36, table: 33.4, equation: 57, section: 44.5 };
    const INK = { figure: ["#b5305f", "#f58fb0"], table: ["#33691e", "#93cf6b"], equation: ["#6a2fb5", "#c4a5ff"], section: ["#ad4a00", "#fbbf24"] };
    const THEMES = { light: null, sepia: { id: "wv-s", label: "s", background: "#F4ECD8", foreground: "#5B4636" }, dark: { id: "wv-d", label: "d", background: "#2E3440", foreground: "#D8DEE9" } };
    /** [name, kind, x, y] of the words that get their colour, and of those that keep their own. */
    const WORDS = /** @type {any[][]} */ ([...KINDS.map((k, i) => ["black", k, 72, 640 - 20 * i]), ...KINDS.map((k, i) => ["blue", k, 300, 640 - 20 * i]), ["panel", "equation", 72, 540]]), KEPT = [["red", "table", 300, 540], ["picture", "section", 72, 500]], MANY = 120;
    /** On the second page: a bold made by printing the word twice, a word on a box the author highlighted. */
    const TWICE = /** @type {any[][]} */ ([["bold", "equation", 72, 640], ["marked", "table", 300, 640]]);
    /** There too, a word between two lines set tight, their letters coming into its box. */
    const TIGHT = ["tight", "figure", 72, 560];
    /** Words whose box ends with their own small pieces: [text, kind, x, y, width, the lowest and the highest of its letters over the line]. */
    const EDGES = /** @type {any[][]} */ ([["figure 2", "figure", 200, 600, 38, -2.2, 7.3], ["\u00c9quation (4)", "equation", 200, 580, 58, -2.2, 9.3], ["Fig. 2,", "figure", 200, 560, 32, -2.2, 7.3], ["Table 2,", "table", 200, 540, 40, -1.5, 7.3]]);
    /** The region the plugin makes of a box is a point higher and lower. */
    const edgeBox = (/** @type {any[]} */ [, , x, y, w, lo, hi]) => [1, x, y + lo + 1, x + w, y + hi - 1];
    /** @param {any[]} word */
    const boxOf = ([, k, x, y]) => [0, x, y - 2.5, x + WIDE[k], y + 8];
    /** A scan's words, black on a grained paper: the whole of the fourth page, a strip of the fifth ([x, y, width, height], points). */
    const SCANS = [[0, 0, 612, 792], [60, 560, 320, 120]], SCANNED = /** @type {any[][]} */ (KINDS.map((k, i) => ["scan", k, 72, 640 - 20 * i]));
    let wv, reader, ir, att, objs, themes;

    /** The picture of a scan as a PDF's object: grey, two pixels a point. */
    function scan(/** @type {any[]} */ [X, Y, W, H]) {
        const c = wvT.win().document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"), w = 2 * W, h = 2 * H;
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = "#f4f4f4"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#202020"; g.font = "20px Helvetica, Arial, 'Liberation Sans', sans-serif";
        for (const [, k, x, y] of SCANNED) g.fillText(TEXT[k], 2 * (x - X), 2 * (Y + H - y), 2 * WIDE[k]);
        const d = g.getImageData(0, 0, w, h).data, hex = [];
        for (let i = 0; i < w * h; i++) hex.push(Math.max(0, Math.min(255, d[4 * i] + (i * 7919) % 9 - 4)).toString(16).padStart(2, "0"));
        const t = hex.join("") + ">";
        return "<< /Type /XObject /Subtype /Image /Width " + w + " /Height " + h + " /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length " + t.length + " >>\nstream\n" + t + "\nendstream";
    }

    function pdf() {
        const text = (x, y, s, rg = "0 g") => rg + " BT /F1 10 Tf " + x + " " + y + " Td (" + s.replace(/[()\\]/g, "\\$&").replace("\u00c9", "\\311") + ") Tj ET 0 g\n";
        let one = text(72, 740, "WV-TEST words") + "0.82 0.88 0.98 rg 60 530 90 22 re f\n";
        for (let i = 0; i < 24; i++) one += (0.15 + 0.7 * ((i * 7) % 10) / 10).toFixed(2) + " g " + (60 + 4 * i) + " 490 4 24 re f\n";
        for (const [n, k, x, y] of [...WORDS, ...KEPT]) one += text(x, y, TEXT[k], n === "blue" ? "0 0 1 rg" : n === "red" ? "0.8 0 0 rg" : "0 g");
        const two = text(72, 700, "Appendix A holds more.") + "1 0.95 0.45 rg 285 632 70 22 re f\n" + text(72, 640, TEXT.equation) + text(72.35, 640, TEXT.equation) + text(300, 640, TEXT.table) + text(72, 569, "gypq,jgyp") + text(72, 560, TEXT.figure) + text(72, 551, "bdfhkltbdh") + EDGES.map(([s, , x, y]) => text(x, y, s)).join("");
        let three = "";
        for (let i = 0; i < MANY; i++) three += text(60 + 80 * (i % 6), 740 - 30 * Math.floor(i / 6), "figure 2");
        const o = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Count 5 /Kids [4 0 R 6 0 R 8 0 R 10 0 R 12 0 R] >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        const scans = SCANS.map(([x, y, w, h], i) => "q " + w + " 0 0 " + h + " " + x + " " + y + " cm /S" + i + " Do Q\n3 Tr\n" + SCANNED.map(([, k, a, b]) => text(a, b, TEXT[k])).join(""));
        [one, two, three, ...scans].forEach((t, i) => { o.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> /XObject << /S0 14 0 R /S1 15 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R >>", "<< /Length " + t.length + " >>\nstream\n" + t + "endstream"); });
        o.push(...SCANS.map((s) => scan(s)));
        let body = "%PDF-1.4\n", x = "xref\n0 " + (o.length + 1) + "\n0000000000 65535 f \n";
        o.forEach((s, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + s + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (o.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    const pv = () => ir._primaryView, app = () => pv()._iframeWindow.PDFViewerApplication, pages = () => app().pdfViewer._pages, D = () => pv()._iframeWindow.document;
    const native = () => !!pages()[0].setTextColorRegions;
    const host = (n = 0) => pages()[n].div.querySelector(".canvasWrapper > .wv-olv-letters"), laid = (n = 0) => (host(n) ? Array.from(host(n).children) : []);
    const drawn = (n = 0) => pages()[n].renderingState === 3 && laid(n).length > 0 && host(n).hasAttribute("data-wv-of");   // whole
    const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (c) => c.map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
    /** Can one of the two colours of kind `k` be read on `paper`? Else the word keeps its own. */
    const readable = (/** @type {string} */ k, /** @type {string} */ paper, seen = (/** @type {number[]} */ c) => c) => INK[k].some((c) => ratio(rgb(c), rgb(paper)) >= 4.5 && ratio(seen(rgb(c)), seen(rgb(paper))) >= 4.5);
    /** Zotero 11's tint over a link whose letters it could not colour (reader page.js _pushOverlays). */
    const tinted = (/** @type {number[]} */ c, /** @type {boolean} */ dark) => c.map((v, i) => { const t = [118, 198, 255][i]; return dark ? 0.6 * v + 0.4 * Math.max(v, t) : v * (0.9 + 0.1 * t / 255); });
    /** Where the frame of the reader, and of the PDF, begins in the window. */
    const readerAt = () => { const r = reader._iframe.getBoundingClientRect(); return [r.left, r.top]; };
    const pdfAt = () => { const [x, y] = readerAt(), r = pv()._iframeWindow.frameElement.getBoundingClientRect(); return [x + r.left, y + r.top]; };
    /** A box of the PDF ([page, x1, y1, x2, y2]) in the window: left, top, width, height. */
    const place = (b) => { const pg = pages()[b[0]], d = pg.div.getBoundingClientRect(), p = pg.viewport.convertToViewportPoint(b[1], b[4]), q = pg.viewport.convertToViewportPoint(b[3], b[2]), [x, y] = pdfAt(); return [x + d.left + pg.div.clientLeft + p[0], y + d.top + pg.div.clientTop + p[1], q[0] - p[0], q[1] - p[1]]; };
    /** The window as drawn there: the paper beside (the 5 pixels before the word), the paper behind, the letters. */
    async function seen(/** @type {any[]} */ [l, t, w, h]) {
        const f = reader._iframe.getBoundingClientRect();   // a preview may stand over the PDF's own frame
        assert.ok(l + w <= f.right && t + h <= f.bottom && t >= f.top, "fixture: in sight, " + [l, t, w, h].map(Math.round) + " in " + [f.left, f.top, f.right, f.bottom].map(Math.round));
        const win = reader._window, x = Math.floor(l) - 7, y = Math.floor(t), W = Math.ceil(l + w) - x, H = Math.ceil(t + h) - y, bmp = await wvT.picture(win, new win.DOMRect(x, y, W, H), 1);
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const K = bmp.width / W, of = (a, b) => {
            const d = g.getImageData(a, 0, b - a, bmp.height).data, n = new Map(), all = [];
            for (let i = 0; i < d.length; i += 4) { const p = [d[i], d[i + 1], d[i + 2]]; all.push(p); n.set(p.join(), (n.get(p.join()) || 0) + 1); }
            return { paper: [...n].sort((p, q) => q[1] - p[1])[0][0].split(",").map(Number), all };
        };
        const beside = of(0, Math.round(5 * K)), on = of(Math.round(7 * K), bmp.width), far = (p) => p.reduce((s, v, i) => s + (v - on.paper[i]) ** 2, 0), letters = on.all.sort((p, q) => far(q) - far(p))[0];
        return { beside: hex(beside.paper), behind: hex(on.paper), letters: hex(letters), contrast: Math.round(100 * ratio(letters, on.paper)) / 100 };
    }
    /** How many pixels of that part of the window are (nearly) black. */
    async function dark(/** @type {any[]} */ [l, t, w, h]) {
        const f = reader._iframe.getBoundingClientRect();   // a preview may stand over the PDF's own frame
        assert.ok(l + w <= f.right && t + h <= f.bottom, "fixture: in sight");
        const win = reader._window, bmp = await wvT.picture(win, new win.DOMRect(l, t, w, h), 1), c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) < 70) n++;
        return n;
    }
    async function theme(name) {
        pv().setLightTheme(null); pv().setDarkTheme(null);
        const t = THEMES[name] && Cu.cloneInto(THEMES[name], pv()._iframeWindow);
        if (name === "dark") pv().setDarkTheme(t); else pv().setLightTheme(t);
        pv().setColorScheme(name === "dark" ? "dark" : "light");
        const want = (THEMES[name] || { background: "null" }).background, at = () => String((pv()._iframeWindow.theme || { background: "null" }).background);
        assert.ok(await wvT.waitFor(() => at() === want && (native() || drawn() && String(host().getAttribute("data-wv-of")).startsWith(name === "dark" ? "1" : "0")), 20000, 50), name + ": drawn, its words laid; " + at());
        await wvT.sleep(300);   // fixed-wait: the window's own paint
    }
    const outDir = () => { try { if (Services.env.exists("WV_TEST_OUT")) return PathUtils.join(Services.env.get("WV_TEST_OUT"), "letter-ink-shots"); } catch (e) {} return ""; };
    async function shot(/** @type {string} */ name, /** @type {any[]} */ [l, t, w, h], K = 2) {
        const dir = outDir();
        if (!dir) return;
        const win = reader._window, bmp = await wvT.picture(win, new win.DOMRect(l, t, w, h), K), c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0)));
    }
    const note = async (name, says) => { const dir = outDir(); if (dir) { await IOUtils.makeDirectory(dir, { ignoreExisting: true }); await IOUtils.writeUTF8(PathUtils.join(dir, name + ".json"), JSON.stringify(says, null, 1)); } };
    /** The preview of a link to the words of page `n`, from page 1's first line. */
    async function preview(n) {
        const rwin = reader._iframeWindow, dest = { pageIndex: n, rects: [[72, 660, 72, 660]] };
        wv._wvPlWire(reader, pv());
        const pic = Cu.waiveXrays(await pv()._pdfRenderer.renderPreviewPage(Cu.cloneInto(dest, rwin)));
        pv()._onSetOverlayPopup(Cu.cloneInto({ type: "internal-link", source: "annotation", position: { pageIndex: 0, rects: [[72, 737, 140, 750]] }, destinationPosition: dest, rect: Array.from(pv().getClientRect(Cu.cloneInto([72, 737, 140, 750], rwin), 0)).map(Number), image: String(pic.image), width: pic.width, height: pic.height, x: pic.x, y: pic.y }, rwin));
    }
    const part = () => place([0, 60, 485, 380, 660]);
    async function zoom(scale) {
        // A reader just open sets its own zoom a moment after its first page is drawn: once more then (opening374: the marks no longer take that moment).
        const v = app().pdfViewer, had = () => Math.abs(v.currentScale - scale) < 0.01;
        let sets = 0;
        const set = () => { sets++; v.currentScale = scale; v.container.scrollTop = 0; };
        set();
        const ok = await wvT.waitFor(() => { if (!had()) set(); return had() && pages()[0].renderingState === 3 && Math.abs(pages()[0].viewport.scale / (96 / 72) - scale) < 0.01; }, 15000);
        assert.ok(ok, "the zoom " + scale + ": " + v.currentScale + ", page 1 in state " + pages()[0].renderingState + ", set " + sets + " times");
        if (sets > 1) await note("zoom-set-again", { scale, sets });
        await wvT.sleep(500);   // fixed-wait: the drawing's end
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOlvLay", "_wvPlLay", "_wvOlvMarks", "_wvPrevFigObjs"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-ink-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        const ref = (b) => ({ page: b[0], rect: b.slice(1), boxes: [b], text: "" }), one = (k) => ({ kind: k, num: "1", label: TEXT[k], title: "", caption: TEXT[k], page: 1, rect: [72, 300 - 40 * KINDS.indexOf(k), 200, 310 - 40 * KINDS.indexOf(k)], pic: null, path: "", body: [], refs: [...WORDS, ...KEPT].filter((x) => x[1] === k).map((x) => ref(boxOf(x))) });
        const [f, t, e, s] = KINDS.map(one);
        for (const x of TWICE) (x[1] === "table" ? t : e).refs.push(ref([1, ...boxOf(x).slice(1)]));
        f.refs.push(ref([1, ...boxOf(TIGHT).slice(1)]));
        for (const x of EDGES) [f, t, e][KINDS.indexOf(x[1])].refs.push(ref(edgeBox(x)));
        for (const n of [3, 4]) for (const x of SCANNED) [f, t, e, s][KINDS.indexOf(x[1])].refs.push(ref([n, ...boxOf(x).slice(1)]));
        for (let i = 0; i < MANY; i++) { const x = 60 + 80 * (i % 6), y = 740 - 30 * Math.floor(i / 6); f.refs.push(ref([2, x, y - 2.5, x + 36, y + 8])); }
        objs = { figures: [f], tables: [t], equations: [e], sections: [s] };
        wv._wvPrevFigObjs = async () => objs;
        reader = await wvT.openReaderTab(att.id);
        ir = Cu.waiveXrays(reader._internalReader);
        assert.ok(await wvT.waitFor(() => { try { return app().pdfViewer.pagesCount === 5 && pages()[0].renderingState === 3; } catch (er) { return false; } }, 30000), "the PDF");
        themes = [pv()._lightTheme, pv()._darkTheme, pv()._forcedColorScheme];
        await wv._wvOlvMarks(reader);
        await zoom(1);
    });
    after(async function () {
        delete wv._wvPrevFigObjs;
        try { pv().setLightTheme(themes[0] || null); pv().setDarkTheme(themes[1] || null); pv().setColorScheme(themes[2] || null); wvT.closeReaderTab(reader); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        await wvT.erase(att);
    });

    it("a scan's words, light and dark, on the page and in a preview: their letters laid on both Zoteros, the paper the scan's own", async function () {
        const says = {}, near = (a, b) => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i]))), idoc = () => reader._iframeWindow.document, letters = () => Array.from(idoc().querySelectorAll(".preview-popup .wv-prevlive-letters > canvas"));
        try {
            for (const name of ["light", "dark"]) for (const n of [3, 4]) {
                await zoom(1);
                await theme(name);
                app().pdfViewer.currentScale = 2;
                app().pdfViewer.container.scrollTop = pages()[n].div.offsetTop + 200;
                assert.ok(await wvT.waitFor(() => pages()[n].renderingState === 3 && !!host(n) && host(n).hasAttribute("data-wv-of"), 20000), name + " " + n + ": read, " + laid(n).length);
                if (native()) assert.lengthOf(Array.from(pages()[n].coloredTextRegions || []), 0, "fixture: the reader coloured none of them");
                await wvT.sleep(500);   // fixed-wait: the drawing's end, the window's own paint
                await shot("scan-" + name + "-" + n, place([n, 60, 570, 380, 660]), 2);
                let kept = 0, plain = 0;
                for (const x of SCANNED) {
                    const at = () => place([n, ...boxOf(x).slice(1)]), got = await seen(at()), who = [name, n, x[1]].join(" ");
                    host(n).style.display = "none";
                    const own = await seen(at());   // Zotero 11 tints a link whose letters it cannot colour: that is there without ours too
                    host(n).style.display = "";
                    says[who] = { ...got, ownPaper: own.behind };
                    assert.isAtMost(near(got.behind, own.behind), 8, who + " " + JSON.stringify(says[who]));   // its grain
                    // Between light and dark (Zotero's dark page over a small picture) neither colour may be readable: its own then.
                    // Under Zotero 11's tint as well; a preview has none.
                    if (!readable(x[1], own.beside)) plain++;
                    if (!readable(x[1], own.beside, native() ? (c) => tinted(c, name === "dark") : undefined)) { kept++; assert.equal(got.letters, own.letters, who + " keeps its own"); continue; }
                    assert.isAtLeast(got.contrast, 4.5, who + " " + JSON.stringify(got));
                    assert.isBelow(Math.min(...INK[x[1]].map((c) => near(got.letters, c))), 32, who + " " + JSON.stringify(got));
                }
                assert.equal(laid(n).length, SCANNED.length - kept, name + " " + n + " " + JSON.stringify(says));
                if (name === "light" || (n === 3 && !native())) assert.equal(kept, 0, "all of them there");
                await zoom(1);
                await preview(n);
                try {
                    assert.ok(await wvT.waitFor(() => letters().length === SCANNED.length - plain, 15000), name + " " + n + ": in the preview, " + letters().length);
                    assert.isNull(idoc().querySelector(".wv-prevlive-inks, .wv-prevlive-tints"), "no box, no tint of a link under them");
                    await wvT.sleep(300);   // fixed-wait: the window's own paint
                    const [x, y] = readerAt(), r = idoc().querySelector(".preview-popup").getBoundingClientRect();
                    await shot("scan-preview-" + name + "-" + n, [x + r.left, y + r.top, r.width, r.height], 2);
                }
                finally { pv()._onSetOverlayPopup(null); }
            }
        }
        finally { await note("scan", says); await zoom(1); await theme("light"); }
    });

    it("Zotero 11: the reader's own letters, none laid", async function () {
        if (!native()) this.skip();   // Zotero 10: the cases below
        assert.ok(await wvT.waitFor(() => Array.from(pages()[0].coloredTextRegions || []).length >= 8, 15000), "the reader colours them");
        // An ordinary page, every user's: the third. The letters' box is put in the page before anything is read: never there, nothing was.
        const V = pv()._iframeWindow, box = app().pdfViewer.container, div = pages()[2].div, all = () => pages()[2].renderingState === 3 && Array.from(pages()[2].coloredTextRegions || []).length >= MANY;
        let boxes = 0, readings = 0, last = wv._wvOlvLaid;
        const mo = new V.MutationObserver(Cu.exportFunction((list) => { for (const m of Array.from(list)) for (const el of Array.from(m.addedNodes)) if (el.classList && el.classList.contains("wv-olv-letters")) boxes++; }, V));
        mo.observe(div, Cu.cloneInto({ childList: true, subtree: true }, V));
        Object.defineProperty(wv, "_wvOlvLaid", { configurable: true, enumerable: true, get: () => last, set: (v) => { last = v; if (v.page === 2) readings++; } });
        const there = async (what) => {
            box.scrollTop = div.offsetTop;
            assert.ok(await wvT.waitFor(all, 30000), what + ": the reader coloured all its words");
            await wvT.sleep(700);   // fixed-wait: longer than a reading would take to begin
            assert.deepEqual([boxes, readings, div.querySelectorAll(".wv-olv-letters").length], [0, 0, 0], what + ": no box, no reading");
        };
        try {
            await there("as opened");
            for (const name of ["dark", "sepia", "light"]) { await theme(name); await there(name); }
            for (const scale of [2, 4, 1]) { app().pdfViewer.currentScale = scale; await there(scale * 100 + " %"); }
            for (let i = 0; i < 10; i++) { box.scrollTop += 60; await wvT.sleep(60); /* fixed-wait: a scroll's own pace */ }
            await there("after a scroll");
            await wv._wvOlvMarks(reader);
            await there("another pass");
        }
        finally {
            mo.disconnect();
            delete wv._wvOlvLaid;
            if (last) wv._wvOlvLaid = last;
            await zoom(1);
        }
    });

    it("the four kinds on Zotero's light, sepia and dark pages: the paper behind is the paper beside, the letters at least 4.5:1, in their colour", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        const says = {};
        try {
            for (const scale of [1, 2]) {
                await zoom(scale);
                for (const name of ["light", "sepia", "dark"]) {
                    await theme(name);
                    // All of them in sight: at 200 % those under the first two were under the window's edge.
                    app().pdfViewer.container.scrollTop = pages()[0].div.offsetTop + (792 - 668) * pages()[0].viewport.scale;
                    await wvT.sleep(500);   // fixed-wait: the finer part's drawing, the window's own paint
                    const edge = pv()._iframeWindow.frameElement.getBoundingClientRect().bottom + readerAt()[1], low = place(boxOf(WORDS[WORDS.length - 1]));
                    assert.isBelow(low[1] + low[3], edge, "fixture: the last word in sight");
                    await shot("page-" + name + "-" + scale * 100, part(), scale === 1 ? 4 : 2);
                    assert.isNull(D().querySelector(".wv-olv-says"), "no box");
                    let kept = 0;
                    for (const x of WORDS) {
                        const got = await seen(place(boxOf(x))), who = [name, scale * 100 + " %", x[0], x[1]].join(" "), inks = x[0] === "panel" ? INK[x[1]] : [INK[x[1]][name === "dark" ? 1 : 0]];
                        says[who] = got;
                        assert.equal(got.behind, got.beside, who);
                        if (x[0] === "panel" && !readable(x[1], got.behind)) { kept++; continue; }
                        assert.isAtLeast(got.contrast, 4.5, who + " " + JSON.stringify(got));
                        assert.isBelow(Math.min(...inks.map((c) => Math.max(...rgb(got.letters).map((v, i) => Math.abs(v - rgb(c)[i]))))), 12, who + " " + JSON.stringify(got));
                    }
                    assert.lengthOf(laid(), WORDS.length - kept, name + ": all but the red, the one over the picture, and a panel neither colour can be read on " + JSON.stringify(says));
                    if (name !== "dark") assert.equal(kept, 0);
                }
            }
        }
        finally { await note("page", says); await theme("light"); await zoom(1); }
    });

    it("under a highlight, the selection and what a search found: they are over the letters as over the page's own", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        await theme("light");
        const box = boxOf(WORDS[0]), half = [box[1], box[2], box[1] + 18, box[4]], left = () => place([0, ...half]);
        /** What `on` lays over the word, with the letters and without. */
        const both = async (name) => {
            const over = await seen(left());
            await shot(name + "-after", place([0, 60, 630, 130, 655]), 6);
            host().style.display = "none";
            const own = await seen(left());
            await shot(name + "-before", place([0, 60, 630, 130, 655]), 6);
            host().style.display = "";
            assert.equal(over.behind, own.behind, name + ": the same over the paper");
            assert.notEqual(over.behind, "#ffffff", name + ": fixture, something is there");
            assert.notEqual(over.letters, INK.figure[0], name + ": over the letters too");
            return over;
        };
        const says = {}, shown = async (f) => { assert.ok(await wvT.waitFor(() => !!D().querySelector(".page[data-page-number='1'] .annotationOverlay .overlayRect"), 15000), f + ": shown"); await wvT.sleep(300); /* fixed-wait: the window's own paint */ };
        const none = async (f) => assert.ok(await wvT.waitFor(() => !D().querySelector(".page[data-page-number='1'] .annotationOverlay .overlayRect"), 15000), f + ": gone");
        const ann = await Zotero.Annotations.saveFromJSON(att, /** @type {any} */ ({ key: /** @type {any} */ (Zotero).DataObjectUtilities.generateKey(), type: "highlight", color: "#ffd400", text: "fig", comment: "", pageLabel: "1", sortIndex: "00000|000000|00000", position: { pageIndex: 0, rects: [half] }, tags: [] }));
        try { await shown("highlight"); says.highlight = await both("highlight"); }
        finally { await ann.eraseTx(); }
        await none("highlight");
        const v = pv(), was = v._selectionRanges;
        v._selectionRanges = Cu.cloneInto([{ collapsed: false, position: { pageIndex: 0, rects: [half] } }], v._iframeWindow);
        v._render();
        try { await shown("selection"); says.selection = await both("selection"); }
        finally { v._selectionRanges = was; v._render(); }
        await none("selection");
        const find = (active) => v.setFindState(Cu.cloneInto({ popupOpen: active, active, query: active ? "figure" : "", highlightAll: true, caseSensitive: false, entireWord: false, result: null }, v._iframeWindow));
        find(true);
        try { await shown("search"); app().pdfViewer.container.scrollTop = 0; await wvT.sleep(500); /* fixed-wait: the search's own scroll */ says.search = await both("search"); }
        finally { find(false); }
        await note("under", says);
    });

    it("the preview of a link to that page: the same letters, the same paper", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        const idoc = () => reader._iframeWindow.document, says = {}, letters = () => Array.from(idoc().querySelectorAll(".preview-popup .wv-prevlive-letters > canvas"));
        for (const name of ["light", "sepia", "dark"]) {
            await theme(name);
            await preview(0);
            try {
                assert.ok(await wvT.waitFor(() => letters().length === laid().length, 15000), name + ": the words of the preview, " + letters().length);
                assert.isNull(idoc().querySelector(".wv-prevlive-inks"), "no box");
                await wvT.sleep(300);   // fixed-wait: the window's own paint
                const [x, y] = readerAt(), root = idoc().querySelector(".preview-popup").getBoundingClientRect(), inks = new Set();
                for (const [i, c] of letters().entries()) {
                    const r = c.getBoundingClientRect(), who = name + " preview " + i;
                    if (r.bottom > root.bottom || r.top < root.top || r.right > root.right) continue;   // out of the popup's sight
                    const got = await seen([x + r.left, y + r.top, r.width, r.height]);
                    says[who] = got;
                    assert.equal(got.behind, got.beside, who);
                    assert.isAtLeast(got.contrast, 4.5, who + " " + JSON.stringify(got));
                    // On the pale panel of the dark page, the other of its two colours.
                    const k = KINDS.find((q) => INK[q].some((c, w) => (w === (name === "dark" ? 1 : 0) || got.behind !== THEMES.dark.background.toLowerCase()) && Math.max(...rgb(got.letters).map((n, j) => Math.abs(n - rgb(c)[j]))) < 24));
                    assert.ok(k, who + " in a kind's colour " + JSON.stringify(got));
                    inks.add(k);
                }
                assert.equal(inks.size, 4, name + ": the four kinds " + [...inks]);
                await shot("preview-" + name, [x + root.left, y + root.top, root.width, root.height], 2);
            }
            finally { pv()._onSetOverlayPopup(null); }
            assert.ok(await wvT.waitFor(() => !letters().length, 5000), "gone with the preview");
        }
        await note("preview", says);
        await theme("light");
    });

    it("one reading for each drawing, none in a scroll; the letters go with their page, with the colours, with a turn", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        await zoom(1);
        const said = () => wv._wvOlvLaid;
        let was = said();
        app().pdfViewer.container.scrollTop = 40;
        await wvT.sleep(500);   // fixed-wait: longer than the reader takes to draw after a scroll
        app().pdfViewer.container.scrollTop = 0;
        await wv._wvOlvMarks(reader);
        assert.strictEqual(said(), was, "nothing read again");
        // The document's sections come after its figures: another object, the same words.
        objs = { ...objs };
        await wv._wvOlvMarks(reader);
        await wvT.sleep(200);   // fixed-wait: a pass over the pages would be done
        assert.lengthOf(laid(), WORDS.length, "they stay");
        assert.strictEqual(said(), was, "a page with the same words is not read again");
        pages()[0].reset();
        assert.isNull(D().querySelector(".page[data-page-number='1'] .wv-olv-letters"), "with their page");
        app().pdfViewer.update();
        assert.ok(await wvT.waitFor(() => drawn() && laid().length === WORDS.length, 15000), "back with it");
        app().pdfViewer.pagesRotation = 90;
        assert.ok(await wvT.waitFor(() => drawn() && laid().length === WORDS.length && laid().every((c) => c.height > c.width), 20000), "turned with it");
        app().pdfViewer.pagesRotation = 0;
        assert.ok(await wvT.waitFor(() => drawn() && laid().every((c) => c.width > c.height), 20000), "and back");
        was = wv._wvLooksColors;
        wv._wvLooksColors = () => false;
        try { await wv._wvOlvMarks(reader); assert.isNull(D().querySelector(".wv-olv-letters"), "the colours switched off"); }
        finally { delete wv._wvLooksColors; if (wv._wvLooksColors !== was) wv._wvLooksColors = was; }
        await wv._wvOlvMarks(reader);
        assert.ok(await wvT.waitFor(() => laid().length === WORDS.length, 15000), "on again");
        wv._wvOlvMarksClear(reader);
        assert.isNull(D().querySelector(".wv-olv-letters"), "the plugin's end");
        await wv._wvOlvMarks(reader);
        assert.ok(await wvT.waitFor(() => laid().length === WORDS.length, 15000), "and again");
    });

    it("a page whose picture cannot be read keeps its own letters: no colour, no box", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        const cv = pages()[0].canvas, w = cv.width;
        try {
            host().remove();
            cv.width = 0;
            const e = Cu.cloneInto({ pageNumber: 1 }, pv()._iframeWindow);
            app().eventBus.dispatch("pagerendered", e);
            await wvT.sleep(200);   // fixed-wait: an answer would have come
            assert.isNull(D().querySelector(".wv-olv-says"), "no box");
            assert.isNull(host(), "no letter");
        }
        finally { cv.width = w; pages()[0].reset(); app().pdfViewer.update(); }
        assert.ok(await wvT.waitFor(() => drawn() && laid().length === WORDS.length, 15000), "drawn anew");
    });

    it("a word printed twice at one place, a word on a box the author highlighted", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        const says = {};
        for (const name of ["light", "sepia", "dark"]) {
            await zoom(1);
            await theme(name);
            app().pdfViewer.currentScale = 2;
            app().pdfViewer.container.scrollTop = pages()[1].div.offsetTop + 200;
            assert.ok(await wvT.waitFor(() => drawn(1), 20000), name + ": the second page");
            await wvT.sleep(500);   // fixed-wait: the drawing's end, the window's own paint
            for (const x of TWICE) says[name + " " + x[0]] = await seen(place([1, ...boxOf(x).slice(1)]));
            says[name + " laid"] = laid(1).length;
            await shot("edges-" + name, place([1, 190, 532, 265, 615]), 6);
            if (name === "light") for (const x of EDGES) {
                const left = await dark(place([1, x[2] - 2, x[3] - 4, x[2] + x[4] + 2, x[3] + 11]));
                assert.equal(left, 0, x[0] + ": nothing of it is black still");
            }
            await shot("tight-" + name, place([1, 66, 545, 130, 582]), 6);
            await shot("twice-" + name, place([1, 60, 625, 370, 660]), 3);
        }
        await note("twice", says);
        await zoom(1);
        await theme("light");
        assert.equal(says["light laid"], 3 + EDGES.length, JSON.stringify(says));
        for (const x of TWICE) {
            const got = says["light " + x[0]];
            assert.equal(got.behind, got.beside, x[0]);
            assert.isAtLeast(got.contrast, 4.5, x[0] + " " + JSON.stringify(got));
        }
        // Where the colour cannot be read on that box, the word keeps its own: legible all the same.
        for (const [k, got] of Object.entries(says)) if (typeof got === "object") assert.equal(got.behind, got.beside, k);
    });

    it("at a large zoom, where pdf.js draws the part in sight once more: one reading for each drawing in a scroll; a word its edge cuts (pictures)", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        const box = () => app().pdfViewer.container, says = { drawings: 0, readings: [], cut: null }, fine = () => Array.from(pages()[2].div.querySelectorAll(".canvasWrapper > canvas")).find((c) => c !== pages()[2].canvas && !c.hidden);
        await zoom(1);
        await theme("light");
        const heard = Cu.exportFunction((e) => { const w = Cu.waiveXrays(e); if (w.pageNumber === 3 && !w.cssTransform) says.drawings++; }, pv()._iframeWindow);
        const first = wv._wvOlvLaid;
        let last = first;
        Object.defineProperty(wv, "_wvOlvLaid", { configurable: true, enumerable: true, get: () => last, set: (v) => { last = v; if (v.page === 2) says.readings.push(v.ms + " ms, " + v.words + " words, " + v.steps + " steps"); } });
        try {
            app().pdfViewer.currentScale = 4;
            box().scrollTop = pages()[2].div.offsetTop + 200;
            assert.ok(await wvT.waitFor(() => drawn(2) && !!fine(), 30000), "the finer part");
            await wvT.sleep(1000);   // fixed-wait: the drawings under way
            app().eventBus.on("pagerendered", heard);
            says.readings.length = 0;
            for (let i = 0; i < 40; i++) { box().scrollTop += 60; await wvT.sleep(60); /* fixed-wait: a scroll's own pace */ }
            await wvT.sleep(1000);   // fixed-wait: the drawings under way
            app().eventBus.off("pagerendered", heard);
            const n = [...says.readings];
            // A word the finer part's edge cuts, brought into sight and taken before pdf.js draws again, and after.
            for (let i = 0; i < 60 && !says.cut; i++) {
                box().scrollTop = pages()[2].div.offsetTop + 200 + 37 * i;
                await wvT.sleep(400);   // fixed-wait: that part drawn
                const f = fine() && fine().getBoundingClientRect(), v = box().getBoundingClientRect();
                const w = f && laid(2).map((c) => c.getBoundingClientRect()).find((r) => r.left > v.left && r.right < v.right - 20 && ((r.top < f.bottom - 4 && r.bottom > f.bottom + 4) || (r.top < f.top - 4 && r.bottom > f.top + 4)));
                if (!w) continue;
                const by = w.top - v.top - 150, [x, y] = pdfAt(), at = () => [x + Math.max(v.left, w.left - 60), y + v.top + 110, Math.min(w.width + 120, v.right - w.left), w.height + 80];
                box().scrollTop += by;
                await shot("cut-now", at(), 2);
                await wvT.sleep(1500);   // fixed-wait: drawn again
                await shot("cut-then", at(), 2);
                says.cut = { scrolled: Math.round(by), inSightBefore: w.top >= v.top && w.bottom <= v.bottom };
            }
            says.readings = n;
        }
        finally {
            delete wv._wvOlvLaid;
            wv._wvOlvLaid = last;
            app().eventBus.off("pagerendered", heard);
            await note("scroll", says);
            await zoom(1);
        }
        Zotero.debug("[Weavero test] the letters in a scroll: " + JSON.stringify(says));
        assert.isAbove(says.drawings, 0, "fixture: drawn again in the scroll");
        assert.isAtMost(says.readings.length, says.drawings, JSON.stringify(says));
    });

    it("what it costs on a page of " + MANY + " such words (a record, a wide limit)", async function () {
        if (native()) this.skip();   // Zotero 11 colours the letters itself
        const says = {}, DPI = "layout.css.devPixelsPerPx";
        const run = async (name, scale) => {
            app().pdfViewer.currentScale = scale;
            app().pdfViewer.container.scrollTop = pages()[2].div.offsetTop;
            assert.ok(await wvT.waitFor(() => drawn(2), 20000), name + ": drawn");
            const ms = [], steps = [];
            for (let i = 0; i < 10; i++) {
                const was = wv._wvOlvLaid;
                pages()[2].reset();
                app().pdfViewer.update();
                assert.ok(await wvT.waitFor(() => wv._wvOlvLaid !== was && wv._wvOlvLaid.page === 2, 20000), name + ": again");
                assert.equal(wv._wvOlvLaid.laid, MANY, name);
                ms.push(wv._wvOlvLaid.ms);   // the longest of its steps
                steps.push(wv._wvOlvLaid.steps);
            }
            ms.sort((a, b) => a - b);
            says[name] = { median: ms[5], worst: ms[9], steps: Math.max(...steps), heldKB: Math.round(laid(2).reduce((s, c) => s + c.width * c.height * 4, 0) / 1024), pageKB: Math.round(pages()[2].canvas.width * pages()[2].canvas.height * 4 / 1024) };
        };
        await run("100 %", 1);
        await run("200 %", 2);
        const had = Services.prefs.prefHasUserValue(DPI) ? Services.prefs.getStringPref(DPI) : null, dpr = pv()._iframeWindow.devicePixelRatio;
        try {
            Services.prefs.setStringPref(DPI, String(2 * dpr));
            assert.ok(await wvT.waitFor(() => pv()._iframeWindow.devicePixelRatio > 1.5 * dpr, 10000), "the double density");
            await wvT.sleep(1000);   // fixed-wait: the window laid out again
            await run("100 %, double density", 1);
            await run("200 %, double density", 2);
        }
        finally { if (had === null) Services.prefs.clearUserPref(DPI); else Services.prefs.setStringPref(DPI, had); await wvT.sleep(1000); /* fixed-wait: the window laid out again */ }
        Zotero.debug("[Weavero test] the letters laid: " + JSON.stringify(says));
        await note("cost", says);
        for (const [k, s] of Object.entries(says)) assert.isBelow(s.median, 250, k + " " + JSON.stringify(says));
    });
});
