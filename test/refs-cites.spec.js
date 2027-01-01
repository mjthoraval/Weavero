/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, Services */

// Where a paper cites each entry of its own reference list (branch backrefs, MJT 2026-12-02;
// study work/backrefs-feasibility-2026-12-02.md): lib/ref-cites.ts reads Zotero's `backRefs`
// (document-worker apply-refs.js Phase 2: on each block a citation links to, the paths of the
// text nodes that cite it), lib/ref-list.ts carries the places on each entry (`cites`), and
// refs.ts shows them -- the References section's "Cited N times" under a row, which opens the
// list of the places (page, sentence, the citation bold; a click shows it in the PDF and marks
// it, _wvRefsShowEntry), and in a reference's menu a column of the places beside its card
// (_wvRefsCardCites, plan row AC), or "Cited on p. ..." in a menu without a card (_wvRefsMenuCites).
//
// Two kinds of structure:
//   - built here, in the shape Zotero's has (as test/unit/ref-cites.unit.ts builds it, and
//     refs-match.spec.js its fixtures): the count, the list, the dedupe, the outliers of the
//     study (Barenblatt 1996's prose block with 241 backRefs, 240 of them "2"; Chellabi 2026's
//     "Equations (7)" linked to reference 7), no "0";
//   - Zotero's own, for a two-page PDF written here whose citations "[1]" ... "[4]" Zotero
//     links to a numbered list on page 2 (refs.spec.js's fixture): what the pack carries is
//     printed ("[wv-test] backrefs probe"), the Zotero 10 question of the study; with backRefs,
//     the places and the real click (the PDF's mark on the citation's boxes).

describe("Weavero — references: where the paper cites each entry (backRefs)", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    const made = [];
    let wv, win, reader, citing, citingAtt, packBackRefs = -1;
    const shown = [];

    const ENTRIES = [
        "Adams, J. 2016 Drop impact on a heated plate in a vacuum chamber. J. Test Mech. 812, 101-120.",
        "Davis, M. 2019 Bubble entrapment beneath falling droplets of viscous oil. Phys. Rev. Test 4, 053601.",
        "Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics. Annu. Rev. Test 53, 33-58.",
        "Garcia, S. 2018 Splashing of ethanol drops on smooth glass surfaces. Exp. Test Fluids 59, 77.",
    ];

    function fixturePDF() {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = line(72, 740, 14, "WV-TEST backrefs fixture");
        let y = 700;
        for (const t of ["Drops were studied before [1], and bubbles were trapped [2].", "Thin films drain slowly [3], and ethanol splashes [4].",
            "All four agree [1, 2, 3, 4]."]) { p1 += line(72, y, 10, t); y -= 14; }
        let p2 = line(72, 740, 12, "References");
        y = 715;
        ENTRIES.forEach((t, i) => { p2 += line(72, y, 9, "[" + (i + 1) + "]"); p2 += line(90, y, 9, t); y -= 15; });
        const objs = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream",
            "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
        ];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    // ---- structures built here (Zotero's shape) -------------------------------------
    /** A run on one line of page `page` at height `y`, starting `x0` points into a 50-500 line,
     *  each non-space character 5 points wide (text map: [header, page, x1, y1, x2, y2, c...]). */
    const run = (text, page = 0, y = 100, x0 = 0) => {
        const n = text.replace(/\s+/g, "").length;
        const ws = [];
        for (let i = 0; i < n; i++) ws.push(i === 0 ? [x0, 5] : 5);
        return { text, anchor: { textMap: JSON.stringify([[0, page, 50, y, 500, y + 10, ...ws]]) } };
    };
    const plain = (text) => ({ text });
    const para = (...content) => ({ type: "paragraph", content });
    const ref = (text, backRefs) => ({ type: "listitem", reference: true, content: [plain(text)], backRefs });
    /** The built paper: entries [1] cited 3 times (pages 2, 3 and 5; one of them two nodes of
     *  ONE citation, "Adams et al." + "[1]"; one an equation number), [2] once, [3] never,
     *  [4] a prose block's 241 backRefs (240 of them "2"), [5] on 14 pages (the menu's cap;
     *  14 sentences: the same sentence on the next page would be one of Zotero's near-copies). */
    function builtPaper() {
        const content = [];
        content.push(para(plain("Drop impact on hot plates was described by "), run("[1]", 1, 300, 40), plain(" first. It was then extended.")));
        content.push(para(plain("The vapour layer of "), run("Adams et al.", 2, 200, 100), plain(" "), run("[1]", 2, 200, 170),
            plain(" sets the rebound. Combining Equations "), run("(1)", 2, 220, 10), plain(" and (2) gives the time.")));
        content.push(para(plain("Bubbles are trapped "), run("[2]", 3, 150, 60), plain(". Later work "), run("[1]", 4, 150, 200), plain(" agrees.")));
        const kids = [];
        for (let i = 0; i < 240; i++) { kids.push(plain(" u = x")); kids.push(run("2", 6 + (i % 3), 100 + (i % 40) * 12)); }
        kids.push(plain(" as in "), run("[4]", 6, 700));
        content.push(para(...kids));
        const p5 = [];
        for (let pg = 0; pg < 14; pg++) p5.push(para(plain("Seen again in "), run("[5]", 10 + pg, 400, 30), plain(", case " + pg + ".")));
        content.push(...p5);
        content.push({ type: "heading", content: [plain("References")] });
        const at = content.length;
        content.push(ref("[1] Adams, J. 2016 Drop impact on a heated plate in a vacuum chamber. J. Test Mech. 812, 101-120.", [[0, 1], [1, 1], [1, 3], [1, 5], [2, 3]]));
        content.push(ref("[2] Davis, M. 2019 Bubble entrapment beneath falling droplets of viscous oil. Phys. Rev. Test 4, 053601.", [[2, 1]]));
        content.push(ref("[3] Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics. Annu. Rev. Test 53, 33-58.", []));
        content.push(ref("[4] Barenblatt, G. I. 1996 Scaling, self-similarity, and intermediate asymptotics. Cambridge University Press.",
            kids.map((k, i) => [3, i]).filter((p, i) => i % 2 === 1)));
        content.push(ref("[5] Garcia, S. 2018 Splashing of ethanol drops on smooth glass surfaces. Exp. Test Fluids 59, 77.", p5.map((p, i) => [4 + i, 1])));
        const pages = [];
        for (let i = 0; i < 30; i++) pages.push({ label: String(775 + i) });
        return { s: { content, catalog: { pages } }, refsAt: at };
    }

    function sectionOf(entries) {
        const doc = win.document;
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(body);
        // As Zotero's section does at its init: the section's sheet in the document, the body known.
        wv._wvRefsSecInit({ body, doc, refresh: () => {} });
        const rows = entries.map((entry, i) => ({ i, entry, hit: null, shown: true }));
        wv._wvRefsSecBuild(body, doc, reader, { rows, have: 0, total: rows.length });
        return body;
    }
    function dropSection(body) {
        try { wv._wvRefsSecDestroy({ body }); } catch (e) {}
        body.remove();
    }
    const togglesOf = (body) => Array.from(body.querySelectorAll(".wv-refs-sec-cites"));
    const placesOf = (tg) => { const n = tg.nextElementSibling; return n && n.classList.contains("wv-refs-sec-places") ? Array.from(n.querySelectorAll(".wv-refs-sec-place")) : []; };
    const click = (el) => el.dispatchEvent(new (el.ownerDocument.defaultView).MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const key = (el, k) => el.dispatchEvent(new (el.ownerDocument.defaultView).KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsWalk", "_wvRefsEntries", "_wvRefsSecInit", "_wvRefsSecDestroy", "_wvRefsSecBuild", "_wvRefsSecCites", "_wvRefsMenuCites", "_wvRefsWebMenu", "_wvRefsShowEntry"]) wvT.method(m);
        win = Zotero.getMainWindow();
        citing = new Zotero.Item("journalArticle");
        citing.setField("title", "WV-TEST backrefs fixture");
        citing.setCreators([{ creatorType: "author", lastName: "Tester", firstName: "A." }]);
        await citing.saveTx();
        made.push(citing);
        const path = PathUtils.join(PathUtils.tempDir, "wv-backrefs-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        citingAtt = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: citing.id });
        try { await IOUtils.remove(path); } catch (e) {}
        made.push(citingAtt);
        reader = await wvT.openReaderTab(citingAtt.id);
        assert.ok(reader, "the fixture opened");
        // Its pages: the last case marks a citation on one (after another spec's reader the click
        // came before them, and nothing was marked: cite-preview.spec.js, 2026-12-02).
        const ready = await wvT.waitFor(() => {
            try {
                const pages = wv._wvRefsViewOf(reader)._iframeWindow.PDFViewerApplication.pdfViewer._pages;
                return !!(pages && pages.length === 2 && pages[0].viewport);
            } catch (e) { return false; }
        }, 30000, 50);
        assert.ok(ready, "the PDF's pages are up");
    });

    after(async function () {
        try { delete wv._wvRefsShowEntry; } catch (e) {}
        try { const m = win.document.getElementById("wv-refs-menu"); if (m) m.hidePopup(); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader tab's teardown settles before its item is erased (refs.spec.js waits so too)
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });

    /** Record _wvRefsShowEntry's calls instead of moving the PDF (put back in `after`). */
    function recordShows() {
        shown.length = 0;
        wv._wvRefsShowEntry = function (r, entry) { shown.push({ r, rects: JSON.stringify(entry && entry.rects) }); return true; };
    }
    function realShows() { try { delete wv._wvRefsShowEntry; } catch (e) {} }

    it("the walk: each entry's places from backRefs -- count, order, page labels, the citation's own box; none for an entry without one", function () {
        const { s } = builtPaper();
        const es = wv._wvRefsWalk(s);
        assert.equal(es.length, 5, "five entries: " + JSON.stringify(es.map(e => e.text.slice(0, 12))));
        const c1 = es[0].cites;
        assert.ok(Array.isArray(c1), "[1] has places");
        // [1]: p. 776 "[1]", p. 777 "Adams et al. [1]" (two nodes, one citation), p. 779 "[1]";
        // "Equations (1)" (p. 777) is no place.
        assert.deepEqual(c1.map(c => [c.label, c.cite]), [["776", "[1]"], ["777", "Adams et al. [1]"], ["779", "[1]"]]);
        assert.deepEqual(c1[0].rects, [[1, 90, 300, 105, 310]], "the citation's box: x 50 + 40, three characters of 5");
        assert.deepEqual(c1[1].rects, [[2, 150, 200, 235, 210]], "the two nodes' boxes joined on their line (150-200 and 220-235)");
        assert.equal(c1[0].pre + "<" + c1[0].cite + ">" + c1[0].post, "Drop impact on hot plates was described by <[1]> first.", "the sentence");
        assert.equal(es[1].cites.length, 1, "[2] once");
        assert.notProperty(es[2], "cites", "[3]: no places, no field -- never a count of 0");
        assert.notProperty(es[3], "cites", "[4]: Barenblatt's prose block (241 backRefs, 240 of them \"2\"): no place");
        assert.equal(es[4].cites.length, 14, "[5] on 14 pages");
    });

    it("C: \"Cited N times in the text\" under a row ([1] variant \"Cited once\"), nothing under an entry without a place -- no \"0\", no \"not cited\"", async function () {
        wvT.method("_wvRefsSecBuild");
        const es = wv._wvRefsWalk(builtPaper().s);
        const body = sectionOf(es);
        try {
            const tgs = togglesOf(body);
            // "in the text": the places in this paper, never read as OpenAlex's "Cited N times"
            // (People) or the section's "Times cited" sort (review 2026-12-02).
            assert.deepEqual(tgs.map(t => [t.getAttribute("data-wv-refs-cites"), t.textContent]),
                [["0", "Cited 3 times in the text"], ["1", "Cited once in the text"], ["4", "Cited 14 times in the text"]]);
            for (const tg of tgs) {
                const row = body.querySelector('.wv-refs-sec-row[data-wv-refs-entry="' + tg.getAttribute("data-wv-refs-cites") + '"]');
                assert.equal(row.nextElementSibling, tg, "right under its own row");
                assert.equal(tg.getAttribute("role"), "button");
                // No Tab stop of its own, as the rows (none): Up / Down reach it. Tab went through
                // every cited entry's line before leaving the section (review 2026-12-02).
                assert.equal(tg.getAttribute("tabindex"), "-1", "in the rows' Up / Down walk, no Tab stop");
                assert.equal(row.getAttribute("tabindex"), null, "the rows have none either");
                assert.equal(tg.getAttribute("aria-expanded"), "false", "closed at first");
                assert.equal(tg.getAttribute("title"), "Show or hide the places in the text that Zotero links to this reference", "names the action and the source");
            }
            // The fold mark: Zotero's tree twisty (chevron-8, turned -90deg while shut), as the
            // Bookmarks pane and the note outline draw it -- not a text ▸ (review 2026-12-02).
            const mk = win.getComputedStyle(tgs[0], "::before");
            assert.include(mk.backgroundImage, "chrome://zotero/skin/8/universal/chevron-8.svg", "Zotero's chevron");
            assert.equal(mk.content, "\"\"", "no text glyph");
            assert.notEqual(mk.transform, "none", "turned while shut: " + mk.transform);
            assert.equal(win.getComputedStyle(tgs[0]).borderTopLeftRadius, "5px", "the row's 5-px corners");
            const ok = await win.fetch("chrome://zotero/skin/8/universal/chevron-8.svg").then(r => r.ok, () => false);
            assert.ok(ok, "the chevron's file loads");
            assert.notMatch(body.textContent, /\b0 times\b|not cited|Cited 0/i, "no 0 anywhere");
            const cs = win.getComputedStyle(tgs[0]);
            assert.notEqual(cs.color, win.getComputedStyle(body.querySelector(".wv-refs-sec-text")).color, "muted against the entry's text");
            assert.equal(win.getComputedStyle(tgs[0]).getPropertyValue("contain").includes("inline-size"), true, "never widens the pane");
            // Its words on one line: contained and only as wide as its words, it had no room
            // for them, and "Cited once" broke after every word (light and dark shots, 2026-12-02).
            for (const tg of tgs) {
                const range = win.document.createRange();
                range.selectNodeContents(tg);
                const lines = new Set(Array.from(range.getClientRects()).filter(r => r.width > 0).map(r => Math.round(r.top)));
                assert.equal(lines.size, 1, "\"" + tg.textContent + "\" on one line (tops " + Array.from(lines).join(", ") + ")");
                const ls = win.getComputedStyle(tg.parentNode);
                const inner = tg.parentNode.clientWidth - parseFloat(ls.paddingLeft) - parseFloat(ls.paddingRight);
                assert.isAbove(tg.getBoundingClientRect().width, inner - 2, "the list's whole width, as Backlinks' \"N more…\"");
            }
        }
        finally { dropSection(body); }
    });

    it("C: a click opens the places in place -- page, sentence, the citation bold, in document order; a click on one shows it in the PDF", function () {
        const es = wv._wvRefsWalk(builtPaper().s);
        const body = sectionOf(es);
        recordShows();
        try {
            const tg = togglesOf(body)[0];
            click(tg);
            assert.equal(tg.getAttribute("aria-expanded"), "true", "open");
            const pls = placesOf(tg);
            assert.equal(pls.length, 3, "three places");
            assert.deepEqual(pls.map(p => p.querySelector(".wv-refs-sec-place-page").textContent), ["p. 776", "p. 777", "p. 779"], "the page as Backlinks writes it");
            assert.deepEqual(pls.map(p => p.querySelector(".wv-refs-sec-place-text > b").textContent), ["[1]", "Adams et al. [1]", "[1]"], "the citation bold");
            assert.isAtLeast(parseInt(win.getComputedStyle(pls[0].querySelector("b")).fontWeight, 10), 600);
            assert.equal(pls[0].querySelector(".wv-refs-sec-place-text").textContent, "Drop impact on hot plates was described by [1] first.");
            for (const p of pls) assert.equal(p.getAttribute("tabindex"), "-1", "a place: Up / Down, no Tab stop");
            // A long sentence (up to 2 x 140 characters) is clamped as the entry's text is, the
            // whole of it in the tooltip (review 2026-12-02).
            assert.equal(win.getComputedStyle(pls[0].querySelector(".wv-refs-sec-place-text")).getPropertyValue("-webkit-line-clamp"), "4", "4 lines at most");
            assert.equal(pls[0].getAttribute("title"), "Drop impact on hot plates was described by [1] first.", "the whole sentence as its tooltip");
            const box = pls[0].parentNode;
            const indent = box.getBoundingClientRect().left - tg.getBoundingClientRect().left;
            assert.approximately(indent, 16, 1, "one level in, 16 px");
            click(pls[1]);
            assert.equal(shown.length, 1, "a click shows the place");
            assert.equal(shown[0].r, reader, "in this reader");
            assert.equal(shown[0].rects, JSON.stringify(es[0].cites[1].rects), "at the citation's own boxes");
            key(pls[2], " ");
            assert.equal(shown.length, 2, "Space on a place shows it too");
            assert.equal(shown[1].rects, JSON.stringify(es[0].cites[2].rects));
            // Enter through the list's own keys (list-filter.ts _wvLfListKeys): a click on the line.
            key(tg, "Enter");
            assert.equal(tg.getAttribute("aria-expanded"), "false", "Enter closes it again");
            assert.equal(placesOf(tg).length, 0, "the places gone");
            key(tg, " ");
            assert.equal(tg.getAttribute("aria-expanded"), "true", "Space opens it");
            assert.equal(win.getComputedStyle(tg, "::before").transform, "none", "the chevron points down while open");
            // Left closes, Right opens, as on Zotero's tree twisties; a second Right changes nothing.
            key(tg, "ArrowLeft");
            assert.equal(tg.getAttribute("aria-expanded"), "false", "Left closes it");
            key(tg, "ArrowLeft");
            assert.equal(tg.getAttribute("aria-expanded"), "false", "Left on a closed line leaves it closed");
            key(tg, "ArrowRight");
            assert.equal(tg.getAttribute("aria-expanded"), "true", "Right opens it");
            key(tg, "ArrowRight");
            assert.equal(tg.getAttribute("aria-expanded"), "true", "Right on an open line leaves it open");
            // A rebuild of the section keeps it open (another filter, the index changed...).
            const host = body.querySelector(".wv-refs-sec");
            host.removeAttribute("data-wv-refs-sig");
            wv._wvRefsSecBuild(body, win.document, reader, { rows: es.map((entry, i) => ({ i, entry, hit: null, shown: true })), have: 0, total: es.length });
            const tg2 = togglesOf(body)[0];
            assert.notEqual(tg2, tg, "drawn again");
            assert.equal(tg2.getAttribute("aria-expanded"), "true", "still open");
            assert.equal(placesOf(tg2).length, 3);
        }
        finally { realShows(); dropSection(body); }
    });

    it("C: in the narrowest pane a long sentence keeps its citation in view -- the text before it cut short, the whole in the tooltip", function () {
        // The fix round's narrow shot (2026-12-02): clamped from its start, a place showed
        // 3 lines of its sentence and not "(Yarin & Weiss 1995)".
        const long = "Numerical simulations of the crown, of its rim and of the fingers that grow on it reproduce these thresholds ";
        const s = { content: [
            para(plain(long + long), run("[1]", 1, 300, 40), plain(" when the gas around the drop and under it is resolved down to the scale of the thin film under the drop.")),
            { type: "heading", content: [plain("References")] },
            ref("[1] Adams, J. 2016 Drop impact on a heated plate in a vacuum chamber. J. Test Mech. 812, 101-120.", [[0, 1]]),
        ], catalog: { pages: [{ label: "1" }, { label: "2" }] } };
        const es = wv._wvRefsWalk(s);
        const body = sectionOf(es);
        try {
            body.style.width = "220px";
            const tg = togglesOf(body)[0];
            click(tg);
            const pl = placesOf(tg)[0];
            const tx = pl.querySelector(".wv-refs-sec-place-text");
            const b = tx.querySelector("b");
            assert.equal(b.textContent, "[1]");
            assert.isAtMost(b.getBoundingClientRect().bottom, tx.getBoundingClientRect().bottom + 0.5,
                "the citation inside the clamped lines (citation bottom " + b.getBoundingClientRect().bottom + ", text box bottom " + tx.getBoundingClientRect().bottom + ")");
            assert.match(tx.textContent, /^…\S/, "the text before it cut at a word, marked");
            assert.include(pl.getAttribute("title"), "Numerical simulations of the crown", "the whole sentence in the tooltip");
        }
        finally { dropSection(body); }
    });

    it("the menu: \"Cited on p. 776, 777, 779\", each page an entry that shows its first place; 12 pages at most, then \"…\"", async function () {
        const es = wv._wvRefsWalk(builtPaper().s);
        recordShows();
        const doc = win.document;
        try {
            const pop = doc.createXULElement("menupopup");
            doc.documentElement.appendChild(pop);
            try {
                assert.equal(wv._wvRefsMenuCites(doc, pop, reader, es[2]), false, "[3]: no place, nothing added");
                assert.equal(pop.childElementCount, 0);
                assert.equal(wv._wvRefsMenuCites(doc, pop, reader, es[0]), true);
                const row = pop.querySelector(":scope > menugroup.wv-refs-cites-row");
                assert.ok(row, "a line of its own");
                assert.equal(row.previousElementSibling && row.previousElementSibling.localName, "menuseparator", "after a separator");
                assert.equal(row.querySelector(".wv-refs-cites-lead").textContent, "Cited on pp.", "\"pp.\" before several pages");
                const items = Array.from(row.querySelectorAll(":scope > menuitem"));
                // The page alone is the entry, the comma the row's, between them (review 2026-12-02:
                // "776," was one underlined label).
                assert.deepEqual(items.map(m => m.getAttribute("label")), ["776", "777", "779"]);
                assert.deepEqual(Array.from(row.children).slice(1).map(n => n.localName === "menuitem" ? n.getAttribute("label") : n.textContent),
                    ["776", ",", "777", ",", "779"], "page, comma, page, comma, page");
                assert.deepEqual(items.map(m => m.getAttribute("tooltiptext")), ["Show p. 776 in the PDF", "Show p. 777 in the PDF", "Show p. 779 in the PDF"], "the tooltip names the action");
                while (pop.firstChild) pop.firstChild.remove();
                wv._wvRefsMenuCites(doc, pop, reader, es[1]);
                assert.equal(pop.querySelector(".wv-refs-cites-lead").textContent, "Cited on p.", "\"p.\" before one page");
                while (pop.firstChild) pop.firstChild.remove();
                wv._wvRefsMenuCites(doc, pop, reader, es[4]);
                const many = Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-row > menuitem"));
                assert.equal(many.length, 12, "12 pages at most");
                assert.equal(many[11].getAttribute("label"), "796");
                const tail = Array.from(pop.querySelector("menugroup.wv-refs-cites-row").children).slice(-3);
                assert.deepEqual([tail[0].localName, tail[1].className, tail[2].className], ["menuitem", "wv-refs-cites-sep", "wv-refs-cites-more"], "the last page, a comma, then …");
            }
            finally { pop.remove(); }
            // In a real menu (a reference in none of your libraries: the grey ring's card), opened.
            // CHANGED ON PURPOSE (MJT 2026-12-03, ring card): its places are the card's column, as
            // for a work you have -- until then this menu ended with the "Cited on p." line, whose
            // Left / Right this part checked; the line stays for the ⋯ menu without a card (above).
            const anchor = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            doc.documentElement.appendChild(anchor);
            try {
                wv._wvRefsWebMenu(reader, es[0], anchor, [win.screenX + 200, win.screenY + 200]);
                const menu = await wvT.waitFor(() => { const m = doc.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
                assert.ok(menu, "the menu opened");
                assert.notOk(menu.querySelector("menugroup.wv-refs-cites-row"), "no line: the column");
                const places = Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col > menuitem[data-wv-refs-act='cited-at']"));
                assert.deepEqual(places.map(p => p.getAttribute("label")), ["p. 776", "p. 777", "p. 779"], "its places");
                assert.equal(menu.getAttribute("nonnative"), "true", "Gecko draws it (HTML inside), never macOS");
                const txt = places[0].querySelector(".menu-text, .menu-highlightable-text") || places[0];
                assert.equal(win.getComputedStyle(txt).textDecorationLine, "none", "no underline on a place");
                places[2].doCommand();
                assert.ok(await wvT.waitFor(() => shown.length === 1, 3000, 30), "the place's command shows it");
                assert.equal(shown[0].rects, JSON.stringify(es[0].cites[2].rects), "p. 779's citation");
                try { const m = doc.getElementById("wv-refs-menu"); if (m) m.hidePopup(); } catch (e) {}
                await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 30);
                // The line in a real menu, opened: the ⋯ menu of a cited item with no card (the PDF
                // itself, not a regular item) -- where the web menu checked it until the ring card.
                // Left / Right along its pages (refsGridKey), past the commas (review 2026-12-02).
                wv._wvRefsMenu(reader, [reader.itemID], "none", anchor, { at: [win.screenX + 200, win.screenY + 200], entry: es[0] });
                const lineMenu = await wvT.waitFor(() => { const m = doc.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
                assert.ok(lineMenu, "the ⋯ menu opened");
                assert.notOk(lineMenu.querySelector(".wv-refs-card"), "no card");
                const pages = Array.from(lineMenu.querySelectorAll("menugroup.wv-refs-cites-row > menuitem"));
                assert.deepEqual(pages.map(p => p.getAttribute("label")), ["776", "777", "779"], "its pages, on the line");
                const ptxt = pages[0].querySelector(".menu-text, .menu-highlightable-text") || pages[0];
                assert.equal(win.getComputedStyle(ptxt).textDecorationLine, "none", "no underline on a page");
                pages[0].setAttribute("_moz-menuactive", "true");
                try {
                    const ev = new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
                    doc.documentElement.dispatchEvent(ev);
                    assert.isTrue(ev.defaultPrevented, "Right moves to the next page");
                }
                finally { pages[0].removeAttribute("_moz-menuactive"); }
                pages[2].doCommand();
                assert.ok(await wvT.waitFor(() => shown.length === 2, 3000, 30), "the page's command shows the place");
                assert.equal(shown[1].rects, JSON.stringify(es[0].cites[2].rects), "p. 779's citation");
            }
            finally {
                try { const m = doc.getElementById("wv-refs-menu"); if (m) m.hidePopup(); } catch (e) {}
                anchor.remove();
            }
        }
        finally { realShows(); }
    });

    // ---- the card's column of places (plan row AC, MJT 2026-12-02) ---------------------
    // "making the 'Cited on pp' as a vertical column on the right side of the card, with the list
    // of places below"; "A 'Cite' icon at the top right, with a tooltip to explain what it is".

    /** The ⋯ menu of a reference you have (the fixture's own item stands in for it: a regular
     *  item with a PDF), opened from entry `entry`, on screen. */
    async function openCardMenu(entry) {
        const doc = win.document;
        const anchor = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(anchor);
        try { wv._wvRefsMenu(reader, [citing.id], "none", anchor, { at: [Math.round(win.mozInnerScreenX + 60), Math.round(win.mozInnerScreenY + 120)], entry }); }
        finally { anchor.remove(); }
        const menu = await wvT.waitFor(() => { const m = doc.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(menu, "the menu opened");
        return menu;
    }
    async function closeCardMenu() {
        const m = win.document.getElementById("wv-refs-menu");
        if (m) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 30); }
    }
    const colOf = (menu) => menu.querySelector(":scope > menugroup.wv-refs-top > menugroup.wv-refs-cites-col");
    const placeItems = (menu) => Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col > menuitem[data-wv-refs-act='cited-at']"));
    /** A trusted key in the main window (the popup manager takes no scripted key). */
    function press(k) {
        const Cc = Components.classes, Ci = Components.interfaces;
        const t = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
        assert.ok(t.beginInputTransactionForTests(win), "a key can be typed");
        const codes = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27 };
        const ev = new win.KeyboardEvent("", { key: k, code: k, keyCode: codes[k] });
        t.keydown(ev);
        t.keyup(ev);
    }

    it("the card's column: a side pane beside the card and its buttons (Zotero's side-pane tint, its pane line, full height to the menu's end edge), headed by Zotero's cite icon and \"Cited on · N\", its description in the tooltip, one entry per place; no \"Cited on p.\" line", async function () {
        for (const m of ["_wvRefsMenu", "_wvRefsCardCites"]) wvT.method(m);
        const es = wv._wvRefsWalk(builtPaper().s);
        recordShows();
        try {
            const menu = await openCardMenu(es[0]);
            const top = menu.querySelector(":scope > menugroup.wv-refs-top");
            assert.ok(top, "a row at the menu's top");
            assert.equal(menu.firstElementChild, top, "first in the menu");
            const main = top.querySelector(":scope > menugroup.wv-refs-top-main");
            const card = main && main.querySelector(":scope > .wv-refs-card");
            const btns = main && main.querySelector(":scope > menugroup.wv-refs-btn-row");
            assert.ok(card && btns, "the card and its buttons in its start half");
            const col = colOf(menu);
            assert.ok(col, "the column in its end half");
            assert.isNull(menu.querySelector("menugroup.wv-refs-cites-row"), "no \"Cited on p.\" line besides");
            const rc = card.getBoundingClientRect(), rl = col.getBoundingClientRect(), rb = btns.getBoundingClientRect(), rm = menu.getBoundingClientRect();
            assert.approximately(rc.width, 420, 1, "the card keeps its width");
            assert.isAtLeast(rl.left, rc.right - 0.5, "the column on the card's right: " + rl.left + " / " + rc.right);
            assert.isBelow(rl.top - rc.top, 10, "at the card's top");
            assert.isAtLeast(rl.bottom, rb.top, "beside the buttons too (mock-up version 1)");
            assert.isAbove(rm.width, rc.width + rl.width - 2, "the menu wider by the column alone");
            // A side pane (MJT 2026-12-03): Zotero's side-pane tint and pane line (the citation
            // dialog's annotations pane), from the menu's top to the line under it, to its end edge.
            const cs = win.getComputedStyle(col), rootCs = win.getComputedStyle(win.document.documentElement);
            const varColor = (name) => { const p = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div"); p.style.color = "var(" + name + ")"; win.document.documentElement.appendChild(p); const c = win.getComputedStyle(p).color; p.remove(); return c; };
            assert.ok(String(rootCs.getPropertyValue("--material-sidepane")).trim(), "fixture: Zotero's side-pane variable is there");
            assert.equal(cs.backgroundColor, varColor("--color-sidepane"), "tinted with Zotero's side-pane colour");
            assert.equal(cs.borderInlineStartStyle, "solid", "a line between them");
            assert.equal(cs.borderInlineStartColor, varColor("--color-panedivider"), "Zotero's pane line, not --fill-quinary");
            assert.approximately(cs.borderInlineStartWidth === "" ? 1 : parseFloat(cs.borderInlineStartWidth), 1, 0.01, "one pixel");
            const content = menu.shadowRoot && menu.shadowRoot.querySelector("[part~='content']");
            const rCont = (content || menu).getBoundingClientRect(), bw = content ? parseFloat(win.getComputedStyle(content).borderTopWidth) || 0 : 0;
            assert.approximately(rl.top, rCont.top + bw, 1, "from the menu's top edge: " + rl.top + " / " + (rCont.top + bw));
            assert.approximately(rl.right, rCont.right - bw, 1, "to the menu's end edge: " + rl.right + " / " + (rCont.right - bw));
            const sep = top.nextElementSibling;
            if (sep && sep.localName === "menuseparator") {
                assert.approximately(rl.bottom, top.getBoundingClientRect().bottom, 0.5, "down to the line under it");
                assert.approximately(sep.getBoundingClientRect().left, rCont.left + bw, 1, "that line edge to edge");
            }
            else assert.approximately(rl.bottom, rCont.bottom - bw, 1, "nothing under it: down to the menu's bottom edge");
            // The header: Zotero's cite icon, then the words and how many places, semibold, in
            // Zotero's secondary colour (a section header, _collapsibleSection.scss); the column's
            // description in its tooltip.
            const head = col.querySelector(":scope > .wv-refs-cites-head");
            const L = new (win.Localization)(["weavero.ftl"], true);
            const tip = L.formatMessagesSync(["weavero-refs-cites-col"])[0].attributes.find(a => a.name === "title").value;
            assert.equal(head.getAttribute("title"), tip, "what the column is, in the header's tooltip");
            assert.equal(col.getAttribute("aria-label"), tip, "and as the column's name");
            assert.equal(head.textContent.trim(), "Cited on · " + es[0].cites.length, "the words and how many places");
            assert.equal(head.textContent.trim(), L.formatMessagesSync([{ id: "weavero-refs-cites-col-head", args: { count: es[0].cites.length } }])[0].value, "Weavero's message");
            assert.isAtLeast(Number(win.getComputedStyle(head).fontWeight), 600, "semibold");
            assert.equal(win.getComputedStyle(head).color, varColor("--fill-secondary"), "Zotero's secondary text colour");
            const pr = placeItems(menu)[0].getBoundingClientRect(), hr = head.getBoundingClientRect();
            assert.isAtLeast(hr.width, head.scrollWidth - 0.5, "the header whole, not cut");
            assert.isAtMost(hr.right, rl.right + 0.5, "inside the column");
            assert.isBelow(pr.top - hr.bottom, 8, "the places right under it");
            // The icon is Zotero's cite drawing by plain boxes (src/lib/box-icon.ts): an inline <svg> in this menu, closed and opened
            // again, crashed Zotero 10 (2027-01-01); with a picture in it (an html:img, or the file as a CSS background) the menu
            // closed at its open on an X display without a window manager, and under Openbox with the img (runs c1x13-c1x20, 2026-12-08).
            assert.isNull(menu.querySelector("svg"), "no inline <svg> in the open menu");
            assert.isNull(head.querySelector("img"), "no html:img in the open menu's header");
            for (const p of [null, "::before"]) { const c = win.getComputedStyle(head, p); assert.deepEqual([c.backgroundImage, c.maskImage], ["none", "none"], "no picture behind it either"); }
            const ico = /** @type {HTMLElement} */ (head.querySelector(":scope > .wv-refs-cites-icon"));
            assert.ok(ico, "the icon");
            assert.equal(head.firstElementChild, ico, "before the words");
            const ir = ico.getBoundingClientRect();
            assert.approximately(ir.width, 16, 0.01, "at its own 16 px (width)");
            assert.approximately(ir.height, 16, 0.01, "at its own 16 px (height)");
            // The drawing is the one Zotero ships (an icon is a claim: read the file): the same points inside, four to a px each way.
            const zFile = "chrome://zotero/skin/16/universal/cite.svg";
            const zRes = await win.fetch(zFile);
            assert.ok(zRes.ok, "Zotero's 16-px cite drawing exists: " + zFile);
            const zD = (/\sd="([^"]+)"/.exec(await zRes.text()) || [])[1];
            assert.ok(zD, "fixture: its path");
            const boxes = Array.from(ico.children).map((b) => {
                const c = win.getComputedStyle(b), n = (k) => parseFloat(c[k]);
                assert.equal(c.borderLeftColor, win.getComputedStyle(head).color, "in the header's colour (the file's context-fill)");
                return { x: n("left"), y: n("top"), w: n("borderLeftWidth") + n("width"), h: n("height"), lean: c.transform === "none" ? 0 : new win.DOMMatrix(c.transform).c };
            });
            const g = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas")).getContext("2d"), zP = new win.Path2D(zD), off = [];
            let inside = 0;
            for (let x = 0.11; x < 16; x += 0.25) for (let y = 0.13; y < 16; y += 0.25) {
                const z = g.isPointInPath(zP, x, y, "evenodd"), b = boxes.some((q) => { const dy = y - q.y, dx = x - q.x - q.lean * dy; return dy >= 0 && dy < q.h && dx >= 0 && dx < q.w; });
                if (z) inside++;
                if (z !== b) off.push(x.toFixed(2) + " " + y.toFixed(2));
            }
            assert.isAbove(inside, 500, "fixture: the file's drawing has an inside");
            assert.deepEqual(off.slice(0, 8), [], "Zotero's cite drawing: " + off.length + " points differ of " + inside);
            // One entry per place, the page's label.
            const pls = placeItems(menu);
            assert.deepEqual(pls.map(p => p.getAttribute("label")), ["p. 776", "p. 777", "p. 779"], "one line per place");
            assert.deepEqual(pls.map(p => p.getAttribute("tooltiptext")), ["Show p. 776 in the PDF", "Show p. 777 in the PDF", "Show p. 779 in the PDF"], "each tooltip names the action");
            assert.isBelow(pls[1].getBoundingClientRect().top - pls[0].getBoundingClientRect().top, 30, "under each other");
            assert.isNull(col.querySelector("[data-wv-refs-act='cites-more']"), "three places: no \"more\"");
            // A click on a place goes there (an open menu's command arrives after it closes).
            pls[1].doCommand();
            assert.ok(await wvT.waitFor(() => shown.length === 1, 3000, 30), "the place is shown");
            assert.equal(shown[0].rects, JSON.stringify(es[0].cites[1].rects), "p. 777's citation");
        }
        finally { await closeCardMenu(); realShows(); }
    });

    it("the card's column: six places, then \"N more…\" to the References section; the second place on a page is \"(2)\"; no place, no column", async function () {
        for (const m of ["_wvRefsMenu", "_wvRefsCardCites", "_wvRefsGoToCites"]) wvT.method(m);
        const es = wv._wvRefsWalk(builtPaper().s);
        const went = [];
        wv._wvRefsGoToCites = async (r, e) => { went.push([r, e]); return true; };
        try {
            let menu = await openCardMenu(es[4]);
            const pls = placeItems(menu);
            assert.deepEqual(pls.map(p => p.getAttribute("label")), ["p. 785", "p. 786", "p. 787", "p. 788", "p. 789", "p. 790"], "the first six of fourteen");
            const more = colOf(menu).querySelector(":scope > menuitem[data-wv-refs-act='cites-more']");
            assert.ok(more, "then a line for the rest");
            assert.equal(more.getAttribute("label"), "8 more…");
            assert.equal(more.getAttribute("tooltiptext"), "Show all 14 places in the References section");
            assert.equal(colOf(menu).lastElementChild, more, "last in the column");
            more.doCommand();
            assert.ok(await wvT.waitFor(() => went.length === 1, 3000, 30), "it goes to the References section");
            assert.equal(went[0][0], reader, "of this reader");
            assert.equal(went[0][1], es[4], "for this entry");
            await closeCardMenu();
            // No place: the card alone at the menu's top, as before the column.
            menu = await openCardMenu(es[2]);
            assert.isNull(menu.querySelector("menugroup.wv-refs-top"), "no row, no column");
            const card = menu.querySelector(":scope > .wv-refs-card");
            assert.ok(card, "the card is the menu's own child");
            assert.ok(menu.querySelector(":scope > menugroup.wv-refs-btn-row"), "and so is its button row");
            assert.isAtMost(menu.getBoundingClientRect().width, card.getBoundingClientRect().width + 16, "the menu no wider than the card");
            await closeCardMenu();
        }
        finally { delete wv._wvRefsGoToCites; await closeCardMenu(); }
        // Two places on one page, built on a scratch menu (no opening needed for the labels).
        const doc = win.document;
        const pop = doc.createXULElement("menupopup");
        doc.documentElement.appendChild(pop);
        try {
            const card = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            const row = doc.createXULElement("menugroup");
            pop.append(card, row);
            const c = es[0].cites;
            assert.isTrue(wv._wvRefsCardCites(doc, pop, reader, { text: es[0].text, rects: [], cites: [c[0], c[0], c[1], c[0]] }, card, row));
            assert.deepEqual(Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-col > menuitem")).map(m => m.getAttribute("label")),
                ["p. 776", "p. 776 (2)", "p. 777", "p. 776 (3)"], "each place of a page counted in the paper's order");
            while (pop.firstChild) pop.firstChild.remove();
            const card2 = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
            const row2 = doc.createXULElement("menugroup");
            pop.append(card2, row2);
            assert.isFalse(wv._wvRefsCardCites(doc, pop, reader, es[2], card2, row2), "[3]: no place");
            assert.deepEqual(Array.from(pop.children), [card2, row2], "nothing changed");
        }
        finally { pop.remove(); }
    });

    it("the card's column by the keys (trusted): Down reaches its places after the buttons, Enter goes to the place", async function () {
        wvT.method("_wvRefsMenu");
        const es = wv._wvRefsWalk(builtPaper().s);
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        recordShows();
        try {
            const menu = await openCardMenu(es[0]);
            const btns = Array.from(menu.querySelectorAll("menugroup.wv-refs-btn-row > :is(menuitem, menu)"));
            const first = placeItems(menu)[0];
            const seen = [];
            const ok = await wvT.waitFor(() => {
                if (first.hasAttribute("_moz-menuactive")) return true;
                press("ArrowDown");
                const a = menu.querySelector("[_moz-menuactive]");
                seen.push(a ? a.getAttribute("data-wv-refs-act") : "-");
                return false;
            }, 6000, 150);
            assert.ok(ok, "Down reaches the first place: " + seen.join(" "));
            const order = seen.filter(s => s !== "-").filter((s, i, a) => s !== a[i - 1]);
            assert.deepEqual(order.slice(0, btns.length), btns.map(b => b.getAttribute("data-wv-refs-act")), "the buttons first, in their order");
            press("ArrowDown");
            assert.ok(await wvT.waitFor(() => placeItems(menu)[1].hasAttribute("_moz-menuactive"), 3000, 30), "then the next place");
            press("Enter");
            assert.ok(await wvT.waitFor(() => shown.length === 1, 3000, 30), "Enter goes to the place");
            assert.equal(shown[0].rects, JSON.stringify(es[0].cites[1].rects), "the highlighted one");
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 30), "the menu closed");
        }
        finally { await closeCardMenu(); realShows(); }
    });

    it("\"N more…\" in the References section: the entry's places opened under its row, its line focused", async function () {
        wvT.method("_wvRefsGoToCites");
        const es = wv._wvRefsWalk(builtPaper().s);
        const body = sectionOf(es);
        // The section's rows are the built paper's: the reader's own rows answer for them.
        wv._wvRefsDocRows = () => ({ rows: es.map((entry, i) => ({ i, entry, hit: null, shown: true })), have: 0, total: es.length });
        try {
            const tg = togglesOf(body).find(t => t.getAttribute("data-wv-refs-cites") === "4");
            assert.ok(tg, "[5]'s line");
            assert.equal(tg.getAttribute("aria-expanded"), "false", "closed at first");
            assert.isTrue(await wv._wvRefsGoToCites(reader, es[4]), "found its section");
            assert.equal(tg.getAttribute("aria-expanded"), "true", "opened");
            assert.equal(placesOf(tg).length, 14, "all fourteen places");
            assert.equal(win.document.activeElement, tg, "its line focused, for the keys");
            assert.isFalse(await wv._wvRefsGoToCites(reader, { text: "not in the list", rects: [] }), "an entry not in the list: nothing");
        }
        finally { delete wv._wvRefsDocRows; dropSection(body); }
    });

    // The study's Zotero 10 question (section 3): Zotero 10's document-worker has the same Phase 2,
    // not checked live. Printed on each run, whatever the answer; the next test checks the places
    // when the pack has backRefs.
    it("backrefs probe: does this Zotero's pack carry backRefs for the fixture? (printed)", async function () {
        const L = wvT.lib();
        assert.ok(L && typeof L.wvSdtReader === "function", "lib.wvSdtReader");
        const rd = await L.wvSdtReader(citingAtt.id);
        assert.ok(rd && typeof rd.materialize === "function", "the fixture's pack");
        const s = await rd.materialize();
        let md = null;
        try { md = await rd.getMetadata(); } catch (e) {}
        let blocks = 0, n = 0, flagged = 0;
        const stack = (s.content || []).slice();
        while (stack.length) {
            const x = stack.pop();
            if (!x || typeof x !== "object" || typeof x.text === "string") continue;
            if (x.reference) flagged++;
            if (Array.isArray(x.backRefs) && x.backRefs.length) { blocks++; n += x.backRefs.length; }
            if (Array.isArray(x.content)) stack.push(...x.content);
        }
        packBackRefs = n;
        const line = "[wv-test] backrefs probe: zotero=" + Zotero.version + " processor=" + JSON.stringify(md && md.processor)
            + " schema=" + JSON.stringify(s.schemaVersion || (md && md.schemaVersion) || null) + " flagged=" + flagged + " blocksWithBackRefs=" + blocks + " backRefs=" + n;
        Zotero.debug(line);
        // The run's log prints a passed test's title: the answer goes there.
        this.test.title += " -- " + line;
        assert.isNumber(n, line);
    });

    it("the fixture, read by Zotero: [1] cited on p. 1 twice; a click on a place marks the citation in the PDF", async function () {
        const entries = await wv._wvRefsEntries(citingAtt.id, reader);
        assert.equal(entries.length, 4, "four entries");
        if (packBackRefs === 0) {
            // A Zotero whose pack has no backRefs: no place anywhere, and so nothing drawn.
            for (const e of entries) assert.notProperty(e, "cites", "no backRefs, no places");
            const body = sectionOf(entries);
            try { assert.equal(togglesOf(body).length, 0, "no line under any row"); }
            finally { dropSection(body); }
            return;
        }
        const c1 = entries[0].cites || [];
        assert.equal(c1.length, 2, "[1]: two places: " + JSON.stringify(c1.map(c => [c.label, c.pre, c.cite, c.post])));
        assert.deepEqual(c1.map(c => c.page), [0, 0], "both on page 1");
        assert.equal(c1[0].label, "1");
        assert.include(c1[0].pre + c1[0].cite + c1[0].post, "Drops were studied before", "the first sentence");
        assert.include(c1[1].pre + c1[1].cite + c1[1].post, "All four agree", "the second");
        assert.include(c1[0].cite, "1");
        // The citation's own box, not its whole line: narrower than the line, at the line's height.
        const r = c1[0].rects[0];
        assert.equal(r[0], 0);
        assert.isBelow(r[3] - r[1], 60, "the citation's width, not the line's: " + JSON.stringify(r));
        assert.isAbove(r[2], 680);
        assert.isBelow(r[2], 720);
        for (const e of entries) if (e.cites) for (const c of e.cites) assert.ok(c.rects.length && c.label, "every place has a box and a page");
        // The real click: the PDF's mark (_wvRefsShowEntry's layer) on the citation's boxes.
        const body = sectionOf(entries);
        try {
            const tg = togglesOf(body).find(t => t.getAttribute("data-wv-refs-cites") === "0");
            assert.ok(tg, "[1]'s line");
            assert.equal(tg.textContent, "Cited 2 times in the text");
            click(tg);
            const pls = placesOf(tg);
            assert.equal(pls.length, 2);
            click(pls[0]);
            const v = wv._wvRefsViewOf(reader);
            const vdoc = v && v._iframeWindow && v._iframeWindow.document;
            const layer = await wvT.waitFor(() => vdoc && vdoc.querySelector(".wv-refs-entryhl"), 5000, 50);
            assert.ok(layer, "the citation marked in the PDF");
            assert.equal(layer.querySelectorAll(".wv-refs-entryhl-box").length, c1[0].rects.length, "one box per line of the citation");
            const pg = layer.querySelector(".wv-refs-entryhl-page");
            const pageDiv = v._iframeWindow.PDFViewerApplication.pdfViewer._pages[0].div;
            assert.equal(pg.style.top, pageDiv.offsetTop + "px", "on page 1");
        }
        finally { dropSection(body); }
    });
});
