/* global describe, it, before, after, afterEach, assert, Zotero, Components, PathUtils, IOUtils */

// The outline with one line for each figure, table and equation among its own rows (modules/outline-lines.ts,
// branch figout, 2026-12-27; the Outline tab's text mode). Which row a line stands under, what a search
// keeps and where a drop goes: test/unit/olv-lines.unit.ts. Here, in a real reader: the lines come and go
// without a change to the rows; and no key, drop, click or first edit reaches an entry, or another
// entry than without them, because a line is there.
//
// The fixture is a real two-page PDF with an outline of its own, two levels deep; its STRUCTURE is planted
// (`_wvOlvRead` on the instance), as in outline-objects.spec.js.

describe("Weavero — figures, tables and equations as lines in the outline", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    const PREF = "extensions.zotero.weavero.outlineView";
    let wv, att, reader, idoc, prefWas;

    const PROSE = "Drops falling on soft solids spread, splash or bounce depending on the impact speed.";
    function pdf() {
        const text = (x, y, size, t) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + t.replace(/[\\()]/g, "\\$&") + ") Tj ET\n";
        const p = [
            text(72, 720, 14, "1. Introduction") + text(72, 700, 10, PROSE) + "0.2 0.4 0.8 rg 150 600 300 80 re f\n" + text(72, 580, 9, "Figure 1. The set-up.")
                + text(72, 540, 14, "1.1 Aims") + text(72, 520, 10, PROSE) + "0.8 0.2 0.2 rg 200 300 200 200 re f\n" + text(72, 280, 9, "Figure 2. Regimes of the impact."),
            text(72, 720, 14, "2. Methods") + text(72, 700, 10, PROSE) + text(200, 500, 11, "a = b + c") + text(500, 500, 11, "(2.1)"),
        ];
        const o = [];
        o[1] = "<< /Type /Catalog /Pages 2 0 R /Outlines 8 0 R >>";
        o[2] = "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>";
        for (let i = 0; i < 2; i++) {
            o[3 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + (6 + i) + " 0 R >>";
            o[6 + i] = "<< /Length " + p[i].length + " >>\nstream\n" + p[i] + "endstream";
        }
        o[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[8] = "<< /Type /Outlines /First 9 0 R /Last 11 0 R /Count 2 >>";
        o[9] = "<< /Title (1. Introduction) /Parent 8 0 R /Next 11 0 R /First 10 0 R /Last 10 0 R /Count -1 /Dest [3 0 R /XYZ 72 735 0] >>";
        o[10] = "<< /Title (1.1 Aims) /Parent 9 0 R /Dest [3 0 R /XYZ 72 555 0] >>";
        o[11] = "<< /Title (2. Methods) /Parent 8 0 R /Prev 9 0 R /Dest [4 0 R /XYZ 72 735 0] >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + o[i] + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    function structure() {
        const side = { flowClass: "auxiliary" };
        const node = (type, box, text, more) => Object.assign({ type, anchor: { pageRects: [box] }, content: [{ text }] }, more);
        return { catalog: { pages: [0, 1].map(() => ({ viewRect: [0, 0, 612, 792] })) }, content: [
            node("paragraph", [0, 72, 697, 520, 710], PROSE),
            node("image", [0, 150, 600, 450, 680], "", side), node("caption", [0, 72, 578, 520, 590], "Figure 1. The set-up.", side),
            node("paragraph", [0, 72, 517, 520, 530], PROSE),
            node("image", [0, 200, 300, 400, 500], "", side), node("caption", [0, 72, 278, 520, 290], "Figure 2. Regimes of the impact.", side),
            node("paragraph", [1, 72, 697, 520, 710], PROSE), node("math", [1, 200, 497, 530, 512], "a = b + c (2.1)", side),
        ] };
    }

    const view = () => idoc.querySelector(".wv-outline-reader-view");
    const tree = () => view().querySelector(".wv-outline-list");
    const tab = (v) => view().querySelector(".wv-olv-tab[data-view=" + v + "]");
    const rows = () => Array.from(tree().querySelectorAll(".wv-outline-row"));
    const lines = () => Array.from(tree().querySelectorAll(".wv-outline-obj"));
    const row = (name) => rows().find((r) => r.querySelector(".wv-outline-label").textContent === name);
    const line = (label) => lines().find((l) => l.querySelector(".wv-olv-one-label").textContent === label);
    /** The list, top down: a section's title, or a line's label after "+". */
    const all = () => Array.from(tree().children).filter((c) => c.matches(".wv-outline-row, .wv-outline-obj"))
        .map((c) => (c.matches(".wv-outline-row") ? c.querySelector(".wv-outline-label").textContent : "+" + c.querySelector(".wv-olv-one-label").textContent));
    const key = (el, k, more) => el.dispatchEvent(new idoc.defaultView.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
    const store = () => JSON.stringify(wv._wvOutlineHasCurated(att.libraryID, att.key) ? wv._wvOutlineDoc(att.libraryID, att.key).entries : null);
    const titles = () => ((JSON.parse(store()) || []).map((e) => "  ".repeat(e.indentLevel || 0) + e.title));
    const mid = (el) => { const b = el.getBoundingClientRect(); return (b.top + b.bottom) / 2; };
    const render = () => wv._wvReaderRenderOutline(reader, idoc);
    /** Text, with the kinds asked for beside the sections. */
    const show = async (...kinds) => {
        wv._wvOlvMode(reader, "text");
        for (const v of ["section", "figure", "table", "equation"]) if (!tab(v).hasAttribute("aria-disabled") && tab(v).hasAttribute("data-selected") !== (v === "section" || kinds.includes(v))) tab(v).click();
        await wvT.sleep(300);   // fixed-wait: the outline's render that a click on a tile asks for (150 ms) is over
        await render();
    };
    const twisty = (title) => row(title).querySelector(".wv-outline-twisty");
    /** Every section open, or shut. */
    const fold = async (open) => { wv._wvOutlineSetAllExpanded(reader, idoc, open); assert.ok(await wvT.waitFor(() => rows().length === (open ? 3 : 2), 8000), "the rows: " + all().join()); };
    const FOLDED = ["1. Introduction", "2. Methods"], OPEN = ["1. Introduction", "+Figure 1", "1.1 Aims", "+Figure 2", "2. Methods", "+(2.1)"];

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOlvLinesDraw");
        prefWas = Zotero.Prefs.get(PREF, true);
        const path = PathUtils.join(PathUtils.tempDir, "wv-olv-lines-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        assert.ok((await (/** @type {any} */ (Zotero)).SDT.getPack(att.id, { isPriority: true })).ok, "Zotero built its structure data");
        wv._wvOlvRead = async () => structure();
        Zotero.Prefs.set(PREF, "section", true);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader");
        assert.ok(await wvT.waitFor(() => { const v = reader._internalReader && Cu.waiveXrays(reader._internalReader)._primaryView, w = v && v._iframeWindow; return !!(w && w.PDFViewerApplication && w.PDFViewerApplication.pdfDocument); }, 30000), "its PDF");
        idoc = reader._iframeWindow.document;
        reader._internalReader.toggleSidebar(true);
        reader._internalReader.setSidebarView("outline");
        assert.ok(await wvT.waitFor(() => !!view() && !!tab("figure") && !tab("figure").hidden && !tab("figure").hasAttribute("data-reading") && rows().length === 2, 30000), "the outline and its tiles");
    });

    after(async function () {
        delete wv._wvOlvRead;
        if (prefWas === undefined) Zotero.Prefs.clear(PREF, true); else Zotero.Prefs.set(PREF, prefWas, true);
        if (reader) wvT.closeReaderTab(reader);
        await wvT.sleep(500);   // fixed-wait: the closed tab's reader lets go of its file
        if (att) await wvT.erase(att);
    });

    afterEach(async function () {
        if (!idoc || !view()) return;
        reader._wvOutlineDragSrc = null;
        if (wv._wvOutlineHasCurated(att.libraryID, att.key)) await wv._wvOutlineRevert(att.libraryID, att.key);
        wv._wvUndoClear(wv._wvOutlineUndoScope({ libraryID: att.libraryID, itemKey: att.key }));
        reader._wvOutlineSel = null;
        reader._wvOutlineExpanded = null;
        await show("figure", "equation");
        await fold(true);
    });

    it("the lines come under their sections, opened for them, and go", async function () {
        await show();
        assert.deepEqual(all(), FOLDED, "folded, as the outline is at first");
        tab("figure").click();
        assert.ok(await wvT.waitFor(() => all().join() === "1. Introduction,+Figure 1,1.1 Aims,+Figure 2,2. Methods", 8000), "one click shows them: " + all().join());
        tab("equation").click();
        assert.ok(await wvT.waitFor(() => all().join() === OPEN.join(), 8000), all().join());
        assert.equal(line("Figure 1").querySelector(".wv-olv-one-text").textContent, "Figure 1 The set-up.");
        assert.equal(line("(2.1)").querySelector(".wv-olv-one-text").textContent, "(2.1)", "an equation: its number only");
        for (const l of lines()) assert.isUndefined(l._wvOl, "no entry");
        const one = lines().map((l) => l.getBoundingClientRect().height);
        assert.isBelow(Math.max(...one), 1.6 * Math.min(...one), "one line each: " + one);
        tab("figure").click();
        tab("equation").click();
        assert.deepEqual(all(), ["1. Introduction", "1.1 Aims", "2. Methods"]);
        assert.isTrue(twisty("2. Methods").classList.contains("wv-outline-leaf"), "nothing in it any more: no arrow");
        assert.isFalse(twisty("1. Introduction").classList.contains("wv-outline-leaf"), "a section with a subsection keeps its own");
    });

    it("a line is folded with its section, one that holds nothing else by an arrow of its own", async function () {
        assert.deepEqual(all(), OPEN);
        const shut = (t) => twisty(t).classList.contains("wv-outline-collapsed");
        for (const t of ["1. Introduction", "1.1 Aims", "2. Methods"]) assert.isFalse(twisty(t).classList.contains("wv-outline-leaf") || shut(t), "open: " + t);
        twisty("2. Methods").click();
        assert.ok(await wvT.waitFor(() => all().join() === OPEN.slice(0, -1).join(), 8000), all().join());
        assert.isTrue(shut("2. Methods"));
        twisty("1. Introduction").click();
        assert.ok(await wvT.waitFor(() => all().join() === FOLDED.join(), 8000), all().join());
        twisty("1. Introduction").click();
        assert.ok(await wvT.waitFor(() => all().join() === OPEN.slice(0, -1).join(), 8000), "as it was inside: " + all().join());
        await fold(false);
        assert.deepEqual(all(), FOLDED);
        await fold(true);
        assert.deepEqual(all(), OPEN);
    });

    it("a list scrolled down among the lines is not moved by a render", async function () {
        await fold(true);
        tree().style.flex = "0 0 40px";
        try {
            tree().scrollTop = 1000;
            const was = tree().scrollTop;
            assert.isAbove(was, rows().length * 20 - 40, "further than the rows alone reach: " + was);
            await render();
            assert.equal(tree().scrollTop, was);
        }
        finally { tree().style.flex = ""; tree().scrollTop = 0; }
    });

    it("a drop over a line goes after the section above it, or before its first subsection; the blue line stands there", async function () {
        await fold(true);
        const at = (l) => { const t = wv._wvOutlineDropAt(tree(), mid(line(l))); return [t.row.querySelector(".wv-outline-label").textContent, t.orient]; };
        assert.deepEqual(at("Figure 1"), ["1.1 Aims", -1]);
        assert.deepEqual(at("Figure 2"), ["1.1 Aims", 1]);
        assert.deepEqual(at("(2.1)"), ["2. Methods", 1]);
        const t = wv._wvOutlineDropAt(tree(), mid(line("Figure 2")));
        wv._wvOutlineShowDrop(idoc, tree(), t.row, t.orient, 0);
        const ind = tree().querySelector(".wv-outline-drop-ind");
        assert.equal(ind.nextElementSibling, row("2. Methods"), "under the lines of the section above");
        wv._wvOutlineHideDropInd(idoc);
        // Dropped there for real, the section lands where the line stood: nothing goes to the end.
        const u = wv._wvOutlineDropAt(tree(), mid(line("Figure 2")));
        assert.equal(u.index, 1);
        await wv._wvOutlineReorder(reader, idoc, [2], u.index, u.orient, 1);
        assert.deepEqual(titles(), ["1. Introduction", "  1.1 Aims", "  2. Methods"]);
    });

    it("a section selected, then a click on a line: Delete deletes nothing, on the line nor with the focus gone", async function () {
        const was = store();
        row("2. Methods").click();
        assert.isTrue(row("2. Methods").classList.contains("wv-outline-selected"));
        line("Figure 1").click();
        assert.lengthOf(tree().querySelectorAll(".wv-outline-selected, .wv-outline-active"), 0, "the outline has no cursor left");
        assert.equal(reader._wvOutlineSel.size, 0);
        assert.equal(idoc.activeElement, line("Figure 1"));
        key(line("Figure 1"), "Delete");
        key(line("Figure 1"), "Backspace");
        line("Figure 1").blur();
        key(idoc.body, "Delete");
        await wvT.sleep(400);   // fixed-wait: a delete that must not come has no sign to wait for
        assert.equal(store(), was);
        assert.deepEqual(all(), OPEN);
    });

    it("Select All and Delete take the sections, Undo brings them back, the lines with them", async function () {
        const open = async () => { wv._wvOutlineSetAllExpanded(reader, idoc, true); assert.ok(await wvT.waitFor(() => lines().length === 3, 8000), "every line: " + all().join()); };
        await fold(false);
        row("1. Introduction").click();
        key(row("1. Introduction"), "a", { ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac });
        assert.lengthOf(tree().querySelectorAll(".wv-outline-selected"), 2);
        assert.isNull(tree().querySelector(".wv-outline-obj.wv-outline-selected"));
        reader._wvOutlineSel.delete("idx-0");
        row("1. Introduction").classList.remove("wv-outline-selected");
        key(row("2. Methods"), "Delete");
        assert.ok(await wvT.waitFor(() => titles().length === 2 && !row("2. Methods"), 8000), titles().join());
        await open();   // no line went with it
        await wv._wvTabUndoRedo(reader, idoc, "undo");
        assert.ok(await wvT.waitFor(() => !!row("2. Methods"), 8000), all().join());
        await open();
        assert.include(all().join(), "2. Methods,+(2.1)");
    });

    it("Shift+click across lines selects the sections between, no line", async function () {
        await fold(true);
        const W = idoc.defaultView;
        line("Figure 1").click();
        row("2. Methods").dispatchEvent(new W.MouseEvent("click", { shiftKey: true, bubbles: true, cancelable: true }));
        assert.deepEqual(Array.from(tree().querySelectorAll(".wv-outline-selected")).map((r) => r.querySelector(".wv-outline-label").textContent), ["1. Introduction", "1.1 Aims", "2. Methods"], "from the section of the line");
        assert.isNull(tree().querySelector(".wv-outline-obj.wv-olv-active"), "the cursor left the line");
    });

    it("the first edit of the paper's own outline reaches the row it is made on", async function () {
        await wv._wvOutlineBeginRename(reader, idoc, row("2. Methods")._wvOl.entry, row("2. Methods")._wvOl.index, false);
        const input = tree().querySelector(".wv-outline-rename-input");
        assert.ok(input, "its box");
        const old = line("Figure 1");
        wv._wvOlvLines(reader);   // as the structure or the page labels that come late do
        assert.notEqual(line("Figure 1"), old, "the lines are new ones");
        assert.isTrue(input.isConnected, "the name being typed stays");
        input.value = "2. Method";
        key(input, "Enter");
        // The paper's own outline is copied first, then the name is written: two steps.
        assert.ok(await wvT.waitFor(() => titles().includes("2. Method"), 8000), "stored: " + titles().join());
        assert.deepEqual(titles(), ["1. Introduction", "  1.1 Aims", "2. Method"]);
        assert.ok(await wvT.waitFor(() => !!row("2. Method") && lines().length === 3, 8000), all().join());
    });

    it("the edited outline deleted: the paper's own is back with its lines", async function () {
        await wv._wvOutlineBeginRename(reader, idoc, row("2. Methods")._wvOl.entry, row("2. Methods")._wvOl.index, false);
        const input = tree().querySelector(".wv-outline-rename-input");
        input.value = "2. Method";
        key(input, "Enter");
        assert.ok(await wvT.waitFor(() => !!row("2. Method") && lines().length === 3, 8000), "fixture: an edited outline with its lines: " + all().join());
        const real = Services.prompt;
        let asked = 0;
        Services.prompt = /** @type {any} */ ({ confirm: () => { asked++; return true; } });
        try { wv._wvOutlineDoRevert(reader, idoc); }
        finally { Services.prompt = real; }
        assert.equal(asked, 1);
        assert.ok(await wvT.waitFor(() => !wv._wvOutlineHasCurated(att.libraryID, att.key), 8000), "deleted");
        await wvT.sleep(300);   // fixed-wait: the render after the delete
        assert.ok(await wvT.waitFor(() => all().includes("+Figure 1") && all().includes("+(2.1)"), 8000), all().join());
    });

    it("the arrows go through sections and lines, one ring, the focus on it", async function () {
        const ring = (el) => idoc.defaultView.getComputedStyle(el).outlineStyle !== "none";
        const rings = () => rows().map((r) => r.querySelector(".wv-outline-label")).concat(lines().map((l) => l.querySelector(".wv-olv-one-text"))).filter(ring).map((e) => e.textContent);
        row("1. Introduction").click();
        const seen = [];
        for (const k of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp", "ArrowUp", "ArrowLeft"]) {
            key(idoc.activeElement, k);
            const on = idoc.activeElement;
            seen.push(on.matches(".wv-outline-obj") ? "+" + on.querySelector(".wv-olv-one-label").textContent : on.querySelector(".wv-outline-label").textContent);
            assert.lengthOf(rings(), 1, k + ": " + rings().join("|"));
        }
        assert.deepEqual(seen, ["+Figure 1", "1.1 Aims", "+Figure 2", "2. Methods", "+(2.1)", "2. Methods", "+Figure 2", "1.1 Aims"]);
        assert.isNull(tree().querySelector(".wv-outline-rename-input"));
        row("1. Introduction").click();
        key(row("1. Introduction"), "ArrowRight");
        assert.equal(idoc.activeElement, line("Figure 1"), "Right on an open section: the first thing in it");
        row("1. Introduction").click();
        key(row("1. Introduction"), "ArrowDown");
        for (const k of ["ArrowRight", " "]) key(idoc.activeElement, k);
        assert.equal(idoc.activeElement, line("Figure 1"), "nothing to open there");
        assert.lengthOf(tree().querySelectorAll(".wv-outline-selected"), 0);
    });

    it("a search that finds a figure keeps its section, dimmed; what finds nothing says so", async function () {
        const box = Array.from(idoc.querySelectorAll("#sidebarContainer input")).find((i) => i.offsetParent && !i.classList.contains("wv-bm-search-input"));
        const ask = async (q) => { if (box) box.value = q; else Cu.waiveXrays(reader._internalReader)._state.outlineQuery = q; await render(); };
        try {
            await ask("fig 2");
            assert.deepEqual(all(), ["1. Introduction", "1.1 Aims", "+Figure 2"]);
            assert.isTrue(row("1.1 Aims").classList.contains("wv-outline-dimmed"));
            assert.isNull(tree().querySelector(".wv-outline-empty"));
            tab("figure").click();
            assert.ok(await wvT.waitFor(() => !!tree().querySelector(".wv-outline-empty"), 8000), "without figures, nothing: " + all().join());
            tab("figure").click();
            assert.ok(await wvT.waitFor(() => all().join() === "1. Introduction,1.1 Aims,+Figure 2", 8000), all().join());
        }
        finally { await ask(""); }
        assert.deepEqual(all(), OPEN);
    });

    it("pointing at a line shows its picture beside the panel; leaving takes it away", async function () {
        const W = idoc.defaultView, host = () => idoc.getElementById("wv-cite-preview"), l = line("Figure 1"), over = (type, to) => l.dispatchEvent(new W.MouseEvent(type, { bubbles: true, relatedTarget: to }));
        over("mouseover", null);
        const img = await wvT.waitFor(() => { const i = host() && host().querySelector("img"); return i && i.complete && i.naturalWidth ? i : null; }, 20000);
        assert.ok(img, "the picture");
        assert.closeTo(img.naturalWidth / img.naturalHeight, 300 / 80, 0.2, "the figure, not the text around it");
        assert.isAtLeast(host().getBoundingClientRect().left, view().getBoundingClientRect().right, "beside the panel");
        assert.isFalse(l.hasAttribute("title"), "no tooltip with it");
        over("mouseout", null);
        assert.isNull(host());
        assert.equal(l.getAttribute("title"), "Figure 1. The set-up.");
    });

    it("a line clicked, or right-clicked, before its picture is there: none comes", async function () {
        const W = idoc.defaultView, host = () => idoc.getElementById("wv-cite-preview");
        const none = async (l, why) => {
            await wvT.sleep(1200);   // fixed-wait: a picture that must not come (500 ms, then its drawing) has no sign to wait for
            assert.isNull(host(), why);
            assert.equal(l.getAttribute("title"), "Figure 1. The set-up.", why + ": its tooltip is back");
        };
        const point = (l) => { l.dispatchEvent(new W.MouseEvent("mouseover", { bubbles: true, relatedTarget: null })); assert.isFalse(l.hasAttribute("title"), "a picture is due"); };
        const l = line("Figure 1");
        point(l);
        l.click();
        await none(l, "a click in the outline");
        tab("section").click();
        try {
            const p = Array.from(view().querySelectorAll(".wv-olv-list .wv-olv-one")).find((r) => r._wvOlv.o.label === "Figure 1");
            point(p);
            p.dispatchEvent(new W.MouseEvent("auxclick", { button: 2, bubbles: true, cancelable: true, clientX: 30, clientY: 200 }));
            assert.ok(idoc.getElementById("wv-bm-reader-ctxmenu"), "the menu");
            await none(p, "a right-click in the list without sections");
        }
        finally { wv._wvCloseReaderBmContextMenu(idoc); tab("section").click(); }
    });

    it("Sections off: the same lines in a list of their own, under light headings", function () {
        tab("section").click();
        const list = view().querySelector(".wv-olv-list");
        assert.isFalse(list.hidden);
        assert.deepEqual(Array.from(list.children).map((c) => (c.querySelector(".wv-olv-one-label") || c).textContent), ["1. Introduction", "Figure 1", "1.1 Aims", "Figure 2", "2. Methods", "(2.1)"]);
        assert.isNull(list.querySelector(".wv-olv-pic, .wv-olv-title, .wv-olv-btn"), "no picture, no caption, no mentions");
        assert.lengthOf(lines(), 0, "none left in the hidden outline");
        tab("section").click();
        assert.deepEqual(all(), OPEN);
    });

    const sw = (m) => view().querySelector(".wv-olv-mode[data-mode=" + m + "]");
    const mode = () => view().querySelector(".wv-olv-mode[aria-selected=true]").getAttribute("data-mode");

    it("the switch: at the end of the header in both modes, one click each way, the choice kept; the header drawn again keeps it and its focus", async function () {
        const at = () => { const b = sw("text").parentNode.getBoundingClientRect(); return [b.left, b.top, b.width].join(); }, was = at();
        assert.equal(view().querySelector(".wv-outline-head").lastElementChild, sw("text").parentNode);
        assert.equal(sw("text").parentNode.getAttribute("role"), "tablist");
        sw("graph").click();
        assert.equal(mode(), "graph");
        assert.isFalse(view().querySelector(".wv-olv-list").hidden);
        assert.equal(at(), was, "it does not move");
        assert.match(String(Zotero.Prefs.get(PREF, true)), /^graph\|section,figure,equation\|/);
        sw("text").click();
        assert.deepEqual(all(), OPEN, "back with one click");
        assert.match(String(Zotero.Prefs.get(PREF, true)), /^text\|section,figure,equation\|/);
        const old = sw("graph");
        old.focus();
        await render();
        assert.notEqual(sw("graph"), old, "a new one");
        assert.equal(idoc.activeElement, sw("graph"), "with the focus");
        assert.equal(view().querySelector(".wv-outline-head").lastElementChild, sw("graph").parentNode);
    });

    it("the switch by keys: the arrows move, Enter and Space switch, no other key reaches the outline", async function () {
        const was = store();
        row("2. Methods").click();
        sw("text").focus();
        key(sw("text"), "ArrowRight");
        assert.equal(idoc.activeElement, sw("graph"));
        assert.equal(mode(), "text", "nothing switched");
        key(sw("graph"), "Enter");
        assert.equal(mode(), "graph");
        assert.equal(idoc.activeElement, sw("graph"), "the focus stays");
        key(sw("graph"), "ArrowLeft");
        key(sw("text"), " ");
        assert.equal(mode(), "text");
        key(sw("text"), "Delete");
        await wvT.sleep(400);   // fixed-wait: a delete that must not come has no sign to wait for
        assert.equal(store(), was);
    });

    it("a switch keeps the place: the figure in sight, and the outline as it was left on the way back", async function () {
        const list = () => view().querySelector(".wv-olv-list"), top = (el, l) => el.getBoundingClientRect().top - l.getBoundingClientRect().top;
        const inSight = (el, l) => top(el, l) < l.clientHeight && top(el, l) + el.getBoundingClientRect().height > 0;
        for (const el of [tree(), list()]) el.style.flex = "0 0 40px";
        try {
            tree().scrollTop = 0;
            tree().scrollTop = top(line("Figure 2"), tree());
            const was = tree().scrollTop;
            assert.isAbove(was, 0);
            sw("graph").click();
            const fig = Array.from(list().querySelectorAll(".wv-olv-row")).find((r) => r._wvOlv && r._wvOlv.o.label === "Figure 2");
            assert.ok(fig, "figure 2 is there");
            assert.isTrue(inSight(fig, list()), "in sight: " + top(fig, list()));
            sw("text").click();
            assert.closeTo(tree().scrollTop, was, 1);
            // The section with the cursor, where only figures show: its own first figure.
            row("1. Introduction").click();
            tree().scrollTop = 0;
            sw("graph").click();
            const one = Array.from(list().querySelectorAll(".wv-olv-row")).find((r) => r._wvOlv && r._wvOlv.o.label === "Figure 1");
            assert.isTrue(inSight(one, list()), "figure 1: " + top(one, list()));
        }
        finally { for (const el of [tree(), list()]) el.style.flex = ""; }
    });

    it("the place kept is still there once all that a click sets off is over, a section with the cursor elsewhere or none", async function () {
        const list = () => view().querySelector(".wv-olv-list"), top = (el, l) => el.getBoundingClientRect().top - l.getBoundingClientRect().top;
        const over = () => wvT.sleep(400);   // fixed-wait: a click in the sidebar could ask for a render (150 ms), which must not move the list; no sign to wait for
        const away = () => { if (idoc.activeElement) idoc.activeElement.blur(); };   // in the panel, the focus holds the list still
        await over();
        for (const el of [tree(), list()]) el.style.flex = "0 0 40px";
        try {
            for (const cursor of [false, true]) {
                const why = cursor ? "a cursor elsewhere: " : "no cursor: ";
                if (cursor) row("1. Introduction").click();
                away();
                tree().scrollTop = 0;
                tree().scrollTop = top(line("Figure 2"), tree());
                const was = tree().scrollTop;
                assert.isAbove(was, 0);
                sw("graph").click();
                const there = list().scrollTop, fig = Array.from(list().querySelectorAll(".wv-olv-row")).find((r) => r._wvOlv && r._wvOlv.o.label === "Figure 2");
                await over();
                assert.closeTo(list().scrollTop, there, 1, why + "graphical");
                assert.isTrue(fig.isConnected, "not drawn again");
                sw("text").click();
                await over();
                assert.closeTo(tree().scrollTop, was, 1, why + "the outline");
                // A tile in text mode: what is in sight stays too.
                tab("equation").click();
                await over();
                assert.isBelow(Math.abs(top(line("Figure 2"), tree())), 40, why + "after a tile");
                tab("equation").click();
            }
        }
        finally { for (const el of [tree(), list()]) el.style.flex = ""; }
    });

    it("by keys into the list after a switch: at the place kept, not at the top", function () {
        row("2. Methods").click();
        sw("graph").focus();
        key(sw("graph"), "Enter");
        tab("figure").focus();
        key(tab("figure"), "ArrowDown");
        const on = idoc.activeElement;
        assert.equal(on._wvOlv && on._wvOlv.o.label, "Figure 2", "the last figure before the section, which has none");
        sw("text").click();
    });

    const other = () => Array.from(view().querySelectorAll(".wv-olv-list .wv-olv-row"));
    const theirs = (name) => other().find((r) => r.querySelector(".wv-olv-name, .wv-olv-label, .wv-olv-one-label").textContent === name);
    const chosen = () => Array.from(tree().querySelectorAll(".wv-outline-selected, .wv-outline-active")).map((r) => r.querySelector(".wv-outline-label").textContent);

    it("a section selected, then a figure clicked in another list: back in the outline, Delete deletes nothing", async function () {
        const was = store();
        const visit = {
            "graphical, the outline with its lines": async () => { sw("graph").click(); theirs("Figure 2").click(); sw("text").click(); },
            "graphical, the outline alone": async () => { await show(); row("1. Introduction").click(); sw("graph").click(); theirs("Figure 2").click(); sw("text").click(); },
            "text, Sections off": async () => { await show("figure"); row("1. Introduction").click(); tab("section").click(); theirs("Figure 2").click(); tab("section").click(); },
        };
        for (const name of Object.keys(visit)) {
            row("1. Introduction").click();
            assert.deepEqual(chosen(), ["1. Introduction"]);
            await visit[name]();
            assert.isTrue(view().querySelector(".wv-olv-list").hidden, name + ": the outline is back");
            assert.deepEqual(chosen(), [], name);
            assert.equal(reader._wvOutlineSel.size, 0, name);
            key(view(), "Delete");
            key(view(), "Backspace");
            await wvT.sleep(400);   // fixed-wait: a delete that must not come has no sign to wait for
            assert.equal(store(), was, name);
        }
    });

    it("a section selected, then another one clicked in graphical: that one has the cursor in the outline, and Delete takes it alone", async function () {
        await show();
        await fold(false);
        row("1. Introduction").click();
        sw("graph").click();
        tab("section").click();
        try {
            theirs("1.1 Aims").click();
            assert.deepEqual(chosen(), [], "folded away in the outline: nothing is selected for it");
            theirs("2. Methods").click();
            sw("text").click();
            assert.deepEqual(chosen(), ["2. Methods"]);
            key(view(), "Delete");
            assert.ok(await wvT.waitFor(() => titles().length === 2, 8000), titles().join());
            assert.deepEqual(titles(), ["1. Introduction", "  1.1 Aims"]);
        }
        finally { sw("graph").click(); tab("section").click(); sw("text").click(); }
    });

    it("each mode has its own tiles; an entry added brings the outline back with its lines", async function () {
        const on = () => ["section", "figure", "table", "equation"].filter((v) => tab(v).hasAttribute("data-selected")).join();
        wv._wvOlvMode(reader, "graph");
        assert.notEqual(on(), "section,figure,equation");
        assert.isFalse(view().querySelector(".wv-olv-list").hidden);
        const made = await wv._wvOutlineCreateEntry(reader, idoc, "Mine", { pageIndex: 1, rects: [[72, 600, 200, 612]] });
        assert.ok(made && made.stored);
        assert.equal(on(), "section,figure,equation");
        assert.equal(mode(), "text");
        assert.include(all().join(), "2. Methods,Mine");
        assert.lengthOf(lines(), 3);
    });

    it("Reading Mode: the lines and the switch are there too", async function () {
        wv._wvReadingModeActive = () => true;
        try {
            await render();
            assert.lengthOf(lines(), 3);
            assert.ok(sw("text"), "the switch");
        }
        finally { delete wv._wvReadingModeActive; }
        await render();
        assert.lengthOf(lines(), 3);
    });
});
