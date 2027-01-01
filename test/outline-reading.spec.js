/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The words that name a figure, a table or an equation, and what these are, in Reading Mode and in the page (modules/outline-reading.ts,
// outline-marks.ts, reader-looks.ts, refs.ts _wvRefsCiteClick; branch figout, 2026-12-27): the marks, the colours, the line under the
// pointer, the preview, the click and the switches of the Aa box. The PDF is made here; its structure is Zotero's own, for Reading Mode
// shows what Zotero read. Each case of "review" was a fault found in figout.30 or .32.

describe("Weavero \u2014 figures, tables and equations in Reading Mode, and where a click on their words lands", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const P = (k) => "extensions.zotero.weavero." + k;
    const PREFS = ["readerPageLayers", "readerPageColors", "readerPagePreviews"];
    let wv, att, reader, ir;
    const LINES = ["Drops falling on soft solids spread, splash or bounce depending on the impact speed and the", "stiffness of the substrate. We study the first instants of the impact with high-speed imaging"];
    // Not in Courier, as outline-objects.spec.js has it: Zotero reads that as code, and draws no highlight there in Reading Mode.
    const SAID = "(figure 1). Equation (2.1) gives the height of the drop, and (2.1) its width.", SAID_Y = 674, OWN = [72, SAID_Y + 24, 100, SAID_Y + 36];
    function pdf() {
        const text = (font, x, y, size, t) => "BT /" + font + " " + size + " Tf " + x + " " + y + " Td (" + t.replace(/[\\()]/g, "\\$&") + ") Tj ET\n";
        const p = ["", "", ""];
        p[0] = text("F2", 72, 720, 14, "1. Introduction") + LINES.map((l, i) => text("F1", 72, 698 - 13 * i, 10, l)).join("")
            + "0.2 0.4 0.8 rg 150 400 300 180 re f\n" + text("F1", 72, 370, 9, "Figure 1. The set-up. A drop falls on a gel.");
        p[1] = text("F2", 72, 720, 14, "2. Methods") + LINES.map((l, i) => text("F1", 72, 698 - 13 * i, 10, l)).join("")
            + "0.8 0.2 0.2 rg 200 330 200 100 re f\n" + text("F1", 72, 240, 9, "Figure 2. Regimes of the impact.") + text("F1", 200, 150, 11, "a = b + c") + text("F1", 500, 150, 11, "(2.1)");
        p[2] = LINES.concat(SAID).map((l, i) => text("F1", 72, SAID_Y + 13 * (2 - i), 10, l)).join("");
        const o = [];
        o[1] = "<< /Type /Catalog /Pages 2 0 R /Outlines 11 0 R /PageLabels << /Nums [0 << /S /D /St 281 >>] >> >>";
        o[2] = "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>";
        for (let i = 0; i < 3; i++) o[3 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R /F3 14 0 R >> >> /Contents " + (8 + i) + " 0 R" + (i === 2 ? " /Annots [15 0 R]" : "") + " >>";
        o[6] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[7] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        for (let i = 0; i < 3; i++) o[8 + i] = "<< /Length " + p[i].length + " >>\nstream\n" + p[i] + "endstream";
        o[11] = "<< /Type /Outlines /First 12 0 R /Last 13 0 R /Count 2 >>";
        o[12] = "<< /Title (1. Introduction) /Parent 11 0 R /Next 13 0 R /Dest [3 0 R /XYZ 72 735 0] >>";
        o[13] = "<< /Title (2. Methods) /Parent 11 0 R /Prev 12 0 R /Dest [4 0 R /XYZ 72 735 0] >>";
        o[14] = "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>";
        // A link of the PDF's own on "Drops", which names nothing.
        o[15] = "<< /Type /Annot /Subtype /Link /Rect [" + OWN.join(" ") + "] /Border [0 0 0] /Dest [3 0 R /XYZ 72 735 0] >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + o[i] + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }

    const sdt = () => ir._primarySDTView;
    const win = () => sdt()._iframeWindow;
    const root = () => win().document.documentElement;
    const layer = () => wv._wvOlvRmLayer(sdt());
    const st = () => layer()._wvOlvR;
    const hits = () => Array.from(st().hits.values()).flat();
    const inLink = (h) => !!h.range.startContainer.parentElement.closest("a");
    /** A mention that is no link of Zotero's, where there is one: the bare "(2.1)". */
    const hit = (kind) => { const l = hits().filter((x) => x.o.kind === kind), h = l.find((x) => !inLink(x)) || l[0]; assert.ok(h, "fixture: a mention of a " + kind); return h; };
    const lights = () => Array.from(win().CSS.highlights.keys()).map(String);
    const under = () => lights().filter((k) => k.startsWith("wv-olv-under-"));
    const popup = () => ir._state.primaryViewOverlayPopup || null;
    const put = (h) => { h.range.startContainer.parentElement.scrollIntoView({ block: "center" }); const q = h.range.getClientRects()[0]; return [q.left + q.width / 2, q.top + q.height / 2]; };
    /** The colour of the letters of `h` as the window draws them, four pixels to one: the furthest from the paper. */
    const inkOf = async (h) => {
        put(h);
        await wvT.sleep(400);   // fixed-wait: the window's own paint
        const q = h.range.getClientRects()[0], a = reader._iframe.getBoundingClientRect(), b = win().frameElement.getBoundingClientRect(), W = reader._window;
        // A pixel in from either side: the letters beside it are not its own.
        const bmp = await wvT.picture(W, new W.DOMRect(a.left + b.left + q.left + 1, a.top + b.top + q.top, q.width - 2, q.height), 4), c = W.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, n = new Map();
        for (let i = 0; i < d.length; i += 4) { const k = [d[i], d[i + 1], d[i + 2]].join(); n.set(k, (n.get(k) || 0) + 1); }
        const all = [...n].sort((x, y) => y[1] - x[1]).map(([k]) => k.split(",").map(Number)), paper = all[0], far = (x) => x.reduce((t, v, i) => t + (v - paper[i]) ** 2, 0);
        return all.reduce((x, y) => (far(y) > far(x) ? y : x));
    };
    /** The pointer on `h` (null: off every word), heard as a real one is. */
    const fire = (type, x, y, more) => {
        const w = win(), el = w.document.elementFromPoint(x, y) || w.document.body, T = type.startsWith("pointer") ? w.PointerEvent : w.MouseEvent;
        el.dispatchEvent(new T(type, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, composed: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, more), w)));
    };
    const move = (h) => { if (h) { const [x, y] = put(h); fire("mousemove", x, y); } else fire("mousemove", 2, 2); };
    const click = (h, between) => { const [x, y] = put(h); fire("mousemove", x, y); fire("pointerdown", x, y, { buttons: 1 }); if (between) between(); fire("pointerup", x, y); fire("click", x, y); };
    const tool = (type) => ir.setTool(Cu.cloneInto({ type, color: "#ffd400" }, reader._iframeWindow));
    const mode = async (on) => {
        await ir._setReadingMode(true, on);
        if (!on) { assert.ok(await wvT.waitFor(() => !sdt(), 8000), "Reading Mode off"); return; }
        await sdt().initializedPromise;
        assert.ok(await wvT.waitFor(() => layer() && st() && hits().length > 0, 20000), "the words found in Reading Mode");
    };
    const page = () => { const v = ir._primaryView; return { v, app: v._iframeWindow.PDFViewerApplication, doc: v._iframeWindow.document }; };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOlvRmDraw", "_wvOlvLinkTo", "_wvLooksLayers"]) wvT.method(m);
        for (const k of PREFS) Zotero.Prefs.set(P(k), true, true);
        const path = PathUtils.join(PathUtils.tempDir, "wv-rmode-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader");
        ir = Cu.waiveXrays(reader._internalReader);
        assert.ok(await wvT.waitFor(() => { try { return page().app.pdfViewer.pagesCount === 3; } catch (e) { return false; } }, 30000), "the PDF");
        assert.ok(await wvT.waitFor(() => page().doc.querySelectorAll(".wv-olv-mark").length === 2, 30000), "the page's marks");
    });

    after(async function () {
        for (const k of PREFS) Zotero.Prefs.clear(P(k), true);
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
        await wvT.erase(att);
    });

    it("a click on an equation's words in the page lands a quarter down the view, as every jump", async function () {
        const { v, app } = page(), box = app.pdfViewer.container, marked = page().doc.querySelector(".wv-olv-marks")._wvOlvM.marked;
        for (const kind of ["equation"]) {
            const o = marked.find((x) => x.kind === kind), b = (o.refs[0].boxes || [])[0];
            assert.ok(b, "fixture: where the words stand");
            const from = app.pdfViewer._pages[b[0]], w = v._iframeWindow;
            box.scrollTop = from.div.offsetTop;
            // On these words: "figure 1" beside them may have its link before them.
            const links = () => { const p = v._pdfPages[b[0]]; return p ? Array.from(p.overlays || []).filter((q) => q.type === "internal-link" && q.position && Array.from(q.position.rects).some((z) => z[0] < b[3] && z[2] > b[1] && z[1] < b[4] && z[3] > b[2])).length : -1; };
            if (!await wvT.waitFor(() => links() > 0, 20000)) {
                // Zotero 10 makes no such link, and has nothing a plugin could add one to (outline-links.ts).
                assert.notEqual(typeof v._documentData?._composePage, "function", "a link on the words: " + links());
                this.skip();
            }
            const at = from.viewport.convertToViewportPoint((b[1] + b[3]) / 2, (b[2] + b[4]) / 2), r = from.div.getBoundingClientRect(), x = r.left + from.div.clientLeft + at[0], y = r.top + from.div.clientTop + at[1];
            const el = w.document.elementFromPoint(x, y) || w.document.body, ev = (T, t, more) => el.dispatchEvent(new w[T](t, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, more), w)));
            ev("PointerEvent", "pointerdown", { buttons: 1 });
            ev("MouseEvent", "mousedown", { buttons: 1 });
            ev("PointerEvent", "pointerup", { buttons: 0 });
            const to = app.pdfViewer._pages[o.page], top = () => to.div.offsetTop + to.div.clientTop + to.viewport.convertToViewportPoint(0, o.rect[3])[1] - box.scrollTop;
            assert.ok(await wvT.waitFor(() => Math.abs(top() - box.clientHeight / 4) < 12, 8000), kind + ": " + Math.round(top()) + " of " + box.clientHeight + " (" + (wv._wvRefsCiteClickWhy || "taken") + ")");
        }
    });

    it("Reading Mode: a mark by each thing the text names, its words in its colour; another mode leaves nothing", async function () {
        await mode(true);
        assert.ok(await wvT.waitFor(() => layer().querySelectorAll(".wv-olv-mark:not([hidden])").length === 2, 8000), "two marks");
        assert.ok(await wvT.waitFor(() => lights().includes("wv-olv-figure") && lights().includes("wv-olv-equation"), 8000), "the colours: " + lights());
        assert.deepEqual(hits().map((h) => String(h.range)).sort(), ["(2.1)", "Equation (2.1)", "figure 1"]);
        for (const [kind, inks] of /** @type {Array<[string, string[]]>} */ ([["figure", ["#b5305f", "#f58fb0"]], ["equation", ["#6a2fb5", "#c4a5ff"]]])) {
            const got = await inkOf(hit(kind)), off = (/** @type {string} */ c) => Math.max(...[1, 3, 5].map((k, i) => Math.abs(parseInt(c.slice(k, k + 2), 16) - got[i])));
            assert.isBelow(Math.min(...inks.map(off)), 24, kind + ": its letters as drawn, " + got + " for " + inks);
        }
        await mode(false);
        await mode(true);
        assert.lengthOf(win().document.querySelectorAll(".wv-olv-reading"), 1);
    });

    it("a word under the pointer is underlined in its colour, and no more once left", function () {
        for (const kind of ["figure", "equation"]) {
            const h = hit(kind);
            move(h);
            assert.isTrue(root().hasAttribute("data-wv-olv-over"), "the hand");
            assert.deepEqual(under(), ["wv-olv-under-" + kind]);
            // Zotero's own link has its line from Zotero, in the word's colour.
            if (inLink(h)) assert.equal(h.range.startContainer.parentElement.closest("a").getAttribute("data-wv-olv-link"), kind);
            else {
                // Not the "Equation (2.1)" of the same mention, before the "(2.1)": on Zotero 10 neither is a link.
                const lit = win().CSS.highlights.get("wv-olv-under-" + kind);
                assert.isTrue(lit.has(h.range), "its own words");
                assert.equal(lit.size, hits().filter((x) => x.o === h.o && x.n === h.n && x.k === h.k && !inLink(x)).length, "no other's");
            }
            move(null);
            assert.deepEqual(under(), []);
            assert.isFalse(root().hasAttribute("data-wv-olv-over"));
        }
    });

    it("a click on the words goes to what they name; review: not when the press placed a note", async function () {
        const h = hit("equation");
        assert.isFalse(inLink(h), "fixture: no link of Zotero's there");
        const here = () => win().document.querySelectorAll("[data-wv-olv-here]").length;
        // The note tool is put away by the press that places the note: at the click the tool is the pointer again.
        tool("note");
        const y = win().scrollY;
        put(h);
        click(h, () => tool("pointer"));
        assert.equal(here(), 0, "no jump, from " + y);
        tool("pointer");
        click(h);
        assert.equal(here(), 1, "the equation is framed");
    });

    it("review: under a highlight the words have the pointer, the rest of the highlight keeps its own", async function () {
        const h = hit("equation"), wide = h.range.cloneRange();
        wide.setEnd(wide.endContainer, Math.min(wide.endContainer.length, wide.endOffset + 16));
        const position = JSON.parse(JSON.stringify(sdt().toSelector(wide)));
        const ann = await Zotero.Annotations.saveFromJSON(att, /** @type {any} */ ({ key: /** @type {any} */ (Zotero).DataObjectUtilities.generateKey(), type: "highlight", color: "#ffd400", text: String(wide), comment: "", pageLabel: "1", sortIndex: "00002|000000|00000", position, tags: [] }));
        try {
            const over = () => { const [x, y] = put(h), el = win().document.elementFromPoint(x, y); return el && el.id; };
            assert.ok(await wvT.waitFor(() => over() === "annotation-overlay", 10000), "fixture: the highlight's box over the words, not " + over() + " at " + put(h) + " of " + win().innerHeight + "; " + JSON.stringify(position) + "; the view's annotations " + (sdt()._annotations || []).length);
            // A move sent to the box itself: only a real one tells the box from its host, so the module's own step is called.
            const [x, y] = put(h), box = win().document.getElementById("annotation-overlay").shadowRoot.elementFromPoint(x, y);
            assert.ok(box && box.classList.contains("annotation-div"), "fixture: its box");
            wv._wvOlvRmThrough(st(), box);
            assert.notEqual(over(), "annotation-overlay", "the words are under the pointer");
            wv._wvOlvRmThrough(st(), null);
            assert.equal(over(), "annotation-overlay", "the box is back");
        }
        finally { await ann.eraseTx(); }
    });

    it("a highlight selected, then a click on the words under it: it is selected no more, so Delete does not take it", async function () {
        const h = hit("equation"), wide = h.range.cloneRange();
        wide.setEnd(wide.endContainer, Math.min(wide.endContainer.length, wide.endOffset + 16));
        const position = JSON.parse(JSON.stringify(sdt().toSelector(wide))), key = /** @type {any} */ (Zotero).DataObjectUtilities.generateKey();
        const ann = await Zotero.Annotations.saveFromJSON(att, /** @type {any} */ ({ key, type: "highlight", color: "#ffd400", text: String(wide), comment: "", pageLabel: "1", sortIndex: "00002|000000|00000", position, tags: [] }));
        const selected = () => Array.from(ir._state.selectedAnnotationIDs).join();
        try {
            const at = () => { const [x, y] = put(h); return win().document.elementFromPoint(x, y); };
            assert.ok(await wvT.waitFor(() => { const el = at(); return el && el.id === "annotation-overlay"; }, 10000), "fixture: the highlight's box over the words");
            ir.setSelectedAnnotations(Cu.cloneInto([key], reader._iframeWindow));
            assert.ok(await wvT.waitFor(() => selected() === key, 5000), "fixture: selected");
            // As the pointer's arrival on the words does it (the case above says why the step is called).
            const [x, y] = put(h);
            wv._wvOlvRmThrough(st(), win().document.getElementById("annotation-overlay").shadowRoot.elementFromPoint(x, y));
            fire("pointerdown", x, y, { buttons: 1 }); fire("pointerup", x, y); fire("click", x, y);
            await wvT.waitFor(() => selected() === "", 5000);
            assert.equal(selected(), "", "what is out of sight is not selected");
            assert.isOk(Zotero.Items.getByLibraryAndKey(att.libraryID, key), "and it is there still");
        }
        finally { wv._wvOlvRmThrough(st(), null); await ann.eraseTx(); }
    });

    it("the preview opens on the words; review: it goes when Reading Mode is left", async function () {
        const h = hit("equation");
        move(h);
        assert.ok(await wvT.waitFor(popup, 15000), "the preview");
        await mode(false);
        assert.ok(await wvT.waitFor(() => !popup(), 5000), "gone with Reading Mode");
        await mode(true);
    });

    it("the switches of the Aa box: the colours alone, the previews alone, all of it", async function () {
        Zotero.Prefs.set(P("readerPageColors"), false, true);
        assert.ok(await wvT.waitFor(() => layer() && st() && !st().colors && hits().length > 0, 8000), "drawn again without colours");
        assert.notInclude(lights().join(), "wv-olv-figure");
        assert.lengthOf(layer().querySelectorAll(".wv-olv-mark"), 2);
        move(hit("equation"));
        assert.deepEqual(under(), ["wv-olv-under-plain"], "a line in the text's colour");
        move(null);
        Zotero.Prefs.set(P("readerPageColors"), true, true);
        assert.ok(await wvT.waitFor(() => lights().includes("wv-olv-figure"), 8000), "the colours are back");
        Zotero.Prefs.set(P("readerPagePreviews"), false, true);
        let asked = 0;
        const real = wv._wvOlvRmPreview;
        wv._wvOlvRmPreview = async () => { asked++; };
        try {
            move(hit("equation"));
            await wvT.sleep(500);   // fixed-wait: longer than the reader's own wait before a preview (100 ms)
            assert.equal(asked, 0, "no preview asked");
            move(null);
        }
        finally { delete wv._wvOlvRmPreview; if (wv._wvOlvRmPreview !== real) wv._wvOlvRmPreview = real; Zotero.Prefs.set(P("readerPagePreviews"), true, true); }
        Zotero.Prefs.set(P("readerPageLayers"), false, true);
        assert.ok(await wvT.waitFor(() => !layer(), 8000), "no mark, no link");
        assert.notInclude(lights().join(), "wv-olv-");
        assert.lengthOf(win().document.querySelectorAll("[data-wv-olv-link]"), 0);
        Zotero.Prefs.set(P("readerPageLayers"), true, true);
        assert.ok(await wvT.waitFor(() => layer() && st() && hits().length > 0, 10000), "back");
        await mode(false);
    });

    // The page itself, Reading Mode off.
    /** The point (`x`, `y`) of page `n`, PDF points, on the screen, `n` at the top of the view. */
    const spot = (n, x, y) => { const pg = page().app.pdfViewer._pages[n], at = pg.viewport.convertToViewportPoint(x, y), r = pg.div.getBoundingClientRect(); return [r.left + pg.div.clientLeft + at[0], r.top + pg.div.clientTop + at[1]]; };
    const toPage = (n) => { page().app.pdfViewer.container.scrollTop = page().app.pdfViewer._pages[n].div.offsetTop; };
    const send = (type, at, more) => {
        const w = page().v._iframeWindow, x = at[0], y = at[1], el = w.document.elementFromPoint(x, y) || w.document.body;
        el.dispatchEvent(new (type.startsWith("pointer") ? w.PointerEvent : w.MouseEvent)(type, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, more), w)));
    };
    const press = (at) => { send("pointerdown", at, { buttons: 1 }); send("mousedown", at, { buttons: 1 }); send("pointerup", at); };
    const own = () => spot(2, (OWN[0] + OWN[2]) / 2, (OWN[1] + OWN[3]) / 2);
    /** Under the text, in sight with the page at the top of the view. */
    const away = async () => { send("pointermove", spot(2, 300, 640)); assert.ok(await wvT.waitFor(() => !popup(), 8000), "no preview away from the words"); };
    const marked = () => page().doc.querySelector(".wv-olv-marks")._wvOlvM;
    const links = (b) => Array.from((page().v._pdfPages[b[0]] || {}).overlays || []).filter((q) => q.type === "internal-link" && q.position && Array.from(q.position.rects).some((z) => z[0] < b[3] && z[2] > b[1] && z[1] < b[4] && z[3] > b[2])).length;
    /** What Zotero 11's reader coloured itself on the third page in one of `inks`. */
    const coloured = (inks) => Array.from(page().app.pdfViewer._pages[2].coloredTextRegions || []).filter((g) => inks.includes(String(g.color)));
    const composed = () => typeof page().v._documentData?._composePage === "function";

    it("in the page, words that are no link of the PDF's: their colour; a link on Zotero 11, and on Zotero 10 nothing to point at nor to click", async function () {
        const box = page().app.pdfViewer.container, o = marked().marked.find((x) => x.kind === "equation"), b = o.refs[o.refs.length - 1].boxes.slice(-1)[0];
        toPage(2);
        const says = () => Array.from(page().doc.querySelectorAll(".page[data-page-number='3'] .wv-olv-letters > canvas")).concat(coloured(["#6a2fb5", "#4a3ac6"]));
        assert.ok(await wvT.waitFor(() => says().length > 0, 15000), "the words have their colour, or a place for it");
        if (composed()) { assert.ok(await wvT.waitFor(() => links(b) > 0, 20000), "a link on the words"); return; }
        assert.equal(links(b), 0, "no link there");
        // A link of the PDF's own first: what is sent here is heard.
        assert.ok(await wvT.waitFor(() => links([2, ...OWN]) > 0, 20000), "fixture: the PDF's own link");
        send("pointermove", own());
        assert.ok(await wvT.waitFor(popup, 15000), "fixture: a preview on the PDF's own link");
        await away();
        const words = () => spot(b[0], (b[1] + b[3]) / 2, (b[2] + b[4]) / 2);
        send("pointermove", words());
        await wvT.sleep(2500);   // fixed-wait: longer than a preview takes to come, held for its picture (1.5 s)
        assert.isNull(popup(), "no preview on the words");
        const from = box.scrollTop;
        press(words());
        await wvT.sleep(1000);   // fixed-wait: longer than a jump takes
        assert.equal(box.scrollTop, from, "a click goes nowhere");
        press(own());
        assert.ok(await wvT.waitFor(() => box.scrollTop < from - 100, 8000), "fixture: a click on the PDF's own link goes there");
        toPage(2);
        await away();
    });

    it("in the page, each switch of the Aa box takes its own part away, and it comes back", async function () {
        const marks = () => page().doc.querySelectorAll(".wv-olv-marks .wv-olv-mark").length, says = () => page().doc.querySelectorAll(".wv-olv-letters > canvas").length + coloured(["#b5305f", "#33691e", "#6a2fb5", "#4a3ac6", "#ad4a00"]).length;   // Zotero 10, Zotero 11
        const added = () => wvT.lib().wvWrapLayers(page().v._documentData, "_composePage").some((l) => l.layer === "olvLinks");
        const badges = () => !page().doc.getElementById("wv-looks-badges");
        const set = (k, on) => Zotero.Prefs.set(P(k), on, true);
        toPage(2);
        assert.ok(await wvT.waitFor(() => marks() === 2 && says() > 0, 10000), "fixture: marks and colours");
        assert.isTrue(badges(), "fixture: the badges are shown");
        try {
            set("readerPageColors", false);
            assert.ok(await wvT.waitFor(() => marks() === 2 && says() === 0, 8000), "the colours alone: " + marks() + " marks, " + says() + " words");
            assert.equal(added(), composed(), "the links stay");
            set("readerPageColors", true);
            assert.ok(await wvT.waitFor(() => says() > 0, 8000), "the colours are back");
            set("readerPagePreviews", false);
            await wvT.sleep(300);   // fixed-wait: the pages follow a switch soon after it
            assert.equal(marks(), 2, "the marks stay");
            send("pointermove", own());
            await wvT.sleep(2500);   // fixed-wait: longer than a preview takes to come
            assert.isNull(popup(), "no preview");
            await away();
            // From the keyboard one still opens: the link that has the focus, then Enter.
            const w = page().v._iframeWindow, focused = Cu.waiveXrays(new w.Object());
            focused.type = "overlay";
            focused.object = Array.from(page().v._pdfPages[2].overlays).find((q) => q.type === "internal-link" && q.position && Math.abs(q.position.rects[0][0] - OWN[0]) < 2 && Math.abs(q.position.rects[0][1] - OWN[1]) < 2);
            focused.pageIndex = 2;
            assert.ok(focused.object, "fixture: the PDF's own link");
            page().v._focusedObject = focused;
            const own1 = Object.prototype.hasOwnProperty.call(wv, "_wvLooksPreview"), may = wv._wvLooksPreview, said = [];
            wv._wvLooksPreview = function (...a) { const r = may.apply(this, a); said.push(r); return r; };
            try {
                const key = new w.KeyboardEvent("keydown", Cu.cloneInto({ key: "Enter", code: "Enter", bubbles: true, cancelable: true }, w));
                w.document.body.dispatchEvent(key);
                assert.ok(await wvT.waitFor(popup, 15000), "Enter on a link opens its preview; heard " + key.defaultPrevented + ", let through " + said + ", still focused " + (page().v._focusedObject === focused)
                    + ", taken as shown " + !!page().v._selectedOverlay + ", selected " + page().v._selectedAnnotationIDs.length + ", native " + wv._wvLooksNative(ir._state));
            }
            finally { if (own1) wv._wvLooksPreview = may; else delete wv._wvLooksPreview; }
            page().v._focusedObject = null;
            page().v._onSetOverlayPopup();
            assert.ok(await wvT.waitFor(() => !popup(), 5000), "closed");
            set("readerPagePreviews", true);
            send("pointermove", own());
            assert.ok(await wvT.waitFor(popup, 15000), "the preview is back");
            await away();
            set("readerPageLayers", false);
            assert.ok(await wvT.waitFor(() => !marks() && !says(), 8000), "no mark, no colour");
            assert.isFalse(added(), "no link of ours");
            assert.isFalse(badges(), "no badge");
            set("readerPageLayers", true);
            assert.ok(await wvT.waitFor(() => marks() === 2 && says() > 0 && badges(), 8000), "all back");
            assert.equal(added(), composed(), "the links too");
        }
        finally { for (const k of PREFS) set(k, true); }
    });
});
