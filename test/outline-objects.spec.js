/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils */

// The Outline tab's GRAPHICAL mode, a list of sections, figures, tables and equations (modules/
// outline-objects.ts, outline-rows.ts; the switch in the header, outline-modes.ts; branch figout, 2026-12-26;
// text mode's lines: outline-lines.spec.js). What is found in a paper, and what the tiles and the
// arrow keys decide, is the unit tests' (test/unit/doc-objects.unit.ts, olv-views.unit.ts); here the
// panel around it, in a real reader: the filter tiles and their counts, what is remembered, the
// search, the jumps, the mentions, the caption, the source, the columns, the pictures, the keys, and
// an outline left as it was.
//
// The fixture is a real three-page PDF (an outline of its own, two drawings); its STRUCTURE is
// planted (`_wvOlvRead` on the instance), so that the counts do not depend on what Zotero's
// document worker makes of a drawing this week. Its pages are printed 281 to 283, as an article's are.

describe("Weavero — the Outline tab's Figures, Tables and Equations", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const Z = /** @type {any} */ (Zotero);
    const PREF = "extensions.zotero.weavero.outlineView";
    let wv, att, bare, bare2, unseen, reader, idoc, prefWas;

    const LINES = ["Drops falling on soft solids spread, splash or bounce depending on the impact speed and the", "stiffness of the substrate. We study the first instants of the impact with high-speed imaging"];
    const REFS = ["Takahashi, C.: Deformations of frozen water drops, J. Meteorol. Soc. Jpn., 53, 402-411, 1975.", "Shibkov, A.: Morphology diagram of ice growing in supercooled water, J. Cryst. Growth, 236, 434-440, 2002."];
    // Page 3 is in Courier 8, 4.8 points a character: where its words stand is known.
    const CW = 4.8, SAID = "(figure 1). Equation (2.1) gives the height of the drop.", SAID_Y = 674, EQ = "Equation (2.1)";
    const eqAt = [72 + CW * SAID.indexOf(EQ), 72 + CW * (SAID.indexOf(EQ) + EQ.length)];
    function pdf() {
        const text = (font, x, y, size, t) => "BT /" + font + " " + size + " Tf " + x + " " + y + " Td (" + t.replace(/[\\()]/g, "\\$&") + ") Tj ET\n";
        const p = ["", "", ""];
        p[0] = text("F2", 72, 720, 14, "1. Introduction") + LINES.map((l, i) => text("F1", 72, 698 - 13 * i, 10, l)).join("")
            + "0.2 0.4 0.8 rg 150 400 300 180 re f\n" + text("F1", 72, 370, 9, "Figure 1. The set-up. A drop falls on a gel.");
        p[1] = text("F2", 72, 720, 14, "2. Methods") + LINES.map((l, i) => text("F1", 72, 698 - 13 * i, 10, l)).join("")
            + "0.8 0.2 0.2 rg 200 330 200 100 re f\n" + text("F1", 72, 240, 9, "Figure 2. Regimes of the impact.") + text("F1", 200, 150, 11, "a = b + c") + text("F1", 500, 150, 11, "(2.1)");
        p[2] = LINES.concat(SAID).map((l, i) => text("F3", 72, SAID_Y + 13 * (2 - i), 8, l)).join("");
        const o = [];
        o[1] = "<< /Type /Catalog /Pages 2 0 R /Outlines 11 0 R /PageLabels << /Nums [0 << /S /D /St 281 >>] >> >>";
        o[2] = "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>";
        for (let i = 0; i < 3; i++) o[3 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R /F3 14 0 R >> >> /Contents " + (8 + i) + " 0 R >>";
        o[6] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[7] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        for (let i = 0; i < 3; i++) o[8 + i] = "<< /Length " + p[i].length + " >>\nstream\n" + p[i] + "endstream";
        o[11] = "<< /Type /Outlines /First 12 0 R /Last 13 0 R /Count 2 >>";
        o[12] = "<< /Title (1. Introduction) /Parent 11 0 R /Next 13 0 R /Dest [3 0 R /XYZ 72 735 0] >>";
        o[13] = "<< /Title (2. Methods) /Parent 11 0 R /Prev 12 0 R /Dest [4 0 R /XYZ 72 735 0] >>";
        o[14] = "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + o[i] + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    /** What the document worker would say of that PDF: figure 1 with its image, figure 2 without. */
    function structure() {
        const node = (type, box, text, more) => Object.assign({ type, anchor: { pageRects: [box] }, content: [{ text }] }, more);
        const par = (p) => node("paragraph", [p, 72, 680, 520, 710], LINES.join(" "));
        // A width per letter, after a space the gap before it too.
        const widths = SAID.split(" ").flatMap((w, i) => Array.from(w, (_c, k) => (i && !k ? [CW, CW] : CW)));
        const said = { text: SAID, anchor: { textMap: JSON.stringify([[0, 2, 72, SAID_Y - 2, 72 + CW * SAID.length, SAID_Y + 6, ...widths]]) } };
        const side = { flowClass: "auxiliary" };
        return { catalog: { pages: [0, 1, 2].map(() => ({ viewRect: [0, 0, 612, 792] })) }, content: [
            par(0), node("image", [0, 150, 400, 450, 580], "", side), node("caption", [0, 72, 368, 520, 380], "Figure 1. The set-up. A drop falls on a gel.", Object.assign({ backRefs: [[5, 1]] }, side)),
            par(1), node("caption", [1, 72, 238, 520, 250], "", Object.assign({}, side, { content: [{ text: "Figure 2. Regimes of the impact. " + LINES.join(" ").repeat(2) + ". Adapted from " }, { text: "Takahashi (1975", refs: [[7, 0]] }, { text: ")." }] })),
            node("paragraph", [2, 72, SAID_Y - 6, 520, 710], "", { content: [{ text: LINES.join(" ") + " " }, said] }),
            node("math", [1, 200, 147, 530, 162], "a = b + c (2.1)", side),
            node("list", [2, 72, 50, 520, 112], "", { content: REFS.map((t, i) => node("listitem", [2, 72, 90 - 30 * i, 520, 112 - 30 * i], t, { reference: true })) }),
        ] };
    }

    const view = () => idoc.querySelector(".wv-outline-reader-view");
    const tab = (v) => view().querySelector(".wv-olv-tab[data-view=" + v + "]");
    const rows = () => Array.from(view().querySelectorAll(".wv-olv-list .wv-olv-row"));
    const labels = () => rows().map((r) => r.querySelector(".wv-olv-label").textContent);
    const KINDS = ["section", "figure", "table", "equation"];
    /** The tiles that are on; "-" before one that hides its kind. */
    const shown = () => KINDS.map((v) => (tab(v).hasAttribute("data-selected") ? v : tab(v).hasAttribute("data-excluded") ? "-" + v : "")).filter(Boolean).join();
    const mode = () => view().querySelector(".wv-olv-mode[aria-selected=true]").getAttribute("data-mode");
    const sw = (m) => view().querySelector(".wv-olv-mode[data-mode=" + m + "]");
    /** Shows one kind alone in the graphical mode, by clicks. */
    const only = (v) => {
        if (mode() !== "graph") sw("graph").click();
        assert.equal(mode(), "graph");
        if (!tab(v).hasAttribute("data-selected")) tab(v).click();
        for (const o of KINDS) if (o !== v && tab(o).hasAttribute("data-selected")) tab(o).click();
        assert.equal(shown(), v);
    };
    const alt = (el) => el.dispatchEvent(new idoc.defaultView.MouseEvent("click", { altKey: true, bubbles: true, cancelable: true }));
    const displayed = (sel) => { const el = view().querySelector(sel); return !!el && idoc.defaultView.getComputedStyle(el).display !== "none"; };
    const outline = () => Array.from(view().querySelectorAll(".wv-outline-list .wv-outline-row")).map((r) => r.textContent);
    const key = (el, k, more) => el.dispatchEvent(new idoc.defaultView.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
    const stop = (row, what) => row.querySelector("[data-wv-olv=" + what + "]");
    /** Everything the document has, by its rows with every tile off. */
    const rowsOf = () => { const was = KINDS.filter((v) => tab(v).hasAttribute("data-selected")); for (const v of was) tab(v).click(); const out = rows().map((r) => r._wvOlv && r._wvOlv.o).filter(Boolean); only("figure"); return out; };
    /** The pages in the column of a row's mentions; pointing at one, and away. */
    const places = (row) => Array.from(row.querySelectorAll(".wv-olv-refs [data-wv-olv=mention]"));
    const point = (el, type) => el.dispatchEvent(new idoc.defaultView.MouseEvent(type, { bubbles: true, cancelable: true }));
    const from1 = async () => { reader._internalReader.navigate(Cu.cloneInto({ pageIndex: 0 }, reader._iframeWindow)); assert.ok(await wvT.waitFor(() => page() === 1, 8000), "from page 1, not " + page()); };
    // The page in the middle of the view, from the scroll offset: pdfViewer.currentPageNumber follows
    // rAF, which an occluded runner window suspends (annotation-link-navigate.spec.js).
    const page = () => {
        const v = Cu.waiveXrays(reader._internalReader)._primaryView._iframeWindow.PDFViewerApplication.pdfViewer;
        const y = v.container.scrollTop + v.container.clientHeight / 2;
        let p = 1;
        for (let i = 0; i < v._pages.length; i++) if (v._pages[i].div.offsetTop <= y) p = i + 1;
        return p;
    };

    async function open(item) {
        const r = await wvT.openReaderTab(item.id);
        assert.ok(r, "the reader");
        assert.ok(await wvT.waitFor(() => { const v = r._internalReader && Cu.waiveXrays(r._internalReader)._primaryView; const w = v && v._iframeWindow; return !!(w && w.PDFViewerApplication && w.PDFViewerApplication.pdfDocument); }, 30000), "its PDF");
        reader = r; idoc = r._iframeWindow.document;
        r._internalReader.toggleSidebar(true);
        r._internalReader.setSidebarView("outline");
        assert.ok(await wvT.waitFor(() => !!view() && !!view().querySelector(".wv-olv-bar"), 20000), "the row of buttons under the Outline header");
        return r;
    }
    const filled = () => wvT.waitFor(() => !tab("figure").hidden && !tab("figure").hasAttribute("data-reading"), 30000);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOlvRender");
        wvT.method("_wvOlvRead");
        assert.ok(Z.SDT && typeof Z.SDT.getPack === "function", "Zotero.SDT.getPack");
        prefWas = Zotero.Prefs.get(PREF, true);
        const make = async (name) => {
            const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + ".pdf");
            await IOUtils.writeUTF8(path, pdf());
            const a = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
            await IOUtils.remove(path);
            assert.ok((await Z.SDT.getPack(a.id, { isPriority: true })).ok, "Zotero built its structure data");
            return a;
        };
        att = await make("wv-olv");
        bare = await make("wv-olv-bare");
        bare2 = await make("wv-olv-bare2");
        unseen = await make("wv-olv-unseen");
        wv._wvOlvRead = async (id) => (id === att.id || id === unseen.id ? structure() : { catalog: { pages: [] }, content: [] });
        Zotero.Prefs.set(PREF, "section", true);
        await open(att);
    });

    after(async function () {
        delete wv._wvOlvRead;
        if (prefWas === undefined) Zotero.Prefs.clear(PREF, true); else Zotero.Prefs.set(PREF, prefWas, true);
        if (reader) wvT.closeReaderTab(reader);
        await wvT.sleep(500);   // fixed-wait: the closed tab's reader lets go of its file
        await wvT.erase(...[att, bare, bare2, unseen].filter(Boolean));
    });

    it("four tiles with their counts, Sections on; a kind the paper lacks is greyed, its count hidden", async function () {
        assert.ok(await filled(), "the row fills when the structure is read");
        assert.deepEqual(Array.from(view().querySelectorAll(".wv-olv-tab")).map((b) => b.querySelector(".wv-olv-count").textContent), ["2", "2", "", "1"]);
        assert.equal(tab("figure").getAttribute("title"), "Figures (2)\nClick: show these too · Alt+click: hide these");
        assert.equal(tab("table").getAttribute("aria-disabled"), "true");
        assert.equal(tab("table").getAttribute("title"), "No tables found in this document");
        assert.equal(shown(), "section");
        assert.isTrue(displayed(".wv-outline-list"), "the outline shows");
        assert.isFalse(displayed(".wv-olv-list"), "no other list");
        tab("table").click();
        assert.equal(shown(), "section", "a greyed tile does nothing");
        assert.equal(mode(), "text", "a new user");
    });

    it("Figures: a row per caption under its section, its picture, its page; the outline is back unchanged", async function () {
        const before = outline();
        assert.lengthOf(before, 2);
        only("figure");
        assert.equal(shown(), "figure");
        assert.isTrue(displayed(".wv-olv-list"));
        assert.isFalse(displayed(".wv-outline-list"), "the outline's list is out of sight");
        assert.deepEqual(labels(), ["Figure 1", "Figure 2"]);
        assert.deepEqual(Array.from(view().querySelectorAll(".wv-olv-head")).map((h) => h.textContent), ["1. Introduction", "2. Methods"]);
        assert.deepEqual(rows().map((r) => r.querySelector(".wv-olv-title").textContent), ["The set-up. A drop falls on a gel.", "Regimes of the impact. " + LINES.join(" ").repeat(2) + ". Adapted from Takahashi (1975)."], "the captions run on");
        const drawn = await wvT.waitFor(() => rows().every((r) => { const i = r.querySelector("img"); return i && i.complete && i.naturalWidth > 0; }), 20000);
        assert.ok(drawn, "both pictures: " + rows().map((r) => !!r.querySelector("img")).join());
        const shape = rows().map((r) => { const i = r.querySelector("img"); return i.naturalWidth / i.naturalHeight; });
        assert.closeTo(shape[0], 300 / 180, 0.05, "the image block's shape");
        assert.closeTo(shape[1], 200 / 100, 0.1, "no image block: the free place cut to the drawing (200 x 100 pt)");
        only("section");
        assert.isTrue(displayed(".wv-outline-list"));
        assert.deepEqual(outline(), before, "the outline's rows");
    });

    it("Equations: the numbered one, with its number", function () {
        only("equation");
        assert.deepEqual(labels(), ["(2.1)"]);
        assert.isNull(rows()[0].querySelector(".wv-olv-title"));
        only("section");
    });

    it("the sidebar's search filters the list shown; a number as anyone writes it", async function () {
        only("figure");
        const box = Array.from(idoc.querySelectorAll("#sidebarContainer input")).find((i) => i.offsetParent && !i.classList.contains("wv-bm-search-input"));
        const state = () => Cu.waiveXrays(reader._internalReader)._state;
        const ask = async (q, n) => {
            // Red once in 20 runs (2026-12-30, Zotero 11): both figures for "gel", as for an empty search. The message says
            // what the box and the reader held, and the search text of each drawing since the text was put in.
            const drawn = [], own = Object.hasOwn(wv, "_wvOlvRender"), was = wv._wvOlvRender;
            wv._wvOlvRender = function (...a) { if (a[0] === reader) drawn.push(a[3]); return was.apply(this, a); };
            try {
                // The outline's own search reads the box, or the reader's state where there is none.
                // The reader's own too, as when it is typed: a drawing of its sidebar meanwhile writes that one into the box ("", red once more in line372).
                state().outlineQuery = q;
                if (box) box.value = q;
                await wv._wvReaderRenderOutline(reader, idoc);
                assert.lengthOf(rows(), n, "“" + q + "”: " + labels().join() + "; the box " + (box ? JSON.stringify(box.value) + (box.isConnected ? "" : " (out of the page)") : "none")
                    + ", the reader's query " + JSON.stringify(state().outlineQuery) + ", drawings since: " + drawn.length + " " + JSON.stringify(drawn));
            }
            finally { if (own) wv._wvOlvRender = was; else delete wv._wvOlvRender; }
        };
        await ask("fig 2", 1);
        assert.deepEqual(labels(), ["Figure 2"]);
        await ask("gel", 1);
        assert.deepEqual(labels(), ["Figure 1"]);
        await ask("no such words", 0);
        assert.equal(view().querySelector(".wv-olv-list").textContent, "No figures match the search.");
        await ask("", 2);
    });

    it("a click goes to the picture, a right-click offers the caption and the mentions", async function () {
        reader._internalReader.navigate(Cu.cloneInto({ pageIndex: 0 }, reader._iframeWindow));
        assert.ok(await wvT.waitFor(() => page() === 1, 8000), "from page 1, not " + page());
        rows()[1].click();
        assert.ok(await wvT.waitFor(() => page() === 2, 8000), "on page " + page());
        assert.isTrue(rows()[1].classList.contains("wv-olv-active"));
        const W = idoc.defaultView;
        rows()[0].dispatchEvent(new W.MouseEvent("auxclick", { button: 2, bubbles: true, cancelable: true, clientX: 30, clientY: 200 }));
        const menu = idoc.getElementById("wv-bm-reader-ctxmenu");
        assert.ok(menu, "the menu");
        const items = Array.from(menu.querySelectorAll(".wv-ctx-item")).map((i) => i.textContent.trim());
        assert.lengthOf(items, 2);
        assert.equal(items[0], "Copy Caption");
        assert.match(items[1], /^p\. 283…?.*\(figure 1\)\.$/, "the page and the sentence");
        assert.equal(menu.querySelector(".wv-olv-said b").textContent, "figure 1", "the mention in bold");
        assert.isAtMost(menu.getBoundingClientRect().width, 420.5);
        assert.equal(menu.querySelector(".wv-ctx-heading").textContent, "Mentions Found in the Text");
        rows()[0].dispatchEvent(new W.PointerEvent("pointerdown", { button: 0, bubbles: true, cancelable: true }));
        assert.isNull(idoc.getElementById("wv-bm-reader-ctxmenu"), "closed by a press on its own row, as anywhere outside");
        rows()[0].dispatchEvent(new W.MouseEvent("auxclick", { button: 2, bubbles: true, cancelable: true, clientX: 30, clientY: 200 }));
        idoc.getElementById("wv-bm-reader-ctxmenu").querySelector(".wv-ctx-item").click();
        assert.isNull(idoc.getElementById("wv-bm-reader-ctxmenu"), "closed by the choice");
        assert.equal(Zotero.Utilities.Internal.getClipboard("text/plain"), "Figure 1. The set-up. A drop falls on a gel.");
    });

    it("the tiles: a click adds a kind, Alt+click hides one, none on is everything; sections are rows then", function () {
        only("figure");
        tab("section").click();
        assert.equal(shown(), "section,figure");
        assert.isFalse(displayed(".wv-outline-list"), "the outline's own list is out of sight");
        const names = () => rows().map((r) => r.querySelector(".wv-olv-name, .wv-olv-label").textContent);
        assert.deepEqual(names(), ["1. Introduction", "Figure 1", "2. Methods", "Figure 2"], "each section, and what is under it");
        assert.lengthOf(view().querySelectorAll(".wv-olv-head"), 0);
        for (const c of [".wv-outline-add-btn", ".wv-outline-src-chip"]) assert.equal(idoc.defaultView.getComputedStyle(view().querySelector(c)).visibility, "visible", "the header's tools in every mode: " + c);
        alt(tab("figure"));
        assert.equal(shown(), "-figure", "the other gesture clears the first");
        assert.deepEqual(names(), ["1. Introduction", "2. Methods", "(2.1)"]);
        assert.equal(Zotero.Prefs.get(PREF, true), "graph|section|-figure", "kept");
        alt(tab("figure"));
        assert.equal(shown(), "", "none on");
        assert.lengthOf(rows(), 5, "everything: " + names().join());
        for (const v of ["section", "figure", "equation"]) alt(tab(v));
        assert.lengthOf(rows(), 0, "every kind hidden");
        view().querySelector("[data-wv-olv-all]").focus();
        view().querySelector("[data-wv-olv-all]").click();
        assert.lengthOf(rows(), 5, "Show All");
        assert.equal(idoc.activeElement, rows()[0], "the keyboard is in the list");
        only("section");
        assert.isTrue(displayed(".wv-outline-list"), "Sections alone is the outline");
        alt(tab("equation"));
        assert.equal(shown(), "-equation");
        assert.deepEqual(names(), ["1. Introduction", "Figure 1", "2. Methods", "Figure 2"], "Alt+click hides the kind, and shows all the others");
        only("figure");
    });

    it("a click on a section goes to it", async function () {
        only("figure");
        tab("section").click();
        rows()[0].click();
        assert.ok(await wvT.waitFor(() => page() === 1, 8000), "page 1, not " + page());
        rows()[2].click();
        assert.ok(await wvT.waitFor(() => page() === 2, 8000), "page 2, not " + page());
        only("figure");
    });

    it("mentions: a column at the right of the entry, the pages alone; a choice goes there", async function () {
        wvT.method("_wvOlvColumn");
        only("equation");
        const row = rows()[0], col = row.querySelector(".wv-olv-refs"), words = row.querySelector(".wv-olv-words");
        assert.equal(col.querySelector(".wv-olv-refs-head").textContent, "Mentions \u00b7 1");
        assert.deepEqual(places(row).map((b) => b.textContent), ["p. 283"], "the page, not the sentence");
        const list = view().querySelector(".wv-olv-list");
        list.style.width = "400px";
        try {
            assert.ok(await wvT.waitFor(() => !row.classList.contains("wv-olv-below") && col.getBoundingClientRect().left > words.getBoundingClientRect().left + 100, 8000), "at the right");
            assert.isAtLeast(col.getBoundingClientRect().left, words.getBoundingClientRect().right - 1);
            assert.closeTo(col.getBoundingClientRect().top, row.getBoundingClientRect().top, 2, "from its top");
            list.style.width = "180px";
            assert.ok(await wvT.waitFor(() => row.classList.contains("wv-olv-below"), 8000), "a narrow entry");
            assert.isAtLeast(col.getBoundingClientRect().top, words.getBoundingClientRect().bottom - 1, "under the words");
        }
        finally { list.style.width = ""; }
        await from1();
        places(row)[0].click();
        assert.ok(await wvT.waitFor(() => page() === 3, 8000), "on page " + page());
        assert.isFalse(row.classList.contains("wv-olv-active"), "the click is not the row's");
        only("figure");
    });

    it("a mark in the page beside each thing the text names: its mentions, the one come from marked, a choice goes there", async function () {
        const pv = Cu.waiveXrays(reader._internalReader)._primaryView, V = pv._iframeWindow, D = V.document, W = reader._window;
        const marks = () => Array.from(D.querySelectorAll(".wv-olv-marks .wv-olv-mark"));
        assert.ok(await wvT.waitFor(() => marks().length > 0, 20000), "marks");
        assert.sameMembers(marks().map((m) => m._wvOlvO.label), rowsOf().filter((o) => o.refs.length).map((o) => o.label), "one for each that has mentions");
        assert.ok(await wvT.waitFor(() => marks().every((x) => x.style.visibility !== "hidden"), 20000), "each shown, at its caption's line");
        const m = marks().find((x) => x._wvOlvO.kind === "equation"), o = m._wvOlvO, pages = V.PDFViewerApplication.pdfViewer._pages;
        const pg = pages[o.refs[0].page], b = o.refs[0].boxes[0], at = pg.viewport.convertToViewportPoint((b[1] + b[3]) / 2, (b[2] + b[4]) / 2), r = pg.div.getBoundingClientRect();
        pg.div.dispatchEvent(new V.PointerEvent("pointerdown", Cu.cloneInto({ button: 0, bubbles: true, cancelable: true, clientX: r.left + pg.div.clientLeft + at[0], clientY: r.top + pg.div.clientTop + at[1] }, V)));
        assert.isTrue(m.hasAttribute("data-wv-came"), "ringed: its words were pressed");
        const c = (el, p) => V.getComputedStyle(el)[p], laid = () => D.querySelector(".canvasWrapper > .wv-olv-letters");
        if (!pg.setTextColorRegions) {
            // Zotero 10: their letters are laid over the page's (letter-ink.spec.js).
            assert.ok(await wvT.waitFor(() => !!laid() && !!laid().firstElementChild, 15000), "the letters of the words in sight");
            assert.equal(c(laid(), "pointerEvents"), "none", "a press goes to the page");
        }
        if (pv._documentData && pv._documentData._composePage) {
            const linked = () => Array.from(pv._pdfPages[o.refs[0].page].overlays || []).some((x) => x.position && ["internal-link", "citation"].includes(x.type) && Array.from(x.position.rects).some((q) => q[0] < b[3] && q[2] > b[1] && q[1] < b[4] && q[3] > b[2]));
            assert.ok(await wvT.waitFor(linked, 15000), "a link on its words");
        }
        if (pg.setTextColorRegions) {
            const over = (g) => g.rect[0] <= b[1] && g.rect[2] >= b[3] && g.rect[1] <= b[2] && g.rect[3] >= b[4];
            const asked = V.getPageTextColorRegions(pg);
            assert.ok(asked && over(asked[0]) || Array.from(asked).some(over), "the reader is asked to colour the words");
            assert.ok(await wvT.waitFor(() => Array.from(pg.coloredTextRegions).some(over) || !!pg.div.querySelector(".canvasWrapper > .wv-olv-letters > canvas"), 15000), "the letters coloured, else laid");
        }
        assert.lengthOf(marks().filter((x) => x.hasAttribute("data-wv-came")), 1);
        const pop = () => { const p = W.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; };
        await from1();
        m.dispatchEvent(new V.MouseEvent("click", Cu.cloneInto({ button: 0, bubbles: true, cancelable: true }, V)));
        assert.ok(await wvT.waitFor(() => !!pop(), 8000), "the list");
        const items = Array.from(pop().querySelectorAll("menugroup.wv-refs-cites-list > menuitem"));
        assert.deepEqual(items.map((i) => i.getAttribute("label")), ["\u21a9 p. 283"]);
        m.dispatchEvent(new V.MouseEvent("mouseover", Cu.cloneInto({ bubbles: true }, V)));
        const tip = m.hasAttribute("title");   // asserted once the menu is closed: left open, it would trouble the tests after this one
        items[0].doCommand();
        assert.ok(await wvT.waitFor(() => page() === 3, 8000), "on page " + page());
        const p = pop();
        if (p) p.hidePopup();
        assert.isFalse(tip, "no tooltip over its open menu");
    });

    it("a click on a figure shows it whole, with its caption, when the view has room; else its top", async function () {
        only("figure");
        const v = Cu.waiveXrays(reader._internalReader)._primaryView._iframeWindow.PDFViewerApplication.pdfViewer, box = v.container, H = box.clientHeight;
        await from1();
        const row = rows()[1], o = row._wvOlv.o, div = v._pages[1].div, scale = v._pages[1].viewport.scale, high = v._pages[1].viewport.viewBox[3];
        row.click();
        assert.ok(await wvT.waitFor(() => page() === 2, 8000), "on page " + page());
        // The drawing itself (pdf(): 330 to 430 on page 2), not o.pic, the free place it was looked for in.
        const top = div.offsetTop + (high - 430) * scale - box.scrollTop, bottom = div.offsetTop + (high - o.rect[1]) * scale - box.scrollTop;
        assert.isAtLeast(top, 0, "its top is in the view");
        if (bottom - top + 16 <= H) assert.isAtMost(bottom, H, "and its caption");
        else assert.isAtMost(top, 30, "as much of it as there is room for");
    });

    it("mentions: pointing at a page asks for the picture of its place, with the box of the mention's own words, References off too", async function () {
        const real = Object.getOwnPropertyDescriptor(wv, "_wvRefsSectionOn"), enter = Object.getOwnPropertyDescriptor(wv, "_wvCpEnter"), asked = [];
        const back = (k, d) => { if (d) Object.defineProperty(wv, k, d); else delete wv[k]; };
        only("equation");
        try {
            wv._wvCpEnter = (_el, _r, cites, k, menu, pace) => { asked.push({ cites, k, menu, pace }); };
            point(places(rows()[0])[0], "mouseover");
            assert.lengthOf(asked, 1);
            const { cites, k, menu, pace } = asked[0];
            assert.isNull(menu);
            assert.isTrue(pace, "at once");
            assert.equal(cites[k].cite, "Equation (2.1)");
            assert.equal(cites[k].page, 2);
            assert.lengthOf(cites[k].rects, 1);
            [2, eqAt[0], SAID_Y - 2, eqAt[1], SAID_Y + 6].forEach((v, i) => assert.closeTo(cites[k].rects[0][i], v, 0.01, "the words alone, not their line nor the paragraph: " + cites[k].rects[0]));
            wv._wvRefsSectionOn = () => false;
            assert.ok(wv._wvCpView(reader, cites), "the reader can draw it");
            assert.isNull(wv._wvCpView(reader, []), "a reference's places still follow the section's setting");
        }
        finally { back("_wvCpEnter", enter); back("_wvRefsSectionOn", real); }
        only("figure");
    });

    it("mentions: the picture itself: the mention tinted, not the rest of its line nor the lines above", async function () {
        const pv = Cu.waiveXrays(reader._internalReader)._primaryView, was = { forced: pv._forcedColorScheme, light: pv._lightTheme };
        const W = reader._window, host = () => idoc.getElementById("wv-cite-preview");   // the mentions are a column of the panel (2026-12-27), no popup of the window
        only("equation");
        try {
            pv.setLightTheme(null);   // a white page, whatever the runner's theme
            pv.setColorScheme("light");
            assert.ok(await wvT.waitFor(() => !pv._iframeWindow.theme, 8000), "a white page");
            point(places(rows()[0])[0], "mouseover");
            const img = await wvT.waitFor(() => { const i = host() && host().querySelector("img"); return i && i.complete && i.naturalWidth ? i : null; }, 20000);
            assert.ok(img, "the picture");
            const c = /** @type {any} */ (W.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas")), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
            const ctx = c.getContext("2d");
            ctx.drawImage(img, 0, 0);
            const px = ctx.getImageData(0, 0, w, h).data;
            // The jump mark's blue on white, in runs of 4 pixels: a letter's coloured edge is thinner (cite-preview.spec.js tintIn).
            const blue = (i) => px[i + 2] >= 240 && px[i + 2] - px[i] >= 35 && px[i + 1] - px[i] >= 10 && px[i + 2] - px[i + 1] >= 15 && px[i] >= 170;
            const box = [Infinity, Infinity, -1, -1];
            for (let y = 0; y < h; y++) for (let x = 0, run = 0; x < w; x++) {
                run = blue((y * w + x) * 4) ? run + 1 : 0;
                if (run >= 4) { box[0] = Math.min(box[0], x - 3); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1); }
            }
            // The crop: the column, from 72 to its longest line, and 8 points of white each side.
            const perPt = w / (CW * Math.max(...LINES.map((l) => l.length)) + 16), got = box.map((v) => v / perPt), said = "tinted, in points of the picture: " + got.map((v) => v.toFixed(1)).join();
            assert.closeTo(got[0], eqAt[0] - 64, 3, "from its first letter; " + said);
            assert.closeTo(got[2], eqAt[1] - 64, 3, "to its last; " + said);
            assert.isBelow(got[3] - got[1], 13, "one line; " + said);
            assert.isAbove(got[1], 20, "the third one; " + said);
        }
        finally { point(places(rows()[0])[0], "mouseout"); pv.setLightTheme(was.light || null); pv.setColorScheme(was.forced || null); }
        assert.ok(await wvT.waitFor(() => !host(), 8000), "gone with the pointer");
        only("figure");
    });

    it("a long caption: cut, with Show More and the whole of it in the tooltip; a short one: neither", function () {
        const [short, long] = rows(), text = long.querySelector(".wv-olv-title"), more = stop(long, "caption");
        assert.isTrue(stop(short, "caption").hidden);
        assert.isFalse(short.querySelector(".wv-olv-title").hasAttribute("title"));
        assert.isFalse(more.hidden, "Show More is there");
        assert.equal(more.textContent, "Show More");
        assert.match(text.getAttribute("title"), /^Figure 2\. Regimes .*\(1975\)\.$/);
        const was = text.getBoundingClientRect().height, line = parseFloat(idoc.defaultView.getComputedStyle(text).lineHeight);
        assert.closeTo(was, 2 * line, 2, "two lines");
        more.click();
        assert.isAbove(text.getBoundingClientRect().height, was);
        assert.isAtMost(text.scrollHeight, text.clientHeight + 1, "nothing of it is cut any more");
        assert.equal(more.textContent, "Show Less");
        assert.isFalse(text.hasAttribute("title"));
        more.click();
        assert.closeTo(text.getBoundingClientRect().height, was, 1);
    });

    it("a caption unfolded, then room for the whole of it: folded again, no button that does nothing", async function () {
        const list = view().querySelector(".wv-olv-list"), long = rows()[1], more = stop(long, "caption");
        more.click();
        list.style.width = "2400px";
        try {
            assert.ok(await wvT.waitFor(() => list.classList.contains("wv-olv-wide"), 8000), "wide");
            assert.isFalse(more.hidden, "Show Less while it is unfolded");
            more.click();
            assert.isTrue(more.hidden, "nothing is cut");
            assert.isFalse(long.querySelector(".wv-olv-title").hasAttribute("title"));
            assert.equal(idoc.activeElement, long, "the focus is not lost with the button");
        }
        finally { list.style.width = ""; }
        assert.ok(await wvT.waitFor(() => !list.classList.contains("wv-olv-wide") && !more.hidden, 8000), "cut again in the sidebar");
    });

    it("the paper that opens is the one cited: the real lookup, beside an item that fits another entry; unsure, the entry is shown", async function () {
        const real = {}, acts = [], made = [];
        const stub = (o) => { for (const k of Object.keys(o)) { if (!(k in real)) real[k] = Object.getOwnPropertyDescriptor(wv, k); wv[k] = o[k]; } };
        const cite = () => rows()[1].querySelector(".wv-olv-cite");
        const again = () => { only("equation"); only("figure"); };
        const item = async (title, name, date, more) => { const it = await wvT.createItem("journalArticle", Object.assign({ title, date }, more)); it.setCreators([{ creatorType: "author", lastName: name, firstName: "C." }]); await it.saveTx(); made.push(it); return it; };
        const lists = wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map()), was = lists.get(att.id);
        try {
            const other = await item("Morphology diagram of ice growing in supercooled water", "Shibkov", "2002", { publicationTitle: "J. Cryst. Growth", volume: "236", pages: "434-440" });
            const cited = await item("Deformations of frozen water drops", "Takahashi", "1975", { publicationTitle: "J. Meteorol. Soc. Jpn.", volume: "53", pages: "402-411" });
            assert.ok(await wv._wvRefsIndexEnsure(), "the library's index");
            await wvT.sleep(50);
            await wv._wvRefsFlush();
            // The paper's list as Weavero reads it, the other entry first; the fixture's PDF prints none.
            lists.set(att.id, [{ text: REFS[1], rects: [[2, 72, 60, 520, 82]] }, { text: REFS[0], rects: [[2, 72, 90, 520, 112]] }]);
            stub({ _wvRefsPrepare: async () => true, _wvRefsAct: async (_r, act, ids) => { acts.push(act + " " + ids.join()); return true; } });
            again();
            assert.ok(await wvT.waitFor(() => cite().getAttribute("title") === "Show the cited paper in the library", 8000), "found: " + cite().getAttribute("title"));
            cite().click();
            assert.ok(await wvT.waitFor(() => acts.length === 1, 8000));
            assert.deepEqual(acts, ["tab " + cited.id], "not " + other.id);
            for (const unsure of [{ amb: [cited.id, other.id] }, { book: true }]) {
                stub({ _wvRefsHitsFor: () => [Object.assign({ ids: [cited.id], pdf: true }, unsure)] });
                again();
                reader._internalReader.navigate(Cu.cloneInto({ pageIndex: 0 }, reader._iframeWindow));
                assert.ok(await wvT.waitFor(() => page() === 1, 8000), "from page 1");
                cite().click();
                assert.ok(await wvT.waitFor(() => page() === 3, 8000), "the reference list, not a paper that may be another: " + Object.keys(unsure));
                assert.equal(cite().getAttribute("title"), "Show in the reference list");
                assert.lengthOf(acts, 1);
            }
        }
        finally {
            for (const k of Object.keys(real)) { if (real[k]) Object.defineProperty(wv, k, real[k]); else delete wv[k]; }
            if (was) lists.set(att.id, was); else lists.delete(att.id);
            await wvT.erase(...made);
        }
    });

    it("the work a figure is taken from: a link to the paper in the library, else to its entry in the list", async function () {
        const real = {}, acts = [];
        const stub = (o) => { for (const k of Object.keys(o)) { if (!(k in real)) real[k] = Object.getOwnPropertyDescriptor(wv, k); wv[k] = o[k]; } };
        try {
            const cite = () => rows()[1].querySelector(".wv-olv-cite");
            assert.equal(rows()[1].querySelector(".wv-olv-src").textContent, "Adapted from Takahashi (1975)");
            assert.isNull(rows()[0].querySelector(".wv-olv-src"));
            assert.equal(cite().textContent, "Takahashi (1975)");
            assert.equal(cite().getAttribute("role"), "link");
            stub({ _wvOlvRefsReady: async () => true, _wvOlvHit: () => ({ ids: [att.id], pdf: true }), _wvRefsAct: async (_r, act, ids) => { acts.push(act + " " + ids.join()); return true; } });
            only("equation");
            only("figure");
            assert.ok(await wvT.waitFor(() => cite().getAttribute("title") === "Open the cited paper", 8000), "looked up after the rows: " + cite().getAttribute("title"));
            cite().click();
            assert.ok(await wvT.waitFor(() => acts.length === 1, 8000));
            assert.deepEqual(acts, ["tab " + att.id]);
            stub({ _wvOlvRefsReady: async () => false });
            reader._internalReader.navigate(Cu.cloneInto({ pageIndex: 0 }, reader._iframeWindow));
            assert.ok(await wvT.waitFor(() => page() === 1, 8000), "from page 1");
            cite().click();
            assert.ok(await wvT.waitFor(() => page() === 3, 8000), "the reference list's page, not " + page());
            assert.lengthOf(acts, 1);
        }
        finally { for (const k of Object.keys(real)) { if (real[k]) Object.defineProperty(wv, k, real[k]); else delete wv[k]; } }
    });

    it("a wide list: the entries of a section side by side, Left and Right between them; one column again, the focus kept", async function () {
        const list = view().querySelector(".wv-olv-list");
        only("figure");
        tab("equation").click();
        assert.deepEqual(labels(), ["Figure 1", "Figure 2", "(2.1)"]);
        const box = (i) => rows()[i].getBoundingClientRect();
        list.style.width = "700px";
        try {
            assert.ok(await wvT.waitFor(() => list.classList.contains("wv-olv-wide"), 8000), "wide");
            assert.closeTo(box(1).top, box(2).top, 1, "figure 2 and the equation of the same section");
            assert.isAbove(box(2).left, box(1).right);
            assert.isAbove(box(0).width, 600, "the only one of its section has the whole width");
            for (const row of rows()) {
                const pic = row.querySelector(".wv-olv-pic");
                if (pic) assert.isAtLeast(row.querySelector(".wv-olv-words").getBoundingClientRect().top, pic.getBoundingClientRect().bottom, "the words under the picture: " + row.getAttribute("aria-label"));
            }
            assert.isOk(rows()[0].querySelector(".wv-olv-pic"), "the first has its picture's room");
            rows()[1].focus();
            key(rows()[1], "ArrowRight");
            assert.equal(idoc.activeElement, rows()[2]);
            key(rows()[2], "ArrowUp");
            assert.equal(idoc.activeElement, rows()[0], "up: the row above on the screen");
            key(rows()[0], "ArrowDown");
            assert.equal(idoc.activeElement, rows()[1]);
        }
        finally { list.style.width = ""; }
        const was = rows()[1];
        assert.ok(await wvT.waitFor(() => !list.classList.contains("wv-olv-wide"), 8000), "one column: " + list.offsetWidth);
        assert.isAbove(box(2).top, box(1).top);
        assert.equal(rows()[1], was, "the rows are the same ones");
        assert.equal(idoc.activeElement, was, "with the focus");
        key(was, "ArrowRight");
        assert.equal(idoc.activeElement, was, "one column: nothing at the right");
        // The reader's own focus manager goes to the control before or after: the row keeps the focus.
        for (const [i, k] of [[1, "ArrowLeft"], [0, "ArrowLeft"], [2, "ArrowRight"], [2, "ArrowDown"]]) {
            rows()[i].focus();
            key(rows()[i], k);
            assert.equal(idoc.activeElement, rows()[i], k + " on row " + i);
        }
        only("figure");
    });

    it("Ctrl+scroll makes the pictures larger and smaller, what is under the pointer stays; the size is kept", async function () {
        const SIZE = "extensions.zotero.weavero.outlineFigureSize", win = idoc.defaultView;
        only("figure");
        const wide = () => rows().map((r) => { const c = r.querySelector(".wv-olv-crop"); return c ? c.getBoundingClientRect().width : 0; });
        const sum = () => wide().reduce((a, b) => a + b, 0), size = () => Number(Zotero.Prefs.get(SIZE, true));
        const wheel = (deltaY, ctrlKey = true) => {
            const r = rows()[1].getBoundingClientRect();
            const e = new win.WheelEvent("wheel", Cu.cloneInto({ deltaY, deltaMode: 1, ctrlKey, clientX: r.left + 20, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }, win));
            rows()[1].dispatchEvent(e);
            return e.defaultPrevented;
        };
        try {
            Zotero.Prefs.clear(SIZE, true);
            const was = sum();
            assert.isFalse(wheel(-3, false), "a plain scroll is the list's");
            assert.equal(sum(), was);
            assert.isTrue(wheel(3), "taken from the window");
            const small = sum();
            assert.isBelow(small, was, "smaller");
            assert.isBelow(size(), 100);
            assert.isTrue(wheel(-3));
            assert.isAbove(sum(), small, "larger again");
            for (let i = 0; i < 12; i++) wheel(-3);
            const most = size(), at = sum();
            wheel(-3);
            assert.equal(size(), most, "the end: nothing more to gain");
            assert.closeTo(sum(), at, 1);
            wheel(3);
            assert.isBelow(sum(), at, "one notch back acts at once");
        }
        finally {
            Zotero.Prefs.clear(SIZE, true);
            wheel(3); wheel(-3);
            Zotero.Prefs.clear(SIZE, true);
        }
    });

    it("a list scrolled down stays on its row from one width to another and back", async function () {
        const list = view().querySelector(".wv-olv-list");
        only("figure");
        const row = rows()[1], y = () => row.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.style.flex = "0 0 100px";   // little enough to be scrolled at every width
        try {
            list.scrollTop += y() + 10;
            await wvT.sleep(400);   // fixed-wait: the row at the top is noted 100 ms after a scroll, and nothing shows it
            const was = y();
            assert.closeTo(was, -10, 2, "scrolled into the second figure");
            for (const w of ["700px", ""]) {
                list.style.width = w;
                assert.ok(await wvT.waitFor(() => list.classList.contains("wv-olv-wide") === !!w, 8000), "the columns of " + (w || "the sidebar"));
                assert.closeTo(y(), was, 2, "the same place at " + (w || "the sidebar's width"));
            }
        }
        finally { list.style.width = ""; list.style.flex = ""; list.scrollTop = 0; }
    });

    it("behind another view of the sidebar and back: on the same row; drawn there, it is laid out when it shows", async function () {
        only("figure");
        const list = () => view().querySelector(".wv-olv-list"), y = () => rows()[1].getBoundingClientRect().top - list().getBoundingClientRect().top;
        const away = async (then) => {
            // By the sidebar's own buttons: their clicks are what the panel follows.
            idoc.getElementById("viewAnnotations").click();
            assert.ok(await wvT.waitFor(() => !view() || !view().offsetWidth, 8000), "out of sight");
            await then();
            idoc.getElementById("viewOutline").click();
            assert.ok(await wvT.waitFor(() => !!view() && !!list() && list().offsetWidth > 0, 8000), "in sight again");
        };
        // A rule, not the list's own style: the panel that comes back is another one.
        const low = idoc.head.appendChild(idoc.createElement("style"));
        low.textContent = ".wv-olv-list { flex: 0 0 100px !important; }";
        try {
            list().scrollTop += y() + 10;
            await wvT.sleep(400);   // fixed-wait: the row at the top is noted 100 ms after a scroll, and nothing shows it
            const was = y();
            assert.closeTo(was, -10, 2, "scrolled into the second figure");
            await away(async () => { await wvT.sleep(200); });   // fixed-wait: what a hidden list must not forget has no sign to wait for
            assert.ok(await wvT.waitFor(() => Math.abs(y() - was) < 2, 8000), "the same place: " + y() + ", was " + was);
            const old = rows()[1];
            await away(async () => {
                wv._wvReaderEnsureOutlinePanel(reader, idoc);   // as a scan of the sidebar does
                wv._wvOutlinePagesShown = () => false;
                await wv._wvReaderRenderOutline(reader, idoc);
            });
            assert.ok(await wvT.waitFor(() => rows()[1] !== old, 8000), "drawn again meanwhile");
            assert.ok(await wvT.waitFor(() => !stop(rows()[1], "caption").hidden, 8000), "Show More, though it was drawn out of sight");
            assert.ok(await wvT.waitFor(() => Math.abs(y() - was) < 2, 8000), "and the same place: " + y() + ", was " + was);
        }
        finally { delete wv._wvOutlinePagesShown; low.remove(); list().scrollTop = 0; }
        await wv._wvReaderRenderOutline(reader, idoc);
    });

    it("keys: the arrows go along the tiles and switch nothing, Space and Alt+Enter do; up and down the rows, M for the mentions", async function () {
        only("figure");
        tab("figure").focus();
        key(tab("figure"), "ArrowRight");
        assert.equal(idoc.activeElement, tab("equation"), "past the greyed one");
        assert.equal(shown(), "figure", "nothing switched");
        key(tab("equation"), " ");
        assert.equal(shown(), "figure,equation");
        assert.equal(idoc.activeElement, tab("equation"), "the focus stays");
        key(tab("equation"), "Enter", { altKey: true });
        assert.equal(shown(), "-equation");
        only("figure");
        tab("figure").focus();
        key(tab("figure"), "ArrowDown");
        assert.equal(idoc.activeElement.closest(".wv-olv-list"), view().querySelector(".wv-olv-list"), "down into the list");
        rows()[0].focus();
        key(rows()[0], "m");
        assert.equal(idoc.activeElement, stop(rows()[0], "mention"), "M: to the mentions");
        key(idoc.activeElement, "ArrowDown");
        assert.equal(idoc.activeElement, stop(rows()[0], "mention"), "one alone: the arrows stay on it");
        key(idoc.activeElement, "Escape");
        assert.equal(idoc.activeElement, rows()[0], "Escape: back on the row");
        key(rows()[0], "Tab");
        assert.equal(idoc.activeElement, stop(rows()[0], "mention"), "Tab: the row's own controls");
        rows()[0].focus();
        key(rows()[0], "ArrowDown");
        assert.equal(idoc.activeElement, rows()[1]);
        key(rows()[1], "ArrowUp");
        key(rows()[0], "ArrowUp");
        assert.equal(idoc.activeElement, tab("figure"), "from the first row to the tiles");
    });

    it("another colour theme of the page: the pictures are drawn again in it", async function () {
        const pv = Cu.waiveXrays(reader._internalReader)._primaryView, was = pv._forcedColorScheme;
        const look = () => view().querySelector(".wv-olv-list").style.getPropertyValue("--wv-olv-page");
        only("equation");
        /** The page's own colour in the equation's picture, at its corner (a picture's size may change by a
         *  few pixels from one drawing to the next, this never); "" while there is none. */
        const ink = () => {
            const i = rows()[0].querySelector("img");
            if (!i || !i.complete || !i.naturalWidth) return "";
            const c = idoc.createElement("canvas");
            c.width = c.height = 1;
            const ctx = c.getContext("2d");
            ctx.drawImage(i, 1, 1, 1, 1, 0, 0, 1, 1);
            return Array.from(Cu.cloneInto(Cu.waiveXrays(ctx.getImageData(0, 0, 1, 1)).data, {})).slice(0, 3).join();
        };
        assert.ok(await wvT.waitFor(() => !!ink(), 20000), "drawn");
        pv.setColorScheme("light");
        await wvT.sleep(800);   // fixed-wait: a picture that need not change has no sign to wait for
        const light = ink(), paper = look();
        pv.setColorScheme("dark");
        assert.ok(await wvT.waitFor(() => !!ink() && ink() !== light, 20000), "a dark picture: " + light + " then " + ink());
        assert.notEqual(look(), paper, "the colour around it is the page's");
        pv.setColorScheme("light");
        const back = await wvT.waitFor(() => look() === paper && ink() === light, 20000);
        assert.ok(back, "the light one again: " + light + " on " + paper + ", now " + ink() + " on " + look());
        pv.setColorScheme(was);
        only("figure");
    });

    /** An entry of the user's own in the paper's outline, and its undo step; `then`, and all of it taken back. */
    async function withEntry(then) {
        const scope = wv._wvOutlineUndoScope({ libraryID: att.libraryID, itemKey: att.key });
        wv._wvUndoClear(scope);
        try {
            const made = await wv._wvOutlineCreateEntry(reader, idoc, "Mine", { pageIndex: 1, rects: [[72, 500, 200, 512]] });
            assert.ok(made && made.stored, "the entry was stored");
            await then(made.stored, scope);
        }
        finally {
            await wv._wvOutlineRevert(att.libraryID, att.key);
            wv._wvUndoClear(scope);
            reader._wvOutlineSel = null;
            await wv._wvReaderRenderOutline(reader, idoc);
            only("figure");
        }
        assert.lengthOf(outline(), 2, "the paper's own outline again");
    }
    const entries = () => { const d = wv._wvOutlineDoc(att.libraryID, att.key); return ((d && d.entries) || []).map((e) => e.title); };

    it("Delete and Ctrl+Z on a figure's row never reach the hidden outline, with an entry selected there and a step to undo", async function () {
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "outlines.json");
        const stat = async () => { try { const s = await IOUtils.stat(file); return s.size + ":" + s.lastModified; } catch (e) { return "none"; } };
        await withEntry(async (_made, scope) => {
            const selected = () => Array.from(view().querySelectorAll(".wv-outline-list .wv-outline-selected"));
            assert.lengthOf(selected(), 1, "the entry is selected: what Delete acts on");
            const was = entries(), step = wv._wvUndoTop(scope, "undo");
            assert.lengthOf(was, 3);
            assert.ok(step, "a step to undo");
            only("figure");
            await wvT.sleep(400);   // fixed-wait: the entry's own write is on the disk before the file is looked at
            const disk = await stat();
            rows()[0].focus();
            assert.equal(idoc.activeElement, rows()[0]);
            key(rows()[0], "Delete");
            rows()[0].dispatchEvent(new idoc.defaultView.KeyboardEvent("keydown", { key: "z", ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac, bubbles: true, cancelable: true }));
            await wvT.sleep(400);   // fixed-wait: a write that must not come has no sign to wait for
            assert.deepEqual(entries(), was, "every entry is there");
            assert.equal((wv._wvUndoTop(scope, "undo") || {}).id, step.id, "the step was not undone");
            assert.lengthOf(selected(), 1, "nor the selection changed");
            assert.equal(await stat(), disk, "outlines.json");
            assert.equal(shown(), "figure");
            // The same key in Sections does act: the checks above can fail.
            only("section");
            selected()[0].focus();
            key(selected()[0], "Delete");
            assert.ok(await wvT.waitFor(() => entries().length === 2, 8000), "Delete in Sections: " + entries().join());
        });
    });

    it("what the user puts in the outline is shown at once, whatever view is up; the view kept for new papers stays", async function () {
        const inSections = (why) => {
            assert.equal(shown(), "section", why);
            assert.equal(mode(), "text", why);
            assert.isTrue(displayed(".wv-outline-list"), why);
            assert.equal(Zotero.Prefs.get(PREF, true), "graph|section|figure", "the memory is as it was");
        };
        only("figure");
        await withEntry(async (stored) => {
            inSections("an entry added");
            assert.include(outline().join("|"), "Mine");
            only("figure");
            await wv._wvOutlineBeginRename(reader, idoc, stored, wv._wvOutlineDoc(att.libraryID, att.key).entries.findIndex((e) => e.id === stored.id), true);
            inSections("a rename");
            const input = view().querySelector(".wv-outline-rename-input");
            assert.ok(input && input.getBoundingClientRect().width > 0, "its input can be seen");
            key(input, "Escape");
            assert.ok(await wvT.waitFor(() => !view().querySelector(".wv-outline-rename-input"), 8000), "the rename is over");
            only("figure");
            await wv._wvTabUndoRedo(reader, idoc, "undo");
            inSections("an undo in the outline");
            assert.notInclude(entries(), "Mine");
        });
    });

    it("the view is kept for the document and for new ones; a paper with sections alone shows them, its switch greyed, and changes nothing", async function () {
        assert.equal(Zotero.Prefs.get(PREF, true), "graph|section|figure", "the last view chosen");
        const first = reader;
        await open(bare);
        assert.ok(await filled());
        assert.equal(shown(), "section", "no figures there");
        assert.equal(mode(), "text");
        assert.equal(sw("graph").getAttribute("aria-disabled"), "true");
        assert.equal(sw("graph").getAttribute("title"), "No figures, tables or numbered equations found in this document");
        sw("graph").click();
        assert.equal(mode(), "text", "a greyed button does nothing");
        assert.equal(Zotero.Prefs.get(PREF, true), "graph|section|figure", "the memory is as it was");
        // The other tab: a change there is this one's too, and back.
        wv._wvOlvMode(first, "text");
        assert.equal(wv._wvOlvWanted(reader).mode, "text", "the same view in every tab");
        wv._wvOlvMode(first, "graph");
        assert.equal(wv._wvOlvWanted(reader).mode, "graph");
        // And that tab is drawn again for a change made in this one.
        const up = () => first._iframeWindow.document.querySelector(".wv-olv-mode[aria-selected=true]").getAttribute("data-mode");
        for (const m of ["text", "graph"]) {
            wv._wvOlvShare(reader, { mode: m });
            assert.ok(await wvT.waitFor(() => up() === m, 8000), "the other tab shows " + up());
        }
        tab("section").click();
        assert.isTrue(displayed(".wv-outline-list"));
        assert.equal(Zotero.Prefs.get(PREF, true), "graph|section|figure", "nor does a click on the tile that stands for it change it");
        wvT.closeReaderTab(reader);
        // Sections hidden for all papers, and one that has nothing else.
        Zotero.Prefs.set(PREF, "-section", true);
        try {
            await open(bare2);
            assert.isTrue(displayed(".wv-outline-list"), "the outline while the structure is read");
            assert.ok(await filled());
            assert.equal(shown(), "section");
            assert.isTrue(displayed(".wv-outline-list"), "the outline, not a word that all is hidden");
        }
        finally { Zotero.Prefs.set(PREF, "figure", true); }
        wvT.closeReaderTab(reader);
        wvT.closeReaderTab(first);
        await wvT.waitFor(() => !Zotero.Reader._readers.some((r) => r.itemID === att.id), 8000);
        await open(att);
        assert.ok(await wvT.waitFor(() => shown() === "figure", 30000), "Figures again: " + shown());
        assert.equal(mode(), "graph");
        assert.deepEqual(labels(), ["Figure 1", "Figure 2"]);
    });

    it("a list that is there before its PDF waits for it, and gets its pictures", async function () {
        const pic = () => rows()[0].querySelector(".wv-olv-pic"), img = () => !!rows()[0].querySelector("img");
        wv._wvOlvApp = () => null;   // pdf.js has no document yet
        try {
            only("equation");   // not shown yet in this reader: no picture kept of it
            await wvT.sleep(600);   // fixed-wait: a picture that must not be tried has no sign to wait for
            assert.isFalse(img(), "no picture yet");
            assert.ok(pic(), "its room is kept");
        }
        finally { delete wv._wvOlvApp; }
        assert.ok(await wvT.waitFor(img, 20000), "the picture, once the PDF is open");
        only("figure");
    });

    it("a list that is there before the page labels gets the printed ones, and stays where it was", async function () {
        const pv = Cu.waiveXrays(reader._internalReader)._primaryView, real = pv._pageLabels;
        const labels = () => rows().map((r) => (r.querySelector(".wv-olv-page") || {}).textContent);
        assert.equal(real && real[0], "281", "the reader has the PDF's labels");
        wv._wvOutlinePagesShown = () => true;
        pv._pageLabels = Cu.cloneInto([], pv._iframeWindow);
        try {
            only("equation");
            only("figure");
            assert.deepEqual(labels(), ["p. 1", "p. 2"], "counted, for want of better");
            await wvT.sleep(400);   // fixed-wait: the outline's render that a click on a button asks for (150 ms) is over
            rows()[1].focus();
            assert.equal(idoc.activeElement, rows()[1], "the row takes the focus");
            pv._pageLabels = real;
            assert.ok(await wvT.waitFor(() => labels().join() === "p. 281,p. 282", 8000), "the printed pages: " + labels().join());
            assert.equal(idoc.activeElement, rows()[1], "the focus is on the same row");
            // Another redraw, by a render of the outline instead of the wait for the labels.
            const old = rows()[1];
            wv._wvOutlinePagesShown = () => false;
            await wv._wvReaderRenderOutline(reader, idoc);
            assert.notEqual(rows()[1], old, "the rows are new ones");
            assert.equal(idoc.activeElement, rows()[1], "the focus is on the same row after a render of the outline");
            // The keyboard in the window around the reader stays there.
            const doc = reader._iframe.ownerDocument;
            const box = doc.documentElement.appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "input"));
            try {
                box.focus();
                assert.equal(doc.activeElement, box, "the keyboard is out of the reader");
                const was = rows()[1];
                wv._wvOutlinePagesShown = () => true;
                await wv._wvReaderRenderOutline(reader, idoc);
                assert.notEqual(rows()[1], was, "drawn again");
                assert.equal(doc.activeElement, box, "and it stays out");
            }
            finally { box.remove(); }
        }
        finally { pv._pageLabels = real; delete wv._wvOutlinePagesShown; }
        await wv._wvReaderRenderOutline(reader, idoc);
    });

    it("a tab closed while a picture is due: nothing is drawn, nothing thrown", function () {
        const gone = idoc.implementation.createHTMLDocument("");   // a document without a window
        const list = gone.body.appendChild(gone.createElement("div")), row = list.appendChild(gone.createElement("div"));
        row.appendChild(gone.createElement("div")).className = "wv-olv-crop";
        row._wvOlv = { key: "x", o: {} };
        const st = { view: gone.body, near: new Set([row]), bad: new Set(), pics: new Map(), job: null };
        assert.doesNotThrow(() => wv._wvOlvNext(reader, st));
        assert.isNull(st.job);
    });

    // MJT 2026-12-27 16:51, "Can you make all the work of this tab compatible with the reading mode?"; its page: outline-reading.spec.js.
    it("Reading Mode: the tiles and the rows are there too", async function () {
        const real = Object.getOwnPropertyDescriptor(wv, "_wvReadingModeActive");
        only("figure");
        const was = labels();
        assert.isAbove(was.length, 0, "fixture: figures");
        wv._wvReadingModeActive = () => true;
        try {
            await wv._wvReaderRenderOutline(reader, idoc);
            assert.ok(await wvT.waitFor(() => view().querySelector(".wv-olv-bar") && labels().join() === was.join(), 8000), "the rows: " + labels());
            assert.isFalse(view().querySelector(".wv-olv-list").hidden);
        }
        finally { if (real) Object.defineProperty(wv, "_wvReadingModeActive", real); else delete wv._wvReadingModeActive; }
        await wv._wvReaderRenderOutline(reader, idoc);
        assert.ok(await wvT.waitFor(() => shown() === "figure", 8000), "back with the page view");
    });

    // The marks, coloured words and links of the page: the Outline tab's setting and the switch of the Appearance box
    // are theirs, no other (review of figout, 2026-12-28). FAIL on dce271698.
    const ir = () => Cu.waiveXrays(reader._internalReader);
    const marksIn = (v) => (v && v._iframeWindow && v._iframeWindow.document ? v._iframeWindow.document.querySelectorAll(".wv-olv-marks .wv-olv-mark").length : 0);
    /** Zotero's own annotations beside the page. */
    const aside = async () => { reader._internalReader.setSidebarView("annotations"); assert.ok(await wvT.waitFor(() => ir()._state.sidebarView === "annotations", 8000), "another tab of the sidebar"); };
    /** `fn` on the PDF opened anew with References off. The Outline tab draws the marks too when it reads the paper, and
     *  Zotero opens a PDF on the tab last used: it reads nothing here, so that the opening alone can draw them. */
    const reopened = async (fn) => {
        wvT.closeReaderTab(reader);
        await wvT.sleep(500);   // fixed-wait: the closed tab's reader lets go of its file
        wv._wvOlvLoad = () => {};
        try {
            await wvT.withPref("weavero.enableReferences", false, async () => {
                reader = await wvT.openReaderTab(att.id);
                assert.ok(reader, "the reader");
                idoc = reader._iframeWindow.document;
                assert.ok(await wvT.waitFor(() => { const v = reader._internalReader && ir()._primaryView, w = v && v._iframeWindow; return !!(w && w.PDFViewerApplication && w.PDFViewerApplication.pdfDocument); }, 30000), "its PDF");
                await fn();
            });
        }
        finally { delete wv._wvOlvLoad; }
    };

    // Review of 1.4.0-trial369.8 (2026-12-31): the first half moved while one read in the second.
    it("a PDF split in two: a click on a figure moves the half last used, the other stays", async function () {
        only("figure");
        const box = (v) => v._iframeWindow.document.getElementById("viewerContainer"), tops = () => [ir()._primaryView, ir()._secondaryView].map((v) => (box(v).scrollTop > 40 ? "moved" : "at the top"));
        ir().toggleHorizontalSplit(true);
        try {
            const laid = (v) => { const a = v && v._iframeWindow && v._iframeWindow.PDFViewerApplication, p = a && a.pdfViewer && a.pdfViewer._pages; return !!(p && p[1] && p[1].viewport && p[1].div && p[1].div.offsetTop > 100); };
            assert.ok(await wvT.waitFor(() => laid(ir()._secondaryView) && laid(ir()._primaryView), 30000), "fixture: two halves");
            const got = {};
            for (const first of [false, true]) {
                ir().focusView(first);   // what a press in that half does (reader.js)
                await wvT.sleep(300);   // fixed-wait: a half just opened goes to its own first place.
                for (const v of [ir()._primaryView, ir()._secondaryView]) box(v).scrollTop = 0;
                assert.ok(await wvT.waitFor(() => tops().join() === "at the top,at the top", 5000), "fixture: both at the top: " + tops());
                rows()[1].click();   // on page 2
                await wvT.waitFor(() => tops().includes("moved"), 8000);
                await wvT.sleep(300);   // fixed-wait: that the other one does not follow.
                got[first ? "the first in use" : "the second in use"] = tops();
            }
            assert.deepEqual(got, { "the second in use": ["at the top", "moved"], "the first in use": ["moved", "at the top"] });
        }
        finally { ir().disableSplitView(); await wvT.waitFor(() => !ir()._secondaryView, 8000); }
    });

    it("the marks with References off: when the PDF opens, and in the second half of a split", function () {
        return reopened(async () => {
            assert.ok(await wvT.waitFor(() => marksIn(ir()._primaryView) > 0, 30000), "marks in the page");
            ir().toggleHorizontalSplit(true);
            try { assert.ok(await wvT.waitFor(() => marksIn(ir()._secondaryView) === marksIn(ir()._primaryView), 30000), "as many in the second half: " + marksIn(ir()._secondaryView)); }
            finally { ir().disableSplitView(); await wvT.waitFor(() => !ir()._secondaryView, 8000); }
        });
    });

    it("the marks with References off, on a PDF whose structure data comes after its first page", async function () {
        const SDT = Z.SDT, own = Object.prototype.hasOwnProperty.call(SDT, "getPack"), had = SDT.getPack, stamp = wv._wvOutlineSdtStamp, figs = wv._wvPrevFigObjs;
        let looked = 0, asked = false;
        // None when the marks look for it first; there for who asks for it after that.
        wv._wvPrevFigObjs = function (r) { looked++; return figs.call(this, r); };
        wv._wvOutlineSdtStamp = function (a) { return asked ? stamp.call(this, a) : Promise.resolve(""); };
        SDT.getPack = async function (...args) { const late = looked > 0, r = await had.apply(SDT, args); if (late) asked = true; return r; };
        try {
            await reopened(async () => {
                assert.ok(await wvT.waitFor(() => marksIn(ir()._primaryView) > 0, 30000), "marks in the page; looked for: " + looked + ", asked for: " + asked);
            });
        }
        finally { delete wv._wvPrevFigObjs; delete wv._wvOutlineSdtStamp; if (own) SDT.getPack = had; else delete SDT.getPack; }
    });

    it("the Outline setting turned off takes the marks, words and links out of an open PDF; on, they are back", async function () {
        await aside();
        const D = ir()._primaryView._iframeWindow.document, dd = ir()._primaryView._documentData;
        const linked = () => !!dd && wvT.lib().wvWrapLayers(dd, "_composePage").some((l) => l.layer === "olvLinks");
        await wv._wvOlvMarks(reader);
        assert.ok(await wvT.waitFor(() => marksIn(ir()._primaryView) > 0, 20000), "fixture: marks");
        const n = marksIn(ir()._primaryView), had = linked();
        // The References marks' own passes (that setting was turned on again just before) draw or clear these too: not here.
        wv._wvRefsMarksDraw = () => {};
        try {
            await wvT.withPref("weavero.readerOutlineTakeover", false, async () => {
                assert.ok(await wvT.waitFor(() => !D.querySelector(".wv-olv-marks, .wv-olv-letters"), 8000), "no mark, no word");
                assert.isFalse(linked(), "no link");
            });
            assert.ok(await wvT.waitFor(() => marksIn(ir()._primaryView) === n, 20000), "back: " + marksIn(ir()._primaryView) + " of " + n);
            assert.equal(linked(), had, "the links too");
        }
        finally { delete wv._wvRefsMarksDraw; }
    });

    it("the Outline tab opened again on views that lost their marks draws them", async function () {
        const outline = async () => { ir().toggleSidebar(true); reader._internalReader.setSidebarView("outline"); assert.ok(await wvT.waitFor(() => !!view(), 20000), "the tab"); await wv._wvReaderRenderOutline(reader, idoc); };
        await outline();
        assert.ok(await wvT.waitFor(() => !!tab("figure") && !tab("figure").hidden && !tab("figure").hasAttribute("data-reading"), 20000), "fixture: the tab has read the paper");
        assert.ok(await wvT.waitFor(() => marksIn(ir()._primaryView) > 0, 20000), "fixture: with its marks");
        await aside();
        wv._wvOlvMarksClear(reader);
        assert.equal(marksIn(ir()._primaryView), 0, "fixture: none");
        await outline();
        assert.ok(await wvT.waitFor(() => marksIn(ir()._primaryView) > 0, 20000), "marks");
    });

    /** With WV_TEST_OUT: the top of the Outline tab and the page beside it, in light, in dark and with a Sepia page, in <WV_TEST_OUT>/tiles/. */
    const shotOfTiles = async (name) => {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "tiles"), w = idoc.defaultView, r = view().getBoundingClientRect(), pv = Cu.waiveXrays(reader._internalReader)._primaryView, was = pv._lightTheme;
        await IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
        for (const look of ["light", "dark", "sepia"]) {
            Services.prefs.setIntPref("ui.systemUsesDarkTheme", look === "dark" ? 1 : 0);
            if (look === "sepia") pv.setLightTheme(Cu.cloneInto({ id: "wv-test", label: "t", background: "#F4ECD8", foreground: "#000000" }, pv._iframeWindow));
            await wvT.sleep(700);   // fixed-wait: the theme's repaint has no signal
            const bmp = await wvT.picture(w, new w.DOMRect(r.left, Math.max(0, r.top - 44), Math.min(r.width + 260, w.innerWidth - r.left), Math.min(r.height, 260)), 2);
            const c = idoc.createElement("canvas");
            c.width = bmp.width; c.height = bmp.height; c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((ok) => c.toBlob(ok));
            await IOUtils.write(PathUtils.join(dir, name + "-" + look + "-z" + parseInt(Zotero.version, 10) + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
        pv.setLightTheme(was || null);
    };

    // MJT 2026-12-30, on Sections standing alone over the whole row, then four tiles: "Why first appears like this?"
    it("while the PDF is read the four tiles are in their places, all but Sections dimmed; nothing moves once it is", async function () {
        wvT.closeReaderTab(reader);
        await wvT.sleep(500);   // fixed-wait: the closed tab's reader lets go of its file
        const was = wv._wvOlvRead, busy = new Localization(["weavero.ftl"], true).formatValueSync("weavero-refs-sec-reading");
        let go = null;
        wv._wvOlvRead = function (...a) { return new Promise((yes) => { go = () => yes(was.apply(this, a)); }); };
        const places = () => KINDS.map((v) => { const r = tab(v).getBoundingClientRect(); return [Math.round(r.left * 100) / 100, Math.round(r.width * 100) / 100]; });
        const below = () => { const b = view().querySelector(".wv-olv-bar").getBoundingClientRect(); return [b.top, b.bottom]; };
        try {
            await open(att);
            assert.ok(await wvT.waitFor(() => !!go && outline().length > 0, 20000), "the outline is there, the structure being read");
            const at = places(), bar = below(), ir = reader._internalReader, wide = view().getBoundingClientRect().width, own = Cu.waiveXrays(ir)._state.sidebarWidth || 240;
            /** The same in the narrowest sidebar. */
            const narrow = async (name) => {
                ir.setSidebarWidth(180);
                assert.ok(await wvT.waitFor(() => view().getBoundingClientRect().width < wide - 20, 8000), "fixture: narrower than " + wide);
                await wvT.sleep(300);   // fixed-wait: the sidebar's own layout
                const got = [places(), below()];
                await shotOfTiles(name + "-narrow");
                ir.setSidebarWidth(own);
                assert.ok(await wvT.waitFor(() => Math.abs(view().getBoundingClientRect().width - wide) < 1, 8000), "fixture: as wide as before");
                return got;
            };
            assert.isAbove(at[1][1], 20, "Figures has its width");
            assert.isAtMost(Math.max(...at.map((x) => x[1])) - Math.min(...at.map((x) => x[1])), 0.02, "four equal tiles: " + JSON.stringify(at));
            assert.equal(tab("section").querySelector(".wv-olv-count").textContent, "2", "Sections has its number");
            for (const v of KINDS.slice(1)) {
                const b = tab(v);
                assert.deepEqual([b.getAttribute("aria-disabled"), b.querySelector(".wv-olv-count").textContent, b.hasAttribute("tabindex"), idoc.defaultView.getComputedStyle(b).opacity], ["true", "", false, "0.4"], v);
                assert.include(b.title, busy, v + " says that it is being read");
                assert.equal(b.getAttribute("aria-label"), b.title);
                b.click();
            }
            assert.equal(shown(), "section", "a click does nothing");
            assert.isTrue(displayed(".wv-outline-list"));
            await shotOfTiles("reading");
            const small = await narrow("reading");
            assert.isAtMost(Math.max(...small[0].map((x) => x[1])) - Math.min(...small[0].map((x) => x[1])), 0.02, "narrow: four equal tiles: " + JSON.stringify(small[0]));
            go();
            assert.ok(await filled(), "read");
            assert.deepEqual(places(), at, "each tile where it was");
            assert.deepEqual(below(), bar, "and the list under them");
            assert.deepEqual(KINDS.map((v) => tab(v).querySelector(".wv-olv-count").textContent), ["2", "2", "", "1"]);
            assert.notInclude(tab("table").title, busy, "now it is known that there is none");
            await shotOfTiles("read");
            assert.deepEqual(await narrow("read"), small, "nor in the narrowest sidebar");
            this.test.title += " (left, width: " + JSON.stringify(at) + ", top, bottom: " + JSON.stringify(bar) + "; narrow: " + JSON.stringify(small) + ")";
        }
        finally { wv._wvOlvRead = was; if (go) go(); }
    });

    it("a PDF Zotero cannot read: Sections alone, once that is known", async function () {
        const was = wv._wvOlvRead;
        wvT.closeReaderTab(reader);
        await wvT.sleep(500);   // fixed-wait: the closed tab's reader lets go of its file
        wv._wvOlvRead = async () => null;
        try {
            await open(att);
            assert.ok(await wvT.waitFor(() => KINDS.slice(1).every((v) => tab(v).hidden && !tab(v).hasAttribute("data-reading")), 20000), "the others go");
            assert.isFalse(tab("section").hidden);
            await shotOfTiles("refused");
        }
        finally { wv._wvOlvRead = was; }
    });

    it("a new user: the text view with its sections alone, the graphical view with its figures alone", async function () {
        wvT.closeReaderTab(reader);
        await wvT.sleep(500);   // fixed-wait: the closed tab's reader lets go of its file
        Zotero.Prefs.clear(PREF, true);
        // A PDF opened before keeps its view until Zotero closes.
        await open(unseen);
        assert.ok(await filled());
        assert.equal(mode(), "text");
        assert.equal(shown(), "section");
        assert.isTrue(displayed(".wv-outline-list"));
        assert.lengthOf(view().querySelectorAll(".wv-outline-obj"), 0, "the outline, no line in it");
        sw("graph").click();
        assert.equal(mode(), "graph");
        assert.equal(shown(), "figure");
        assert.deepEqual(labels(), ["Figure 1", "Figure 2"]);
    });

    it("the tiles are the same for all PDFs: one opened later has them, and a click there changes the one that is open", async function () {
        const first = reader, was = wv._wvOlvRead;
        const at = (r) => KINDS.filter((v) => r._iframeWindow.document.querySelector(".wv-olv-tab[data-view=" + v + "]").hasAttribute("data-selected")).join();
        only("figure");
        tab("equation").click();
        assert.equal(at(first), "figure,equation");
        wv._wvOlvRead = async () => structure();   // the other PDF has them too
        try {
            await open(bare2);
            assert.notEqual(reader, first, "fixture: another PDF");
            assert.ok(await filled());
            assert.ok(await wvT.waitFor(() => shown() === "figure,equation", 8000), "opened later: " + shown());
            tab("equation").click();
            assert.equal(shown(), "figure");
            assert.ok(await wvT.waitFor(() => at(first) === "figure", 8000), "the one that is open: " + at(first));
        }
        finally { wv._wvOlvRead = was; wvT.closeReaderTab(first); }
    });
});
