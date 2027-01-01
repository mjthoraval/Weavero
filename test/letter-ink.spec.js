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
    const SCANS = [[0, 0, 612, 792], [60, 560, 320, 120], [0, 0, 612, 792]], SCANNED = /** @type {any[][]} */ (KINDS.map((k, i) => ["scan", k, 72, 640 - 20 * i]));
    /** On the sixth page, a scan too: a word whose accent goes a little over its box. As EDGES. */
    const ACCENT = /** @type {any[]} */ (["\u00c9quation (4)", "equation", 72, 640, 58, -2.2, 9.3]);
    let wv, reader, ir, att, objs, themes;

    /** The picture of a scan as a PDF's object: grey, two pixels a point. */
    function scan(/** @type {any[]} */ [X, Y, W, H], /** @type {any[][]} */ said) {
        const c = wvT.win().document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"), w = 2 * W, h = 2 * H;
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = "#f4f4f4"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#202020"; g.font = "20px Helvetica, Arial, 'Liberation Sans', sans-serif";
        for (const [s, , x, y, w] of said) g.fillText(s, 2 * (x - X), 2 * (Y + H - y), 2 * w);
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
        const o = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Count 6 /Kids [4 0 R 6 0 R 8 0 R 10 0 R 12 0 R 14 0 R] >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        const said = SCANS.map((_s, i) => (i === 2 ? [ACCENT] : SCANNED.map(([, k, x, y]) => [TEXT[k], k, x, y, WIDE[k]])));
        const scans = SCANS.map(([x, y, w, h], i) => "q " + w + " 0 0 " + h + " " + x + " " + y + " cm /S" + i + " Do Q\n3 Tr\n" + said[i].map(([s, , a, b]) => text(a, b, s)).join(""));
        [one, two, three, ...scans].forEach((t, i) => { o.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> /XObject << /S0 16 0 R /S1 17 0 R /S2 18 0 R >> >> /Contents " + (5 + 2 * i) + " 0 R >>", "<< /Length " + t.length + " >>\nstream\n" + t + "endstream"); });
        o.push(...SCANS.map((s, i) => scan(s, said[i])));
        let body = "%PDF-1.4\n", x = "xref\n0 " + (o.length + 1) + "\n0000000000 65535 f \n";
        o.forEach((s, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + s + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (o.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    const pv = () => ir._primaryView, app = () => pv()._iframeWindow.PDFViewerApplication, pages = () => app().pdfViewer._pages, D = () => pv()._iframeWindow.document;
    const native = () => !!pages()[0].setTextColorRegions;
    const host = (n = 0) => pages()[n].div.querySelector(".canvasWrapper > .wv-olv-letters"), laid = (n = 0) => (host(n) ? Array.from(host(n).children) : []);
    const drawn = (n = 0) => pages()[n].renderingState === 3 && laid(n).length > 0 && host(n).hasAttribute("data-wv-of");   // whole
    /** What is laid over the finer part of page `n` (a large zoom), and all that is laid on it shown or hidden. */
    const fine = (n = 0) => pages()[n].div.querySelector(".canvasWrapper > .wv-olv-fine"), veil = (/** @type {number} */ n, /** @type {boolean} */ on) => { for (const el of pages()[n].div.querySelectorAll(".canvasWrapper > .wv-olv-letters")) el.style.display = on ? "none" : ""; };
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
    /** The colour its letters have most: of the pixels far from the paper, the commonest. */
    async function seenAt(/** @type {number[]} */ [l, t, w, h]) {
        const win = reader._window, bmp = await wvT.picture(win, new win.DOMRect(Math.floor(l), Math.floor(t), Math.ceil(w), Math.ceil(h)), 1), c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"), n = new Map();
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) < 140) { const k = hex([d[i], d[i + 1], d[i + 2]]); n.set(k, (n.get(k) || 0) + 1); }
        return n.size ? [...n].sort((p, q) => q[1] - p[1])[0][0] : "#ffffff";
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
    /** The pixels of the window over a word and 4 around it that are neither its paper, nor its colour, nor a mix of the two: the page's own dark
     *  letters that show beside ours. Each: how far off, its column and row in the box, its colour. `least`: the paper's grain. */
    const wrong = (/** @type {any[]} */ b, /** @type {string} */ ink, paper = [255, 255, 255], least = 16) => wrongIn(place(b), ink, paper, least);
    async function wrongIn(/** @type {number[]} */ [l0, t0, w0, h0], /** @type {string} */ ink, paper = [255, 255, 255], least = 16) {
        const f = reader._iframe.getBoundingClientRect(), l = Math.min(l0, l0 + w0), t = Math.min(t0, t0 + h0), w = Math.abs(w0), h = Math.abs(h0);   // a page that is turned
        assert.ok(l + w + 4 <= f.right && t + h + 4 <= f.bottom && t - 4 >= f.top, "fixture: in sight");
        const win = reader._window, x = Math.floor(l) - 4, y = Math.floor(t) - 4, bmp = await wvT.picture(win, new win.DOMRect(x, y, Math.ceil(l + w) + 4 - x, Math.ceil(t + h) + 4 - y), 1), c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, to = rgb(ink).map((v, i) => v - paper[i]), long = to.reduce((s, v) => s + v * v, 0), out = [];
        let inked = 0;
        for (let i = 0; i < d.length; i += 4) {
            const v = paper.map((p, j) => d[i + j] - p), k = Math.min(1, Math.max(0, v.reduce((s, q, j) => s + q * to[j], 0) / long)), off = Math.max(...v.map((q, j) => Math.abs(q - k * to[j])));
            if (k > 0.5) inked++;
            if (off > least) out.push([Math.round(off), (i / 4) % c.width - 4, Math.floor(i / 4 / c.width) - 4, hex([d[i], d[i + 1], d[i + 2]])].join(" "));
        }
        assert.isAbove(inked, 50, "fixture: letters in their colour");
        return out;
    }
    /** Page `n` at 200 %, its words laid. */
    async function large(/** @type {number} */ n, top = 200) {
        await zoom(1);
        app().pdfViewer.currentScale = 2;
        app().pdfViewer.container.scrollTop = pages()[n].div.offsetTop + top;
        assert.ok(await wvT.waitFor(() => pages()[n].div.getBoundingClientRect().width > 1600 && drawn(n), 20000), "page " + (n + 1) + " at 200 %, its words laid");
        await wvT.sleep(600);   // fixed-wait: the finer part's drawing, the window's own paint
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
    /** The preview of a link to the words of page `n`, from page 1's first line. Zotero draws a red dot where the link goes, at the height `y`. */
    async function preview(n, y = 660) {
        const rwin = reader._iframeWindow, dest = { pageIndex: n, rects: [[72, y, 72, y]] };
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
        e.refs.push(ref([5, ...edgeBox(ACCENT).slice(1)]));
        for (const n of [3, 4]) for (const x of SCANNED) [f, t, e, s][KINDS.indexOf(x[1])].refs.push(ref([n, ...boxOf(x).slice(1)]));
        for (let i = 0; i < MANY; i++) { const x = 60 + 80 * (i % 6), y = 740 - 30 * Math.floor(i / 6); f.refs.push(ref([2, x, y - 2.5, x + 36, y + 8])); }
        objs = { figures: [f], tables: [t], equations: [e], sections: [s] };
        wv._wvPrevFigObjs = async () => objs;
        reader = await wvT.openReaderTab(att.id);
        ir = Cu.waiveXrays(reader._internalReader);
        assert.ok(await wvT.waitFor(() => { try { return app().pdfViewer.pagesCount === 6 && pages()[0].renderingState === 3; } catch (er) { return false; } }, 30000), "the PDF");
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
                    veil(n, true);
                    const own = await seen(at());   // Zotero 11 tints a link whose letters it cannot colour: that is there without ours too
                    veil(n, false);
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
                    // On the page's picture or on its finer part (a large zoom): the coarse picture under it may not do for a word that the finer one shows.
                    const coarse = laid().map((c) => c.getAttribute("data-wv-i")), finer = fine() ? fine().getAttribute("data-wv-laid").split(" ") : [], all = new Set([...coarse, ...finer]);
                    says[name + " " + scale * 100 + " % laid"] = { coarse: coarse.join(" "), finer: finer.join(" ") };
                    if (scale === 1) assert.lengthOf(laid(), WORDS.length - kept, name + ": a piece for each");
                    assert.strictEqual(all.size, WORDS.length - kept, name + ": all but the red, the one over the picture, and a panel neither colour can be read on " + JSON.stringify(says));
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

    // GitHub's Windows, 2027-01-01: "nothing of it is black still: expected 2 to equal 0".
    it("the tip of an accent that goes over the box of its word has the colour too, in a PDF's text and in a scan", async function () {
        await theme("light");
        try {
            if (!native()) {   // Zotero 11 colours these letters itself
                await large(1);
                for (const x of EDGES) assert.deepEqual(await wrong([1, x[2], x[3] + x[5], x[2] + x[4], x[3] + x[6]], INK[x[1]][0]), [], x[0]);
            }
            await large(5);
            const tint = (/** @type {number[]} */ c) => (native() ? tinted(c, false) : c);
            assert.deepEqual(await wrong([5, ACCENT[2], ACCENT[3] + ACCENT[5], ACCENT[2] + ACCENT[4], ACCENT[3] + ACCENT[6]], hex(tint(rgb(INK.equation[0]))), tint([244, 244, 244]), 24), [], "in a scan");
        }
        finally { await zoom(1); }
    });

    // At a large zoom pdf.js draws the part in sight once more, finer: a picture whose box is no whole pixels. On Linux, 2027-01-01, with a screen of
    // 1366 x 768 and the page a third of a pixel down, 65 to 135 pixels of a word were wrong; of 1024 x 768, 58 to 352, most wherever the page was.
    it("at a large zoom, wherever the page stands by parts of a pixel: no dark letter shows beside the coloured ones", async function () {
        const viewer = D().getElementById("viewer"), bad = {}, n = native() ? 3 : 0, all = n ? SCANNED.map((x) => [x, [n, ...boxOf(x).slice(1)]]) : WORDS.filter((x) => x[0] === "black").map((x) => [x, boxOf(x)]), says = {};
        const down = Array.from({ length: 30 }, (_x, i) => [0, (2 * i + 1) / 60]), right = Array.from({ length: 10 }, (_x, i) => [(6 * i + 1) / 60, 0]), few = [[0, 0], [0, 0.35], [0, 0.45], [0, 0.55], [0.45, 0]];
        const steps = async (/** @type {string} */ what, /** @type {number[][]} */ at, dark = false) => {
            const back = n ? [244, 244, 244] : dark ? rgb(THEMES.dark.background) : [255, 255, 255], see = (/** @type {number[]} */ c) => (native() ? tinted(c, dark) : c);
            says[what] = Array.from(pages()[n].div.querySelectorAll(".canvasWrapper > canvas")).map((c) => c.width + "x" + c.height).join(" + ") + (fine(n) ? ", over the finer: " + fine(n).children.length : "");
            try {
                viewer.style.position = "relative";
                for (const [dx, dy] of at) {
                    viewer.style.left = dx + "px"; viewer.style.top = dy + "px";
                    await wvT.sleep(120);   // fixed-wait: the window's own paint
                    for (const [x, b] of all) { const w = await wrong(b, hex(see(rgb(INK[x[1]][dark ? 1 : 0]))), see(back), n ? 24 : 16); if (w.length) bad[what + ", " + x[1] + " " + dx.toFixed(3) + " " + dy.toFixed(3)] = w.length + ": " + w.slice(0, 2).join(" | "); }
                }
            }
            finally { viewer.style.left = viewer.style.top = viewer.style.position = ""; }   // pdf.js keeps its own in that style
        };
        try {
            await theme("light");
            await large(n);
            await steps("light", [[0, 0], ...down, ...right]);
            if (!native()) {
                await theme("dark");
                await large(n);
                await steps("dark", few, true);
                await theme("light");
            }
            app().pdfViewer.spreadMode = 1;
            try { await large(n); await steps("two pages side by side", few); }
            finally { app().pdfViewer.spreadMode = 0; }
            app().pdfViewer.pagesRotation = 90;
            try {
                await zoom(1);
                app().pdfViewer.currentScale = 2;
                const [l, top] = place(all[0][1]), box = app().pdfViewer.container;
                box.scrollTop += top - pdfAt()[1] - 60;
                box.scrollLeft += l - pdfAt()[0] - 300;
                assert.ok(await wvT.waitFor(() => pages()[n].div.getBoundingClientRect().height > 1600 && drawn(n), 20000), "turned, at 200 %");
                await wvT.sleep(600);   // fixed-wait: the finer part's drawing, the window's own paint
                const was = all.splice(0);
                all.push(...was.filter((x) => { const [a, b, w, h] = place(x[1]), f = reader._iframe.getBoundingClientRect(); return Math.min(a, a + w) > f.left + 10 && Math.max(a, a + w) < f.right - 30 && Math.min(b, b + h) > f.top + 10 && Math.max(b, b + h) < f.bottom - 30; }));
                assert.isAbove(all.length, 0, "fixture: a word of the turned page in sight");
                await steps("turned", few);
            }
            finally { app().pdfViewer.pagesRotation = 0; }
        }
        finally { await note("parts-of-a-pixel", { says, bad }); await theme("light"); await zoom(1); }
        globalThis.debug("[wv-test] INK parts of a pixel: " + JSON.stringify(says) + " wrong at " + Object.keys(bad).length);
        assert.deepEqual(bad, {});
    });

    it("the preview of a link too: wherever it stands by parts of a pixel, no dark letter shows beside the coloured ones", async function () {
        const n = native() ? 3 : 0, bad = {}, idoc = () => reader._iframeWindow.document, letters = () => Array.from(idoc().querySelectorAll(".preview-popup .wv-prevlive-letters > canvas")), back = n ? [244, 244, 244] : [255, 255, 255];
        await theme("light");
        await zoom(1);
        await preview(n, 690);   // its dot clear of the first word, whose 4 pixels around are measured
        let says = "";
        try {
            assert.ok(await wvT.waitFor(() => letters().length >= 4, 15000), "the words of the preview, " + letters().length);
            const pop = idoc().querySelector(".preview-popup"), img = pop.querySelector("img"), was = [pop.style.marginLeft, pop.style.marginTop], r0 = img.getBoundingClientRect();
            says = img.naturalWidth + "x" + img.naturalHeight + " shown at " + [r0.left, r0.top, r0.width, r0.height].map((v) => Math.round(1000 * v) / 1000).join(" ");
            let measured = 0;
            try {
                for (const [dx, dy] of [[0, 0], ...Array.from({ length: 15 }, (_x, i) => [0, (4 * i + 1) / 60]), [0.25, 0], [0.45, 0], [0.55, 0]]) {
                    pop.style.marginLeft = dx + "px"; pop.style.marginTop = dy + "px";
                    await wvT.sleep(150);   // fixed-wait: the window's own paint
                    const [x, y] = readerAt(), root = pop.getBoundingClientRect();
                    for (const [i, c] of letters().entries()) {
                        const r = c.getBoundingClientRect(), at = [x + r.left, y + r.top, r.width, r.height];
                        if (r.bottom + 5 > root.bottom || r.top - 5 < root.top || r.right + 5 > root.right) continue;   // out of the popup's sight
                        const got = await seenAt(at), k = KINDS.find((q) => Math.max(...rgb(got).map((v, j) => Math.abs(v - rgb(INK[q][0])[j]))) < 40);
                        if (!k) continue;   // one its picture keeps
                        // The word on the pale panel: another paper than `back`.
                        if (Math.max(...rgb((await seen(at)).beside).map((v, j) => Math.abs(v - back[j]))) > 20) continue;
                        measured++;
                        const w = await wrongIn(at, INK[k][0], back, n ? 24 : 16);
                        if (w.length) bad[i + " " + k + " " + dx.toFixed(3) + " " + dy.toFixed(3)] = w.length + ": " + w.slice(0, 2).join(" | ");
                    }
                }
            }
            finally { [pop.style.marginLeft, pop.style.marginTop] = was; }
            assert.isAbove(measured, 30, "fixture: words measured");
        }
        finally { pv()._onSetOverlayPopup(null); await note("preview-parts-of-a-pixel", { says, bad }); }
        globalThis.debug("[wv-test] INK preview: " + says + ", wrong at " + Object.keys(bad).length + " " + JSON.stringify(Object.entries(bad).slice(0, 3)));
        assert.deepEqual(bad, {});
    });

    it("what lies over the finer part goes with it: 20 zooms, 20 pages, the colours off; it takes no press; where it cannot lie right, the words one by one", async function () {
        const count = () => D().querySelectorAll(".wv-olv-fine").length, lone = () => Array.from(D().querySelectorAll(".page")).filter((p) => p.querySelector(".wv-olv-fine") && p.querySelectorAll(".canvasWrapper > canvas").length < 2).length, box = app().pdfViewer.container, n = native() ? 3 : 0, two = () => pages()[n].div.querySelectorAll(".canvasWrapper > canvas").length > 1;
        await theme("light");
        try {
            await large(n);
            const finer = two();
            if (finer) {
                assert.ok(await wvT.waitFor(() => !!fine(n), 8000), "over the finer part");
                assert.strictEqual(count(), 1, "one");
                assert.lengthOf(fine(n).querySelectorAll("canvas"), 1, "one picture");
                const [l, t, w, h] = place([n, ...boxOf(n ? SCANNED[0] : WORDS[0]).slice(1)]), [x, y] = pdfAt(), hit = D().elementFromPoint(l + w / 2 - x, t + h / 2 - y);
                assert.isNull(hit && hit.closest(".wv-olv-letters"), "a press goes to the page");
                assert.strictEqual(pv()._iframeWindow.getComputedStyle(fine(n)).pointerEvents, "none");
            }
            for (let i = 0; i < 20; i++) { app().pdfViewer.currentScale = [1, 2, 3, 1.5][i % 4]; await wvT.sleep(150); /* fixed-wait: zooms in a row, some before the page is drawn */ }
            await zoom(1);
            assert.ok(await wvT.waitFor(() => count() === 0, 10000), "at 100 %, one picture of the page: " + count());
            app().pdfViewer.currentScale = 2;
            for (let i = 0; i < 20; i++) { box.scrollTop = pages()[i % pages().length].div.offsetTop + 200; await wvT.sleep(200); /* fixed-wait: a reader who turns the pages */ }
            assert.ok(await wvT.waitFor(() => lone() === 0 && count() <= 2, 10000), "one for a page in sight: " + count() + ", without its picture " + lone());
            // The box moved by a rule of somebody else's: not over the picture any more.
            await zoom(1);
            const css = D().createElement("style");
            css.textContent = ".wv-olv-fine > canvas { transform: translateX(1px); }";
            D().head.append(css);
            try {
                await large(n);
                if (two()) { assert.ok(await wvT.waitFor(() => !!fine(n), 8000), "laid all the same"); assert.isAbove(fine(n).querySelectorAll("canvas").length, 1, "one by one"); }
            }
            finally { css.remove(); }
            await zoom(1);
            await large(n);
            wv._wvOlvMarksClear(reader);
            assert.lengthOf(D().querySelectorAll(".wv-olv-letters"), 0, "the plugin's end");
            assert.strictEqual(pages()[n].renderingState, 3, "the page is there");
            await wv._wvOlvMarks(reader);
            assert.ok(await wvT.waitFor(() => drawn(n) && (!finer || !!fine(n)), 15000), "and again");
        }
        finally { await zoom(1); }
    });

    it("a finer part over the ceiling: the words one by one, in their colour, no error; a tab out of sight holds no more for them than pdf.js for its own part", async function () {
        const n = native() ? 3 : 0, words = (n ? SCANNED : WORDS).slice(0, 2), two = () => pages()[n].div.querySelectorAll(".canvasWrapper > canvas").length > 1, was = wv._wvOlvFineMax, logError = Zotero.logError, errors = [];
        const held = (/** @type {string} */ q) => Math.round(Array.from(D().querySelectorAll(q)).reduce((s, c) => s + c.width * c.height * 4, 0) / 1024), says = {};
        await theme("light");
        try {
            await zoom(1);
            wv._wvOlvFineMax = 1;
            Zotero.logError = function (e) { errors.push(String(e)); return logError.call(Zotero, e); };
            await large(n);
            if (two()) {
                assert.ok(await wvT.waitFor(() => !!fine(n), 8000), "laid all the same");
                assert.isAbove(fine(n).querySelectorAll("canvas").length, 1, "one by one");
            }
            for (const x of words) {
                const got = await seenAt(place([n, ...boxOf(x).slice(1)]));
                assert.isBelow(Math.max(...rgb(got).map((v, j) => Math.abs(v - rgb(INK[x[1]][0])[j]))), 40, x[1] + ": in its colour, " + got);
            }
            assert.deepEqual(errors, []);
            wv._wvOlvFineMax = was;
            await large(n);
            if (two()) assert.ok(await wvT.waitFor(() => !!fine(n) && fine(n).querySelectorAll("canvas").length === 1, 8000), "under the ceiling: one picture");
            // The reader's tab goes out of sight: pdf.js keeps its pictures there, and ours stays with the one it lies over.
            const now = () => ({ words: held(".wv-olv-fine canvas"), finer: held(".canvasWrapper > canvas ~ canvas"), pdfjs: held(".canvasWrapper > canvas") }), tabs = wvT.win().Zotero_Tabs;
            says.shown = now();
            tabs.select("zotero-pane");
            try { await wvT.sleep(3000); /* fixed-wait: what a hidden tab lets go of, it lets go of by then */ says.hidden = now(); }
            finally { tabs.select(reader.tabID); await wvT.sleep(500); /* fixed-wait: shown again */ }
            says.again = now();
            for (const [k, s] of Object.entries(says)) assert.isAtMost(s.words, s.finer, k + " " + JSON.stringify(says));
        }
        finally { Zotero.logError = logError; if (was === undefined) delete wv._wvOlvFineMax; else wv._wvOlvFineMax = was; await zoom(1); }
        globalThis.debug("[wv-test] INK tab out of sight, KB: " + JSON.stringify(says));
    });

    it("a drawing that failed leaves nothing over the finer part", async function () {
        const n = native() ? 3 : 0, box = app().pdfViewer.container, logError = Zotero.logError, errors = [], over = () => Array.from(pages()[n].div.querySelectorAll(".canvasWrapper > .wv-olv-fine"));
        await theme("light");
        try {
            await large(n);
            if (!fine(n)) return;   // a screen so large that there is no finer part: no layer of its own
            Zotero.logError = function (e) { errors.push(String(e)); };
            Object.defineProperty(wv, "_wvOlvFineMax", { configurable: true, get: () => { throw new Error("WV-TEST: no picture"); } });
            for (let i = 0; i < 4; i++) { box.scrollTop += i % 2 ? -350 : 350; await wvT.sleep(900); /* fixed-wait: the finer part drawn anew */ }
            assert.isAbove(errors.filter((e) => e.includes("WV-TEST")).length, 1, "fixture: drawings that failed, " + errors);
            assert.deepEqual(over().map((el) => el.style.visibility).filter(Boolean), [], "none hidden");
            assert.isAtMost(over().length, 1, "the one before, and none that failed");
        }
        finally { Zotero.logError = logError; delete wv._wvOlvFineMax; await zoom(1); }
    });

    it("the reader can now colour all the words itself: no layer stays, the finer part's neither, nor its memory", async function () {
        if (!native()) this.skip();   // Zotero 10 colours none itself
        const n = 3, pg = pages()[n], layers = () => pg.div.querySelectorAll(".canvasWrapper > .wv-olv-letters").length;
        await theme("light");
        try {
            await large(n);
            if (!fine(n)) return;   // as above
            const kept = fine(n).querySelector("canvas");
            Object.defineProperty(pg, "coloredTextRegions", { configurable: true, value: pg.renderedTextColorRegions });   // its class's getter otherwise
            app().eventBus.dispatch("pagerendered", Cu.cloneInto({ pageNumber: n + 1, cssTransform: false, isDetailView: true, error: null }, pv()._iframeWindow));
            await wvT.waitFor(() => layers() === 0, 5000);
            assert.strictEqual(layers(), 0, "all gone");
            assert.strictEqual(kept.width, 0, "with its memory");
        }
        finally { delete pg.coloredTextRegions; await zoom(1); }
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
            says[name] = { median: ms[5], worst: ms[9], steps: Math.max(...steps), heldKB: Math.round(Array.from(pages()[2].div.querySelectorAll(".wv-olv-letters canvas")).reduce((s, c) => s + c.width * c.height * 4, 0) / 1024), pageKB: Math.round(pages()[2].canvas.width * pages()[2].canvas.height * 4 / 1024) };
        };
        await run("100 %", 1);
        await run("200 %", 2);
        await run("400 %", 4);
        // A scroll at that zoom: the longest time between two frames, and how many were late.
        const V = pv()._iframeWindow, box = app().pdfViewer.container, gaps = [];
        box.scrollTop = pages()[2].div.offsetTop;
        await wvT.sleep(1000);   // fixed-wait: the drawings under way
        for (let i = 0, was = V.performance.now(); i < 180; i++) { await new Promise((r) => V.requestAnimationFrame(Cu.exportFunction(() => r(null), V))); const now = V.performance.now(); gaps.push(now - was); was = now; box.scrollTop += 10; }
        gaps.sort((a, b) => a - b);
        const scrolled = { middle: Math.round(gaps[90]), late: gaps.filter((g) => g > 34).length, worst: Math.round(gaps[179]) };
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
        await note("cost", { ...says, scrolled });
        globalThis.debug("[wv-test] INK cost: " + JSON.stringify({ ...says, scrolled }));
        for (const [k, s] of Object.entries(says)) assert.isBelow(s.median, 250, k + " " + JSON.stringify(says));
    });
});
