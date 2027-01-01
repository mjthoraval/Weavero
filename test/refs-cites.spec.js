/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, Services */

// Where a paper cites each entry of its own reference list (branch backrefs, MJT 2026-12-02;
// study work/backrefs-feasibility-2026-12-02.md): lib/ref-cites.ts reads Zotero's `backRefs`
// (document-worker apply-refs.js Phase 2: on each block a citation links to, the paths of the
// text nodes that cite it), lib/ref-list.ts carries the places on each entry (`cites`), and
// refs.ts shows them in a reference's menu: a column of the places beside its card
// (_wvRefsCardCites, plan row AC), or "Cited on p. ..." in a menu without a card
// (_wvRefsMenuCites); a place's entry shows it in the PDF and marks it (_wvRefsShowEntry).
// The References section draws no line of them (MJT 2026-12-20 16:11: "This Cited in the text
// does not belong to the References sections of the item pane"); its found-places job (R4)
// still fills the entries' `cites`, which the menus read.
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
            kids.map((_k, i) => [3, i]).filter((_p, i) => i % 2 === 1)));
        content.push(ref("[5] Garcia, S. 2018 Splashing of ethanol drops on smooth glass surfaces. Exp. Test Fluids 59, 77.", p5.map((_p, i) => [4 + i, 1])));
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
    /** How many entries of `es` have places (`cites`): what the found-places job fills. */
    const citedOf = (es) => es.filter(e => Array.isArray(e.cites) && e.cites.length).length;

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsWalk", "_wvRefsEntries", "_wvRefsSecInit", "_wvRefsSecDestroy", "_wvRefsSecBuild", "_wvRefsMenuCites", "_wvRefsWebMenu", "_wvRefsShowEntry"]) wvT.method(m);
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
        // And its own list: the reader reads it in the background and writes it in _wvRefsEntriesNow at the end, over
        // the made-up list R4's cases put there as the paper's. Written between the first R4 case's two draws, the
        // second draw went on with the reader's list and the made-up one waited for nothing (4 runs of 256, 2026-12-20
        // to 24). Known, it is not written again.
        assert.isTrue(await wv._wvRefsPrepare(reader), "the reader's own list read");
        assert.equal((wv._wvRefsEntriesNow.get(citingAtt.id) || []).length, ENTRIES.length, "its entries");
    });

    after(async function () {
        try { delete wv._wvRefsShowEntry; } catch (e) {}
        try { const m = win.document.getElementById("wv-refs-menu"); if (m) m.hidePopup(); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader tab's teardown settles before its item is erased (refs.spec.js waits so too)
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    /** Record _wvRefsShowEntry's calls instead of moving the PDF (put back in `after`). */
    function recordShows() {
        shown.length = 0;
        wv._wvRefsShowEntry = function (r, entry) { shown.push({ r, text: entry && entry.text, rects: JSON.stringify(entry && entry.rects) }); return true; };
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

    // Removed (MJT 2026-12-20 16:11): "Cited N times in the text" under a row (its words, twisty and
    // layout) -- the section draws no line; the guard below and the menus' cases replace it.
    it("MJT 2026-12-20 16:11, \"This Cited in the text does not belong to the References sections of the item pane\": a section of cited entries draws no line and no places under its rows, its rows drawn", function () {
        const es = wv._wvRefsWalk(builtPaper().s);
        assert.equal(citedOf(es), 3, "fixture: [1], [2] and [5] cited");
        const body = sectionOf(es);
        try {
            assert.equal(body.querySelectorAll(".wv-refs-sec-row[data-wv-refs-entry]").length, es.length, "every row drawn");
            assert.equal(body.querySelectorAll(".wv-refs-sec-cites").length, 0, "no \"Cited N times\" line");
            assert.equal(body.querySelectorAll(".wv-refs-sec-places, .wv-refs-sec-place").length, 0, "no places box");
            assert.equal(body.querySelectorAll("[data-wv-refs-cites]").length, 0, "nothing keyed on an entry's places");
            assert.notMatch(body.textContent, /Cited (once|\d+ times) in the text/, "not in its words either");
            // The places stay with the entries: the menus read them ("Cited on", the card's column).
            assert.deepEqual(es.map(e => (e.cites || []).length), [3, 1, 0, 0, 14], "the entries keep their places");
        }
        finally { dropSection(body); }
    });

    // Removed (MJT 2026-12-20 16:11): "a click opens the places in place" (the section's places
    // box, its keys, a click to the PDF) -- the places are the menus' now: "the menu: Cited on p.",
    // the card's column cases, and the last case's mark in the PDF.

    /** A made-up author-year paper: page 577 "Lee (2001)" and "Smith (1990)" in prose (no link),
     *  Zotero's own citation "(Lee 2001)" (linked); page 578 "Lee (2001)" again, then the list.
     *  Zotero knows one place (Lee's); Weavero's matcher finds three more (Lee twice, Smith). */
    function ayPaper() {
        const ayRun = (text, page, y, x0 = 0) => run(text, page, y, x0);
        const ayRef = (text, backRefs, page, y) => ({ type: "listitem", reference: true, content: [ayRun(text, page, y)], backRefs, anchor: { pageRects: [[page, 50, y, 500, y + 10]] } });
        return {
            content: [
                para(ayRun("Introduction", 0, 400)),
                para(ayRun("As Lee (2001) showed, drops were first filmed by Smith (1990) and later by others.", 0, 300)),
                para(ayRun("Others ", 0, 280, 0), Object.assign(ayRun("(Lee 2001)", 0, 280, 40), { refs: [[5]] }), ayRun(" disagree with this.", 0, 280, 100)),
                para(ayRun("Here Lee (2001) is cited again.", 1, 500)),
                { type: "heading", content: [ayRun("References", 1, 400)] },
                ayRef("Lee, C. 2001. The sound of rain. J. Acoust. Soc. Am. 9: 30-40", [[2, 1]], 1, 360),
                ayRef("Smith, D. 1990. Drops on water. Phys. Fluids 3: 50-60", [], 1, 340),
            ],
            catalog: { pages: [{ label: "577" }, { label: "578" }] },
        };
    }

    it("R4: the section opens at once with Zotero's places; Weavero's found places fill the entries in afterwards, in slices, the section's rows untouched; stopped while not wanted", async function () {
        for (const m of ["_wvRefsFoundSoon", "_wvRefsFoundRun", "_wvRefsFoundWanted", "_wvRefsFoundInfo"]) wvT.method(m);
        const es = wv._wvRefsWalk(ayPaper());
        assert.equal(es.length, 2, "two entries");
        const iLee = es.findIndex(e => e.text.startsWith("Lee")), iSmith = es.findIndex(e => e.text.startsWith("Smith"));
        const counts = () => [(es[iLee].cites || []).length, (es[iSmith].cites || []).length];
        // The walk (the opening path) adds nothing of Weavero's: Zotero's place alone.
        assert.deepEqual(counts(), [1, 0], "Zotero's places only after the walk (Lee, Smith)");
        const now = wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map());
        const had = now.get(reader.itemID);
        let want = false;
        wv._wvRefsFoundWanted = function () { return want; };
        // A stop lets the structure go; the next draw reads it again -- from the PDF's structure
        // cache, which a made-up paper has not: the read gives it, counted.
        let reads = 0;
        wv._wvRefsFoundRead = async function () { reads++; return ayPaper(); };
        now.set(reader.itemID, es);
        let body = null;
        try {
            body = sectionOf(es);
            // Drawn at once, with Zotero's places (Lee's one); the job not started yet (it waits
            // for the section's paint).
            assert.deepEqual(counts(), [1, 0], "the draw adds nothing");
            assert.isFalse(wv._wvRefsFoundInfo(es).started, "nothing of the found places before the paint");
            // Not wanted (the section folded, another item...): the runner stops quietly, nothing changes.
            const stopped = await wvT.waitFor(() => { const f = wv._wvRefsFoundInfo(es); return f.started && !f.run; }, 5000, 20);
            assert.ok(stopped, "the runner stopped: " + JSON.stringify(wv._wvRefsFoundInfo(es)));
            assert.equal(wv._wvRefsFoundInfo(es).slices, 0, "no slice run while not wanted");
            assert.isFalse(wv._wvRefsFoundInfo(es).kept, "stopped: the structure let go");
            assert.equal(citedOf(es), 1, "nothing added");
            // Wanted again and drawn again: the job goes on and fills the entries.
            want = true;
            wv._wvRefsSecBuild(body, win.document, reader, { rows: es.map((entry, i) => ({ i, entry, hit: null, shown: true })), have: 0, total: es.length });
            // Lee's row as drawn, to compare: the job writes the entries, never the section.
            const leeRow = body.querySelector('.wv-refs-sec-row[data-wv-refs-entry="' + iLee + '"]');
            assert.ok(leeRow, "fixture: Lee's row");
            const done = await wvT.waitFor(() => wv._wvRefsFoundInfo(es).done && citedOf(es) === 2, 10000, 20);
            const info = wv._wvRefsFoundInfo(es);
            assert.ok(done, "filled: " + JSON.stringify(info) + ", places " + JSON.stringify(counts()));
            assert.equal(info.added, 3, "Lee twice and Smith once found");
            assert.equal(reads, 1, "the structure read again once, for the second draw");
            assert.isFalse(info.kept, "the structure let go once done");
            assert.isFalse(info.job, "the job let go once done");
            assert.deepEqual(counts(), [3, 1], "Lee 3 places, Smith 1");
            assert.deepEqual(es[iLee].cites.map(c => c.cite), ["Lee (2001)", "(Lee 2001)", "Lee (2001)"], "in reading order, Zotero's among them");
            assert.equal(body.querySelector('.wv-refs-sec-row[data-wv-refs-entry="' + iLee + '"]'), leeRow, "the row itself kept: no list rebuilt");
            assert.equal(body.querySelectorAll(".wv-refs-sec-cites, .wv-refs-sec-places").length, 0, "nothing of the places drawn in the section (MJT 2026-12-20 16:11)");
            // Once per list: another draw starts nothing.
            wv._wvRefsSecBuild(body, win.document, reader, { rows: es.map((entry, i) => ({ i, entry, hit: null, shown: true })), have: 0, total: es.length });
            assert.isFalse(wv._wvRefsFoundInfo(es).run, "done: no second run");
        }
        finally {
            delete wv._wvRefsFoundWanted;
            delete wv._wvRefsFoundRead;
            if (had) now.set(reader.itemID, had); else now.delete(reader.itemID);
            if (body) dropSection(body);
        }
        // The real check: a section outside an item pane (this fixture's) is never one that wants it.
        assert.isFalse(wv._wvRefsFoundWanted(reader.itemID, es), "not wanted outside an item pane, nor once the list is not the paper's");
    });

    // Zotero gives each piece of "Alder et al., 2002" a link; the matcher hides the "et al." alone. Of
    // authors written so Weavero reads two, so no "et al." itself: Zotero's place is the only one (lib/ref-cites-found.ts).
    it("a citation Zotero cut in pieces stays in the menu's \"Cited on\" once Weavero's places are in", async function () {
        for (const m of ["_wvRefsFoundWanted", "_wvRefsFoundInfo"]) wvT.method(m);
        const at = (text, x0, to) => Object.assign(run(text, 0, 300, x0), to ? { refs: [[to]] } : {});
        const item = (text, backRefs, y) => ({ type: "listitem", reference: true, content: [run(text, 1, y)], backRefs, anchor: { pageRects: [[1, 50, y, 500, y + 10]] } });
        const paper = () => ({
            content: [
                para(at("The ridge moves slowly (", 0), at("Alder", 105, 2), at("et al.", 130, 2), at(", 2002", 155, 2), at(") in the wind.", 180)),
                { type: "heading", content: [run("References", 1, 400)] },
                item("Alder H. M., Cedar S. R. & Dogwood R. P. Ridges in a slow wind. J. Tests 68 (2002) 1259-1273.", [[0, 1], [0, 2], [0, 3]], 380),
                item("Fir K., Hazel T. & Ivy L. Dunes under the sea. J. Tests 70 (2003) 1-20.", [], 360),
                item("Birch B. Drops on water. J. Tests 3 (1990) 50-60.", [], 340),
            ],
            catalog: { pages: [{ label: "577" }, { label: "578" }] },
        });
        const es = wv._wvRefsWalk(paper());
        assert.deepEqual(es.map(e => (e.cites || []).length), [1, 0, 0], "fixture: Zotero's one place, of three pieces");
        const now = wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map());
        const had = now.get(reader.itemID);
        wv._wvRefsFoundWanted = () => true;
        wv._wvRefsFoundRead = async () => paper();
        now.set(reader.itemID, es);
        const pop = win.document.createXULElement("menupopup");
        let body = null;
        try {
            body = sectionOf(es);
            assert.ok(await wvT.waitFor(() => wv._wvRefsFoundInfo(es).done, 10000, 20), "fixture: the job done: " + JSON.stringify(wv._wvRefsFoundInfo(es)));
            win.document.documentElement.appendChild(pop);
            wv._wvRefsMenuCites(win.document, pop, reader, es[0]);
            assert.deepEqual(Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-row > menuitem")).map(m => m.getAttribute("label")), ["577"], "the menu names the page");
            assert.isFalse(wv._wvRefsMenuCites(win.document, pop, reader, es[1]), "a work not cited has no place");
        }
        finally {
            pop.remove();
            delete wv._wvRefsFoundWanted;
            delete wv._wvRefsFoundRead;
            if (had) now.set(reader.itemID, had); else now.delete(reader.itemID);
            if (body) dropSection(body);
        }
    });

    // ---- R4 in Zotero's own item panes: the real section, the real checks -----------------
    // Review of r4cites (2026-12-17), findings 1, 2 and 5: the list must not jump when the found
    // places arrive, a stop lets the job and the structure go, and the stops are the real ones
    // (_wvRefsFoundWanted as it is).

    const NAMES = ["Adler", "Baker", "Carter", "Dalton", "Ellis", "Fisher", "Grant", "Hughes", "Irwin", "Jensen", "Keller", "Lowell", "Morton", "Norris",
        "Osborne", "Parker", "Quinn", "Rhodes", "Sutton", "Turner", "Upton", "Vaughn", "Walker", "Xavier", "Young", "Zimmer", "Abbott", "Barlow",
        "Chandler", "Dorsey", "Emerson", "Fowler", "Gibson", "Harper", "Ingram", "Jarvis", "Kimball", "Lambert", "Mercer", "Nolan"];
    const yearOf = (k) => 1961 + k;
    /** A made-up author-year paper of 40 entries on its last page ("Adler, A. 1961. ..."): page
     *  0 cites the first `n` in prose (Weavero's matcher finds them, Zotero links none) and the
     *  last one twice, in prose first, then through Zotero's link (which settles the style).
     *  `filler`: pages of plain text before the list, so that the job takes many slices (120: 14
     *  slices of 8 ms, 116 ms in Node). `again`: the last one cited once more in prose after
     *  Zotero's link, so that a found place also comes after Zotero's. */
    function longPaper(n = 10, filler = 0, again = false) {
        const last = NAMES.length - 1;
        const content = [para(run("Introduction", 0, 780))];
        content.push(para(run("As " + NAMES[last] + " (" + yearOf(last) + ") said first, drops differ.", 0, 760)));
        for (let k = 0; k < n; k++) content.push(para(run("As " + NAMES[k] + " (" + yearOf(k) + ") showed, drops differ in case " + k + ".", 0, 740 - k * 14)));
        const linked = content.length;
        content.push(para(run("Others ", 0, 560, 0), run("(" + NAMES[last] + " " + yearOf(last) + ")", 0, 560, 40), run(" disagree.", 0, 560, 160)));
        if (again) content.push(para(run("Later " + NAMES[last] + " (" + yearOf(last) + ") came back to it.", 0, 540)));
        for (let p = 1; p <= filler; p++) {
            const kids = [];
            for (let l = 0; l < 50; l++) kids.push(run("Plain words of filler line " + l + " on page " + p + " with nothing cited at all.", p, 760 - l * 14));
            content.push(para(...kids));
        }
        const listPage = filler + 1;
        content.push({ type: "heading", content: [run("References", listPage, 780)] });
        const at = content.length;
        NAMES.forEach((nm, k) => content.push({
            type: "listitem", reference: true, backRefs: k === last ? [[linked, 1]] : [],
            content: [run(nm + ", " + nm[0] + ". " + yearOf(k) + ". Drops of kind " + k + ". J. Test Fluids " + (k + 1) + ": 1-9", listPage, 760 - k * 15)],
            anchor: { pageRects: [[listPage, 50, 760 - k * 15, 500, 770 - k * 15]] },
        }));
        content[linked].content[1].refs = [[at + last]];
        const pages = [];
        for (let i = 0; i <= listPage; i++) pages.push({ label: String(301 + i) });
        return { content, catalog: { pages } };
    }
    const rowsData = (es) => ({ rows: es.map((entry, i) => ({ i, entry, hit: null, shown: true })), have: 0, total: es.length });
    const infoOf = (es) => wv._wvRefsFoundInfo(es) || {};
    /** `es` as the paper's list (the one its sections read); the function returned gives the
     *  list before back. */
    function asPaperList(es) {
        const now = wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map());
        const had = now.get(citingAtt.id);
        now.set(citingAtt.id, es);
        return () => { const m = wv._wvRefsEntriesNow; if (m) { if (had) m.set(citingAtt.id, had); else m.delete(citingAtt.id); } };
    }
    /** The structure read again after a stop (RefsFound): a made-up paper has no structure
     *  cache, so the read gives it `make()`; counted. Taken off by `delete wv._wvRefsFoundRead`. */
    function readGives(make) { const r = { n: 0 }; wv._wvRefsFoundRead = async function () { r.n++; return make(); }; return r; }

    const ctxDet = () => win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]');
    const ctxSec = () => { const d = ctxDet(); return d && wv._wvRefsSecKey ? d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]') : null; };
    /** The reader tab's References section: open, scrolled into view, drawn; its body. */
    async function readerSection() {
        win.Zotero_Tabs.select(reader.tabID);
        win.ZoteroContextPane.collapsed = false;
        const d = await wvT.waitFor(() => ctxDet(), 10000, 100);
        assert.ok(d, "the reader tab's item pane");
        const sec = await wvT.waitFor(() => ctxSec(), 10000, 100);
        assert.ok(sec, "its References section (" + wv._wvRefsSecKey + ")");
        const cs = sec.querySelector("collapsible-section");
        if (!cs.open) cs.open = true;
        const pp = d._paneParent;
        // Zotero renders a section once it is scrolled to (its own scroll, as refs.spec.js's
        // showSection): a scroll by hand left the rows with no box (runs r4w6a/r4w6r, 2026-12-17).
        try { await d.scrollToPane(wv._wvRefsSecKey, "instant"); } catch (e) {}
        const body = await wvT.waitFor(() => { const h = sec.querySelector(".wv-refs-sec"); return h ? h.parentNode : null; }, 10000, 100);
        assert.ok(body, "the section drawn");
        const laid = await wvT.waitFor(() => { const r = body.querySelector(".wv-refs-sec-row"); return !!r && r.getBoundingClientRect().height > 0; }, 10000, 100);
        assert.ok(laid, "its rows laid out: " + boxless(body.querySelector(".wv-refs-sec-row"), pp));
        // As a scroll by hand leaves it: no pinned section, no spacer (refs.spec.js's chip case).
        try { d.pinnedPane = ""; } catch (e) {}
        d._minScrollHeight = 0;
        return { d, pp, sec, cs, body };
    }
    /** Why an element has no box: its ancestors up to `stop` drawn as nothing. */
    function boxless(el, stop) {
        const out = [];
        for (let n = el; n && n !== stop; n = n.parentElement) {
            const st = win.getComputedStyle(n), h = n.getBoundingClientRect().height;
            if (st.display === "none" || n.hidden || !h) out.push(n.localName + "." + String(n.className || "").split(" ")[0] + "[display " + st.display + ", hidden " + !!n.hidden + ", open " + n.open + ", h " + Math.round(h) + "]");
        }
        return out.slice(-4).join(" < ") || "(all have boxes)";
    }
    /** The pane drawn again from the paper's real list. */
    async function readerSectionBack(d) {
        try { if (d) d._minScrollHeight = 0; } catch (e) {}
        const sec = ctxSec();
        const cs = sec && sec.querySelector("collapsible-section");
        if (cs && !cs.open) cs.open = true;
        wv._wvRefsSecRefreshFor(null);
        await wvT.sleep(200);   // fixed-wait: the redraw lands before the next case reads the pane
    }

    // Removed (MJT 2026-12-20 16:11), three cases on the section's drawn places: "the rows in view
    // stay where they are when found places arrive above them", "the place read in an open box
    // stays where it is", "focus on one of the places stays on that place; a section still showing
    // an older list is left as it is" -- the section draws no place, so the found places move
    // nothing in it; the cases below observe the entries' `cites`. The last one's check on the
    // JOB stays (master's review of ppside140-cd, 2026-12-20 17:38): the older list's entries
    // never get the new list's places.

    it("R4: a section still showing an older list of the paper: the new list's found places never reach the older list's entries", async function () {
        const { d, body } = await readerSection();
        // The list read again since: the pane's own section shows the new list and wants the job;
        // a second section of the paper, beside it, still shows the older one.
        const older = wv._wvRefsWalk(longPaper(10));
        const newer = wv._wvRefsWalk(longPaper(10));
        const back = asPaperList(newer);
        let oldBody = null;
        try {
            oldBody = sectionOf(older);
            wv._wvRefsSecBuild(body, win.document, reader, rowsData(newer));
            const done = await wvT.waitFor(() => infoOf(newer).done && citedOf(newer) === 11, 10000, 20);
            assert.ok(done, "the new list's places found: " + JSON.stringify(infoOf(newer)) + ", " + citedOf(newer) + " entries cited");
            assert.equal((older[0].cites || []).length, 0, "the older list untouched");
            assert.isAtMost(citedOf(older), 1, "the older list: at most Zotero's own place (" + citedOf(older) + ")");
        }
        finally { back(); if (oldBody) dropSection(oldBody); await readerSectionBack(d); }
    });

    it("R4, a real stop: folded mid-run, the job and the structure let go; unfolded, the structure read again and the job done in slices of about a frame", async function () {
        const { d, cs, body } = await readerSection();
        const es = wv._wvRefsWalk(longPaper(10, 120));
        const back = asPaperList(es);
        const reads = readGives(() => longPaper(10, 120));
        try {
            wv._wvRefsSecBuild(body, win.document, reader, rowsData(es));
            const going = await wvT.waitFor(() => infoOf(es).job && infoOf(es).slices >= 1, 10000, 2);
            assert.ok(going, "fixture: the job under way: " + JSON.stringify(infoOf(es)));
            cs.open = false;
            const stopped = await wvT.waitFor(() => !infoOf(es).run, 5000, 20);
            const f = infoOf(es);
            assert.ok(stopped && f.stops === 1 && !f.done, "stopped by the fold: " + JSON.stringify(f));
            assert.isFalse(f.job, "the job let go");
            assert.isFalse(f.kept, "the structure let go");
            assert.equal(citedOf(es), 1, "nothing written: Zotero's one place alone");
            assert.equal(reads.n, 0, "fixture: the walk's structure used at first");
            // The unfold alone starts it again: Zotero draws a plugin's section at no unfold, and a
            // redraw that happened to come (the library's probe) hid that (fl140f1, 2026-12-18).
            wv._wvRefsSecRefreshFor = () => {};
            cs.open = true;
            const ok = await wvT.waitFor(() => infoOf(es).done && citedOf(es) === 11, 15000, 20);
            const g = infoOf(es);
            assert.ok(ok, "unfolded: filled: " + JSON.stringify(g) + ", " + citedOf(es) + " entries cited");
            assert.equal(reads.n, 1, "the structure read again, once, for the unfold");
            assert.equal(g.added, 11);
            assert.isFalse(g.job, "done: the job let go");
            assert.isFalse(g.kept, "done: the structure let go");
        }
        finally { delete wv._wvRefsSecRefreshFor; delete wv._wvRefsFoundRead; back(); await readerSectionBack(d); }
    });

    it("R4: a long paper's found places come in slices of about a frame, never in one block", async function () {
        // One pause of the engine inside a slice (275 ms of 467, on an idle machine: uo3,
        // 2026-12-18) is no block of the job's: a step too long is there in every run, so the
        // best of three runs is measured.
        const share = (g) => g.longestMs / g.busyMs, seen = [];
        for (let n = 0; n < 3 && !seen.some(g => g.slices >= 5 && share(g) <= 1 / 3); n++) {
            const { d, body } = await readerSection();
            const es = wv._wvRefsWalk(longPaper(10, 120));
            const back = asPaperList(es);
            try {
                wv._wvRefsSecBuild(body, win.document, reader, rowsData(es));
                const ok = await wvT.waitFor(() => infoOf(es).done && citedOf(es) === 11, 15000, 20);
                seen.push(infoOf(es));
                assert.ok(ok, "filled: " + JSON.stringify(infoOf(es)) + ", " + citedOf(es) + " entries cited");
            }
            finally { back(); await readerSectionBack(d); }
        }
        const g = seen.sort((a, b) => share(a) - share(b))[0];
        // One block would be a single slice of the whole job (116 ms in Node). A slice ends at
        // the first step past 8 ms. Measured against the whole job on THIS machine, never a
        // fixed number of ms: a slow or loaded runner stretches both (review of tworefs,
        // 2026-12-17, finding 6).
        assert.isAtLeast(g.slices, 5, "in slices: " + JSON.stringify(seen));
        assert.isAtMost(g.longestMs, g.busyMs / 3, "no slice a large share of the whole job: " + JSON.stringify(seen));
    });

    it("R4, the real stops: another item selected, the section's window closed, References off -- each stops the job and lets it go", async function () {
        // Only this case's library panes may want the list: the reader tab's section shows another
        // paper meanwhile (folding it would fold the library pane's too -- Zotero keeps one open
        // state per window, `panes.<pane>.open` -- and nothing would want the job: run r4w6a).
        //
        // First the library pane's look at the paper (_wvRefsLibProbe), settled with all it does
        // at its end (the list prepared, the sections drawn), before this case's list stands for
        // the paper. Until the probe has found the PDF's structure cache, the library pane's
        // section has no "reader" and is hidden, and only the probe's own _wvRefsSecRefreshFor
        // shows it -- the call this case holds back below. When the first look ran inside the
        // case (no earlier spec or case had shown the paper in the library pane), the section
        // stayed hidden and the case never reached its stops: red alone and in some full orders
        // on 58e7ffd2f, both Zotero versions (2026-12-20, run f1404d1: no probe of the paper at
        // the case's start, the probe still busy after the select, the cache already there).
        // Settled after the case's list was set, the probe's end started the list's job early
        // and it ended before the first stop (run f1404f2): here, as in the green orders, the
        // look is over before the case begins.
        // _wvRefsLibCtx first: its call is what starts the probe.
        const probed = await wvT.waitFor(() => { const ctx = wv._wvRefsLibCtx(citing, win); const m = wv._wvRefsLibProbes, r = m && m.get(citing.id); return !!ctx && !!r && !r.busy; }, 20000, 50);
        assert.ok(probed, "fixture: the library pane's probe found the paper's PDF: " + JSON.stringify(wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(citing.id)));
        // Its end awaits the list's prepare, then draws the sections: a prepare asked now runs
        // after that one (_wvRefsPrepare chains them per reader), and the draw comes before it.
        await wv._wvRefsPrepare(wv._wvRefsLibCtx(citing, win));
        await wvT.sleep(200);   // fixed-wait: the probe's draw of the sections lands before the case's list is set (readerSectionBack waits so too)
        const { d, body } = await readerSection();
        try { wv._wvRefsSecBuild(body, win.document, { itemID: -1, _window: win, tabID: reader.tabID, type: "pdf" }, { rows: [], have: 0, total: 0 }); } catch (e) {}
        const es = wv._wvRefsWalk(longPaper(10, 120));
        const back = asPaperList(es);
        const reads = readGives(() => longPaper(10, 120));
        const other = await wvT.createItem("journalArticle", { title: "WV-TEST R4 another item" });
        let w2 = null;
        const libSecOf = (w) => { const det = Array.from(w.document.querySelectorAll("item-details")).find(x => (x.tabType === "library" || x.closest("#zotero-item-pane")) && x.getBoundingClientRect().width > 0); return det ? det.querySelector('item-pane-custom-section[data-pane$="weavero-references"]') : null; };
        const runningIn = async (w, what) => {
            const ok = await wvT.waitFor(() => { const s = libSecOf(w); return !!s && s.querySelectorAll(".wv-refs-sec-row").length === 40 && infoOf(es).job && infoOf(es).slices >= 1; }, 20000, 2);
            const s = libSecOf(w);
            assert.ok(ok, "fixture (" + what + "): the citing paper's list in the library pane, the job under way: " + JSON.stringify(infoOf(es))
                + "; section " + (s ? "hidden " + !!s.hidden + ", open " + (s.querySelector("collapsible-section") || {}).open + ", rows " + s.querySelectorAll(".wv-refs-sec-row").length : "none"));
        };
        const stoppedBy = async (what, n) => {
            const ok = await wvT.waitFor(() => !infoOf(es).run, 5000, 20);
            const f = infoOf(es);
            assert.ok(ok && f.stops === n && !f.done, "stopped by " + what + ": " + JSON.stringify(f));
            assert.isFalse(f.job, what + ": the job let go");
            assert.isFalse(f.kept, what + ": the structure let go");
        };
        try {
            // No redraw from Weavero until the last stop: the flush after the item made above, when
            // it lands while the other item is selected, has Zotero forget what the section shows,
            // so that coming back draws it; landing earlier it does not (uo3, 2026-12-18).
            wv._wvRefsSecRefreshFor = () => {};
            win.Zotero_Tabs.select("zotero-pane");
            await win.ZoteroPane.selectItem(citing.id);
            await runningIn(win, "another item");
            await win.ZoteroPane.selectItem(other.id);
            await stoppedBy("another item", 1);
            // A second main window shows it; closed mid-run.
            await win.ZoteroPane.selectItem(other.id);
            w2 = await wvT.openMainWindow();
            assert.ok(w2, "fixture: a second main window");
            await w2.ZoteroPane.selectItem(citing.id);
            await runningIn(w2, "window closed");
            w2.close();
            await wvT.waitFor(() => w2.closed, 8000);
            await stoppedBy("the window closed", 2);
            win.focus();
            // Back on the paper: the section is still drawn for it (the item between has no list, its
            // section hidden, never drawn), so Zotero draws it no more. The coming back alone starts
            // the search again.
            await win.ZoteroPane.selectItem(citing.id);
            await runningIn(win, "back on the paper");
            delete wv._wvRefsSecRefreshFor;
            // References turned off mid-run.
            await wvT.withPref("weavero.enableReferences", false, async () => {
                await stoppedBy("References off", 3);
            });
            assert.isAtLeast(reads.n, 2, "each new run after a stop read the structure again (" + reads.n + ")");
        }
        finally {
            delete wv._wvRefsSecRefreshFor;
            delete wv._wvRefsFoundRead;
            try { if (w2 && !w2.closed) { w2.close(); await wvT.waitFor(() => w2.closed, 8000); } } catch (e) {}
            back();
            await wvT.erase(other);
            win.Zotero_Tabs.select(reader.tabID);
            await readerSectionBack(d);
        }
    });

    // Removed (MJT 2026-12-20 16:11): "in the narrowest pane a long sentence keeps its citation in
    // view" -- the section's places box is gone; the card's column cases hold the menus' places.

    it("the menu: \"Cited on p. 776, 777, 779\", every place an entry that shows it, a second one on its page \"(2)\"; past three rows it scrolls, no \"N more…\"", async function () {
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
                assert.deepEqual(Array.from(row.children).slice(1).filter(n => !n.classList.contains("wv-cites-bar")).map(n => n.localName === "menuitem" ? n.getAttribute("label") : n.textContent),
                    ["776", ",", "777", ",", "779"], "page, comma, page, comma, page");
                assert.deepEqual(items.map(m => m.getAttribute("tooltiptext")), ["Show p. 776 in the PDF", "Show p. 777 in the PDF", "Show p. 779 in the PDF"], "the tooltip names the action");
                while (pop.firstChild) pop.firstChild.remove();
                wv._wvRefsMenuCites(doc, pop, reader, es[1]);
                assert.equal(pop.querySelector(".wv-refs-cites-lead").textContent, "Cited on p.", "\"p.\" before one page");
                while (pop.firstChild) pop.firstChild.remove();
                wv._wvRefsMenuCites(doc, pop, reader, es[4]);
                // CHANGED ON PURPOSE (MJT 2026-12-26 23:01, "I would prefer a scroll bar instead of the 4 more"):
                // until then twelve pages, then "2 more…", a submenu.
                const many = Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-row > menuitem"));
                assert.deepEqual(many.map(m => m.getAttribute("label")), es[4].cites.map(c => c.label), "all fourteen");
                assert.isNull(pop.querySelector("menu, menupopup"), "no submenu");
                const c5 = es[4].cites;
                while (pop.firstChild) pop.firstChild.remove();
                assert.isTrue(wv._wvRefsMenuCites(doc, pop, reader, { text: es[4].text, rects: [], cites: [c5[0], c5[1], c5[1], c5[2]] }));
                assert.deepEqual(Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-row > menuitem")).map(m => m.getAttribute("label")), ["785", "786", "786 (2)", "787"], "a second place on its page");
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
                const places = Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col menuitem[data-wv-refs-act='cited-at']"));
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
    /** A place's page in the right-click menu's "Cited on", its label's first part ("p. 790 (2) · <sentence>"). */
    const pageOf = (m) => String(m.getAttribute("label")).split(" · ")[0];
    const placeItems = (menu) => Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col menuitem[data-wv-refs-act='cited-at']"));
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
            const btns = card && card.querySelector(":scope > menugroup.wv-refs-btn-row");
            assert.ok(card && btns, "the card and its buttons (in the card since cardbtn140) in its start half");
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
            assert.isAtMost(pls[0].parentNode.scrollHeight, pls[0].parentNode.clientHeight + 1, "three places: nothing to scroll");
            // A click on a place goes there (an open menu's command arrives after it closes).
            pls[1].doCommand();
            assert.ok(await wvT.waitFor(() => shown.length === 1, 3000, 30), "the place is shown");
            assert.equal(shown[0].rects, JSON.stringify(es[0].cites[1].rects), "p. 777's citation");
        }
        finally { await closeCardMenu(); realShows(); }
    });

    it("the card's column: every place, as tall as seven, the rest by its scroll bar -- always seen, no number under it --, no \"N more…\"; the second place on a page is \"(2)\"; no place, no column", async function () {
        for (const m of ["_wvRefsMenu", "_wvRefsCardCites"]) wvT.method(m);
        const es = wv._wvRefsWalk(builtPaper().s);
        try {
            let menu = await openCardMenu(es[4]);
            // CHANGED ON PURPOSE (MJT 2026-12-26 23:01, "I would prefer a scroll bar instead of the 4 more"):
            // until then six places, then "8 more…", a submenu of the others.
            let pls = placeItems(menu);
            assert.deepEqual(pls.map(p => p.getAttribute("label")), es[4].cites.map(c => "p. " + c.label), "all fourteen, in the paper's order");
            assert.isNull(colOf(menu).querySelector("menu, menupopup"), "no \"N more…\"");
            const list = pls[0].parentNode, head = colOf(menu).querySelector(".wv-refs-cites-head");
            const line = pls[1].getBoundingClientRect().top - pls[0].getBoundingClientRect().top;
            const seen = list.clientHeight / line;
            assert.isAbove(list.scrollHeight, list.clientHeight + line, "it scrolls");
            assert.isAtLeast(seen, 6.9, "seven lines in sight, as the six and \"N more…\" were (" + seen.toFixed(2) + ")");
            // Its bar, seen with the pointer elsewhere: the system's own, or the drawn one where the system hides an idle bar.
            const overlay = win.matchMedia("(-moz-overlay-scrollbars)").matches, bar = list.querySelector(".wv-cites-bar");
            const barLeft = overlay ? bar.getBoundingClientRect().left : list.getBoundingClientRect().left + list.clientWidth;
            if (overlay) {
                assert.isTrue(await wvT.waitFor(() => bar.getBoundingClientRect().height >= 18, 2000, 20), "the drawn bar");
                assert.notInclude(["rgba(0, 0, 0, 0)", "transparent"], win.getComputedStyle(bar).backgroundColor, "in Zotero's colour");
            }
            else assert.isAbove(list.getBoundingClientRect().width - list.clientWidth, 3, "the system's bar takes its place");
            for (const p of pls) {
                const t = p.querySelector(".menu-text, .menu-highlightable-text");
                assert.isAtMost(t.getBoundingClientRect().right, barLeft + 0.5, p.getAttribute("label") + " is not under the bar");
                assert.isAtMost(t.scrollWidth, t.clientWidth + 1, p.getAttribute("label") + " is whole");
            }
            const headAt = head.getBoundingClientRect().top, size = () => { const r = menu.getBoundingClientRect(); return [r.width, r.height].map(Math.round).join(" x "); }, tall = size();
            list.scrollTop = 1e4;
            await wvT.waitFor(() => pls[13].getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1, 2000, 20);
            assert.isAtMost(pls[13].getBoundingClientRect().bottom, list.getBoundingClientRect().bottom + 1, "the last one in sight");
            assert.equal(head.getBoundingClientRect().top, headAt, "the header stays");
            assert.equal(size(), tall, "the menu's size too");
            this.test.title += " [" + (overlay ? "drawn bar" : "system bar") + ", " + seen.toFixed(2) + " lines, menu " + tall + "]";
            await closeCardMenu();
            // Seven places: all in sight, no bar; the card as large as with fourteen.
            menu = await openCardMenu(Object.assign({}, es[4], { cites: es[4].cites.slice(0, 7) }));
            pls = placeItems(menu);
            assert.equal(pls.length, 7);
            assert.isAtMost(pls[0].parentNode.scrollHeight, pls[0].parentNode.clientHeight + 1, "seven places: nothing to scroll");
            assert.approximately(menu.getBoundingClientRect().height, Number(tall.split(" x ")[1]), 2, "the menu's height is that of seven places");
            await closeCardMenu();
            // No place: the card alone at the menu's top, as before the column.
            menu = await openCardMenu(es[2]);
            assert.isNull(menu.querySelector("menugroup.wv-refs-top"), "no row, no column");
            const card = menu.querySelector(":scope > .wv-refs-card");
            assert.ok(card, "the card is the menu's own child");
            assert.ok(card.querySelector(":scope > menugroup.wv-refs-btn-row"), "and its button row in it (cardbtn140)");
            assert.isAtMost(menu.getBoundingClientRect().width, card.getBoundingClientRect().width + 16, "the menu no wider than the card");
            await closeCardMenu();
        }
        finally { await closeCardMenu(); }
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
            assert.deepEqual(Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-col menuitem")).map(m => m.getAttribute("label")),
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

    it("the card's column by the keys: Down brings each of fourteen places into sight, Up back to the first; the line under a still pointer does not take the highlight back", async function () {
        const es = wv._wvRefsWalk(builtPaper().s);
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        try {
            const menu = await openCardMenu(es[4]), pls = placeItems(menu), list = pls[0].parentNode;
            const on = (p) => p.hasAttribute("_moz-menuactive");
            const inSight = (p) => { const r = p.getBoundingClientRect(), b = list.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
            assert.ok(await wvT.waitFor(() => { if (on(pls[0])) return true; press("ArrowDown"); return false; }, 6000, 150), "Down reaches the first place");
            for (let k = 1; k < pls.length; k++) {
                press("ArrowDown");
                assert.ok(await wvT.waitFor(() => on(pls[k]), 3000, 20), "Down to " + pls[k].getAttribute("label"));
                assert.isTrue(inSight(pls[k]), pls[k].getAttribute("label") + " in sight");
            }
            await wvT.sleep(400);   // fixed-wait: a highlight that must not move once the list stands still
            assert.isTrue(on(pls[13]), "still on the last one");
            for (let k = 12; k >= 0; k--) {
                press("ArrowUp");
                assert.ok(await wvT.waitFor(() => on(pls[k]), 3000, 20), "Up to " + pls[k].getAttribute("label"));
                assert.isTrue(inSight(pls[k]), pls[k].getAttribute("label") + " in sight");
            }
        }
        finally { await closeCardMenu(); }
    });

    // Converted (MJT 2026-12-20 16:11): "\"N more…\" in the References section: the entry's places
    // opened under its row" -- the section draws no places; "N more…" is a submenu of the places left out
    // with its sentence; each entry goes to the place and shows its picture as the column's do.
    // MJT 2026-12-20 20:13: "No cited on option when the reference is not in the library?" A row the
    // References section draws for a reference in none of your libraries: the globe and ⋯, which
    // opens the grey ring's card with its column of places (_wvRefsWebMenu), as the ring's click does.
    it("a reference not in your library: its section row has the globe; its dot opens the grey ring's card with its column of places, no report entry (the right-click keeps it), Open in Browser marks the row's globe", async function () {
        for (const m of ["_wvRefsWebMenu", "_wvRefsCardCites"]) wvT.method(m);
        const es = wv._wvRefsWalk(builtPaper().s);
        assert.isAbove(es[0].cites.length, 0, "fixture: [1] has places");
        const body = sectionOf(es);
        try {
            const row = body.querySelector('.wv-refs-sec-row[data-wv-refs-entry="0"]') || body.querySelectorAll(".wv-refs-sec-row[data-wv-refs-entry]")[0];
            // No ⋯: the dot opens the menu the ⋯ opened (MJT 2026-12-20 22:33, "the ⋯ goes, a click on
            // the dot opens the reference menu, as on the paper").
            // CHANGED ON PURPOSE (refmulti140 cut 4, MJT 2026-12-20 23:05 "Where is the button to add to my
            // library?"): Add before the globe, a DOI or not.
            assert.deepEqual(Array.from(row.querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act")), ["add", "web"], "Add, the globe");
            const dot = row.querySelector(".wv-refs-mark");
            dot.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
            assert.ok(menu, "the dot opens the menu");
            assert.ok(menu.querySelector(".wv-refs-card"), "the grey ring's card");
            assert.ok(colOf(menu), "its column of places");
            assert.deepEqual(placeItems(menu).map(p => p.getAttribute("label")), ["p. 776", "p. 777", "p. 779"], "[1]'s places");
            // No report entry on the dot's menu: the right-click's alone (DEC-43 Q2, MJT 2026-12-20 12:14 "Right-click menus only").
            assert.isNull(menu.querySelector("menuitem[data-wv-refs-act='report']"), "the dot: no Report a Problem");
            // Open in Browser from the dot's menu marks the ROW's globe busy (the anchor is the dot).
            const wo = wv._wvRefsWebOpen;
            let busyOn;
            wv._wvRefsWebOpen = async (_r, _e, b) => { busyOn = b; return null; };
            try {
                menu.querySelector(":scope > menuitem[data-wv-refs-act='web']").doCommand();
                assert.ok(await wvT.waitFor(() => busyOn !== undefined || null, 3000, 20), "Open in Browser ran");
                assert.strictEqual(busyOn, row.querySelector('.wv-refs-btn[data-wv-refs-act="web"]'), "the row's globe takes the busy mark");
            }
            finally { wv._wvRefsWebOpen = wo; }
            await closeCardMenu();
            // The row's right-click keeps the report entry.
            row.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: win.screenX + 200, screenY: win.screenY + 200 }));
            const rc = await wvT.waitFor(() => { const m = win.document.getElementById("wv-row-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
            assert.ok(rc, "the right-click menu");
            assert.ok(rc.querySelector("menuitem[data-wv-refs-act='report']"), "right-click: Report a Problem kept");
            assert.lengthOf(rc.querySelectorAll("menu[data-wv-refs-act='cites'] menuitem[data-wv-refs-act='cited-at']"), es[0].cites.length, "every place, in Cited on");
            rc.hidePopup();
        }
        finally { await closeCardMenu(); dropSection(body); }
    });

    it("the right-click menu's \"Cited on\": every place, each goes to its place in the PDF; its highlight shows the place's picture beside the submenu, at the menu's quick pace", async function () {
        wvT.method("_wvRefsCitesPlaces");
        const es = wv._wvRefsWalk(builtPaper().s);
        const doc = win.document;
        const pop = doc.createXULElement("menupopup");
        doc.documentElement.appendChild(pop);
        recordShows();
        const entered = [];
        const enter = wv._wvCpEnter, ownEnter = Object.prototype.hasOwnProperty.call(wv, "_wvCpEnter");
        wv._wvCpEnter = function (anchor, r, cites, k, menu, pace) { entered.push({ anchor, r, cites, k, menu, pace }); };
        try {
            const c5 = es[4].cites;
            const more = wv._wvRefsCitesPlaces(doc, pop, reader, c5);
            assert.equal(more.parentNode, pop, "put into its parent");
            assert.equal(more.getAttribute("label"), "Cited on · 14");
            const sub = more.querySelector(":scope > menupopup");
            const all = Array.from(sub.querySelectorAll("menuitem[data-wv-refs-act='cited-at']")), left = all.slice(6);
            assert.equal(all.length, 14, "every place");
            assert.equal(pageOf(all[0]), "p. 785");
            assert.isTrue(Zotero.isMac || !!all[0].closest(".wv-cites-long"), "past twelve it scrolls");
            assert.deepEqual(left.map(m => m.getAttribute("tooltiptext")).slice(0, 2), ["Show p. 791 in the PDF", "Show p. 792 in the PDF"], "each tooltip names the action");
            // A menu entry's command arrives after doCommand returns (as the column's, above).
            left[2].doCommand();
            assert.ok(await wvT.waitFor(() => shown.length === 1, 3000, 30), "the place's command shows it (" + shown.length + ")");
            assert.equal(shown[0].r, reader, "in this reader");
            assert.equal(shown[0].rects, JSON.stringify(c5[8].rects), "the 9th place, p. 793");
            left[1].dispatchEvent(new win.Event("DOMMenuItemActive", { bubbles: true }));
            assert.equal(entered.length, 1, "its highlight asks for the picture");
            assert.equal(entered[0].anchor, left[1]);
            assert.equal(entered[0].r, reader);
            assert.equal(entered[0].cites, es[4].cites, "the entry's places");
            assert.equal(entered[0].k, 7, "its own place in the entry's list, not in the submenu's");
            assert.equal(entered[0].menu, sub, "beside the submenu");
            assert.equal(entered[0].pace, "quick", "the menus' ~100 ms (DEC-51)");
        }
        finally { if (ownEnter) wv._wvCpEnter = enter; else delete wv._wvCpEnter; realShows(); pop.remove(); }
    });

    it("the right-click menu's \"Cited on\", its sentences, for reading only: a superscript number glued to its word set apart, a character the PDF does not name left out; what is shown in the PDF keeps the text as read", async function () {
        // MJT's menu of 2026-12-25 16:30: "Williamson24", "experimental22,24,31,32", "C=<?>".
        wvT.method("_wvRefsCitesPlaces");
        const doc = win.document;
        const pop = doc.createXULElement("menupopup");
        doc.documentElement.appendChild(pop);
        recordShows();
        const place = (page, pre, cite, post) => ({ page, label: String(page + 1), rects: [[page, 1, 2, 3, 4]], pre, cite, post, form: "raised" });
        const cites = [place(5, "as measured by Thoranel", "24", " in air."), place(6, "in numerical and experimental22,", "24", ",31 studies."), place(7, "with C=\uFFFD, Thoranel et al. ", "[2\uFFFD4]", " agree.")];
        const before = JSON.stringify(cites);
        try {
            wv._wvRefsCitesPlaces(doc, pop, reader, cites);
            const items = Array.from(pop.querySelectorAll("menuitem"));
            assert.deepEqual(items.map(m => m.getAttribute("label")), ["p. 6 · as measured by Thoranel\u200924 in air.",
                "p. 7 · in numerical and experimental\u200922,24,31 studies.", "p. 8 · with C=, Thoranel et al. [24] agree."]);
            assert.equal(JSON.stringify(cites), before, "the places themselves unchanged");
            items[2].doCommand();
            assert.ok(await wvT.waitFor(() => shown.length === 1, 3000, 30), "the place is shown");
            assert.equal(shown[0].text, "[2\uFFFD4]", "by the citation as read, never the repaired text");
        }
        finally { realShows(); pop.remove(); }
    });

    // The study's Zotero 10 question (section 3): Zotero 10's document-worker has the same Phase 2,
    // not checked live. Printed on each run, whatever the answer; the next test checks the places
    // when the pack has backRefs.
    it("a pack read in steps, one chunk at a time (lib/sdt.ts wvSdtMaterializeSteps), is the structure Zotero's own module materializes", async function () {
        // Review of tworefs (2026-12-17), finding 1: the read R4 pays again after a stop is made in
        // steps; it must give the same structure, with this Zotero's pack module.
        const L = wvT.lib();
        if (!L || typeof L.wvSdtMaterializeSteps !== "function") wvT.absent("lib.wvSdtMaterializeSteps");
        const rd = await L.wvSdtReader(citingAtt.id);
        assert.ok(rd && typeof rd.materialize === "function" && typeof rd.getBlocks === "function", "the fixture's pack, read by chunks");
        const one = await rd.materialize();
        let pauses = 0;
        const steps = await L.wvSdtMaterializeSteps(rd, async () => { pauses++; }, () => false, 0);
        assert.deepEqual(JSON.parse(JSON.stringify(steps)), JSON.parse(JSON.stringify(one)), "the same structure");
        assert.isAtLeast(pauses, 1, "a pause after each chunk at a 0-ms step");
    });

    // A PDF read by Zotero itself: "Alder et al. 2016, 2018", its "et al." in italics. Zotero 11 links the whole of it to
    // both works, in three pieces; Weavero hides the "et al." alone, and the place stays in both works' "Cited on".
    // Zotero 10 reads "Alder et al. 2016" and leaves 2018 out: there the case holds the first work's place alone.
    it("a PDF's \"Alder et al. 2016, 2018\": its page stays in both works' \"Cited on\"; the links on the page as they were", async function () {
        const LIST = ["ALDER, M., CEDAR, R. & DOGWOOD, S. 2016 Ridges formed by a slow wind over sand. J. Test Mech. 227, 174-204.",
            "ALDER, M., CEDAR, R. & DOGWOOD, S. 2018 Dunes under the sea and their long drift. J. Test Mech. 284, 1-20.",
            "BIRCH, B. & ELM, P. 1990 Spheres falling through water at low speed. J. Test Mech. 31, 50-60.",
            "FIR, K., HAZEL, T. & IVY, L. 2004 Flat beds in a narrow channel. J. Test Mech. 130, 1-20.",
            "FIR, K., HAZEL, T. & IVY, L. 2007 Steep beds in a wide channel. J. Test Mech. 155, 31-48.",
            "JUNIPER, A. 1998 Oscillating flow above a rough plate. J. Test Mech. 110, 11-32.",
            "LARCH, C., MAPLE, D. & OAK, E. 2010 Grains that jump and roll. J. Test Mech. 190, 5-25.",
            "POPLAR, F. & ROWAN, G. 2012 Sorting by size in shaken layers. J. Test Mech. 201, 77-90."];
        const TEXT = ["Ripples and ridges are found wherever a fluid moves over loose grains, and their", "height is still debated (Birch & Elm 1990; Juniper 1998). The first models took the",
            ["bed as flat (Alder ", "et al.", " 2016, 2018) and left out the sorting of the grains by"], "size, which was added later (Poplar & Rowan 2012). In a narrow channel the walls",
            ["slow the flow down (Fir ", "et al.", " 2004, 2007), so that the crests bend forward, and"], ["the grains jump higher (Larch ", "et al.", " 2010). We measure here how these effects add"],
            "up when the channel is long, and compare the results with Birch & Elm (1990)."];
        const esc = t => t.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)"), at = (n, x, y, t) => "BT /F1 " + n + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        let p1 = at(16, 72, 730, "On the height of ripples in a long channel") + at(12, 72, 690, "1. Introduction"), p2 = at(12, 72, 740, "REFERENCES"), y = 668;
        for (const l of TEXT) {
            const [u, i, v] = Array.isArray(l) ? l : [l, "", ""];
            p1 += "BT /F1 11 Tf 72 " + y + " Td (" + esc(u) + ") Tj /F2 11 Tf (" + esc(i) + ") Tj /F1 11 Tf (" + esc(v) + ") Tj ET\n"; y -= 14;
        }
        LIST.forEach((t, i) => { p2 += at(9, 72, 715 - 14 * i, t); });
        const page = c => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 8 0 R >> >> /Contents " + c + " 0 R >>";
        const font = b => "<< /Type /Font /Subtype /Type1 /BaseFont /" + b + " /Encoding /WinAnsiEncoding >>", data = p => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream";
        let pdf = "%PDF-1.4\n";
        const offs = [], objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7), font("Times-Roman"), data(p1), data(p2), font("Times-Italic")];
        objs.forEach((o, i) => { offs.push(pdf.length); pdf += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = pdf.length;
        pdf += "xref\n0 9\n0000000000 65535 f \n" + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
        const item = new Zotero.Item("journalArticle");
        item.setField("title", "On the height of ripples in a long channel");
        await item.saveTx();
        made.push(item);
        const path = PathUtils.join(PathUtils.tempDir, "wv-pieces-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf);
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        try { await IOUtils.remove(path); } catch (e) {}
        made.push(att);
        const mine = reader, pop = win.document.createXULElement("menupopup"), ten = /^10\./.test(Zotero.version);
        let r2 = null, body = null;
        try {
            r2 = await wvT.openReaderTab(att.id);
            assert.isTrue(await wv._wvRefsPrepare(r2), "fixture: the list read");
            const raw = wv._wvRefsWalk(await (await wvT.lib().wvSdtReader(att.id)).materialize()), es = wv._wvRefsEntriesNow.get(att.id) || [];
            const of = (l, yr) => l.find(e => e.text.startsWith("ALDER") && e.text.includes(" " + yr + " ")), cited = l => l.map(e => e.text.slice(0, 6) + " " + (e.cites || []).map(c => c.cite).join("|"));
            const links = () => {
                const v = Components.utils.waiveXrays(wv._wvRefsViewOf(r2)), p = v._pdfPages && v._pdfPages[0];
                return Array.from((p && p.overlays) || []).filter(o => o.type === "citation").map(o => JSON.stringify(Array.from(o.position.rects).map(q => Array.from(q).map(Math.round))) + ">" + Array.from(o.references || []).map(x => String(x.text || "").slice(0, 28)).join("+"));
            };
            await wvT.waitFor(() => links().length > 3, ten ? 3000 : 20000, 100);
            let was = "", same = 0;
            await wvT.waitFor(() => { const n = links().join(); same = n === was ? same + 1 : 0; was = n; return same >= 10; }, 10000, 100);
            const before = links();
            this.test.title += " -- zotero=" + Zotero.version + ", " + before.length + " links, Zotero's places " + JSON.stringify(cited(raw));
            if (!ten) assert.isAbove(before.length, 3, "fixture: the page's links");
            assert.match(((of(raw, 2016) || {}).cites || []).map(c => c.cite).join(), ten ? /^Alder\s?et al\.\s?2016(?:, 2018)?$/ : /^Alder\s?et al\.\s?2016, 2018$/, "fixture: Zotero's own place, whole");
            wv._wvRefsFoundWanted = () => true;
            reader = r2;
            body = sectionOf(es);
            assert.ok(await wvT.waitFor(() => wv._wvRefsFoundInfo(es).done, 15000, 50), "fixture: the job done");
            win.document.documentElement.appendChild(pop);
            for (const yr of ten ? [2016] : [2016, 2018]) {
                while (pop.firstChild) pop.firstChild.remove();
                wv._wvRefsMenuCites(win.document, pop, r2, of(es, yr));
                assert.deepEqual(Array.from(pop.querySelectorAll("menugroup.wv-refs-cites-row > menuitem")).map(m => m.getAttribute("label")), ["1"], "the menu of " + yr + " names page 1");
            }
            assert.deepEqual(links(), before, "the links on the page as they were");
        }
        finally {
            reader = mine;
            pop.remove();
            delete wv._wvRefsFoundWanted;
            if (body) dropSection(body);
            try { if (r2) wvT.closeReaderTab(r2); } catch (e) {}
            win.Zotero_Tabs.select(reader.tabID);
        }
    });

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

    it("the fixture, read by Zotero: [1] cited on p. 1 twice; showing a place marks the citation in the PDF", async function () {
        const entries = await wv._wvRefsEntries(citingAtt.id, reader);
        assert.equal(entries.length, 4, "four entries");
        if (packBackRefs === 0) {
            // A Zotero whose pack has no backRefs: no place anywhere, and so nothing drawn.
            for (const e of entries) assert.notProperty(e, "cites", "no backRefs, no places");
            const body = sectionOf(entries);
            try { assert.equal(body.querySelectorAll(".wv-refs-sec-cites").length, 0, "no line under any row"); }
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
        // The PDF's mark (_wvRefsShowEntry's layer) on the citation's boxes, by the call a place of
        // a reference's menu makes (refs.ts _wvRefsMenuCites / _wvRefsCardCites onCommand). Until
        // MJT 2026-12-20 16:11 a click on the place in the References section made it; the section
        // draws no place now.
        const body = sectionOf(entries);
        try {
            assert.equal(body.querySelectorAll(".wv-refs-sec-cites, .wv-refs-sec-places").length, 0, "no line under any row (MJT 2026-12-20 16:11)");
            assert.equal(body.querySelectorAll(".wv-refs-sec-row[data-wv-refs-entry]").length, entries.length, "its rows drawn");
        }
        finally { dropSection(body); }
        assert.ok(wv._wvRefsShowEntry(reader, { text: c1[0].cite, rects: c1[0].rects, cite: true }), "shown");
        const v = wv._wvRefsViewOf(reader);
        const vdoc = v && v._iframeWindow && v._iframeWindow.document;
        const layer = await wvT.waitFor(() => vdoc && vdoc.querySelector(".wv-refs-entryhl"), 5000, 50);
        assert.ok(layer, "the citation marked in the PDF");
        assert.equal(layer.querySelectorAll(".wv-refs-entryhl-box").length, c1[0].rects.length, "one box per line of the citation");
        const pg = layer.querySelector(".wv-refs-entryhl-page");
        const pageDiv = v._iframeWindow.PDFViewerApplication.pdfViewer._pages[0].div;
        assert.equal(pg.style.top, pageDiv.offsetTop + "px", "on page 1");
    });
});
