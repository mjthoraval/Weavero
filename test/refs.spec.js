/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils */

// References in your library: Zotero's citation popup (src/modules/refs.ts,
// plan work/refs-feature-plan-2026-11-18.md, parts A and D), the marks beside
// the reference list's entries (B2) and the reader's References section (C).
//
// The fixture is a two-page PDF written here (Helvetica): a body whose
// citations "[1]" ... "[4]" Zotero links to the four entries of a numbered
// reference list on page 2 -- Zotero 11's structure data flags them
// (`reference: true`) and its citation overlays carry them, measured
// 2026-11-18 on 11.0-beta.4 (<tmp>/wv-scripts/refs-probe-synth.py). The
// library around it:
//   [1] an article with a PDF                       -> ● Tab Window Split ⋯
//   [2] an article without a PDF                    -> ○ Show in Library ⋯
//   [3] nothing                                     -> no mark
//   [4] two copies: My Library without a PDF, a test group (made here) with
//       one -> ●, the group's copy opened, Show in Library ▸ (group, My Library) in ⋯
// The library badges (MJT 2026-11-19: a reference whose copies are all in
// other libraries than the citing paper's shows the badge of the library its
// best copy is in) are checked with copies added for a moment -- [3] in the
// group -- and on a second citing paper, in that group, opened beside: there
// [1] and [2] are only in My Library (and [2] in a second group too), [3]
// only in the second group, [4] in the same group.
// The popup is opened through the view's own path (pdf-view.js
// _openOverlayPopup on Zotero 11; on Zotero 10.0.8, which has no such
// method, its two steps by hand with an object built in the reader's window).
// Private members this relies on, each a red test the day Zotero changes it:
// `_internalReader._state.primaryViewOverlayPopup.references`, the popup's
// `.citation-popup .reference-row`, `Zotero.SDT.getPack()` (lib/sdt.ts) ->
// `materialize()`.


/** The tops of `textEl`'s own text lines (text inside `skip` not counted), sorted, one per line. */
function wvLineTops(textEl, skip) {
    const tops = [];
    const walker = textEl.ownerDocument.createTreeWalker(textEl, 4);
    let n;
    while ((n = walker.nextNode())) {
        if (skip && skip.contains(n)) continue;
        const rg = textEl.ownerDocument.createRange();
        rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (r.width > 0.5 && !tops.some(t => Math.abs(t - r.top) < 3)) tops.push(r.top);
    }
    return tops.sort((a, b) => a - b);
}
/** Does a line of `textEl`'s own text run under `box` (cardbtn140, MJT 2026-12-20 20:12: a list
 *  row's inline buttons "never cover text")? Text inside `box` itself is not counted. */
function wvTextUnder(textEl, box) {
    const br = box.getBoundingClientRect();
    const walker = textEl.ownerDocument.createTreeWalker(textEl, 4);
    let n;
    while ((n = walker.nextNode())) {
        if (box.contains(n)) continue;
        const rg = textEl.ownerDocument.createRange();
        rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) {
            if (r.width > 0.5 && r.right > br.left + 0.5 && r.left < br.right - 0.5 && r.bottom > br.top + 0.5 && r.top < br.bottom - 0.5) return true;
        }
    }
    return false;
}
/** Every client rect of `textEl`'s own text (text inside `skip` not counted), rounded to half a
 *  pixel: the same list means the same line breaks, word for word. */
function wvTextRects(textEl, skip) {
    const out = [];
    const walker = textEl.ownerDocument.createTreeWalker(textEl, 4);
    let n;
    while ((n = walker.nextNode())) {
        if (skip && skip.contains(n)) continue;
        const rg = textEl.ownerDocument.createRange();
        rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (r.width > 0.5) out.push([r.left, r.top, r.right, r.bottom].map(v => Math.round(v * 2) / 2).join(","));
    }
    return out;
}
/** `textEl`'s text rects and height with `box` there, then with `box` gone (display none): buttons
 *  that take no room leave both the same (MJT 2026-12-20 22:29, "The buttons should appear on top
 *  of the text, not reserve space for them"). */
function wvTextWithWithout(textEl, box) {
    const measure = () => ({ rects: wvTextRects(textEl, box), h: Math.round(textEl.getBoundingClientRect().height * 2) / 2 });
    const was = box.style.display;
    const a = measure();
    box.style.display = "none";
    try { return [a, measure()]; }
    finally { box.style.display = was; }
}

describe("Weavero — references in your library: the citation popup", function () {
    this.timeout(240000);
    const Cu = Components.utils;
    const made = [];
    let wv, win, ZT, reader, ir, pv, group = null, groupB = null;
    let citing, citingAtt, a1, a1pdf, a1img, a2, a4u, a4g, a4gpdf, fresh, freshPdf;
    let fpBefore = null, prevSplit;
    const A1_ABSTRACT = "We study drops falling on a plate heated above the Leidenfrost point inside a vacuum chamber. "
        + "High-speed imaging resolves the first microseconds of the impact, and simulations reproduce the shapes measured. "
        + "The maximal spreading follows a scaling law derived from an energy balance that includes the vapour layer. "
        + "Three regimes are separated by critical impact velocities, and a model of the vapour layer under the drop explains "
        + "the transitions between them. The model agrees with the experiments within ten percent over two decades of pressure.";

    const ENTRIES = [
        ["Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120."],
        ["Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601."],
        ["Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics.", "Annu. Rev. Test Fluid 53, 33-58."],
        ["Garcia, S., Hill, T. & Irwin, U. 2018 Splashing of ethanol drops on smooth glass surfaces.", "Exp. Test Fluids 59, 77."],
    ];

    function fixturePDF() {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = line(72, 740, 14, "WV-TEST references fixture");
        let y = 700;
        for (const t of ["Drops were studied before [1], and bubbles were trapped [2].", "Thin films drain slowly [3], and ethanol splashes [4].",
            "All four agree [1, 2, 3, 4]."]) { p1 += line(72, y, 10, t); y -= 14; }
        let p2 = line(72, 740, 12, "References");
        y = 715;
        ENTRIES.forEach(([a, c], i) => { p2 += line(72, y, 9, "[" + (i + 1) + "]"); p2 += line(90, y, 9, a); y -= 11; p2 += line(90, y, 9, c); y -= 15; });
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

    async function importFile(name, text, opts, ext) {
        const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + (ext || ".pdf"));
        if (typeof text === "string") await IOUtils.writeUTF8(path, text);
        else await IOUtils.write(path, text);
        const att = await Zotero.Attachments.importFromFile(Object.assign({ file: Zotero.File.pathToFile(path) }, opts || {}));
        try { await IOUtils.remove(path); } catch (e) {}
        return att;
    }
    /** A PNG of w x h (a picture to stand for a graphical abstract), drawn in the main window. */
    async function pngBytes(w, h) {
        const c = /** @type {any} */ (Zotero.getMainWindow().document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = "#2c7be5"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#f5a623"; g.beginPath(); g.arc(w / 2, h / 2, h / 3, 0, Math.PI * 2); g.fill();
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const a = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
        return a;
    }
    async function article(fields, libraryID) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = libraryID || Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) if (!k.startsWith("_")) it.setField(k, fields[k]);
        it.setCreators(fields._creators || [{ creatorType: "author", lastName: fields._first || "Nobody", firstName: "A." }]);
        await it.saveTx();
        return it;
    }
    /** Retry an ASYNC check until it holds (wvT.waitFor does not await a promise). */
    async function until(fn, ms, every) {
        const end = Date.now() + ms;
        for (;;) {
            let v = false;
            try { v = await fn(); } catch (e) { v = false; }
            if (v || Date.now() > end) return v;
            await wvT.sleep(every || 300);
        }
    }

    /** What the library holds that a view might change: every item's version
     *  and dateModified, and the counts of its data, tags, relations, notes. */
    async function fingerprint() {
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, dateModified, synced FROM items ORDER BY itemID");
        const parts = rows.map(r => r.itemID + ":" + r.version + ":" + r.dateModified + ":" + r.synced);
        for (const t of ["itemData", "itemTags", "itemRelations", "itemNotes", "itemCreators", "collectionItems"]) {
            parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t));
        }
        return parts.join("|");
    }

    const popupEl = () => reader._iframeWindow.document.querySelector(".citation-popup");
    const rowsOf = () => { const p = popupEl(); return p ? Array.from(p.querySelectorAll(".reference-row")) : []; };
    const ctlOf = (row) => row && row.querySelector(":scope > .wv-refs-ctl");
    const actsOf = (row) => { const c = ctlOf(row); return c ? Array.from(c.querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act")) : []; };
    /** The row's mark: its own child, at its start, as in the References section and the PDF's margin. */
    const rowMark = (row) => row && row.querySelector(":scope > .wv-refs-row-mark");
    const kindOf = (row) => { const m = rowMark(row); return m ? m.getAttribute("data-wv-refs-kind") : null; };
    const state = () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } };
    /** Row i of the popup is the entry whose text starts like ENTRIES[k]: rows follow the overlay's order. */
    const rowFor = (k) => {
        const st = state();
        if (!st) return null;
        const rows = rowsOf();
        for (let i = 0; i < st.references.length; i++) if (String(st.references[i].text).includes(ENTRIES[k][0].slice(0, 20))) return rows[i];
        return null;
    };
    const tabOfItem = (id) => ZT._tabs.find(t => t && t.data && t.data.itemID === id && String(t.type).startsWith("reader"));
    /** The cited PDFs' tabs closed ([1]'s, [4]'s group copy); the tab that was in front stays
     *  there, or the citing paper when it was one of them. A
     *  document open in a tab marks the buttons that open it (open state, modules/open-state.ts):
     *  their words become "Go to the open tab ...". A test that opens one closes it, and a test
     *  that asserts the buttons' own words closes them first (tests.md: set the state first). */
    async function closeCitedTabs() {
        const front = ZT.selectedID;
        const ids = [a1pdf, a4gpdf].map(it => it && tabOfItem(it.id)).filter(Boolean).map(t => t.id);
        if (!ids.length) return;
        for (const id of ids) { try { ZT.close(id); } catch (e) {} }
        const shut = await wvT.waitFor(() => ![a1pdf, a4gpdf].some(it => it && tabOfItem(it.id)) || null, 5000, 50);
        assert.ok(shut, "fixture: the cited PDFs' tabs closed");
        try { ZT.select(ids.includes(front) ? reader.tabID : front); } catch (e) {}
        // The open state's pass after the close (50 ms on the sandbox clock): the marks gone.
        // fixed-wait: the pass has no completion signal; 150 ms covers its 50 ms wait, as open-state.spec.js does.
        await wvT.sleep(150);
    }
    /** Rest the pointer on a popup row (several references): the reference's card beside
     *  the popup once the rest is over (MJT 2026-11-20, "When multiple, the detailed one
     *  could appear on hover"). */
    async function hoverCardOf(row) {
        const iw = row.ownerDocument.defaultView;
        const p0 = row.closest(".citation-popup");
        // Another row's card stays until this row's replaces it (no flicker between rows):
        // wait for a card that was not there before.
        const before = p0 && p0.querySelector(":scope > .wv-refs-hcard > .wv-refs-card");
        row.dispatchEvent(new iw.MouseEvent("mouseenter", Cu.cloneInto({ bubbles: false }, iw)));
        row.dispatchEvent(new iw.MouseEvent("mousemove", Cu.cloneInto({ bubbles: true }, iw)));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
        return wvT.waitFor(() => { const p = row.closest(".citation-popup"); const c = p && p.querySelector(":scope > .wv-refs-hcard > .wv-refs-card"); return c && c !== before ? c : null; }, 3000, 30);
    }
    /** The card of the popup's row for ENTRIES[k]. Zotero 11 may close the popup during the rest because it composed the
     *  page again (popupTaken): opened again then, and rested on again. Any other missing card is a failure. */
    async function hoverCardFor(k) {
        const end = Date.now() + 15000;
        for (;;) {
            const c = await hoverCardOf(rowFor(k));
            if (c || !popupTaken() || Date.now() > end) return c;
            await openPopup();
        }
    }
    async function hoverLeave(row) {
        const iw = row.ownerDocument.defaultView;
        const p = row.closest(".citation-popup");
        row.dispatchEvent(new iw.MouseEvent("mouseleave", Cu.cloneInto({ bubbles: false }, iw)));
        return wvT.waitFor(() => !(p && p.querySelector(":scope > .wv-refs-hcard")), 3000, 30);
    }

    async function closePopup() {
        try { pv._onSetOverlayPopup(null); } catch (e) {}
        await wvT.waitFor(() => !state() && !popupEl(), 5000, 50);
    }

    let citeOverlay = null;
    /** Zotero's citation overlay of page 1 with the most references ("[1, 2, 3, 4]"). */
    async function findOverlay() {
        return wvT.waitFor(() => {
            try {
                const ovs = pv._pdfPages && pv._pdfPages[0] && pv._pdfPages[0].overlays;
                if (!ovs) return null;
                let best = null;
                for (const o of ovs) if (o && o.type === "citation" && o.references && (!best || o.references.length > best.references.length)) best = o;
                return best && best.references.length === 4 ? best : null;
            } catch (e) { return null; }
        }, 30000, 200);
    }

    /** How often Zotero 11 took the page's citations away with the popup shown over one: it closes the popup then
     *  (pdf-view.js _resetSemanticOverlayState). Undefined on 10. */
    const overlaysRev = () => { try { return pv._overlayRevision; } catch (e) { return undefined; } };
    const popupRev = { of: null, n: undefined };
    /** The popup shown last is gone because Zotero composed the page again, not for a reason of Weavero's. */
    const popupTaken = () => !popupEl() && !state() && popupRev.of === pv && popupRev.n !== undefined && overlaysRev() !== popupRev.n;

    /** Open the citation popup as a hover does, and wait for its rows and Weavero's marks. Closed by Zotero because it
     *  composed the page again meanwhile, it is opened again, as the next move of a pointer would. */
    async function openPopup(wantMarks = true) {
        const end = Date.now() + 15000;
        for (;;) {
            await openPopupOnce();
            const ok = await wvT.waitFor(() => popupTaken() ? "taken" : rowsOf().length === 4 && (!wantMarks || ctlOf(rowFor(0))), 15000, 50);
            if (ok === "taken" && Date.now() < end) continue;
            assert.ok(ok && ok !== "taken", "the popup shows its 4 rows" + (wantMarks ? " and the first is marked" : "") + " (rows " + rowsOf().length + (ok ? ", closed by Zotero each time" : "") + ")");
            return;
        }
    }
    async function openPopupOnce() {
        await closePopup();
        // version: 11.0-beta.11 desktop (reader 3fd95ec2) opens a popup only for an overlay on the page NOW, and
        // composes the page again after a References switch or the link scan: take the citation from the page again.
        if (pv._options && pv._options.linkScan) citeOverlay = (await findOverlay()) || citeOverlay;
        popupRev.of = pv;
        popupRev.n = overlaysRev();
        if (typeof pv._openOverlayPopup === "function") await pv._openOverlayPopup(citeOverlay);
        else {
            const W = Cu.waiveXrays(reader._iframeWindow);
            const rect = pv.getClientRect(citeOverlay.position.rects[0], citeOverlay.position.pageIndex);
            const popup = W.Object.assign(new W.Object(), citeOverlay);
            popup.rect = Cu.cloneInto(Array.from(rect), W);
            pv._selectedOverlay = citeOverlay;
            pv._onSetOverlayPopup(popup);
        }
    }

    function press(row, act) {
        const btn = ctlOf(row).querySelector('.wv-refs-btn[data-wv-refs-act="' + act + '"]');
        assert.ok(btn, "a " + act + " button");
        const iw = reader._iframeWindow;
        const PE = iw.PointerEvent || iw.MouseEvent;
        btn.dispatchEvent(new PE("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }, iw)));
        return btn;
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsWireReader", "_wvRefsDecorate", "_wvRefsEntries", "_wvRefsIndexEnsure", "_wvRefsAct", "_wvRefsReaderTeardown",
            "_wvRefsSmartPopup", "_wvRefsMarksDraw", "_wvReadingModeActive", "_wvTabDockOf", "_wvOpenTarget", "_wvTabSplitOf", "_wvTabSplitSeparate"]) wvT.method(m);
        win = Zotero.getMainWindow();
        ZT = win.Zotero_Tabs;
        prevSplit = Zotero.Prefs.get("weavero.enableSplitView");
        Zotero.Prefs.set("weavero.enableSplitView", true);
        // A group library, as Zotero's own test support makes one.
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = new Zotero.Group();
        Object.assign(group, { id: Zotero.Utilities.rand(10000, 1000000), name: "wv-refs-group", description: "",
            editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
        groupB = new Zotero.Group();
        let idB = Zotero.Utilities.rand(10000, 1000000);
        while (idB === group.id) idB = Zotero.Utilities.rand(10000, 1000000);
        Object.assign(groupB, { id: idB, name: "wv-refs-group-b", description: "",
            editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await groupB.saveTx();
        const minimal = wvT.minimalPDFBytes();
        citing = await article({ title: "WV-TEST references fixture", DOI: "10.5555/wv.refs.citing", date: "2026", _first: "Tester" });
        // [1] with what the reference card shows (1.2.1-refs.9): four authors, a
        // journal, an abstract longer than four lines, a graphical abstract.
        a1 = await article({ title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", volume: "812", pages: "101-120", _first: "Adams",
            publicationTitle: "Journal of Test Mechanics", abstractNote: A1_ABSTRACT,
            _creators: [["Adams", "Jean-Marc"], ["Brown", "Karen"], ["Clark", "Lee"], ["Dunn", "Mary"]].map(([l, f]) => ({ creatorType: "author", lastName: l, firstName: f })) });
        a2 = await article({ title: "Bubble entrapment beneath falling droplets of viscous oil", date: "2019", _first: "Davis" });
        a4u = await article({ title: "Splashing of ethanol drops on smooth glass surfaces", date: "2018", _first: "Garcia" });
        a4g = await article({ title: "Splashing of ethanol drops on smooth glass surfaces", date: "2018", _first: "Garcia", abstractNote: "Ethanol drops splash on glass." }, group.libraryID);
        made.push(citing, a1, a2, a4u, a4g);
        citingAtt = await importFile("wv-refs-citing", fixturePDF(), { parentItemID: citing.id });
        a1pdf = await importFile("wv-refs-a1", minimal, { parentItemID: a1.id });
        a4gpdf = await importFile("wv-refs-a4g", minimal, { parentItemID: a4g.id });
        made.push(citingAtt, a1pdf, a4gpdf);
        a1img = await importFile("wv-refs-a1-ga", await pngBytes(480, 280), { parentItemID: a1.id }, ".png");
        a1img.setField("title", "Graphical abstract");
        await a1img.saveTx();
        made.push(a1img);
        // A paper whose PDF no reader opens (the library pane's "no cache" case).
        fresh = await article({ title: "WV-TEST a paper whose PDF was never opened", date: "2020", _first: "Fresh" });
        freshPdf = await importFile("wv-refs-fresh", minimal, { parentItemID: fresh.id });
        made.push(fresh, freshPdf);
        fpBefore = await fingerprint();
        reader = await wvT.openReaderTab(citingAtt.id);
        assert.ok(reader, "the citing paper opened");
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => {
            try {
                const v = ir._primaryView;
                return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages && v._pdfPages[0] ? v : null;
            } catch (e) { return null; }
        }, 30000);
        assert.ok(pv, "the PDF view is up");
        citeOverlay = await findOverlay();
        assert.ok(citeOverlay, "Zotero linked the citation [1, 2, 3, 4] to the four entries");
        await wvT.waitFor(() => reader._wvRefsMO, 15000, 100);
        assert.ok(reader._wvRefsMO, "the reader's page is wired");
    });

    after(async function () {
        try { await closePopup(); } catch (e) {}
        try { delete wv._wvRefsSmartPopup; } catch (e) {}
        try { delete wv._wvReadingModeActive; } catch (e) {}
        try { if (cpWas !== null) win.ZoteroContextPane.collapsed = cpWas; } catch (e) {}
        // Split opens a pair (no lock since 1.2.1-refs.6): separated, and the
        // recorded splits cleared, as split-view.spec.js ends.
        try { const s = wv._wvTabSplitOf(win, reader.tabID); if (s && !s.dock) wv._wvTabSplitSeparate(win, s.id); } catch (e) {}
        try { for (const r of Zotero.Reader._readers.slice()) if (r._window && r._window !== win && [a1pdf.id, a4gpdf.id].includes(r.itemID)) r._window.close(); } catch (e) {}
        for (const it of [a1pdf, a4gpdf]) { const t = it && tabOfItem(it.id); if (t) { try { ZT.close(t.id); } catch (e) {} } }
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(500);
        try { ZT.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        try { if (group) await group.eraseTx(); } catch (e) {}
        try { if (groupB) await groupB.eraseTx(); } catch (e) {}
        try { if (prevSplit === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", prevSplit); } catch (e) {}
        try { Zotero.Prefs.clear("weavero.tabSplits"); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    // The open's timeline (refs.ts tlMark; the marks bench reads it, work/refs-marks-speed-2026-11-21.md):
    // every phase of the References work for this open, in order, numbers and ids only. First in the
    // file: the next test reads the list itself, and the structure's phases (sdt, mat) are timed by
    // the read the open makes.
    it("the open's timeline: each phase of the References work, in order, on Zotero._wvRefsTimeline -- numbers and ids, never the reader", async function () {
        const rec = await wvT.waitFor(() => {
            const T = /** @type {any} */ (Zotero)._wvRefsTimeline;
            const r = T && Array.isArray(T.opens) ? T.opens.slice().reverse().find(x => x.att === citingAtt.id) : null;
            return r && r.ev && r.ev.marks != null ? r : null;
        }, 30000, 100);
        assert.ok(rec, "a record of this open with its marks drawn: " + JSON.stringify(/** @type {any} */ (Zotero)._wvRefsTimeline || null).slice(0, 400));
        const order = ["wire", "paint", "idle", "prep", "stamp", "sdt", "mat", "list", "ix", "match", "marks"];
        for (const k of order) assert.isNumber(rec.ev[k], "phase " + k + " timed: " + JSON.stringify(rec.ev));
        for (let i = 1; i < order.length; i++) assert.isAtLeast(rec.ev[order[i]], rec.ev[order[i - 1]], order[i] + " after " + order[i - 1] + ": " + JSON.stringify(rec.ev));
        assert.equal(rec.ev.wire, 0, "times from the wiring");
        assert.equal(rec.entries, 4, "the list's four entries");
        assert.equal(rec.marksN, 4, "four marks drawn");
        assert.isBoolean(rec.cache, "whether the structure was cached");
        assert.include(["ready", "building", "none"], rec.ixAt, "the index's state at the prepare");
        assert.isAtMost(/** @type {any} */ (Zotero)._wvRefsTimeline.opens.length, 50, "a ring of the last 50 opens");
        for (const [k, v] of Object.entries(rec)) {
            assert.ok(v === null || typeof v !== "object" || v === rec.ev, "only plain values on the record: " + k);
        }
        for (const v of Object.values(rec.ev)) assert.isNumber(v, "phase times are numbers");
    });

    it("the paper's reference list comes from Zotero's structure data: four entries, each with its box on page 2", async function () {
        const SDT = /** @type {any} */ (Zotero).SDT;
        // getPack (every Zotero with SDT) or getReader (removed by zotero#6012).
        assert.ok(SDT && (typeof SDT.getPack === "function" || typeof SDT.getReader === "function"), "Zotero.SDT.getPack (the structure data's bytes) is there");
        const entries = await wv._wvRefsEntries(citingAtt.id);
        assert.equal(entries.length, 4, "four entries: " + JSON.stringify(entries.map(e => e.text.slice(0, 30))));
        ENTRIES.forEach(([a], i) => assert.include(entries[i].text.replace(/\s+/g, " "), a.slice(0, 40), "entry " + (i + 1) + " in order"));
        for (const e of entries) assert.ok(e.rects.length && e.rects[0][0] === 1, "a box on page index 1: " + JSON.stringify(e.rects));
    });

    // zotero#6012 (semantic search) removes Zotero.SDT.getReader; getPack stays
    // (canary run 2026-11-22, work/canary-2026-11-21.md section 3). lib/sdt.ts
    // reads the bytes through getPack and opens them with the bundled module,
    // getReader only where there is no getPack. Stand-ins of both shapes in
    // place of Zotero.SDT, for the reader _wvRefsEntries uses: the same four entries.
    it("the list comes through getPack on a Zotero without getReader (zotero#6012), and through getReader on one without getPack", async function () {
        const Z = /** @type {any} */ (Zotero);
        const SDT = Z.SDT;
        const L = wvT.lib();
        assert.ok(L && typeof L.wvSdtReader === "function", "lib.wvSdtReader");
        wvT.method("_wvRefsWalk");
        const calls = [];
        const noReader = { getPack: function () { calls.push("getPack"); return SDT.getPack.apply(SDT, arguments); } };
        const noPack = {
            getReader: function (id) {
                calls.push("getReader");
                if (typeof SDT.getReader === "function") return SDT.getReader(id);
                return SDT.getPack(id).then(r => r && r.ok ? L.wvSdtOpen(r.bytes) : null);
            },
        };
        try {
            for (const [name, standIn, via] of [["no getReader", noReader, "getPack"], ["no getPack", noPack, "getReader"]]) {
                calls.length = 0;
                Z.SDT = standIn;
                let rd;
                try { rd = await L.wvSdtReader(citingAtt.id); }
                finally { Z.SDT = SDT; }
                assert.deepEqual(calls, [via], name + ": read through " + via);
                assert.ok(rd && typeof rd.materialize === "function", name + ": a pack reader");
                const entries = wv._wvRefsWalk(await rd.materialize(), citingAtt.id);
                assert.equal(entries.length, 4, name + ": four entries");
                ENTRIES.forEach(([a], i) => assert.include(entries[i].text.replace(/\s+/g, " "), a.slice(0, 40), name + ": entry " + (i + 1)));
            }
            // And no SDT at all (Zotero 10 before 10.0.8): nothing, no throw.
            Z.SDT = undefined;
            try { assert.equal(await L.wvSdtReader(citingAtt.id), null, "no Zotero.SDT: null"); }
            finally { Z.SDT = SDT; }
        }
        finally { Z.SDT = SDT; }
    });

    // MJT 2026-11-20: "a green circle if has the PDF file in my library, blue circle if in my
    // library without the PDF file, and empty grey circle if not in my library".
    it("marks every reference: a green dot with a PDF, a blue dot without, a grey ring for one you do not have (and the globe, Open in Browser)", async function () {
        await openPopup();
        const markOf = (row) => rowMark(row);
        const shapes = (row) => Array.from(markOf(row).querySelectorAll(":scope > svg > *")).map(n => [n.localName, n.getAttribute("fill"), n.getAttribute("stroke-width")]);
        const colour = (row) => reader._iframeWindow.getComputedStyle(markOf(row)).color;
        assert.equal(kindOf(rowFor(0)), "pdf", "[1]: an item with a PDF");
        assert.deepEqual(shapes(rowFor(0)), [["circle", "currentColor", null]], "[1]: a dot");
        assert.equal(colour(rowFor(0)), "rgb(95, 178, 54)", "[1]: Zotero's green");
        assert.equal(kindOf(rowFor(1)), "nopdf", "[2]: an item without one");
        assert.deepEqual(shapes(rowFor(1)), [["circle", "currentColor", null]], "[2]: a dot");
        assert.equal(colour(rowFor(1)), "rgb(64, 114, 229)", "[2]: the accent blue");
        // The ring is as wide as the dot, drawn bold enough to read on a dark pane
        // (MJT 2026-11-20: the ◐'s empty half could not be told apart).
        assert.equal(kindOf(rowFor(2)), "web", "[3]: not in the library");
        assert.deepEqual(shapes(rowFor(2)), [["circle", "none", "1.5"]], "[3]: one hollow ring");
        assert.equal(colour(rowFor(2)), "rgb(170, 170, 170)", "[3]: Zotero's grey");
        assert.equal(markOf(rowFor(2)).getAttribute("title"), "Not found in your libraries.", "the ring's status, no click line: it does not act here");
        // The mark says where the reference is; the row's buttons act (MJT 2026-11-20).
        assert.deepEqual([0, 1, 2].map(k => markOf(rowFor(k)).getAttribute("data-wv-refs-act")), [null, null, null], "no act on a popup row's mark");
        assert.deepEqual([0, 1, 2].map(k => markOf(rowFor(k)).getAttribute("role")), [null, null, null], "not a button");
        assert.deepEqual(actsOf(rowFor(2)), ["add", "web"], "[3]: Add and the globe (MJT 2026-12-31 06:36; the globe alone until then)");
        assert.equal(kindOf(rowFor(3)), "pdf", "[4]: one of its two copies has a PDF");
        // The row's own text stays Zotero's.
        assert.include(rowFor(0).textContent, "Drop impact on a heated plate");
        assert.ok(rowFor(0).firstElementChild.classList.contains("wv-refs-ctl"), "the controls come first, React's own text after them");
        // The mark at the row's start, left of its number, on its first line, every row's in
        // one column -- as in the References section and the PDF's margin (MJT 2026-11-20,
        // "The circle should go to the left of the references").
        const xs = [];
        for (const k of [0, 1, 2, 3]) {
            const row = rowFor(k);
            const dot = markOf(row).querySelector(":scope > svg").getBoundingClientRect();
            const lab = row.querySelector(":scope > .wv-refs-rowtext .wv-refs-row-label");
            const first = (lab || row.querySelector(":scope > .wv-refs-rowtext")).getClientRects()[0];
            const r = row.getBoundingClientRect();
            assert.ok(dot.left >= r.left && dot.right <= first.left, "[" + (k + 1) + "] the dot before the number (dot " + dot.left + ".." + dot.right + ", number at " + first.left + ", row at " + r.left + ")");
            const mid = (dot.top + dot.bottom) / 2;
            assert.ok(mid > first.top && mid < first.bottom, "[" + (k + 1) + "] on the first line (dot middle " + mid + ", line " + first.top + ".." + first.bottom + ")");
            xs.push(dot.left);
        }
        assert.isAtMost(Math.max(...xs) - Math.min(...xs), 0.5, "every row's dot in one column: " + xs.join(" "));
    });

    // MJT 2026-11-20: "make the number in bold and add the space after it in the popup, same
    // as in the item pane".
    it("the popup's rows show the entry's number apart and bold, then one space; React's own text is left as it is and followed", async function () {
        await openPopup();
        const row = rowFor(0);
        const copy = row.querySelector(":scope > .wv-refs-rowtext");
        assert.ok(copy, "the row's text with its number apart: " + row.innerHTML.slice(0, 200));
        const lab = copy.querySelector(".wv-refs-row-label");
        assert.ok(lab && copy.firstChild === lab, "the number first");
        assert.equal(lab.textContent, "[1]");
        assert.match(copy.textContent, /^\[1\] Adams, J\./, "one space, then the text");
        assert.isAtLeast(parseInt(row.ownerDocument.defaultView.getComputedStyle(lab).fontWeight, 10), 600, "bold");
        const src = Array.from(row.children).find(c => c.localName === "div" && !c.hasAttribute("class"));
        assert.ok(src && /^\[1\]/.test(src.textContent.trim()), "React's text untouched");
        assert.equal(row.ownerDocument.defaultView.getComputedStyle(src).display, "none", "and hidden");
        // React writes the row again (another citation in the same popup): the copy follows.
        const tn = row.ownerDocument.createTreeWalker(src, 4).nextNode();
        const was = tn.nodeValue;
        tn.nodeValue = was.replace("Adams", "Adamz");
        try {
            assert.ok(await wvT.waitFor(() => /Adamz/.test(row.querySelector(":scope > .wv-refs-rowtext").textContent) || null, 3000, 20), "the copy follows React's text");
        }
        finally { tn.nodeValue = was; }
    });

    it("the buttons: Tab, Window, Split and ⋯ with a PDF; Show in Library and ⋯ without; the copy with a PDF is the one opened", async function () {
        wvT.pointerAway(win);   // a press of a case before may have left it where the popup opens (the whole suite, 11.0.1, 2027-01-01)
        await openPopup();
        // Copy As in place of a ⋯ (MJT 2026-11-20, "The Show in Library and Copy As options
        // are too many steps away now").
        // Split before Window (MJT 2026-11-20, "Open in split view should be before the open in new window").
        assert.deepEqual(actsOf(rowFor(0)), ["tab", "split", "window", "copy"]);
        assert.deepEqual(actsOf(rowFor(1)), ["library", "copy"]);
        // Show in Library: My Library's own icon, in its blue (MJT 2026-11-20).
        const libPath = ctlOf(rowFor(1)).querySelector('.wv-refs-btn[data-wv-refs-act="library"] svg path');
        assert.equal(libPath && String(libPath.getAttribute("fill")).toLowerCase(), "#4072e5", "the library button wears My Library's icon");
        assert.deepEqual(actsOf(rowFor(3)), ["tab", "split", "window", "copy"]);
        const ids4 = String(ctlOf(rowFor(3)).getAttribute("data-wv-refs-ids")).split(",").map(Number);
        assert.deepEqual(ids4, [a4g.id, a4u.id], "the group's copy (with a PDF) first, My Library's after it");
        for (const b of ctlOf(rowFor(0)).querySelectorAll(".wv-refs-btn")) assert.ok(b.getAttribute("title"), "each button says what it does");
        // Shown only while the row is under the pointer, over its end, the text using the
        // row's whole width -- the References section's rows (MJT 2026-11-20, "The buttons
        // could appear only on hover, to match the item pane design").
        const row = rowFor(0), view = row.ownerDocument.defaultView, ctl = ctlOf(row);
        // At rest see-through and let the pointer through, not display:none: the reader's
        // FocusManager must be able to focus them (DEC-23 review, 2026-12-07; refs.ts refsTabSync).
        const cs0 = view.getComputedStyle(ctl);
        assert.deepEqual([cs0.opacity, cs0.pointerEvents], ["0", "none"], "no buttons seen or pressed while the pointer is elsewhere; " + JSON.stringify({ hover: row.matches(":hover"), focus: row.matches(":focus-within"), open: !!ctl.querySelector("[data-wv-open]"), busy: !!ctl.querySelector("[data-wv-refs-busy]") }));
        const textW = row.querySelector(":scope > .wv-refs-rowtext").getBoundingClientRect().width;
        InspectorUtils.addPseudoClassLock(row, ":hover");
        try {
            const cs1 = view.getComputedStyle(ctl);
            assert.deepEqual([cs1.display, cs1.opacity, cs1.pointerEvents], ["flex", "1", "auto"], "the buttons on hover");
            // OVER the end of the first line, taking no room (MJT 2026-12-20 22:29, "The buttons should
            // appear on top of the text, not reserve space for them"; until then floated, b2d0789a2f):
            // Zotero's text keeps the same lines, word for word, with them and without them.
            const rt = row.querySelector(":scope > .wv-refs-rowtext");
            assert.equal(view.getComputedStyle(ctl).position, "absolute", "over the text, no room of their own");
            assert.equal(view.getComputedStyle(ctl).cssFloat, "none", "not floated any more");
            assert.approximately(rt.getBoundingClientRect().width, textW, 0.5, "the text does not move for them");
            const [withB, withoutB] = wvTextWithWithout(rt, ctl);
            assert.isAtLeast(withB.rects.length, 1, "fixture: the row has text");
            assert.deepEqual(withB, withoutB, "the same line breaks and height with the buttons and without them");
            // On a cover, so the words under them do not show through: the row's tint over the
            // popup's own background (the reader's popup mixin, --material-toolbar), and a fade.
            const ccs = view.getComputedStyle(ctl);
            assert.include(ccs.backgroundImage, "linear-gradient", "the row's tint on the cover");
            assert.notEqual(ccs.backgroundColor, "rgba(0, 0, 0, 0)", "an opaque cover: " + ccs.backgroundColor);
            const fade = view.getComputedStyle(ctl, "::before");
            assert.equal(fade.position, "absolute", "the fade at their start");
            assert.include(String(fade.maskImage), "linear-gradient", "the fade: a gradient mask");
            const c = ctl.getBoundingClientRect(), r = row.getBoundingClientRect();
            assert.ok(c.right <= r.right + 0.5 && c.right > r.right - 10, "at the row's end (" + c.right + " in " + r.right + ")");
            assert.ok(c.top >= r.top - 0.5 && c.top < r.top + 8, "on the first line (" + c.top + " in " + r.top + ")");
        }
        finally { InspectorUtils.removePseudoClassLock(row, ":hover"); }
    });

    it("Tab opens the cited PDF in a tab of this window, selected; a second press reuses it", async function () {
        await openPopup();
        press(rowFor(0), "tab");
        const t = await wvT.waitFor(() => { const x = tabOfItem(a1pdf.id); return x && ZT.selectedID === x.id ? x : null; }, 15000);
        assert.ok(t, "the cited PDF's tab is selected");
        assert.notOk(state(), "the popup closed");
        const n = ZT._tabs.length;
        ZT.select(reader.tabID);
        await wvT.sleep(400);
        await openPopup();
        press(rowFor(0), "tab");
        await wvT.waitFor(() => ZT.selectedID === t.id, 10000);
        assert.equal(ZT.selectedID, t.id, "the same tab again");
        assert.equal(ZT._tabs.length, n, "no second tab");
        ZT.select(reader.tabID);
        await wvT.sleep(400);
    });

    it("Window opens the cited PDF in a new window", async function () {
        await openPopup();
        press(rowFor(3), "window");
        const r = await wvT.waitFor(() => (Zotero.Reader._readers || []).find(x => {
            try { return x.itemID === a4gpdf.id && x._window && x._window !== win && x._internalReader; } catch (e) { return false; }
        }), 20000);
        assert.ok(r, "a reader of the group copy's PDF, in another window");
        await wvT.sleep(800);
        try { r._window.close(); } catch (e) {}
        await wvT.sleep(800);
        try { win.focus(); } catch (e) {}
    });

    // MJT 2026-11-19: "When using Open Beside This Paper, it should use the
    // Weavero split view instead of the locked tab" -- the split view's shared
    // "beside" open (open-where.ts), as a link's Ctrl/Cmd+click; 1.1.1-refs.1 to
    // .5 locked the citing paper (Lock Tab).
    it("Split shows the cited PDF beside the citing paper, a pair of the two (no lock); the next Split from the same paper takes the pair's other side", async function () {
        ZT.select(reader.tabID);
        await wvT.sleep(400);
        const pairWith = (itemID) => {
            const s = wv._wvTabSplitOf(win, reader.tabID);
            const t = tabOfItem(itemID);
            return s && t && !s.dock && !s.picker && [s.left, s.right].includes(reader.tabID) && [s.left, s.right].includes(t.id) ? s : null;
        };
        await openPopup();
        press(rowFor(0), "split");
        const s1 = await wvT.waitFor(() => { const s = pairWith(a1pdf.id); return s && ZT.selectedID === tabOfItem(a1pdf.id).id ? s : null; }, 15000);
        assert.ok(s1, "a pair of the citing tab and the cited PDF's, the cited one selected: " + JSON.stringify(wv._wvTabSplitOf(win, reader.tabID)));
        assert.notOk(wv._wvTabDockOf(win), "no lock");
        assert.notOk(state(), "the popup closed");
        const side = s1.left === reader.tabID ? "left" : "right";
        // From the citing side again: the other copy's PDF takes the pair's other side.
        ZT.select(reader.tabID);
        await wvT.sleep(400);
        await openPopup();
        press(rowFor(3), "split");
        const s2 = await wvT.waitFor(() => { const s = pairWith(a4gpdf.id); return s && ZT.selectedID === tabOfItem(a4gpdf.id).id ? s : null; }, 15000);
        assert.ok(s2, "the citing paper with the new PDF beside it: " + JSON.stringify(wv._wvTabSplitOf(win, reader.tabID)));
        assert.equal(s2.left === reader.tabID ? "left" : "right", side, "the citing paper kept its side");
        const t1 = tabOfItem(a1pdf.id);
        assert.ok(t1, "the first PDF's tab stays open");
        assert.notOk(wv._wvTabSplitOf(win, t1.id), "as an ordinary tab");
        assert.notOk(wv._wvTabDockOf(win), "still no lock");
        wv._wvTabSplitSeparate(win, s2.id);
        ZT.select(reader.tabID);
        await wvT.sleep(500);
    });

    // MJT 2026-11-20: "Can you show that this reference is the one that is opened in split
    // view?" -> "Do all 3. Every citation of the paper."
    it("the paper open beside: its citations boxed, its margin mark ringed, its References row barred, in the split's accent; gone when the split goes", async function () {
        ZT.select(reader.tabID);
        await wvT.sleep(400);
        assert.ok(await wvT.waitFor(() => bibMarkOf(0), 10000, 100), "the margin marks");
        await openPopup();
        press(rowFor(0), "split");
        const s = await wvT.waitFor(() => { const x = wv._wvTabSplitOf(win, reader.tabID); const t = tabOfItem(a1pdf.id); return x && t && !x.picker && [x.left, x.right].includes(t.id) ? x : null; }, 15000);
        assert.ok(s, "[1]'s PDF beside the citing paper");
        // The citing side in front, the split on screen.
        ZT.select(reader.tabID);
        try {
            assert.ok(await wvT.waitFor(() => bibMarkOf(0) && bibMarkOf(0).hasAttribute("data-wv-refs-beside"), 8000, 100), "[1]'s margin mark ringed");
            assert.deepEqual([1, 2, 3].map(k => !!(bibMarkOf(k) && bibMarkOf(k).hasAttribute("data-wv-refs-beside"))), [false, false, false], "no other mark");
            const vd = viewDoc();
            assert.equal(vd.defaultView.getComputedStyle(bibMarkOf(0)).outlineStyle, "solid", "the ring");
            const boxes = await wvT.waitFor(() => { const b = Array.from(vd.querySelectorAll(".pdfViewer > .wv-refs-beside .wv-refs-beside-box")); return b.length ? b : null; }, 8000, 100);
            assert.ok(boxes, "its in-text citation boxed");
            assert.equal(boxes[0].parentNode.getAttribute("data-wv-page"), "0", "on page 1, where the citation is");
            const br = boxes[0].getBoundingClientRect();
            assert.ok(br.width > 5 && br.height > 5, "drawn (" + br.width + " x " + br.height + ")");
            assert.equal(vd.defaultView.getComputedStyle(boxes[0]).borderTopStyle, "solid", "a frame");
            await showSection();
            assert.ok(await wvT.waitFor(() => { const r = secRows().find(x => x.getAttribute("data-wv-refs-entry") === "0"); return !!(r && r.hasAttribute("data-wv-refs-beside")); }, 8000, 100), "[1]'s References row barred");
            assert.notOk(secRows().some(x => x.getAttribute("data-wv-refs-entry") !== "0" && x.hasAttribute("data-wv-refs-beside")), "no other row");
            // The paper wired again while the split stays (a reload, a split restored at
            // startup): the marks come back with no change of the split (MJT 2026-11-20,
            // "Ref 13 is opened in split view, but not identified in the PDF").
            wv._wvRefsReaderTeardown(reader);
            assert.notOk(viewDoc().querySelector(".wv-refs-beside"), "fixture: the boxes gone with the teardown");
            wv._wvRefsWireReader(reader);
            assert.ok(await wvT.waitFor(() => viewDoc().querySelector(".pdfViewer > .wv-refs-beside .wv-refs-beside-box"), 10000, 100), "the boxes back after the wiring, the split unchanged");
            assert.ok(await wvT.waitFor(() => bibMarkOf(0) && bibMarkOf(0).hasAttribute("data-wv-refs-beside"), 8000, 100), "the ring back");
        }
        finally {
            // The References section out of the window as the pair is parted (or its tab unloaded): its
            // reader cannot be told then. Its bar goes all the same, one drawn for a reader closed since
            // too, and nothing is gone through again for it (tabbar-searches.spec.js).
            const barred = secRows().filter(x => x.hasAttribute("data-wv-refs-beside"));
            const off = [];
            for (let x = barred[0]; x && x.localName !== "item-pane-custom-section"; x = x.parentNode) { Object.defineProperty(x, "isConnected", { value: false, configurable: true }); off.push(x); }
            const closed = barred.length ? secRows().find(x => !barred.includes(x)) : null;
            if (closed) closed.setAttribute("data-wv-refs-beside", "");
            wv._wvTabSplitSeparate(win, s.id);
            ZT.select(reader.tabID);
            const cleaned = await wvT.waitFor(() => !bibMarkOf(0).hasAttribute("data-wv-refs-beside") && !viewDoc().querySelector(".wv-refs-beside"), 8000, 100);
            const bars = () => [...barred, closed].filter(x => x && x.hasAttribute("data-wv-refs-beside")).length;
            await wvT.waitFor(() => !bars(), 5000, 100);
            const left = bars(), own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsBesideRows"), was = wv._wvRefsBesideRows;
            let again = 0;
            wv._wvRefsBesideRows = function (r) { if (r === reader) again++; return was.apply(this, arguments); };
            try { wv._wvRefsBesideSyncWin(win); wv._wvRefsBesideSyncWin(win); }
            finally { if (own) wv._wvRefsBesideRows = was; else delete wv._wvRefsBesideRows; for (const x of off) delete x.isConnected; }
            assert.ok(cleaned, "the page's marks taken away meanwhile");
            assert.strictEqual(left, 0, "the rows' bars gone too, their section out of the window");
            assert.strictEqual(again, 0, "and nothing gone through again for them");
        }
        assert.ok(await wvT.waitFor(() => !bibMarkOf(0).hasAttribute("data-wv-refs-beside") && !viewDoc().querySelector(".wv-refs-beside"), 8000, 100), "gone when the split goes");
        // The last rows of a long list come in slices, drawn with what was beside when the list began
        // (_wvRefsSecBuild, wvRowsRest): one that comes after the pair is parted and cleaned.
        await showSection();
        const list = await wvT.waitFor(() => { const x = secRows()[0]; return x ? x.parentNode : null; }, 8000, 100);
        assert.ok(list, "fixture: the section's list");
        const first = wv._wvRefsDocRows(reader).rows.find(x => x.i === 0);
        wv._wvRefsSecRow(list, list.ownerDocument, reader, first, [], new Set([0]), []);
        const late = list.lastElementChild;
        try {
            assert.isTrue(late.hasAttribute("data-wv-refs-beside"), "fixture: the late row barred");
            wv._wvRefsBesideSyncWin(win);
            assert.isFalse(late.hasAttribute("data-wv-refs-beside"), "a late row's bar goes at the next tab event");
        }
        finally { late.remove(); }
        await wvT.sleep(300);
    });

    // MJT 2026-11-20: "make the changes that you decide to prevent Weavero from slowing down
    // opening PDF files" -- a book's 1314 entries were matched in one 457-ms task after its page 1.
    it("a long reference list is matched in steps: the read asking for it gets none, the rows come after with the same answers", async function () {
        const id = reader.itemID;
        const now = wv._wvRefsEntriesNow.get(id);
        assert.ok(now && now.length, "the fixture's list");
        const short = wv._wvRefsDocRows(reader);
        assert.ok(short, "the fixture's rows, in one task (a short list)");
        const want = short.rows.map(r => r.hit ? r.hit.ids.join(",") : "-");
        const long = [];
        for (let k = 0; k < 150; k++) long.push(Object.assign({}, now[k % now.length]));
        try {
            wv._wvRefsEntriesNow.set(id, long);
            assert.isNull(wv._wvRefsDocRows(reader), "none in the task that asks: matched in steps");
            const rows = await wvT.waitFor(() => wv._wvRefsDocRows(reader), 8000, 20);
            assert.ok(rows && rows.rows.length === 150, "then the 150 rows");
            assert.deepEqual(rows.rows.map(r => r.hit ? r.hit.ids.join(",") : "-"), long.map((_e, k) => want[k % now.length]), "the same answers as in one task");
        }
        finally {
            wv._wvRefsEntriesNow.set(id, now);
            try { wv._wvRefsRowCache.delete(id); } catch (e) {}
        }
        assert.ok(wv._wvRefsDocRows(reader), "the fixture's rows again");
    });

    // refslearn147, 2026-12-26: only a list of more than 100 entries was matched with the author a dash
    // stands for put back; five references of the evaluation's papers were lost in the shorter ones.
    it("a dash for the author finds its work in a short list as in a long one", async function () {
        const id = reader.itemID, now = wv._wvRefsEntriesNow.get(id);
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", "WV-TEST drops that nobody measured");
        it.setCreators([{ firstName: "A.", lastName: "Drabwell", creatorType: "author" }]);
        for (const [f, v] of [["date", "1991"], ["volume", "371"], ["pages", "408-417"], ["publicationTitle", "Journal of Invented Rain"]]) it.setField(f, v);
        await it.saveTx();
        const mk = (text) => Object.assign({}, now[0], { text, label: null });
        const short = [mk("Drabwell, A. 1990, J. Inv. Rain, 370, 11"), mk("———. 1991, J. Inv. Rain, 371, 408")];
        const long = [];
        for (let k = 0; k < 60; k++) long.push(...short.map((e) => Object.assign({}, e)));
        const second = (list) => wvT.waitFor(() => {
            wv._wvRefsEntriesNow.set(id, list);
            const r = wv._wvRefsDocRows(reader);
            return r && r.rows.length === list.length && r.rows[1].hit && r.rows[1].hit.ids.includes(it.id) ? r : null;
        }, 8000, 50);
        try {
            assert.ok(await second(long), "fixture: found in a long list");
            const rows = await second(short);
            assert.ok(rows, "found in a short list");
            assert.equal(rows.rows[1].entry.text, short[1].text, "the row keeps the entry's own text");
            assert.isNull(rows.rows[0].hit, "the entry before it: no work of the library");
        }
        finally {
            wv._wvRefsEntriesNow.set(id, now);
            try { wv._wvRefsRowCache.delete(id); } catch (e) {}
            await it.eraseTx();
        }
    });

    // refs-ui-8 / refs-read-6 (review 2026-12-02): a list of more than 100 entries is matched in
    // steps; a change of the index during that build made the build drop its answers and start
    // nothing (the redraw asked meanwhile got the running build back), and on success only the
    // reader that started it was drawn. Now one more build follows, and every open view of the
    // paper is drawn.
    // The change lands at a FIXED point of the first build, whatever the machine's speed: while
    // the entries are matched, or once the rows are stored and the build waits to draw (a fast
    // machine matches 150 entries in one 16-ms slice, and a change sent by the clock landed
    // there: red in trial1202f on both Zoteros, 2026-12-03 -- the build dropped that one).
    // The published version of a preprint it cites, known meanwhile, is such a change too (review147c, 2026-12-26).
    for (const when of ["while its entries are matched", "once its rows are stored, before they are drawn", "while its entries are matched, a published version known"])
    it("a change during a long list's build (" + when + "): one more build follows, and every view of the paper is drawn", async function () {
        this.timeout(20000);
        for (const m of ["_wvRefsDocRows", "_wvRefsDocRowsBuild", "_wvRefsMarksDraw", "_wvRefsMatchText", "_wvRefsRowsSet"]) wvT.method(m);
        const id = reader.itemID;
        const now = wv._wvRefsEntriesNow.get(id);
        assert.ok(now && now.length, "the fixture's list");
        const long = [];
        for (let k = 0; k < 150; k++) long.push(Object.assign({}, now[k % now.length]));
        const proto = Object.getPrototypeOf(wv);
        // The build of the test before may still wait to draw its rows: over first, else the
        // first ask below gets that one back.
        const running = () => !!(wv._wvRefsRowBuilds && wv._wvRefsRowBuilds.has(id));
        assert.ok(await wvT.waitFor(() => !running(), 5000, 20), "fixture: no build running");
        let builds = 0, changed = 0, matched = 0;
        const drawn = [];
        // A second open view of the same paper (a second tab of it), as Zotero lists readers.
        const twin = { itemID: id, _wvRefsMO: { mo: null, tag: "wv-test" }, _iframeWindow: reader._iframeWindow, tabID: "wv-test-twin", type: "pdf" };
        const R = /** @type {any} */ (Zotero.Reader);
        wv._wvRefsDocRowsBuild = function (r) {
            builds++;
            return proto._wvRefsDocRowsBuild.call(this, r);
        };
        const change = () => { if (running() && !changed) { changed++; if (when.endsWith("known")) wv._wvRefsPubChanged([Array.from(wv._wvRefsIx.byDOI.keys())[0]]); else wv._wvRefsIx.seq++; } };
        if (when.startsWith("while")) wv._wvRefsMatchText = function (...a) { matched++; const h = proto._wvRefsMatchText.apply(this, a); change(); return h; };
        else wv._wvRefsRowsSet = function (...a) { const r = proto._wvRefsRowsSet.apply(this, a); if (a[1] === long) change(); return r; };
        wv._wvRefsMarksDraw = function (r) { drawn.push(r === twin ? "twin" : r === reader ? "reader" : "other"); };
        try {
            R._readers.push(twin);
            wv._wvRefsEntriesNow.set(id, long);
            try { wv._wvRefsRowCache.delete(id); } catch (e) {}
            assert.isNull(wv._wvRefsDocRows(reader), "matched in steps");
            const ok = await wvT.waitFor(() => {
                const c = wv._wvRefsRowCache && wv._wvRefsRowCache.get(id);
                return c && c.entries === long && c.seq === wv._wvRefsIx.seq;
            }, 10000, 20);
            assert.equal(changed, 1, "fixture: the change landed in the first build");
            assert.ok(ok, "the rows of the index as it is now, with no further ask (" + builds + " builds)");
            assert.isAtLeast(builds, 2, "one more build after the overtaken one");
            // A redraw asked meanwhile gets the running build back, and counts above: the entries themselves are matched again.
            if (when.startsWith("while")) assert.isAtLeast(matched, 2 * long.length, "every entry matched again");
            assert.ok(await wvT.waitFor(() => drawn.includes("reader") && drawn.includes("twin"), 5000, 20), "both views of the paper drawn: " + drawn.join(","));
        }
        finally {
            const k = R._readers.indexOf(twin);
            if (k >= 0) R._readers.splice(k, 1);
            delete wv._wvRefsDocRowsBuild;
            delete wv._wvRefsMatchText;
            delete wv._wvRefsRowsSet;
            delete wv._wvRefsMarksDraw;
            wv._wvRefsEntriesNow.set(id, now);
            try { wv._wvRefsRowCache.delete(id); } catch (e) {}
        }
        assert.ok(await wvT.waitFor(() => wv._wvRefsDocRows(reader), 8000, 20), "the fixture's rows again");
    });

    // refs-ui-1 (review 2026-12-02): the item observer re-read every item an event named --
    // a highlight, its comment, Zotero's "last read" save of the PDF -- and moved the
    // index's seq even when nothing changed; every open reader's rows (cached on seq)
    // were matched again, one after the other in one task. Now nothing is matched
    // again unless a record changed; a real change still redraws.
    it("an annotation, its edit or a last-read save matches no list again; a real change does", async function () {
        this.timeout(30000);
        for (const m of ["_wvRefsOnItems", "_wvRefsFlush", "_wvRefsHitsFor", "_wvRefsDocRows"]) wvT.method(m);
        const ix = wv._wvRefsIx;
        assert.ok(ix, "the index");
        assert.ok(await wvT.waitFor(() => wv._wvRefsDocRows(reader), 8000, 50), "the fixture's rows, cached");
        const proto = Object.getPrototypeOf(wv);
        let matched = 0;
        wv._wvRefsHitsFor = function (...a) { matched++; return proto._wvRefsHitsFor.apply(this, a); };
        const settle = async () => {
            // The observer's own queue, flushed now rather than 400 ms later.
            await wvT.sleep(50);
            return wv._wvRefsFlush();
        };
        // The paper whose record changes: one of the test's own. A change to the spec's a2, its
        // date put back after, left a new dateModified on it (Zotero stamps every save), and
        // "nothing is written to any library" was red in trial1202f (2026-12-03).
        let ann = null, mine = null;
        try {
            mine = await article({ title: "WV-TEST a paper whose date changes", date: "2019", _first: "Changer" });
            await settle();
            const seq0 = ix.seq;
            matched = 0;
            ann = /** @type {any} */ (new Zotero.Item("annotation"));
            ann.libraryID = citingAtt.libraryID;
            ann.parentID = citingAtt.id;
            ann.annotationType = "highlight";
            ann.annotationText = "a highlight in the citing paper";
            ann.annotationComment = "";
            ann.annotationColor = "#ffd400";
            ann.annotationPageLabel = "1";
            ann.annotationSortIndex = "00000|000100|00000";
            ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[40, 700, 300, 712]] });
            await ann.saveTx();
            assert.equal(await settle(), 0, "a new highlight: no record changed");
            ann.annotationComment = "a comment typed";
            await ann.saveTx();
            assert.equal(await settle(), 0, "its comment: none either");
            if ("attachmentLastRead" in citingAtt) {
                citingAtt.attachmentLastRead = Math.round(Date.now() / 1000);
                await citingAtt.saveTx({ skipDateModifiedUpdate: true });
                assert.equal(await settle(), 0, "the PDF's last-read save: none either");
            }
            // A direct event naming the annotation, its PDF and the paper (what Zotero sends).
            wv._wvRefsOnItems("modify", [ann.id, citingAtt.id, citing.id]);
            assert.equal(await wv._wvRefsFlush(), 0, "re-read, unchanged");
            await wvT.sleep(100);   // fixed-wait: an absence -- a redraw that should NOT come, given its task to show
            assert.equal(ix.seq, seq0, "the index's seq kept");
            assert.equal(matched, 0, "no reader's list matched again");
            assert.ok(wv._wvRefsAttMap().get(citingAtt.id) === citing.id, "the PDF still known as the paper's");
            // A real change: a library paper's date (its year is in the record) -- the rows
            // are matched again.
            mine.setField("date", "2020");
            await mine.saveTx();
            assert.isAbove(await settle(), 0, "a record changed");
            assert.isAbove(ix.seq, seq0, "seq moved");
            assert.ok(await wvT.waitFor(() => matched > 0, 5000, 50), "the open reader's list matched again");
        }
        finally {
            delete wv._wvRefsHitsFor;
            try { if (ann) await ann.eraseTx(); } catch (e) {}
            try { if (mine) await mine.eraseTx(); } catch (e) {}
            try { await settle(); } catch (e) {}
        }
    });

    // refs-ui-4 / refs-read-5 / upgrade-5 / citedby-6 (review 2026-12-02): a group's items load
    // on demand; until then Zotero.Items.get THROWS for its ids (UnloadedDataException), and a
    // reference held only there showed its dot while its buttons did nothing (the catch
    // returned false). Now the library's items are loaded first (Library.waitForDataLoad,
    // read only), then the button acts; a drawing that meets one starts the load.
    it("a reference held in a group whose items are not loaded: the group is loaded first, then the button acts", async function () {
        this.timeout(20000);
        for (const m of ["_wvRefsAct", "_wvRefsItemNow", "_wvRefsItemLoad", "_wvRefsLibLoad"]) wvT.method(m);
        const I = /** @type {any} */ (Zotero.Items);
        const ownGet = Object.prototype.hasOwnProperty.call(I, "get");
        const origGet = I.get;
        const lib = /** @type {any} */ (Zotero.Libraries.get(group.libraryID));
        const ownWait = Object.prototype.hasOwnProperty.call(lib, "waitForDataLoad");
        const origWait = lib.waitForDataLoad;
        let loaded = false, waited = 0;
        const opened = [];
        I.get = function (ids) {
            const list = Array.isArray(ids) ? ids : [ids];
            if (!loaded && list.some((id) => id === a4g.id)) throw new (/** @type {any} */ (Zotero).Exception.UnloadedDataException)("Item " + a4g.id + " not yet loaded");
            return origGet.apply(this, arguments);
        };
        lib.waitForDataLoad = async function (type) { assert.equal(type, "item"); waited++; loaded = true; };
        wv._wvRefsOpenTab = async (it) => { opened.push(it.id); return true; };
        try {
            assert.throws(() => Zotero.Items.get(a4g.id), /not yet loaded/, "fixture: the group's item is not loaded");
            assert.isNull(wv._wvRefsItemNow(a4g.id), "a drawing meets it: none for now");
            assert.ok(await wvT.waitFor(() => waited > 0, 3000, 20), "and its group's items are asked for");
            assert.ok(wv._wvRefsItemNow(a4g.id), "then it is there");
            // The load itself over (its entry goes a step after the stub says "loaded"): else the
            // act below waits for this one, with the items made unloaded again behind its back.
            assert.ok(await wvT.waitFor(() => !(wv._wvRefsLibLoads && wv._wvRefsLibLoads.size), 5000, 20), "fixture: the first load is over");
            loaded = false; waited = 0;
            assert.isTrue(await wv._wvRefsAct(reader, "tab", [a4g.id], "none"), "the Tab button acts");
            assert.equal(waited, 1, "after loading the group's items once");
            assert.deepEqual(opened, [a4g.id], "the item opened");
        }
        finally {
            if (ownGet) I.get = origGet; else delete I.get;
            if (ownWait) lib.waitForDataLoad = origWait; else delete lib.waitForDataLoad;
            delete wv._wvRefsOpenTab;
        }
    });

    // refs-ui-5 / refs-read-2 (review 2026-12-02): a read that failed returned [] and that []
    // was kept with the file's stamp: the next prepare found it "known" (rows {rows: []},
    // truthy) and never read again -- no marks, no References section until a restart. The
    // library pane did the same with an unusable structure cache and no stored list, and a
    // reader opened after it trusted that []. Now a failed read is never a real empty list.
    it("a failed read is tried again: by another tab at once, never trusted as an empty list", async function () {
        this.timeout(30000);
        for (const m of ["_wvRefsPrepare", "_wvRefsForget", "_wvRefsWalk", "_wvRefsKeptList", "_wvRefsDocRows", "_wvRefsCachedEntries", "_wvRefsStoredEntries"]) wvT.method(m);
        const id = reader.itemID;
        const good = wv._wvRefsEntriesNow.get(id);
        assert.ok(good && good.length, "the fixture's list");
        // Zotero's reader is a Proxy whose set writes to the REAL reader (xpcom/reader.js), from an
        // object made on it too: Object.assign(Object.create(reader), { tabID }) gave the open
        // reader the stand-in's tab id for good, and every later test that selects its tab failed
        // (trial1202f, 2026-12-03). The id DEFINED on the stand-in.
        const tabID = reader.tabID;
        const other = (tab) => Object.create(reader, { tabID: { value: tab, writable: true } });
        try {
            // (a) The reader's own read fails once.
            wv._wvRefsForget(id);
            wv._wvRefsWalk = () => { throw new Error("simulated structure read failure (test)"); };
            // Nor the list the Cited by index may have kept of this PDF by now: drawn without a read (refs-kept.ts).
            wv._wvRefsKeptList = async () => null;
            await wv._wvRefsPrepare(reader);
            delete wv._wvRefsWalk;
            delete wv._wvRefsKeptList;
            const failed = wv._wvRefsEntriesNow.get(id);
            assert.ok(failed && failed.length === 0, "the failed read leaves an empty list for now");
            // Another tab of the same PDF (or the PDF opened again): read again at once.
            await wv._wvRefsPrepare(other("wv-test-tab-a"));
            const back = wv._wvRefsEntriesNow.get(id);
            assert.ok(back && back.length === good.length, "read again: the whole list back (" + (back && back.length) + ")");
            assert.ok(await wvT.waitFor(() => { const d = wv._wvRefsDocRows(reader); return d && d.total > 0; }, 8000, 50), "its rows back");
            // A REAL empty list stays known: no read again.
            const realEmpty = [];
            wv._wvRefsEntriesNow.set(id, realEmpty);
            let walked = 0;
            const proto = Object.getPrototypeOf(wv);
            wv._wvRefsWalk = function (...a) { walked++; return proto._wvRefsWalk.apply(this, a); };
            await wv._wvRefsPrepare(other("wv-test-tab-b"));
            assert.equal(walked, 0, "a real empty list is not read again");
            assert.strictEqual(wv._wvRefsEntriesNow.get(id), realEmpty);
            delete wv._wvRefsWalk;
            // (b) The library pane: an unusable structure cache, no stored list.
            wv._wvRefsForget(id);
            wv._wvRefsCachedEntries = async () => null;
            wv._wvRefsStoredEntries = async () => null;
            await wv._wvRefsPrepare({ wvLib: true, itemID: id, _window: win, tabID: null, type: "pdf", libItemID: citing.id });
            delete wv._wvRefsCachedEntries;
            delete wv._wvRefsStoredEntries;
            const libFailed = wv._wvRefsEntriesNow.get(id);
            assert.ok(libFailed && libFailed.length === 0, "the library pane's failed read: empty for now");
            // The PDF's reader then reads its structure, not the library pane's [].
            await wv._wvRefsPrepare(reader);
            const again = wv._wvRefsEntriesNow.get(id);
            assert.ok(again && again.length === good.length, "the reader read its list (" + (again && again.length) + ")");
        }
        finally {
            delete wv._wvRefsWalk;
            delete wv._wvRefsKeptList;
            delete wv._wvRefsCachedEntries;
            delete wv._wvRefsStoredEntries;
            const now = wv._wvRefsEntriesNow.get(id);
            if (!now || !now.length) { wv._wvRefsForget(id); await wv._wvRefsPrepare(reader); }
        }
        assert.equal(reader.tabID, tabID, "the open reader keeps its own tab");
        assert.ok(await wvT.waitFor(() => { const d = wv._wvRefsDocRows(reader); return d && d.total > 0; }, 8000, 50), "the fixture's rows again");
    });

    // 2026-11-21 night: the 214-page book's References section (1314 rows) was one 258 ms call inside
    // a 431 ms block after its first page (the open bench's attribution run).
    it("a long list's References section is built a slice at a time: the first rows at once, the rest after", async function () {
        wvT.method("_wvRefsSecBuild");
        const short = wv._wvRefsDocRows(reader);
        assert.ok(short && short.rows.length, "the fixture's rows");
        const rows = [];
        for (let k = 0; k < 300; k++) { const r = short.rows[k % short.rows.length]; rows.push({ i: k, entry: r.entry, hit: r.hit, shown: true }); }
        const doc = win.document;
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(body);
        try {
            wv._wvRefsSecBuild(body, doc, reader, { rows, have: 0, total: rows.length });
            const now = body.querySelectorAll(".wv-refs-sec-row").length;
            assert.isAbove(now, 0, "rows at once");
            assert.isBelow(now, 300, "not all 300 in the call (" + now + ")");
            assert.ok(await wvT.waitFor(() => body.querySelectorAll(".wv-refs-sec-row").length === 300, 5000, 20), "then all 300");
            assert.deepEqual(Array.from(body.querySelectorAll(".wv-refs-sec-row")).map(r => Number(r.getAttribute("data-wv-refs-entry"))), rows.map(r => r.i), "in order");
        }
        finally { body.remove(); }
    });

    // MJT 2026-11-20: "The Show in Library and Copy As options are too many steps away now".
    it("a popup row's Copy As: the items list's copies at once; Show in Library: a library's name in the card", async function () {
        await openPopup();
        const b = ctlOf(rowFor(3)).querySelector('.wv-refs-btn[data-wv-refs-act="copy"]');
        assert.equal(b.getAttribute("title"), "Copy As", "the items list's words");
        assert.match(String(b.querySelector("img").getAttribute("src")), /^data:image\/png;base64,/, "the items list's Copy As icon");
        // A menu button (DEC-23, MJT 2026-12-07, "Click + ▾, both"): the icon, then Zotero's 8-px
        // chevron -- the reader's own menu buttons draw chevron-8 (reader toolbar.js,
        // read-aloud-annotation-popup.js MenuButton) -- saying it opens a menu; reached by keyboard.
        const chev = b.querySelector(":scope > svg.wv-refs-btn-chev");
        assert.ok(chev, "the ▾ beside the icon");
        // Its words between the icon and the ▾, "Copy As ▾", as the card's button (MJT 2026-12-11 22:20:
        // "Put Copy As text in the button, as my first choice, to make it consistent. I will see later if
        // it fits well or if it takes too much space"; until then the icon and the ▾ alone).
        const words = b.querySelector(":scope > .wv-refs-btn-words");
        assert.ok(words, "its words on the button");
        assert.equal(words.textContent, "Copy As", "they read Copy As");
        assert.equal(words.previousElementSibling && words.previousElementSibling.localName, "img", "after the icon");
        assert.strictEqual(chev.previousElementSibling, words, "the ▾ after the words");
        assert.include(String(chev.querySelector("path") && chev.querySelector("path").getAttribute("d")), "M0 2.70711L4 6.70711L8 2.70711", "Zotero's chevron-8 drawing");
        const iwin = b.ownerDocument.defaultView;
        assert.equal(Math.round(chev.getBoundingClientRect().width), 8, "8 px");
        assert.equal(iwin.getComputedStyle(chev).stroke, "none", "no stroke inherited from the row (src-ts-ui.md)");
        assert.equal(b.getAttribute("aria-haspopup"), "menu", "says it opens a menu");
        assert.equal(b.getAttribute("aria-expanded"), "false", "closed");
        // Reached by the reader's own keys (its FocusManager: Tab to the row, Down / Right to the
        // button): an item of a group is tabindex -1 there (focus-manager.js tabToItem).
        assert.equal(b.getAttribute("tabindex"), "-1", "a FocusManager item");
        // The room it takes (MJT judges it, 22:20: nothing shrunk or hidden to fit): the popup's list is
        // the reader's fixed 400 px (reader _view-popup.scss .citation-popup .inner), its narrowest; the
        // row's buttons over the row's end on hover, measured with every shipped locale's words -- the
        // words whole and on one line, the figures in this test's title for the report.
        {
            const iw = b.ownerDocument.defaultView;
            const rootURI = await wvT.rootURI();
            const all = { "en-US": "Copy As" };
            for (const loc of ["fr-FR", "de", "es-ES", "zh-CN", "it-IT"]) {
                const ftl = await (await fetch(rootURI + "locale/" + loc + "/weavero.ftl")).text();
                const mm = ftl.match(/^weavero-menu-copy-as =\s*\n\s*\.label = (.+)$/m);
                assert.ok(mm, loc + ": weavero-menu-copy-as in its weavero.ftl");
                all[loc] = mm[1].trim();
            }
            const row = rowFor(3), ctl = ctlOf(row);
            const inner = row.closest(".inner");
            const ctx = b.ownerDocument.createElement("canvas").getContext("2d");
            const figures = [];
            InspectorUtils.addPseudoClassLock(row, ":hover");
            try {
                for (const [loc, w] of Object.entries(all)) {
                    words.textContent = w;
                    const wr = words.getBoundingClientRect(), br = b.getBoundingClientRect(), cr = ctl.getBoundingClientRect(), rr = row.getBoundingClientRect();
                    const fs = parseFloat(iw.getComputedStyle(words).fontSize);
                    ctx.font = iw.getComputedStyle(words).font;
                    const need = ctx.measureText(w).width;
                    assert.isAtLeast(wr.width + 1, need, loc + ": '" + w + "' whole (" + wr.width + " / " + need + " px)");
                    assert.isBelow(wr.height, 2 * fs, loc + ": on one line (" + wr.height + " px at " + fs + " px)");
                    figures.push(loc + " '" + w + "': button " + Math.round(br.width) + " px, buttons " + Math.round(cr.width) + " px over a " + Math.round(rr.width) + "-px row (" + Math.round(100 * cr.width / rr.width) + " %), list " + Math.round(inner ? inner.getBoundingClientRect().width : 0) + " px" + (cr.left < rr.left - 0.5 ? ", PAST the row's start by " + Math.round(rr.left - cr.left) + " px" : ""));
                }
            }
            finally {
                words.textContent = "Copy As";
                InspectorUtils.removePseudoClassLock(row, ":hover");
            }
            this.test.title += " -- [wv-test] popup row copyas widths: " + figures.join("; ");
            Zotero.debug("[wv-test] popup row copyas widths: " + figures.join("; "));
        }
        const menuNow = () => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" && m.querySelector("menuitem") ? m : null; };
        const btn = press(rowFor(3), "copy");
        const menu = await wvT.waitFor(menuNow, 5000, 50);
        assert.ok(menu, "a menu at once (" + (menu && menu.state) + ")");
        assert.equal(menu.getAttribute("data-wv-refs-copyas"), "true", "the copies themselves, no submenu to go through");
        assert.notOk(menu.querySelector(".wv-refs-card"), "no card");
        assert.isAtLeast(menu.querySelectorAll(":scope > menuitem").length, 3, "Citation, Bibliography, the links...");
        // No heading: the button says it (MJT 2026-12-11 22:20; the "Copy As" caption of 06:17 is gone).
        assert.lengthOf(menu.querySelectorAll("menucaption"), 0, "no caption: the button reads Copy As");
        assert.equal(menu.firstElementChild && menu.firstElementChild.localName, "menuitem", "an entry first");
        assert.ok(state(), "the popup stays while the menu is open");
        assert.equal(b.getAttribute("aria-expanded"), "true", "open");
        // A second press on the button closes its menu, and opens nothing again (design §3.6).
        press(rowFor(3), "copy");
        assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), "a second press closes it");
        await wvT.sleep(300); // fixed-wait: a reopening would come within this
        assert.isNull(menuNow(), "and nothing reopens");
        assert.equal(b.getAttribute("aria-expanded"), "false", "closed again");
        // By keyboard: Enter or Space on the focused button drops the menu (DEC-23 as amended,
        // MJT 2026-12-07 "Enter/Space only": Down and Right stay the FocusManager's steps).
        for (const k of ["Enter", " "]) {
            const ev = new iwin.KeyboardEvent("keydown", Cu.cloneInto({ key: k, bubbles: true, cancelable: true }, iwin));
            b.dispatchEvent(ev);
            const m = await wvT.waitFor(menuNow, 5000, 50);
            assert.ok(m, JSON.stringify(k) + " opens the menu");
            assert.isTrue(ev.defaultPrevented, JSON.stringify(k) + ": taken");
            m.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), JSON.stringify(k) + ": closed");
        }
        const dn = new iwin.KeyboardEvent("keydown", Cu.cloneInto({ key: "ArrowDown", bubbles: true, cancelable: true }, iwin));
        b.dispatchEvent(dn);
        await wvT.sleep(300); // fixed-wait: a menu Down opened would be up within this
        assert.isNull(menuNow(), "Down opens nothing: it is the FocusManager's step");
        assert.ok(btn);
        // Show in Library: the card's button line (cardbtn140, MJT 2026-12-20 20:11, the same row
        // as the reference menu's card): its library button shows the citing paper's library's copy
        // (refsLibModel: My Library's here), one click; "+1 ▾" holds the other library, as on the
        // menu's card (DEC-55).
        const c = await hoverCardFor(3);
        assert.ok(c, "[4]'s card");
        assert.notOk(c.querySelector(".wv-refs-card-lib"), "no library line: the button line instead");
        const line = c.querySelector(":scope > .wv-refs-ctl[data-wv-refs-line]");
        assert.ok(line, "the card's button line");
        const lb = line.querySelector('.wv-refs-btn[data-wv-refs-act="library"]');
        assert.equal(lb.getAttribute("data-wv-refs-copy"), String(a4u.id), "the library button: the citing paper's library's copy");
        assert.match(String(lb.getAttribute("title")), /^Show in /, "says what a click does");
        assert.ok(line.querySelector('.wv-refs-btn[data-wv-refs-act="libraries"]'), "+1 ▾ for the other library");
        // The fullest line in the hover card's width (review of 90026ca0b, item 6): the library button
        // and "+1", all five open buttons, Copy As in each language's words -- one line, nothing past
        // the card, the library button never under its icon's width (it gives way first).
        {
            const copyB = line.querySelector('.wv-refs-btn[data-wv-refs-act="copy"]');
            const words = copyB.querySelector(".wv-refs-btn-words");
            const was = words.textContent;
            const proto = line.querySelector('.wv-refs-btn:not(.wv-refs-btn-lib):not([data-wv-refs-act="copy"])');
            const added = [];
            for (const a of ["tab", "split", "window", "online", "viewer"]) {
                if (line.querySelector('.wv-refs-btn[data-wv-refs-act="' + a + '"]')) continue;
                let b;
                if (proto) b = proto.cloneNode(true);
                else { b = line.ownerDocument.createElement("span"); b.className = "wv-refs-btn"; const s = line.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("width", "16"); s.setAttribute("height", "16"); b.appendChild(s); }
                b.setAttribute("data-wv-refs-act", a);
                line.insertBefore(b, copyB);
                added.push(b);
            }
            try {
                for (const w of ["Kopieren als", "Copy As", "Copiar como", "Copier comme", "Copia come", "复制为"]) {
                    words.textContent = w;
                    const kids = Array.from(line.children);
                    // The card's frame (.wv-refs-hcard): the line hangs 2 px past the card's own box on
                    // each side by design (margin 4px -2px 0, in the frame's padding: refs.ts CARD line CSS).
                    const L = line.getBoundingClientRect(), C = c.parentElement.getBoundingClientRect();
                    const R = kids.map(k => k.getBoundingClientRect());
                    const say = w + ": " + JSON.stringify({ card: [Math.round(C.left), Math.round(C.right)], line: [Math.round(L.left), Math.round(L.right)], kids: kids.map((k, i) => [k.getAttribute("data-wv-refs-act"), Math.round(R[i].left), Math.round(R[i].width)]) });
                    assert.isAtMost(line.scrollWidth, line.clientWidth + 0.5, "nothing past the line's end: " + say);
                    for (let i = 0; i < R.length; i++) {
                        assert.approximately(R[i].top + R[i].height / 2, R[0].top + R[0].height / 2, 1, "one line: " + say);
                        assert.isTrue(R[i].left >= C.left + 0.5 && R[i].right <= C.right - 0.5, "inside the card's frame: " + say);
                        if (i) assert.isAtLeast(R[i].left - R[i - 1].right, 1.5, "clear of the button before it: " + say);
                    }
                    const libIc = lb.querySelector("img, svg");
                    assert.isAtLeast(R[0].width, (libIc ? libIc.getBoundingClientRect().width : 16) + 8, "the library button keeps its icon whole: " + say);
                }
            }
            finally { words.textContent = was; for (const b of added) b.remove(); }
        }
        const shown = [];
        const sil = wv._wvRefsShowInLibrary;
        wv._wvRefsShowInLibrary = async (it) => { shown.push(it.id); return true; };
        try {
            lb.dispatchEvent(new (lb.ownerDocument.defaultView).PointerEvent("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, lb.ownerDocument.defaultView)));
            assert.ok(await wvT.waitFor(() => shown.length, 3000, 20), "shown");
            assert.deepEqual(shown, [a4u.id], "My Library's copy, in My Library");
            assert.ok(await wvT.waitFor(() => !state(), 3000, 20), "the popup closed, as a button's act closes it");
            // "+1 ▾" reaches the other library's copy, as each library's name on the old card line
            // did: its menu lists both libraries, and the group's entry shows the group's copy.
            const lm = await wvT.menuOpen(win, () => win.document.getElementById("wv-refs-menu"), async () => {
                if (!state()) await openPopup();
                const c2 = await hoverCardFor(3);
                assert.ok(c2, "[4]'s card again");
                const more = c2.querySelector(':scope > .wv-refs-ctl[data-wv-refs-line] .wv-refs-btn[data-wv-refs-act="libraries"]');
                assert.ok(more, "+1 ▾");
                more.dispatchEvent(new (more.ownerDocument.defaultView).PointerEvent("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, more.ownerDocument.defaultView)));
            });
            assert.ok(lm, "+1's menu: " + wvT.menuSaid);
            const libItems = Array.from(lm.querySelectorAll('menuitem[data-wv-refs-act="library"]'));
            assert.sameMembers(libItems.map(n => n.getAttribute("data-wv-refs-copy")), [String(a4g.id), String(a4u.id)], "both libraries, each with its copy");
            libItems.find(n => n.getAttribute("data-wv-refs-copy") === String(a4g.id)).doCommand();
            assert.ok(await wvT.waitFor(() => shown.length === 2, 3000, 20), "shown from the menu");
            assert.deepEqual(shown, [a4u.id, a4g.id], "then the group's copy, from +1 ▾");
            assert.ok(await wvT.waitFor(() => !state(), 3000, 20), "the popup closed");
        }
        finally {
            wv._wvRefsShowInLibrary = sil;
            const m = win.document.getElementById("wv-refs-menu");
            if (m && m.state === "open") m.hidePopup();
        }
    });

    // DEC-23 (MJT 2026-12-07): the card must not close while the Copy As menu is open -- as Zotero's
    // read-aloud popup holds its auto-hide while its MenuButton's menu is open
    // (read-aloud-annotation-popup.js handleMenuClick).
    it("several references: a row's card stays beside the popup while its Copy As menu is open, and goes after", async function () {
        await openPopup();
        const c = await hoverCardFor(3), row = rowFor(3);
        assert.ok(c, "[4]'s card");
        press(row, "copy");
        const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(menu, "Copy As's menu");
        assert.isTrue(c.isConnected, "the card stays when the menu opens");
        // The pointer goes from the row into the menu.
        const iw = row.ownerDocument.defaultView;
        row.dispatchEvent(new iw.MouseEvent("mouseleave", Cu.cloneInto({ bubbles: false }, iw)));
        await wvT.sleep(600); // fixed-wait: past the card's 250-ms leave delay
        assert.isTrue(c.isConnected, "and while the menu is open, the pointer off the row");
        // "The pointer elsewhere" means the REAL pointer: at the menu's close the card's rule reads
        // :hover on the row and the card (refs.ts, the Copy As hold's popuphidden), and the synthetic
        // mouseleave above moves nothing. On an X display without a window manager (CI's xvfb) the
        // real pointer rests at the screen's centre, on the card (runs c1x13-c1x15, 2026-12-08). Only on
        // Linux is it moved off, natively; elsewhere a spec never moves the machine's cursor (the
        // convention: zz-reload-hovercard.spec.js, its canPoint comment), and a real pointer resting
        // on the card keeps it, as a user's would: that branch is asserted instead.
        const hov = (el) => { try { return !!el && el.isConnected && el.matches(":hover"); } catch (e) { return false; } };
        const where = () => (hov(c) ? "card" : "") + (hov(row) ? " row" : "");
        // While the menu is open the main window's :hover is not brought up to date, so it is read
        // after the close: on Linux the pointer is moved off first whatever :hover says now (c1x19:
        // :hover false here, the card's rule then read the card hovered at the close, 2026-12-08).
        const linux = Services.appinfo.OS === "Linux";
        let moved = "";
        if (linux) {
            const dpr = win.devicePixelRatio;
            const x = Math.round((win.mozInnerScreenX + 4) * dpr), y = Math.round((win.mozInnerScreenY + win.innerHeight - 4) * dpr);
            const MOVE = /** @type {any} */ (Ci.nsIDOMWindowUtils).NATIVE_MOUSE_MESSAGE_MOVE;
            await new Promise((res) => {
                /** @type {any} */ (win).windowUtils.sendNativeMouseEvent(x, y, MOVE, 0, 0, win.document.documentElement, { observe: () => res(undefined) });
                win.setTimeout(() => res(undefined), 1000);
            });
            moved = " (the real pointer moved natively to " + x + "," + y + ")";
            assert.ok(await wvT.waitFor(() => !hov(row) && !hov(c), 3000, 30), "fixture: the real pointer off the row and the card" + moved + ", still on: " + where());
        }
        menu.hidePopup();
        assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), "the menu closed");
        if (!linux) {
            await wvT.sleep(600); // fixed-wait: past the card's 250-ms leave delay, as above
            const restsOn = c.isConnected ? where().trim() : "";
            if (restsOn) {
                assert.isTrue(c.isConnected, "the real pointer rests on the " + restsOn + " (not moved on " + Services.appinfo.OS + "): the card stays, as for a user's pointer there");
                return;
            }
        }
        assert.ok(await wvT.waitFor(() => !c.isConnected, 3000, 30), "then the card goes, the pointer elsewhere" + moved + " (card connected " + c.isConnected + ", over: " + where() + ")");
    });

    // DEC-23 review (2026-12-07): the press held whatever card was up -- ANOTHER reference's. The
    // pointer goes from row A (its card up) to row B, whose own card waits its 450 ms rest, and
    // presses B's Copy As at once (or Tab to B, Enter): A's card stayed beside a menu copying B.
    it("several references: Copy As on another row than the card's takes that card away (pointer and keyboard)", async function () {
        const cardNow = (row) => { const p = row.closest(".citation-popup"); return p && p.querySelector(":scope > .wv-refs-hcard > .wv-refs-card"); };
        const menuGone = () => wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50);
        for (const how of ["press", "Enter"]) {
            await openPopup();
            const a = rowFor(1), b = rowFor(3);
            assert.ok(ctlOf(a).querySelector('[data-wv-refs-act="copy"]') && ctlOf(b).querySelector('[data-wv-refs-act="copy"]'), "fixture: both rows have Copy As");
            const cA = await hoverCardOf(a);
            assert.ok(cA, how + ": [2]'s card");
            const iw = a.ownerDocument.defaultView;
            a.dispatchEvent(new iw.MouseEvent("mouseleave", Cu.cloneInto({ bubbles: false }, iw)));
            if (how === "press") {
                b.dispatchEvent(new iw.MouseEvent("mouseenter", Cu.cloneInto({ bubbles: false }, iw)));
                press(b, "copy");
            }
            else {
                const btn = ctlOf(b).querySelector('[data-wv-refs-act="copy"]');
                btn.dispatchEvent(new iw.KeyboardEvent("keydown", Cu.cloneInto({ key: "Enter", bubbles: true, cancelable: true }, iw)));
            }
            const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
            assert.ok(menu, how + ": [4]'s Copy As menu");
            assert.isFalse(cA.isConnected, how + ": [2]'s card goes -- the menu copies [4]");
            const held = cardNow(b);
            if (held) assert.notEqual(held.textContent, cA.textContent, how + ": a card beside the menu is [4]'s");
            await wvT.sleep(600); // fixed-wait: past the 450-ms rest of the row under the pointer
            assert.isFalse(cA.isConnected, how + ": and [2]'s does not come back");
            menu.hidePopup();
            assert.ok(await menuGone(), how + ": the menu closed");
            await hoverLeave(b);
        }
    });

    // DEC-23 review (2026-12-07): the popup's buttons are in the reader's page, where its FocusManager
    // takes every Tab (focus-manager.js _handleKeyDown) and moves between [data-tabstop] groups
    // only, focusing a group's first [tabindex="-1"] item; Down / Right step between the items of
    // a group (tabToItem). A tabindex="0" button in no group was never reached. Keys sent through
    // the reader's own handler, focus read from the page.
    // ONE Tab stop for the whole popup, the arrows inside it (DEC-23 amendment, MJT 2026-12-07
    // ~18:00, "One stop, arrows inside (Recommended)"; rejected: one stop per row, as built in
    // 0ba9e4e1) -- as the References section since the 2 Dec review.
    it("several references: Tab enters the popup once, the arrows go along every row's buttons, Enter or Space opens Copy As, Shift+Tab leaves", async function () {
        // A document open keeps its row's buttons shown at rest (open state): none open.
        await closeCitedTabs();
        await openPopup();
        const rows = rowsOf();
        const rdoc = rows[0].ownerDocument, iw = rdoc.defaultView;
        const fm = ir._focusManager;
        assert.ok(fm && typeof fm.tabToGroup === "function", "fixture: the reader's FocusManager");
        const key = (k, shift) => {
            const t = rdoc.activeElement || rdoc.body;
            const ev = new iw.KeyboardEvent("keydown", Cu.cloneInto({ key: k, shiftKey: !!shift, bubbles: true, cancelable: true }, iw));
            t.dispatchEvent(ev);
            return ev;
        };
        const shown = (row) => { const cs = iw.getComputedStyle(ctlOf(row)); return cs.display !== "none" && cs.opacity !== "0"; };
        // ONE group: the rows' box. Never focusable itself -- the FocusManager would focus it and
        // never step into it (tabToItem, `item === group`) -- and no row is focusable either: a
        // click on its text would focus it, its buttons staying up (review 2026-12-07).
        const box = rows[0].parentElement;
        assert.deepEqual(Array.from(popupEl().querySelectorAll("[data-tabstop]")).map(g => g === box), [true], "one Tab stop in the popup: the rows' box");
        assert.isFalse(box.hasAttribute("tabindex"), "the box takes no focus of its own");
        for (const r of rows) assert.isFalse(r.hasAttribute("tabindex") || r.hasAttribute("data-tabstop"), "no row is a stop or takes focus");
        const menuNow = () => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" && m.querySelector("menuitem") ? m : null; };
        // From the PDF view, as in use: its frame is the group before the popup.
        const frame = rdoc.querySelector("#primary-view > iframe");
        assert.ok(frame, "fixture: the view's frame");
        frame.focus();
        assert.equal(rdoc.activeElement, frame, "fixture: the view holds the focus");
        const why = (row) => JSON.stringify({ open: !!ctlOf(row).querySelector("[data-wv-open]"), busy: !!ctlOf(row).querySelector("[data-wv-refs-busy]"), hover: row.matches(":hover"), focus: row.matches(":focus-within") });
        assert.isFalse(shown(rows[0]), "row 1's buttons hidden at rest " + why(rows[0]));
        assert.isTrue(key("Tab").defaultPrevented, "the reader takes Tab");
        const at = () => rdoc.activeElement;
        assert.ok(at() && at().closest && at().closest(".reference-row") === rows[0], "Tab lands on row 1 (" + (at() && at().className) + ")");
        assert.equal(at(), ctlOf(rows[0]).querySelector(".wv-refs-btn"), "on its first button");
        assert.isTrue(shown(rows[0]), "its buttons shown while it holds the focus");
        assert.ok(state(), "the popup stays");
        // Right steps along the row's buttons to Copy As.
        const copy = ctlOf(rows[0]).querySelector('[data-wv-refs-act="copy"]');
        for (let i = 0; i < 8 && at() !== copy; i++) key("ArrowRight");
        assert.equal(at(), copy, "Right steps to Copy As");
        assert.isTrue(shown(rows[0]), "the buttons stay shown");
        for (const k of ["Enter", " "]) {
            key(k);
            const m = await wvT.waitFor(menuNow, 5000, 50);
            assert.ok(m, JSON.stringify(k) + " opens Copy As");
            m.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), JSON.stringify(k) + ": closed");
        }
        // Copy As is row 1's last button: Down goes on to row 2's first, Up back.
        assert.isNull(copy.nextElementSibling && copy.nextElementSibling.closest(".wv-refs-btn"), "fixture: Copy As ends row 1");
        key("ArrowDown");
        assert.equal(at(), ctlOf(rows[1]).querySelector(".wv-refs-btn"), "Down: row 2's first button (" + (at() && at().className) + ")");
        assert.isNull(menuNow(), "Down opens no menu");
        assert.isFalse(shown(rows[0]), "row 1's buttons hidden again");
        assert.isTrue(shown(rows[1]), "row 2's shown");
        key("ArrowUp");
        assert.equal(at(), copy, "Up: back to row 1's Copy As");
        key("ArrowDown");
        // Shift+Tab from row 2 leaves the popup at once, to the view: no stop per row.
        key("Tab", true);
        assert.equal(at(), frame, "Shift+Tab from row 2: the view, not row 1 (" + (at() && at().className) + ")");
        assert.isFalse(shown(rows[1]), "row 2's buttons hidden once the focus left");
        // Tab in again: the popup's first button.
        key("Tab");
        // Every button the arrows reach runs on Enter, as its press does (role="button"): New Tab
        // here, its act stubbed (nothing opens).
        const first = at();
        assert.equal(first, ctlOf(rows[0]).querySelector(".wv-refs-btn"), "Tab in again: the first button");
        assert.equal(first && first.getAttribute("data-wv-refs-act"), "tab", "fixture: row 1's first button is New Tab");
        const acts = [];
        wv._wvRefsAct = async (_r, act, ids) => { acts.push([act, ids.slice()]); return true; };
        try {
            assert.isTrue(key("Enter").defaultPrevented, "Enter taken");
            assert.ok(await wvT.waitFor(() => acts.length, 3000, 20), "Enter runs it");
            assert.deepEqual(acts.map(a => a[0]), ["tab"], "New Tab's act, once");
        }
        finally { delete wv._wvRefsAct; }
        try { frame.focus(); } catch (e) {}
    });

    it("Show in Library selects the cited item in the library", async function () {
        await openPopup();
        press(rowFor(1), "library");
        const ok = await wvT.waitFor(() => {
            try { return win.ZoteroPane.getSelectedItems().some(i => i.id === a2.id); } catch (e) { return false; }
        }, 15000);
        assert.ok(ok, "the item selected in the library");
        ZT.select(reader.tabID);
        await wvT.sleep(500);
    });

    it("the index follows the library: an item added for [3] marks it, erased it unmarks it", async function () {
        const a3 = await article({ title: "Thin films on soft substrates and their slow drainage dynamics", date: "2021", _first: "Foster" });
        try {
            const marked = await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "nopdf"; }, 10000, 600);
            assert.ok(marked, "[3] marked once the item exists");
        }
        finally { await wvT.erase(a3); }
        const gone = await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "web"; }, 10000, 600);
        assert.ok(gone, "and back to the grey ring once it is gone");
    });

    // MJT 2026-11-20: "The dot is focused on having a PDF file. But I think that an EPUB
    // should also count the same as PDF" (refs.ts DOC_TYPES: what the reader opens).
    it("an EPUB counts as a PDF: [2] given an EPUB takes the green dot, and the blue one again without it", async function () {
        assert.equal((await (async () => { await openPopup(); return kindOf(rowFor(1)); })()), "nopdf", "fixture: [2] has no file");
        const ep = await wvT.createTestEPUBItem("wv-refs-epub", { parentItemID: a2.id });
        try {
            assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(1)) === "pdf"; }, 10000, 600), "[2] with its EPUB: the green dot");
            // Its mark's menu says what it opens, as the items list does.
            assert.ok(await wvT.waitFor(() => bibMarkOf(1) && bibMarkOf(1).getAttribute("data-wv-refs-kind") === "pdf", 8000, 100), "its mark in the PDF green too");
            const m = await bibMenu(1);
            // With its EPUB: the open buttons, the citation popup's (MJT 2026-11-26), each
            // named by its tooltip.
            // DEC-55 (1.3.8): the library button first, External Viewer after the three (no URL or
            // DOI on [2]: no View Online).
            assert.deepEqual(m.btns, [["library", "Show in " + userLibName() + " (this paper's library)"], ["tab", "Open in a new tab"], ["split", "Open in split view"], ["window", "Open in a new window"], ["viewer", "Open in external viewer"], ["copy-as", "Copy As"]], JSON.stringify(m));
            // The tooltips name the file too (MJT 2026-11-20, "Is the text of the tooltip
            // automatically adjusted in that case?").
            await openPopup();
            const ML = userLibName();
            assert.equal(plain(rowMark(rowFor(1)).getAttribute("title")), "In your libraries (" + ML + "), with an EPUB.");
            assert.equal(plain(bibMarkOf(1).getAttribute("title")), "In your libraries (" + ML + "), with an EPUB.\nCited on p. 1\nClick for its details and where to open it.");
        }
        finally { await wvT.erase(ep); }
        assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(1)) === "nopdf"; }, 10000, 600), "[2] without it: the blue dot again");
    });

    // ---- B2: marks beside the entries of the reference list -----------------

    const viewDoc = () => pv._iframeWindow.document;
    const bibMarks = () => Array.from(viewDoc().querySelectorAll(".pdfViewer > .wv-refs-marks .wv-refs-bibmark"));
    /** Entry i's box on screen (client px of the view's frame), from its PDF box. */
    async function entryBox(i) {
        const e = (await wv._wvRefsEntries(reader.itemID))[i];
        const b = e.rects[0];
        const pageView = pv._iframeWindow.PDFViewerApplication.pdfViewer._pages[b[0]];
        const r = Cu.waiveXrays(pageView.viewport.convertToViewportRectangle(Cu.cloneInto([b[1], b[2], b[3], b[4]], pv._iframeWindow)));
        const pr = pageView.div.getBoundingClientRect();
        // The page's border (pdf.js draws one around each page) is inside its box.
        const bl = parseFloat(pv._iframeWindow.getComputedStyle(pageView.div).borderLeftWidth) || 0;
        const bt = parseFloat(pv._iframeWindow.getComputedStyle(pageView.div).borderTopWidth) || 0;
        return { left: pr.left + bl + Math.min(r[0], r[2]), top: pr.top + bt + Math.min(r[1], r[3]), bottom: pr.top + bt + Math.max(r[1], r[3]), heightPt: Math.abs(b[4] - b[2]) };
    }
    // Red before the fix (G-20261220-10): the card opened at the mark's own bottom, over the reference's other lines.
    it("B2: a mark's menu opens under its reference, not over its lines", async function () {
        const marks = await wvT.waitFor(() => { const m = bibMarks(); return m.length ? m : null; }, 20000, 100);
        assert.isOk(marks, "fixture: marks on the page");
        const w = reader._window, pop = w.document.createXULElement("menupopup");
        const calls = [];
        pop.openPopupAtScreenRect = (...a) => { calls.push(a); };
        try {
            for (const m of marks) {
                calls.length = 0;
                wv._wvRefsMenuOpen(w.document, pop, m);
                assert.lengthOf(calls, 1, "opened once");
                const box = await entryBox(Number(m.getAttribute("data-wv-refs-entry")));
                const [, , top, , high] = calls[0], y = top + high - pv._iframeWindow.mozInnerScreenY;
                assert.isAtMost(top - pv._iframeWindow.mozInnerScreenY, m.getBoundingClientRect().top + 1, "with no room there, over its first");
                assert.isAtLeast(y, box.bottom - 1, "entry " + m.getAttribute("data-wv-refs-entry") + ": under its last line");
                assert.isAtMost(y, Math.max(box.bottom, m.getBoundingClientRect().bottom) + 40, "and close to it");
            }
        }
        finally { pop.remove(); }
    });

    /** The middle of entry i's first-line letters on screen (client px): its baseline + 0.33 x
     *  its type size, from the page's own text (pdf.js). */
    async function lettersMiddle(i) {
        const e = (await wv._wvRefsEntries(reader.itemID))[i];
        const b = e.rects[0];
        const iw = pv._iframeWindow;
        const app = Cu.waiveXrays(iw.PDFViewerApplication);
        const tc = Cu.waiveXrays(await Cu.waiveXrays(await app.pdfDocument.getPage(b[0] + 1)).getTextContent());
        const left = Math.min(b[1], b[3]), right = Math.max(b[1], b[3]), top0 = Math.max(b[2], b[4]), bot0 = Math.min(b[2], b[4]);
        let first = null;
        for (const it of tc.items) {
            const t = it.transform;
            if (!t || !String(it.str).trim()) continue;
            if (t[4] >= left - 2 && t[4] <= right && t[5] >= bot0 - 1 && t[5] <= top0 + 1 && (!first || t[5] > first[1])) first = [t[4], t[5], Math.hypot(t[2], t[3])];
        }
        if (!first) return null;
        const pageView = app.pdfViewer._pages[b[0]];
        const q = pageView.viewport.convertToViewportPoint(first[0], first[1] + 0.33 * first[2]);
        const bt = parseFloat(iw.getComputedStyle(pageView.div).borderTopWidth) || 0;
        return pageView.div.getBoundingClientRect().top + bt + q[1];
    }
    async function marksBesideEntries(label) {
        // Placed from the page's text once it is read (refs.ts, data-wv-refs-text).
        await wvT.waitFor(() => { const l = viewDoc().querySelector(".pdfViewer > .wv-refs-marks"); return l && l.getAttribute("data-wv-refs-text") === "1"; }, 5000, 50);
        // The marks follow their pages in the next animation frame (refs.ts refsPlaceSoon),
        // a frame a loaded machine can be late with: the dev.67 full suite read a mark at 305
        // px against its entry's 184 after the 400 ms the callers wait, and the spec passed
        // alone twice right after (2026-11-21). Wait (up to 3 s) for every mark to be beside its
        // entry, then assert where they are; a mark never placed still fails below. A loop,
        // not wvT.waitFor: entryBox is async, and a predicate returning a promise ends a waitFor
        // at once (test rules).
        for (const t0 = Date.now(); Date.now() - t0 < 3000;) {
            let placed = true;
            for (const m of bibMarks()) {
                const box = await entryBox(Number(m.getAttribute("data-wv-refs-entry")));
                const r = m.getBoundingClientRect();
                if (r.right > box.left + 1 || r.left <= box.left - 40) { placed = false; break; }
            }
            if (placed) break;
            await wvT.sleep(50);
        }
        for (const m of bibMarks()) {
            const i = Number(m.getAttribute("data-wv-refs-entry"));
            const box = await entryBox(i);
            const r = m.getBoundingClientRect();
            const cy = (r.top + r.bottom) / 2;
            assert.isAtMost(r.right, box.left + 1, label + ": mark " + i + " left of its entry (" + r.right + " vs " + box.left + ")");
            assert.isAbove(r.left, box.left - 40, label + ": mark " + i + " close to its entry");
            assert.ok(cy >= box.top - 2 && cy <= Math.min(box.bottom, box.top + 16), label + ": mark " + i + " at the entry's first line (" + cy + " in " + box.top + ".." + box.bottom + ")");
            // On the middle of its first line's letters, whatever the box (MJT 2026-11-20, "I
            // would like to get the vertical alignment on the text"): the fixture's boxes cover
            // an entry's two lines.
            const mid = await lettersMiddle(i);
            assert.ok(mid !== null, label + ": entry " + i + "'s first line found in the page's text");
            assert.approximately(cy, mid, 1, label + ": mark " + i + " on its letters' middle");
        }
    }

    // MJT 2026-11-20: "I would like to get a circle in front of all the references, so that I
    // can distinguish the ones that have been identified and the ones that haven't" -- green
    // with a PDF, blue without, an empty grey circle for one not in the library.
    it("B2: a mark in the margin beside every entry -- a green dot, a blue dot, a grey ring", async function () {
        const marks = await wvT.waitFor(() => { const m = bibMarks(); return m.length === 4 ? m : null; }, 15000, 100);
        assert.ok(marks, "four marks (" + bibMarks().length + ")");
        assert.deepEqual(marks.map(m => m.getAttribute("data-wv-refs-kind") + "@" + m.getAttribute("data-wv-refs-entry")), ["pdf@0", "nopdf@1", "web@2", "pdf@3"]);
        const cs = (m) => pv._iframeWindow.getComputedStyle(m).color;
        assert.deepEqual(marks.map(cs), ["rgb(95, 178, 54)", "rgb(64, 114, 229)", "rgb(170, 170, 170)", "rgb(95, 178, 54)"], "green, blue, grey, green");
        for (const m of marks) assert.ok(m.getAttribute("title") || m.getAttribute("aria-label"), "its words");
        // CHANGED ON PURPOSE (MJT 2026-12-03, ring card): the ring has its title, as the dots -- its
        // click shows its card, no link left to colour in Weavero's URL tip (which drew its words,
        // with no title, until then: "no native tooltip on the ring", "Click to look it up online").
        const xs = marks.map(m => { const q = m.getBoundingClientRect(); return Math.round(((q.left + q.right) / 2) * 10) / 10; });
        assert.isAtMost(Math.max(...xs) - Math.min(...xs), 0.5, "every dot in one column: " + xs.join(" "));
        assert.equal(plain(marks[2].getAttribute("title")), "Not found in your libraries.\nCited on p. 1\nClick to see where it is cited.", "[3]: what a click does");
        await marksBesideEntries("at the reader's zoom");
    });

    // MJT 2026-11-20 ("How is the horizontal alignment done between the circles and the
    // text?"): an RSC list's one-line boxes, 7.1 points high, had each dot 1.4 points under
    // the line's middle (a fixed 5 points under the box's top).
    it("B2: a mark's centre: a one-line box's middle, 5 points under a taller box's top; the same column with a badge", function () {
        wvT.method("_wvRefsMarkAnchor");
        const a = wv._wvRefsMarkAnchor([7, 310.5, 53, 510.6, 60.1], false);   // the RSC paper's entry 2
        assert.approximately(a[0], 310.5 - 8, 1e-9);
        assert.approximately(a[1], (53 + 60.1) / 2, 1e-9, "the one-line box's middle");
        const b = wv._wvRefsMarkAnchor([1, 90, 690, 400, 711], true);       // a box over two lines
        assert.approximately(b[0], 90 - 8, 1e-9, "the same column with a badge (MJT 2026-11-20, \"keep the horizontal alignment of the circles\")");
        assert.approximately(b[1], 711 - 5, 1e-9, "5 points under a taller box's top");
        // With the page's text (MJT 2026-11-20, "I would like to get the vertical alignment on
        // the text"): the first line's baseline + 0.33 x its size -- a 2026 paper's entry [29],
        // a 19.3-point box over two lines, baselines 561.2 and 549.7, 8.97-point type.
        const c = wv._wvRefsMarkAnchor([18, 54.8, 547.8, 449.3, 567.1], false, [[54.8, 561.2, 8.97], [73.2, 549.7, 8.97], [300, 600, 8.97]]);
        assert.approximately(c[1], 561.2 + 0.33 * 8.97, 1e-9, "the letters' middle on the first line");
        // A superscript at the line's start does not set the line.
        const e = wv._wvRefsMarkAnchor([1, 50, 700, 300, 712], false, [[50, 706, 6], [53, 702, 9.5]]);
        assert.approximately(e[1], 702 + 0.33 * 9.5, 1e-9, "the full-size text's line, not the superscript");
    });

    // MJT 2026-12-12 05:28, Agapov et al. 2014 (ACS Nano 8, 860), p. 866, the right column's
    // last entry, [18] "del Cerro, D. A.; Marín, Á. G.; Römer, ...": its dot sat 3.43 px over
    // its line while [1]-[17] were centred within 0.18 px. The "Á" is an A plus an acute drawn
    // as a glyph of its own, a pdf.js item at full size whose baseline is 1.815 points over the
    // line's (84.817 -> 86.632): the highest baseline in the box was the accent's. Items as
    // pdf.js gives them on that page ([x, baseline, size, end], PDF points).
    it("B2: a mark's centre: an accent drawn on its own over the first line does not lift it", function () {
        wvT.method("_wvRefsMarkAnchor");
        const S = 7.721;
        const text = [
            [301.606, 94.285, S, 319.434], [321.448, 94.285, S, 351.490],   // [17]'s last line, "faces. Langmuir"
            [301.605, 84.817, S, 372.744],                                   // "del Cerro, D. A.; Marín,"
            [375.080, 86.632, S, 378.940],                                   // the acute over the "Á" (U+0013 in its font)
            [374.683, 84.817, S, 485.139],                                   // "A. G.; Römer, G. R. B. E.; Pathiraj, B.;"
            [301.606, 75.860, S, 485.170], [301.606, 66.903, S, 420.296],   // its next lines
        ];
        const want = 84.817 + 0.33 * S;
        // One box per line (Zotero's usual), and one box over the whole entry.
        for (const box0 of [[6, 301.605, 82.9, 485.139, 91.0], [6, 301.605, 55.9, 485.170, 91.6]]) {
            const a = wv._wvRefsMarkAnchor(box0, false, text);
            assert.approximately(a[1], want, 1e-6, "the line's letters' middle, not the accent's (box " + box0.join(",") + ")");
            const l = wv._wvRefsMarkLine(box0, text);
            assert.approximately(l.base, 84.817, 1e-9, "the line's baseline");
            assert.approximately(l.x0, 301.605, 1e-9, "where the line starts");
            assert.approximately(l.x1, 485.139, 1e-9, "where the line ends");
        }
        // A line that is only a short raised piece still counts as a line: a box holding one
        // item reads it.
        const only = wv._wvRefsMarkAnchor([6, 375, 84, 380, 90], false, [[375.080, 86.632, S, 378.940]]);
        assert.approximately(only[1], 86.632 + 0.33 * S, 1e-9, "a lone item is its own line");
    });

    // MJT 2026-11-29, a 1959 JASA paper's two-column footnotes: "The circles are crowded" --
    // each box set its own x (a first line indented after its number, a box over the
    // continuation lines, a box starting after a superscript: three x's in one column), and the
    // right column's dots, 8 points left of it in an 8-point gutter, sat on the left column's
    // line ends. He chose the "column-aware lane" (lib/ref-mark-lanes.ts wvRefMarkLanes). Made-up pages in PDF
    // points, the JASA page's geometry.
    it("B2: lanes -- one column of marks per printed column, a narrow gutter's dots centred and fitted, no two marks on one spot", function () {
        wvT.method("_wvRefsMarkLanes");
        const lanes = (marks, text) => wv._wvRefsMarkLanes(marks, text);
        // Left column: text from 30 (continuation lines) or 38 (a first line after its
        // number) to 259. Right column from 268 (continuation) or 276; a 9-point gutter.
        const L1 = { box0: [0, 38, 100, 250, 108], y: 104.6 };        // one line, after its number
        const L2 = { box0: [0, 30, 86, 251, 98], y: 94.6 };           // a box over two lines
        const L3 = { box0: [0, 42, 78, 200, 84], y: 80.6 };           // a box after a superscript
        const R1 = { box0: [0, 276, 100, 500, 108], y: 104.6 };
        const R2 = { box0: [0, 268, 86, 500, 98], y: 94.6 };
        const text = [
            [38, 102, 8, 250], [30, 92, 8, 259], [30, 84, 8, 251], [42, 78, 8, 200],
            [276, 102, 8, 500], [268, 92, 8, 500], [268, 84, 8, 480],
            // A label hanging 6 points left of the right column: not the left column's text.
            [262, 92, 6, 266],
        ];
        const noBadge = lanes([L1, L2, L3, R1, R2], text);
        for (const k of [0, 1, 2]) assert.approximately(noBadge[k].x, 30 - 8, 1e-9, "left column: one x, 8 points left of its leftmost box (" + k + ")");
        for (const k of [0, 1, 2]) assert.equal(noBadge[k].s, 6, "left column: full size (the page's margin is no gutter)");
        assert.approximately(noBadge[3].x, noBadge[4].x, 1e-9, "right column: one x");
        assert.approximately(noBadge[3].x, (259 + 268) / 2, 1e-9, "right column: centred in the 9-point gutter, the hanging label ignored");
        assert.equal(noBadge[3].s, 6, "no badge: a 6-point dot fits a 9-point gutter");
        // A badge in the right column: that column's marks smaller until dot and badge fit.
        const withBadge = lanes([L1, L2, L3, Object.assign({ badge: true }, R1), R2], text);
        const s = withBadge[3].s;
        assert.isBelow(s, 6, "the right column made smaller");
        assert.equal(withBadge[4].s, s, "the whole column the same size");
        assert.equal(withBadge[0].s, 6, "the left column keeps its size");
        assert.isAtLeast(withBadge[3].x - s / 2, 259 + 0.5 - 1e-9, "the dot clears the left column's line ends");
        assert.isAtMost(withBadge[3].x + 0.9 * s, 268 - 0.5 + 1e-9, "its badge ends short of the right column's text");
        // Without the page's text (no gutter known): still one column each, 8 points left.
        const boxesOnly = lanes([L1, L2, L3, R1, R2]);
        assert.deepEqual(boxesOnly.map((p) => p.x), [22, 22, 22, 260, 260], "columns from the boxes alone");
        // A part starting mid-line (ref-list.ts boxesFrom) stays in its column.
        const mid = lanes([{ box0: [0, 50, 100, 500, 108], y: 104.6 }, { box0: [0, 300, 92, 500, 98], y: 94.6 }]);
        assert.deepEqual(mid.map((p) => p.x), [42, 42], "a mid-line part in its column");
        // Two parts sharing one box (no text map: both fall back on the parent's box): not on
        // one spot -- the first keeps the column, the second goes beside it, to its left.
        const B = [0, 30, 100, 250, 108];
        const twin = lanes([{ box0: B, y: 104.6 }, { box0: B, y: 104.6 }, { box0: [0, 30, 90, 250, 98], y: 94.6 }]);
        assert.approximately(twin[0].x, 22, 1e-9, "the first part in the column");
        assert.isAtLeast(twin[0].x - twin[1].x, twin[1].s, "the second part a dot or more to its left");
        assert.approximately(twin[2].x, 22, 1e-9, "the next entry back in the column");
    });

    /** A one-page "scan" (MJT 2026-11-29, Franz 1959 p.1080): its print drawn as ink (a bar per
     *  word from the baseline to the x-height, a stub to the cap height at its start) and, as an
     *  OCR program leaves it, the same words as hidden text (render mode 3) SCAN_OFF points under
     *  the print. A two-column numbered list under "References"; the right column starts under a
     *  short rule. `SCAN_ENTRIES`: [column, first line, second line]. */
    const SCAN_OFF = 2, SCAN_SIZE = 8;
    const SCAN_ENTRIES = [
        [0, "Adams, J., Brown, K. & Clark, L. 2016 Drop impact", "on a heated plate. J. Test Mech. 812, 101-120."],
        [0, "Davis, M. & Evans, P. 2019 Bubble entrapment", "beneath falling drops. Phys. Rev. Test 4, 053601."],
        [0, "Foster, R. 2021 Thin films on soft substrates.", "Annu. Rev. Test Fluid 53, 33-58."],
        [1, "Garcia, S., Hill, T. & Irwin, U. 2018 Splashing", "of ethanol drops. Exp. Test Fluids 59, 77."],
        [1, "Jones, A. T. 1920 Splashes as sources of sound.", "Science 52, 295-296."],
        [1, "Mallock, A. 1919 Sounds produced by drops falling", "on water. Proc. Roy. Soc. A 95, 138-143."],
    ];
    function scanPDF() {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const f = v => (Math.round(v * 100) / 100).toString();
        let c = "";
        // The print: ink, no text.
        const ink = (x, y, size, text) => {
            let at = x;
            for (const w of text.split(" ")) {
                const wd = 0.5 * size * w.length;
                c += "0 g " + f(at) + " " + f(y) + " " + f(wd) + " " + f(0.5 * size) + " re f\n";
                c += f(at) + " " + f(y) + " " + f(0.3 * size) + " " + f(0.7 * size) + " re f\n";
                at += wd + 0.3 * size;
            }
        };
        // The OCR layer: hidden words, SCAN_OFF points low.
        const hidden = (x, y, size, text) => { c += "BT 3 Tr /F1 " + size + " Tf " + f(x) + " " + f(y - SCAN_OFF) + " Td (" + esc(text) + ") Tj ET\n"; };
        const both = (x, y, size, text) => { ink(x, y, size, text); hidden(x, y, size, text); };
        both(60, 740, 12, "References");
        const colX = [60, 320], next = [712, 712];
        SCAN_ENTRIES.forEach(([col, l1, l2], i) => {
            const x = colX[col];
            let y = next[col];
            if (col === 1 && y === 712) c += "0.6 w " + f(x) + " " + f(y + 11) + " m " + f(x + 60) + " " + f(y + 11) + " l S\n";
            both(x, y, SCAN_SIZE, "[" + (i + 1) + "]");
            both(x + 16, y, SCAN_SIZE, l1);
            y -= SCAN_SIZE + 1.5;
            both(x + 16, y, SCAN_SIZE, l2);
            next[col] = y - SCAN_SIZE - 4;
        });
        const objs = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + c.length + " >>\nstream\n" + c + "endstream",
        ];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    // MJT 2026-11-29 ("circles vertically centred on their first line's letters (some look
    // slightly low)"), Franz 1959 p.1080: a scan whose hidden OCR text lies 1.4 to 2.2 points
    // under its print put every dot 2 points under its printed letters' middle -- the text was
    // all the marks read. Now the page's picture moves them (refs.ts refsInkShifts).
    it("B2: the printed baseline -- read off a strip of the page's picture; a page's marks move only when its lines agree", function () {
        wvT.method("_wvRefsInkPure");
        const { baseline, shifts } = wv._wvRefsInkPure();
        // A strip 20 x 12: the body (x-height) on rows 4-7, a stub to the cap height on rows
        // 2-3, a quarter of row 8 inked (descenders): the steepest fall between rows 7 and 8,
        // placed a tenth of a row lower by its neighbours' falls (0 above, 0.25 below).
        const W = 20, H = 12;
        const strip = (ink, paper) => {
            const a = new Array(W * H).fill(paper);
            for (let r = 4; r <= 7; r++) for (let c = 0; c < W; c++) a[r * W + c] = ink;
            for (let r = 2; r <= 3; r++) for (let c = 0; c < 3; c++) a[r * W + c] = ink;
            for (let c = 0; c < W; c += 4) a[8 * W + c] = ink;
            return a;
        };
        assert.approximately(baseline(strip(0, 255), W, H), 8.1, 1e-9, "the body's bottom edge");
        assert.approximately(baseline(strip(255, 30), W, H), 8.1, 1e-9, "the same, light on dark");
        assert.isNull(baseline(new Array(W * H).fill(255), W, H), "no ink, no baseline");
        const near = (a, b, what) => { assert.equal(a.length, b.length, what); a.forEach((v, k) => assert.approximately(v, b[k], 1e-9, what + " (" + k + ")")); };
        near(shifts([1.9, 2.1, 2.0, null], [8, 8, 8, 8]), [1.9, 2.1, 2.0, 2.0], "a scan's lines agree: each its own reading, one not read the median");
        near(shifts([0.1, -0.2, 0.0], [8, 8, 8]), [0, 0, 0], "a page whose text is its print stays");
        near(shifts([2.0, 2.1, 6.0], [8, 8, 8]), [2.0, 2.1, 2.1], "a reading far from the others takes the median");
        near(shifts([2.0, -2.0, -1.0, 3.0], [8, 8, 8, 8]), [0, 0, 0, 0], "lines that disagree move nothing");
        near(shifts([5, 5.2], [8, 8]), [0, 0], "more than 0.35 x the type size is another line's ink");
    });

    // A page not drawn yet is watched until it is (refs.ts _wvRefsInkWhenDrawn); its reader
    // closed meanwhile leaves a dead layer, which the watch must drop quietly -- refsvc.3 logged
    // "can't access dead object" every 150 ms after a tab with undrawn pages closed.
    it("B2: the wait for a page's picture ends quietly when its reader goes (a dead layer)", async function () {
        wvT.method("_wvRefsInkWhenDrawn");
        const seen = [];
        const l = { observe(m) { try { const t = String(m.message || m); if (/dead object|_wvRefsInkWhenDrawn/.test(t)) seen.push(t); } catch (e) {} } };
        Services.console.registerListener(l);
        try {
            const dead = { get isConnected() { throw new TypeError("can't access dead object"); } };
            const W = Zotero.getMainWindow();
            const pg = { renderingState: 0, div: W.document.createElementNS("http://www.w3.org/1999/xhtml", "div") };
            let called = 0;
            assert.doesNotThrow(() => wv._wvRefsInkWhenDrawn(dead, W, pg, () => { called++; return false; }), undefined, undefined, "the watch starts on a dead layer without a throw");
            await wvT.sleep(600);
            assert.equal(called, 0, "nothing read for a dead layer");
            assert.deepEqual(seen, [], "nothing in the console");
        }
        finally { Services.console.unregisterListener(l); }
    });

    it("B2: on a scan, each mark on its PRINTED first line's letters -- both columns, the top of a column under a rule", async function () {
        const parent = await article({ title: "WV-TEST references fixture, a scan", date: "2026", _first: "Tester" });
        let att = null, r = null;
        try {
            att = await importFile("wv-refs-scan", scanPDF(), { parentItemID: parent.id });
            r = await wvT.openReaderTab(att.id);
            assert.ok(r, "the scan opened");
            const v = await wvT.waitFor(() => {
                try { const x = Cu.waiveXrays(r._internalReader)._primaryView; return x && x._iframeWindow && x._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 1 ? x : null; } catch (e) { return null; }
            }, 30000);
            assert.ok(v, "its view");
            const iw = v._iframeWindow;
            const layer = () => iw.document.querySelector(".pdfViewer > .wv-refs-marks");
            assert.ok(await wvT.waitFor(() => { const l = layer(); return l && l.getAttribute("data-wv-refs-text") === "1" && l.querySelectorAll(".wv-refs-bibmark").length === SCAN_ENTRIES.length; }, 30000, 100),
                "a mark for each of the six entries, placed by the page's text");
            // Read off the page's picture once pdf.js has drawn it; then the next frame.
            await wvT.waitFor(() => { const b = layer().querySelector(".wv-refs-marks-page"); return b && b.getAttribute("data-wv-refs-ink") === "1"; }, 10000, 100);
            await wvT.sleep(300);
            const app = Cu.waiveXrays(iw.PDFViewerApplication);
            const tc = Cu.waiveXrays(await Cu.waiveXrays(await app.pdfDocument.getPage(1)).getTextContent());
            const pageView = app.pdfViewer._pages[0];
            const top = pageView.div.getBoundingClientRect().top + (parseFloat(iw.getComputedStyle(pageView.div).borderTopWidth) || 0);
            const yOf = (x, y) => top + Cu.waiveXrays(pageView.viewport.convertToViewportPoint(x, y))[1];
            const entries = await wv._wvRefsEntries(att.id, r);
            assert.equal(entries.length, SCAN_ENTRIES.length, "the list's six entries");
            for (const m of layer().querySelectorAll(".wv-refs-bibmark")) {
                const i = Number(m.getAttribute("data-wv-refs-entry"));
                const n = /^\s*\[(\d+)\]/.exec(String(entries[i].text || ""));
                assert.ok(n, "entry " + i + " starts with its number: " + entries[i].text);
                // Its number's hidden text: the first line's text baseline, SCAN_OFF under the print.
                const t = Array.from(tc.items).find((it) => String(it.str).trim() === "[" + n[1] + "]");
                assert.ok(t, "[" + n[1] + "] in the page's text");
                const x = t.transform[4], textBase = t.transform[5];
                const printed = yOf(x, textBase + SCAN_OFF + 0.33 * SCAN_SIZE), byText = yOf(x, textBase + 0.33 * SCAN_SIZE);
                assert.isAbove(byText - printed, 1.5, "fixture: [" + n[1] + "]'s hidden text sits under its print");
                const q = m.getBoundingClientRect(), cy = (q.top + q.bottom) / 2;
                const col = SCAN_ENTRIES[Number(n[1]) - 1][0] ? "right" : "left";
                assert.approximately(cy, printed, 1, "[" + n[1] + "] (" + col + " column): its mark on its printed letters' middle (" + cy.toFixed(2) + " px; the text's would be " + byText.toFixed(2) + ")");
            }
            assert.equal(layer().querySelector(".wv-refs-marks-page").getAttribute("data-wv-refs-ink"), "1", "the page's picture read");
        }
        finally {
            try { if (r) wvT.closeReaderTab(r); } catch (e) {}
            await wvT.sleep(500);
            try { ZT.select(reader.tabID); } catch (e) {}
            await wvT.erase(att, parent);
            await wvT.sleep(300);
        }
    });

    // MJT 2026-11-24, "The circles first appeared at a position, then shifted up. Why?": a mark
    // was drawn where its entry's box in the structure data put it, then moved onto its first
    // line's letters once pdf.js had read the page's text. Now it stays hidden (visibility) until
    // the page has placed it (refs.ts _wvRefsMarksPage). A fresh copy of the fixture (its pages'
    // text not read yet) is opened with a layer around _wvRefsMarksDrawIn that records, for that
    // copy's views, each mark's place at the first moment it is visible: right after the draw
    // (what it left on screen), then at every change in the marks' layer.
    /** Open a fresh copy of the fixture, `wrap(orig, reader, view, ...rest)` standing for
     *  _wvRefsMarksDrawIn on its views; `fn(reader)`; then close and erase it. */
    async function withFreshCopy(name, wrap, fn, pdf) {
        const parent = await article({ title: "WV-TEST references fixture, " + name, date: "2026", _first: "Tester" });
        let att = null, r = null;
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsMarksDrawIn");
        const orig = wv._wvRefsMarksDrawIn;
        try {
            att = await importFile("wv-refs-" + name, pdf || fixturePDF(), { parentItemID: parent.id });
            const attID = att.id;
            wv._wvRefsMarksDrawIn = function (rd, v, ...rest) {
                if (!rd || rd.itemID !== attID) return orig.call(this, rd, v, ...rest);
                return wrap.call(this, orig, rd, v, ...rest);
            };
            r = await wvT.openReaderTab(att.id);
            assert.ok(r, "the fresh copy opened");
            await fn(r);
        }
        finally {
            if (own) wv._wvRefsMarksDrawIn = orig;
            else delete wv._wvRefsMarksDrawIn;
            try { if (r) wvT.closeReaderTab(r); } catch (e) {}
            await wvT.sleep(500);
            try { ZT.select(reader.tabID); } catch (e) {}
            await wvT.erase(att, parent);
            await wvT.sleep(300);
        }
    }
    /** Watch the marks layer a draw of `v` left: `seen.first` each mark's place the first time
     *  it is visible (its style, and its centre in its page box), `seen.ms` when, after the draw. */
    function watchMarks(seen, v) {
        const W = v._iframeWindow;
        const layer = W.document.querySelector(".pdfViewer > .wv-refs-marks");
        if (!layer || layer === seen.layer) return;
        Object.assign(seen, { layer, first: new Map(), drawn: performance.now(), log: seen.log || [] });
        const was = new Map();
        const record = () => {
            for (const m of layer.querySelectorAll(".wv-refs-bibmark")) {
                const k = m.getAttribute("data-wv-refs-entry");
                // `seen.log`, over every layer of the view: each change of what is seen of a mark.
                const now = W.getComputedStyle(m).visibility === "visible" ? m.style.left + " | " + m.style.top : "hidden";
                if (was.get(m) !== now) { was.set(m, now); seen.log.push([k, now, Math.round(performance.now() - seen.drawn)]); }
                if (!seen.first.has(k) && W.getComputedStyle(m).visibility === "visible") seen.first.set(k, Object.assign(markPlace(m), { ms: performance.now() - seen.drawn }));
            }
        };
        record();
        new W.MutationObserver(record).observe(layer, Cu.cloneInto({ subtree: true, attributes: true }, W));
    }
    function markPlace(m) {
        const r = m.getBoundingClientRect(), b = m.closest(".wv-refs-marks-page").getBoundingClientRect();
        return { left: m.style.left, top: m.style.top, x: (r.left + r.right) / 2 - b.left, y: (r.top + r.bottom) / 2 - b.top };
    }

    it("B2: a mark shows once, where it stays: hidden until its page's text has placed it", async function () {
        const seen = { layer: null, first: new Map(), drawn: 0 };
        await withFreshCopy("shown-once", /** @this {any} */ function (orig, rd, v, ...rest) {
            const out = orig.call(this, rd, v, ...rest);
            try { watchMarks(seen, v); } catch (e) {}
            return out;
        }, async () => {
            assert.ok(await wvT.waitFor(() => seen.layer && seen.layer.isConnected && seen.layer.getAttribute("data-wv-refs-text") === "1"
                && seen.layer.querySelectorAll(".wv-refs-bibmark").length === 4, 30000, 50), "the fresh copy's four marks, its page's text read");
            await wvT.sleep(200);
            const W = seen.layer.ownerDocument.defaultView;
            for (const m of seen.layer.querySelectorAll(".wv-refs-bibmark")) {
                const k = m.getAttribute("data-wv-refs-entry");
                assert.equal(W.getComputedStyle(m).visibility, "visible", "mark " + k + " shown");
                const f = seen.first.get(k), now = markPlace(m);
                assert.ok(f, "mark " + k + ": its first visible moment recorded");
                const what = "mark " + k + " first shown where it stays (" + JSON.stringify(f) + " -> " + JSON.stringify(now) + ")";
                assert.deepEqual([f.left, f.top], [now.left, now.top], what);
                assert.approximately(f.x, now.x, 0.05, what);
                assert.approximately(f.y, now.y, 0.05, what);
            }
        });
    });

    // MJT 2026-12-22, a scan's first load: "I see the circles first appear at one position and then
    // shortly after, move to their final position. Can you avoid this jumping and flickering?" Until
    // 1.4.0-dev.104 every mark was shown 400 ms after the draw, wherever it stood; the page's text or
    // its picture, later on a long scan and always on a page scrolled to, then moved it.
    /** What was seen of the marks (watchMarks' log): each one shown once, at one place, `n` of them. */
    function shownOnce(seen, n) {
        const by = new Map();
        for (const [k, at, ms] of seen.log) { if (!by.has(k)) by.set(k, []); by.get(k).push([at, ms]); }
        assert.equal(by.size, n, "the marks seen");
        for (const [k, l] of by) {
            const from = l.findIndex(([at]) => at !== "hidden");
            assert.isAtLeast(from, 0, "mark " + k + " is shown");
            assert.lengthOf(l.slice(from), 1, "mark " + k + " shown once, at one place: " + JSON.stringify(l));
        }
    }
    it("B2: a mark shows once: the page's text late (1.2 s), it waits and then stays", async function () {
        const seen = { layer: null };
        await withFreshCopy("late-text", /** @this {any} */ function (orig, rd, v, ...rest) {
            const W = v._iframeWindow;
            let pd = null;
            try { pd = Cu.waiveXrays(W.PDFViewerApplication).pdfDocument; } catch (e) {}
            const get = pd && pd.getPage;
            if (pd) pd.getPage = Cu.exportFunction((n) => new W.Promise(Cu.exportFunction((ok) => { setTimeout(() => ok(get.call(pd, n)), 1200); }, W)), W);
            let out;
            try { out = orig.call(this, rd, v, ...rest); }
            finally { if (pd) delete pd.getPage; }
            try { watchMarks(seen, v); } catch (e) {}
            return out;
        }, async () => {
            assert.ok(await wvT.waitFor(() => seen.layer && seen.layer.getAttribute("data-wv-refs-text") === "1", 30000, 50), "the page's text read");
            await wvT.sleep(800);   // fixed-wait: a late move would show
            shownOnce(seen, 4);
            assert.isAtLeast(Math.min(...Array.from(seen.first.values(), (f) => f.ms)), 1000, "fixture: the text came late");
        });
    });

    it("B2: a mark shows once: a scan's picture late (1.2 s), it waits and then stays on the print", async function () {
        const seen = { layer: null }, own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsMarkInk"), ink = wv._wvRefsMarkInk;
        let t0 = 0;
        /** @this {any} */
        wv._wvRefsMarkInk = function (...a) { return t0 && performance.now() - t0 > 1200 ? ink.apply(this, a) : null; };
        try {
            await withFreshCopy("late-picture", /** @this {any} */ function (orig, rd, v, ...rest) {
                t0 = t0 || performance.now();
                const out = orig.call(this, rd, v, ...rest);
                try { watchMarks(seen, v); } catch (e) {}
                return out;
            }, async () => {
                assert.ok(await wvT.waitFor(() => { const b = seen.layer && seen.layer.querySelector(".wv-refs-marks-page"); return b && b.getAttribute("data-wv-refs-ink") === "1"; }, 30000, 50), "the page's picture read");
                await wvT.sleep(800);   // fixed-wait: a late move would show
                shownOnce(seen, SCAN_ENTRIES.length);
            }, scanPDF());
        }
        finally { if (own) wv._wvRefsMarkInk = ink; else delete wv._wvRefsMarkInk; }
    });

    it("B2: a mark shows once: the list replaced, the marks unchanged keep element and place, only the others are drawn", async function () {
        const seen = { layer: null };
        let args = null, ours = null, late = 0;
        await withFreshCopy("list-replaced", /** @this {any} */ function (orig, rd, v, marks, ...rest) {
            // Once the list is replaced, only the lists of this case are drawn: the reader drew its own again on a slow computer, and the
            // second mark stood where it was (2027-01-01).
            if (ours && !ours.has(marks)) { late++; return undefined; }
            args = [rd, v, marks, ...rest];
            const out = orig.call(this, rd, v, marks, ...rest);
            try { watchMarks(seen, v); } catch (e) {}
            return out;
        }, async () => {
            const all = () => Array.from(seen.layer.ownerDocument.querySelectorAll(".wv-refs-marks .wv-refs-bibmark"));
            const visible = (m) => m.ownerDocument.defaultView.getComputedStyle(m).visibility === "visible";
            assert.ok(await wvT.waitFor(() => seen.layer && all().length === 4 && all().every(visible), 30000, 50), "the four marks, shown");
            await wvT.sleep(300);   // fixed-wait: the page's own redraws, if any, are over
            const old = all(), at = old.map((m) => [m.style.left, m.style.top]);
            // The same list read another way: the second entry's box a line lower, the third's bounds
            // 3 points off (the same first line), the last entry not there, the first one's answer changed.
            const [rd, v, marks, ...rest] = args;
            const moved = (r, dx, dy) => Object.assign({}, r, { entry: Object.assign({}, r.entry, { rects: [r.entry.rects[0].map((n, k) => (k === 0 ? n : k % 2 ? n + dx : n + dy))].concat(r.entry.rects.slice(1)) }) });
            const list = [Object.assign({}, marks[0], { hit: marks[0].hit ? null : marks[1].hit }), moved(marks[1], 0, -14), moved(marks[2], -1.5, 1)];
            const less = list.slice(0, 2);
            ours = new Set([list, less]);
            wv._wvRefsMarksDrawIn(rd, v, list, ...rest);
            const now = all();
            assert.lengthOf(now, 3, "the new list's marks");
            assert.isTrue(now[0] === old[0] && now[2] === old[2], "the first and the third keep their element");
            assert.isTrue(visible(now[0]) && visible(now[2]), "and are not hidden meanwhile");
            assert.notEqual(now[0].getAttribute("data-wv-refs-ids"), marks[0].hit ? marks[0].hit.ids.join(",") : "", "the first shows its new answer");
            assert.isFalse(old[3].isConnected, "the entry gone: its mark too");
            assert.ok(await wvT.waitFor(() => all().every(visible), 15000, 50), "the second shown");
            await wvT.sleep(800);   // fixed-wait: a late move would show
            const end = all().map((m) => [m.style.left, m.style.top]);
            assert.deepEqual([end[0], end[2]], [at[0], at[2]], "their place too");
            assert.notDeepEqual(end[1], at[1], "the second where its entry is now");
            // A click on a kept mark acts for the reader that drew last, not for the one that made the mark.
            const other = Object.create(rd, { tabID: { value: "wv-test-other", writable: true } });
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsMenu"), menu = wv._wvRefsMenu, got = [];
            wv._wvRefsMenu = (r) => { got.push(r === other ? "other" : r === rd ? "first" : "?"); };
            const click = (m) => { const W = v._iframeWindow; m.dispatchEvent(new W.MouseEvent("click", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, W))); };
            try {
                assert.notEqual(all()[1].getAttribute("data-wv-refs-kind"), "web", "fixture: a mark with a menu");
                wv._wvRefsMarksDrawIn(other, v, list, ...rest);
                click(all()[1]);
                wv._wvRefsMarksDrawIn(rd, v, less, ...rest);
                click(all()[1]);
            }
            finally { if (own) wv._wvRefsMenu = menu; else delete wv._wvRefsMenu; }
            assert.deepEqual(got, ["other", "first"]);
            if (late) this.test.title += " [the reader's own list, drawn again meanwhile: " + late + "]";
        });
    });

    // ... and a page whose text never comes keeps no mark hidden: its marks show where the
    // entry's box puts them after a time-out (refs.ts MARK_WAIT_MAX_MS, 10 s; shortened here).
    // pdf.js's getPage answers nothing to the draw's own read of the page.
    it("B2: a page whose text never comes shows its marks after the time-out, where the box puts them -- none lost", async function () {
        const waitMs = typeof wv._wvRefsMarkWaitMs === "function" ? wv._wvRefsMarkWaitMs : wvT.absent("_wvRefsMarkWaitMs");
        assert.isAtLeast(waitMs.call(wv), 5000, "a slow page keeps the time to draw");
        wv._wvRefsMarkWaitMs = () => 1000;
        const seen = { layer: null, first: new Map(), drawn: 0, atDraw: new Map() };
        try { await withFreshCopy("no-text", /** @this {any} */ function (orig, rd, v, ...rest) {
            const W = v._iframeWindow;
            let pd = null;
            try { pd = Cu.waiveXrays(W.PDFViewerApplication).pdfDocument; } catch (e) {}
            if (pd) pd.getPage = Cu.exportFunction(() => W.Promise.race(Cu.cloneInto([], W)), W);
            let out;
            try { out = orig.call(this, rd, v, ...rest); }
            finally { if (pd) delete pd.getPage; }
            try {
                const was = seen.layer;
                watchMarks(seen, v);
                if (seen.layer && seen.layer !== was) {
                    seen.atDraw = new Map();
                    for (const m of seen.layer.querySelectorAll(".wv-refs-bibmark")) seen.atDraw.set(m.getAttribute("data-wv-refs-entry"), [m.style.left, m.style.top]);
                }
            } catch (e) {}
            return out;
        }, async () => {
            assert.ok(await wvT.waitFor(() => seen.layer && seen.layer.isConnected && seen.layer.querySelectorAll(".wv-refs-bibmark").length === 4 && seen.first.size === 4, 30000, 50),
                "the fresh copy's four marks, all shown (" + (seen.first ? seen.first.size : 0) + ")");
            assert.notOk(seen.layer.getAttribute("data-wv-refs-text"), "fixture: the page's text never came");
            for (const [k, f] of seen.first) {
                assert.isAtLeast(f.ms, 900, "mark " + k + " hidden until the time-out (" + Math.round(f.ms) + " ms)");
                assert.deepEqual([f.left, f.top], seen.atDraw.get(k), "mark " + k + " shown where the entry's box put it");
            }
        }); }
        finally { delete wv._wvRefsMarkWaitMs; }
    });

    it("B2: the marks follow a zoom", async function () {
        const viewer = pv._iframeWindow.PDFViewerApplication.pdfViewer;
        const was = viewer.currentScale;
        assert.equal(bibMarks().length, 4, "the four marks");
        try {
            viewer.currentScale = was * 1.8;
            await wvT.waitFor(() => Math.abs(viewer.currentScale - was * 1.8) < 0.01, 5000, 50);
            await wvT.sleep(500);
            await marksBesideEntries("zoomed in");
        }
        finally { viewer.currentScale = was; await wvT.sleep(400); }
        await marksBesideEntries("back");
    });

    // MJT 2026-11-19: after Open Beside This Paper the citing paper's side
    // narrowed and the ● beside an entry sat mid-line. At a fixed zoom a
    // narrower view re-centres the page by layout alone, with no style change
    // -- and a style change was all the marks' page boxes followed up to
    // 1.1.1-refs.5 (refs.ts _wvRefsMarksDrawIn). The page at half the view's
    // width, the view narrowed to three quarters: the page moves left by an
    // eighth of the view, the marks must too.
    it("B2: the marks stay beside their entries when the view narrows (the page re-centred by layout alone)", async function () {
        const iw = pv._iframeWindow;
        const viewer = iw.PDFViewerApplication.pdfViewer;
        const frame = pv._iframe || iw.frameElement;
        assert.ok(frame, "the PDF view's frame element");
        const was = viewer.currentScaleValue;
        const wasWidth = frame.style.width;
        const page = () => viewer._pages[1].div;
        const w0 = iw.innerWidth;
        assert.equal(bibMarks().length, 4, "the four marks");
        try {
            // A fixed zoom (a number: pdf.js rescales only a named one on a
            // resize), the page well inside the view, so it is centred.
            const unit = viewer._pages[1].viewport.width / viewer.currentScale;
            viewer.currentScale = Math.max(0.2, (w0 * 0.5) / unit);
            await wvT.waitFor(() => Math.abs(page().offsetWidth - w0 * 0.5) < 20, 5000, 50);
            await wvT.sleep(400);
            await marksBesideEntries("at a fixed zoom");
            const left0 = page().offsetLeft;
            frame.style.width = Math.round(w0 * 0.75) + "px";
            assert.ok(await wvT.waitFor(() => iw.innerWidth < w0 * 0.8 && page().offsetLeft < left0 - 20, 5000, 50),
                "fixture: the view narrowed and the page moved left (" + iw.innerWidth + " px wide, the page at " + page().offsetLeft + " from " + left0 + ")");
            await wvT.sleep(400);
            await marksBesideEntries("the view narrowed");
            frame.style.width = wasWidth || "100%";
            assert.ok(await wvT.waitFor(() => iw.innerWidth > w0 - 5 && page().offsetLeft > left0 - 5, 5000, 50), "fixture: the view wide again");
            await wvT.sleep(400);
            await marksBesideEntries("the view wide again");
        }
        finally {
            frame.style.width = wasWidth || "100%";
            viewer.currentScaleValue = was;
            await wvT.sleep(500);
        }
        await marksBesideEntries("back");
    });

    it("B2: none in Reading Mode, none with the setting off; back after", async function () {
        wv._wvReadingModeActive = () => true;
        try {
            wv._wvRefsMarksDraw(reader);
            assert.equal(bibMarks().length, 0, "Reading Mode: no mark on the page view under it");
            assert.notOk(viewDoc().querySelector(".wv-refs-marks"), "nor their layer");
        }
        finally { delete wv._wvReadingModeActive; }
        wv._wvRefsMarksDraw(reader);
        assert.equal(bibMarks().length, 4, "Reading Mode off: back");
        await wvT.withPref("weavero.referencesBibliographyMarks", false, async () => {
            assert.ok(await wvT.waitFor(() => bibMarks().length === 0, 5000, 50), "the setting off: gone at once");
        });
        assert.ok(await wvT.waitFor(() => bibMarks().length === 4, 5000, 50), "the setting on: back");
    });

    // ---- the menu's buttons (MJT 2026-11-26: Show in Library's submenu opened over the grid's
    // right column -- "Probably better adopt the same design as the one appearing on the
    // references in the text"; his pick, "Card + buttons, rows kept"): the card, its library
    // names showing each copy, the citation popup's icon buttons at its foot on the end side
    // (New Tab, Split View, New Window with a PDF or EPUB, Show in Library without one, then
    // Copy As), the popup's own entries in a menugroup (Firefox's context-menu navigation row);
    // then the cited item's attachments and notes. They replaced the 2 x 2 grid of words (MJT
    // 2026-11-22). Pointer moves and clicks are scripted events on the buttons (Gecko's menu
    // code takes a scripted mousemove, mousedown and mouseup as a pointer's; the trusted
    // pointer of windowUtils.sendMouseEvent is gone on Zotero 11), keys are trusted (the text
    // input processor: the popup manager takes no scripted key).

    /** The open menu's buttons, in order. */
    // The button row is the menu's own child, or in the card's half of the row the column of
    // places stands in (refs.ts _wvRefsCardCites, plan row AC): looked for anywhere in the menu.
    const btnsOf = (menu) => Array.from(menu.querySelectorAll("menugroup.wv-refs-btn-row > *"));
    const actOf = (el) => el.getAttribute("data-wv-refs-act");
    /** The menu's children as a list of kinds: the card, the button row, the column of places
     *  ("col", beside the card: the row holding them is read as its parts), separators, captions
     *  by their words, entries. */
    const menuKindOf = (el) => el.classList.contains("wv-refs-card") ? "card" : el.localName === "menugroup" ? (el.classList.contains("wv-refs-btn-row") ? "btns" : el.classList.contains("wv-refs-cites-col") ? "col" : "row")
        : el.localName === "menuseparator" ? "-" : el.localName === "menucaption" ? "cap:" + el.getAttribute("label") : el.localName + ":" + (actOf(el) || "?");
    const shapeOf = (menu) => Array.from(menu.children).flatMap(el => el.localName === "menugroup" && el.classList.contains("wv-refs-top")
        ? Array.from(el.children).flatMap(h => h.classList.contains("wv-refs-top-main") ? Array.from(h.children).flatMap(kindsOf) : kindsOf(h))
        : kindsOf(el));
    /** An element's kinds: the card holds its button row since cardbtn140 (MJT 2026-12-20 20:08,
     *  right under the reference), read as "btns" right after "card". */
    const kindsOf = (el) => el.classList.contains("wv-refs-card") && el.querySelector(":scope > menugroup.wv-refs-btn-row") ? ["card", "btns"] : [menuKindOf(el)];
    /** Entry k's places as the column of its card names them ("p. 1", "p. 1 (2)" ...). */
    const placeLabels = (k) => {
        const row = wv._wvRefsDocRows(reader).rows.find(r => r.i === k);
        const seen = new Map();
        return ((row && row.entry.cites) || []).map(c => { const n = (seen.get(c.page) || 0) + 1; seen.set(c.page, n); return "p. " + c.label + (n > 1 ? " (" + n + ")" : ""); });
    };
    /** Mark k's menu (beside entry k of the list), on screen. `rtl`: laid out right to left, as
     *  under a right-to-left locale -- set before it opens (a direction changed on an open
     *  popup closes it, measured 2026-11-22). */
    async function openMarkMenu(k, rtl) {
        const m = bibMarks().find(x => x.getAttribute("data-wv-refs-entry") === String(k));
        assert.ok(m, "a mark beside entry " + k);
        // A menu left up (a test that failed before its hidePopup, run os1): the click below
        // would only close it. Closed first.
        const left = win.document.getElementById("wv-refs-menu");
        if (left && left.state !== "closed") {
            try { left.hidePopup(); } catch (e) {}
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 20), "fixture: no menu left up");
        }
        const iw = pv._iframeWindow;
        if (rtl) {
            const o = wv._wvRefsMenuOpen;
            wv._wvRefsMenuOpen = function (d, p, ...rest) { p.style.direction = "rtl"; return o.call(this, d, p, ...rest); };
        }
        try { m.dispatchEvent(new iw.MouseEvent("click", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, iw))); }
        finally { if (rtl) delete wv._wvRefsMenuOpen; }
        const menu = await wvT.waitFor(() => { const x = win.document.getElementById("wv-refs-menu"); return x && x.state === "open" ? x : null; }, 5000, 20);
        assert.ok(menu, "mark " + k + ": its menu on screen");
        await wvT.sleep(100);
        return menu;
    }
    const menuGone = () => wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 20);
    const activeIn = (menu) => Array.from(menu.querySelectorAll("[_moz-menuactive]")).map(el => actOf(el) || el.getAttribute("data-wv-refs-copy") || el.localName);
    function pointer(el, types) {
        const r = el.getBoundingClientRect();
        for (const type of types) el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    }
    /** The highlight once it stops moving: Left / Right may take a few tries in the first
     *  moments after the menu opens (refs.ts refsGridKey). */
    async function settled(menu) {
        let last = "", same = 0;
        for (let i = 0; i < 25 && same < 4; i++) {
            await wvT.sleep(50);
            const now = activeIn(menu).join("+");
            same = now === last ? same + 1 : 0;
            last = now;
        }
        return last;
    }
    /** A trusted key in the main window. */
    function key(k) {
        const Cc = Components.classes, Ci = Components.interfaces;
        const t = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
        if (!t.beginInputTransactionForTests(win)) throw new Error("text input processor busy");
        const codes = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27 };
        const ev = new win.KeyboardEvent("", { key: k, code: k, keyCode: codes[k] });
        t.keydown(ev);
        t.keyup(ev);
    }
    /** The buttons' geometry: icon-only, their words in a tooltip, side by side on one line, under
     *  the card, the last at the row's end side (left, right to left). */
    function rowGeometry(menu, label, rtl) {
        const btns = btnsOf(menu);
        const R = btns.map(b => b.getBoundingClientRect());
        const row = menu.querySelector("menugroup.wv-refs-btn-row").getBoundingClientRect();
        const card = menu.querySelector(".wv-refs-card");
        for (const b of btns) {
            // DEC-55 (1.3.8): the library button ("My Library", "+N ▾") shows its words, at
            // the line's start; refs-card-buttons.spec.js holds its look.
            if (actOf(b) === "library" || actOf(b) === "libraries") {
                assert.ok(String(b.getAttribute("tooltiptext") || "").trim(), label + ": " + actOf(b) + "'s words in its tooltip");
                continue;
            }
            // Icon-only buttons, except Copy As, which reads "Copy As ▾" since DEC-50 (MJT 2026-12-11 22:10,
            // "(wildcard) The button reads 'Copy As ▾'; no heading in the menu"; refs-menu-children.spec.js).
            if (actOf(b) === "copy-as") {
                const shown = Array.from(b.querySelectorAll(":scope > :is(.menu-text, .menu-highlightable-text)")).filter(t => win.getComputedStyle(t).display !== "none" && t.getBoundingClientRect().width > 0);
                assert.lengthOf(shown, 1, label + ": Copy As shows its words, once");
            }
            for (const sel of (actOf(b) === "copy-as" ? [".menu-accel"] : [".menu-text", ".menu-accel"])) {
                const t = b.querySelector(":scope > " + sel);
                if (t) assert.equal(win.getComputedStyle(t).display, "none", label + ": " + actOf(b) + " shows no " + (sel === ".menu-text" ? "words" : "accelerator"));
            }
            const ic = b.querySelector(":scope > .menu-icon");
            assert.ok(ic && Math.abs(ic.getBoundingClientRect().width - 16) < 0.5, label + ": " + actOf(b) + " shows its 16-px icon");
            assert.ok(String(b.getAttribute("tooltiptext") || "").trim(), label + ": " + actOf(b) + "'s words in its tooltip");
        }
        for (let i = 1; i < R.length; i++) {
            assert.approximately(R[i].top, R[0].top, 0.5, label + ": on one line");
            if (rtl) assert.ok(R[i].right <= R[i - 1].left + 0.5, label + ": side by side, right to left");
            else assert.ok(R[i].left >= R[i - 1].right - 0.5, label + ": side by side");
        }
        // In the card, right under the reference's lines and above its abstract (cardbtn140, MJT
        // 2026-12-20 20:08: "just below the reference information").
        if (card) {
            const ref = card.querySelector(":scope > .wv-refs-card-ref"), abs = card.querySelector(":scope > .wv-refs-card-abs");
            const rowEl = menu.querySelector("menugroup.wv-refs-btn-row");
            assert.strictEqual(rowEl.parentNode, card, label + ": the row in the card");
            assert.strictEqual(rowEl.previousElementSibling, ref, label + ": right after the reference's lines");
            assert.ok(R[0].top >= ref.getBoundingClientRect().bottom - 0.5, label + ": under the reference");
            if (abs) assert.ok(row.bottom <= abs.getBoundingClientRect().top + 0.5, label + ": above the abstract");
        }
        const last = R[R.length - 1];
        const gap = rtl ? last.left - row.left : row.right - last.right;
        assert.isAtMost(gap, 8, label + ": the last button at the row's end side (" + gap + " px from it)");
        return R;
    }

    it("B2: a click on a mark opens the card with the citation popup's buttons at its foot -- New Tab, Split View, New Window, Copy As -- then the cited item's attachments", async function () {
        // [1]'s PDF is open since "Tab opens the cited PDF ..." and the Split tests: its buttons'
        // own words are asserted here, so not open (run os1: "Go to the open tab").
        await closeCitedTabs();
        const menu = await openMarkMenu(0);
        // [1]'s attachments under the buttons and their caption, every one (MJT 2026-12-02):
        // its PDF first (Zotero's best, a row with the reader's buttons at its end since
        // 2026-12-03), then its graphical abstract (refs-menu-children.spec.js: the cited
        // item's attachments and notes).
        // Where the paper cites [1] (backrefs, MJT 2026-12-02; refs-cites.spec.js), as a column
        // beside the card (plan row AC): the fixture's "[1]" and "[1, 2, 3, 4]", both on page 1.
        // DEC-43 Q2 revised (MJT 2026-12-20 12:14, "Right-click menus only"): no "Report a Problem with
        // This Reference…" in the card a click on a mark opens (refs-report.spec.js has the right-clicks').
        assert.deepEqual(shapeOf(menu), ["card", "btns", "col", "-", "cap:Attachments", "row", "menuitem:child"], "the card and its buttons, the column of places beside them, then the PDF's and the picture's rows under their caption; no report entry");
        const places = Array.from(menu.querySelectorAll("menugroup.wv-refs-cites-col menuitem[data-wv-refs-act='cited-at']")).map(i => i.getAttribute("label"));
        assert.deepEqual(places, placeLabels(0), "[1]'s places, one line each");
        assert.equal(places[0], "p. 1", "[1] cited on page 1");
        assert.isNull(menu.querySelector("menugroup.wv-refs-cites-row"), "no \"Cited on p.\" line besides");
        assert.deepEqual(Array.from(menu.querySelectorAll(':scope > [data-wv-refs-act="child"], :scope > menugroup.wv-refs-att-row > [data-wv-refs-act="child"]')).map(r => r.getAttribute("data-wv-refs-child")), [String(a1pdf.id), String(a1img.id)], "the PDF's row, then the picture's");
        const btns = btnsOf(menu);
        // DEC-55 (1.3.8): the library button first, then the open buttons -- External Viewer after
        // the three ([1] has no URL or DOI: no View Online) -- and Copy As.
        assert.deepEqual(btns.map(actOf), ["library", "tab", "split", "window", "viewer", "copy-as"], "the card's line, in its order");
        assert.deepEqual(btns.map(b => b.localName), ["menuitem", "menuitem", "menuitem", "menuitem", "menuitem", "menu"], "the popup's own entries, Copy As a submenu");
        const L = new (win.Localization)(["weavero.ftl"], true);
        const titleOf = (id) => { const m = L.formatMessagesSync([id])[0]; return ((m && m.attributes) || []).find(x => x.name === "title").value; };
        for (const b of btns.filter(x => ["tab", "split", "window"].includes(actOf(x)))) {
            assert.ok(b.classList.contains("menuitem-iconic") && /^data:image\/svg\+xml,/.test(String(b.getAttribute("image"))), actOf(b) + ": the popup button's drawing");
            assert.equal(b.getAttribute("tooltiptext"), titleOf("weavero-refs-act-" + actOf(b)), actOf(b) + ": the popup button's words");
        }
        // Zotero's own New Tab and New Window drawings (MJT 2026-12-03, the designer's report),
        // verbatim from its files -- which exist (an icon path is a claim) -- and nothing coloured:
        // Split View's left pane is no longer blue (Zotero colours no action's icon).
        for (const [act, file] of [["tab", "new-tab"], ["window", "new-window"]]) {
            const svg = String(await Zotero.File.getContentsFromURLAsync("chrome://zotero/skin/16/universal/" + file + ".svg"));
            const d = (svg.match(/ d="([^"]+)"/) || [])[1];
            assert.ok(d, file + ".svg is there, with its drawing");
            const img = decodeURIComponent(String(btns.find(x => actOf(x) === act).getAttribute("image")));
            assert.include(img, 'd="' + d + '"', act + ": Zotero's " + file + ".svg drawing");
            assert.include(img, 'fill="context-fill"', act + ": in the menu's icon colour");
        }
        const splitImg = decodeURIComponent(String(btns.find(x => actOf(x) === "split").getAttribute("image")));
        assert.notInclude(splitImg.toLowerCase(), "#4072e5", "Split View: no blue pane");
        assert.notMatch(splitImg, /stroke="(?!context-fill|none)/, "Split View: every line in the icon's colour");
        // Copy As set apart from the buttons that open: a gap, larger than theirs.
        const gapBefore = (i) => btns[i].getBoundingClientRect().left - btns[i - 1].getBoundingClientRect().right;
        const ci = btns.length - 1, ti = btns.findIndex(x => actOf(x) === "split");
        assert.isAtLeast(gapBefore(ci) - gapBefore(ti), 6, "Copy As apart from the open buttons (" + gapBefore(ci) + " / " + gapBefore(ti) + " px)");
        assert.isNull(menu.querySelector(".wv-refs-card .wv-refs-card-lib"), "DEC-55: no library line in the menu's card");
        assert.ok(menu.querySelector('menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"][data-wv-refs-copy="' + a1.id + '"]'), "the library button shows the copy");
        rowGeometry(menu, "the row");
        // Copy As, the items list's copies (MJT 2026-11-20, "I would like to get a Copy As,
        // same as in the items list"): zotero://select Link copies what Copy Link did.
        const copyAs = btns[btns.length - 1];
        // Its words set directly: a data-l10n-id would have Fluent strip its tooltip (2026-11-27).
        assert.equal(copyAs.getAttribute("data-wv-refs-act"), "copy-as");
        assert.equal(copyAs.getAttribute("label"), "Copy As", "its words");
        assert.isNull(copyAs.getAttribute("data-l10n-id"), "no Fluent id over its tooltip");
        // A menu button (DEC-23, MJT 2026-12-07, "Click + ▾, both"): Zotero's 8-px chevron beside the
        // icon, as on the citation popup's button -- the submenu arrow hidden until then (7baf0162)
        // left nothing saying it opens a menu.
        const after = win.getComputedStyle(copyAs, "::after");
        assert.notEqual(after.display, "none", "the ▾ drawn (DEC-23)");
        assert.include(after.backgroundImage, "chevron-8.svg", "Zotero's 8-px chevron: " + after.backgroundImage);
        assert.equal(after.width, "8px", "8 px");
        const right = copyAs.querySelector(".menu-right");
        if (right) assert.equal(win.getComputedStyle(right).display, "none", "no submenu arrow of the menu's own besides");
        assert.equal(copyAs.getAttribute("aria-haspopup"), "menu", "says it opens a menu");
        assert.equal(copyAs.getAttribute("aria-expanded"), "false", "closed");
        assert.isNull(Array.from(menu.querySelectorAll("menuitem")).find(i => i.getAttribute("data-l10n-id") === "weavero-menu-ref-copy-link") || null, "no separate Copy Link");
        const sub = copyAs.querySelector("menupopup");
        // No hover-open: the pointer resting on it opens nothing (Zotero opens a button's menu on a
        // click: libraryView.js, splitMenuButton.js).
        assert.ok(await wvT.waitFor(() => { if (copyAs.hasAttribute("_moz-menuactive")) return true; pointer(copyAs, ["mousemove"]); return null; }, 2000, 50), "Copy As highlighted under the pointer");
        const delay = Services.prefs.getIntPref("ui.submenuDelay", 300);
        await wvT.sleep(delay + 500); // fixed-wait: past Gecko's submenu delay, where a hover would open it
        assert.equal(sub.state, "closed", "the pointer resting on Copy As opens nothing");
        // A click drops it under the button, from the button's start; the card's menu stays.
        pointer(copyAs, ["mousedown", "mouseup", "click"]);
        assert.ok(await wvT.waitFor(() => sub.state === "open" && sub.querySelector("menuitem"), 3000, 20), "a click opens it with its entries (" + sub.state + ")");
        assert.equal(menu.state, "open", "the menu stays open under its submenu");
        assert.equal(copyAs.getAttribute("aria-expanded"), "true", "open");
        assert.isTrue(sub.getAttribute("nonnative") === "true", "Gecko draws it, never macOS");
        {
            const br = copyAs.getBoundingClientRect(), sr = sub.getBoundingClientRect();
            const geo = JSON.stringify({ btn: [br.left, br.top, br.right, br.bottom], sub: [sr.left, sr.top, sr.right, sr.bottom] });
            // From the button's start (a submenu's own place is beside its entry, from its end), under
            // it -- or above it where the screen has no room below: Gecko flips and slides it there
            // (the runner's card sits at the screen's foot: run copyas-green1 had it 162 px above).
            // Never over the button.
            assert.isAtMost(Math.abs(sr.left - br.left), 8, "from the button's start " + geo);
            assert.ok(sr.top >= br.bottom - 6 || sr.bottom <= br.top + 6, "under or above the button, never over it " + geo);
        }
        // A second click on the button closes it; the card's menu stays.
        pointer(copyAs, ["mousedown", "mouseup", "click"]);
        assert.ok(await wvT.waitFor(() => sub.state === "closed", 3000, 20), "a second click closes it (" + sub.state + ")");
        await wvT.sleep(300); // fixed-wait: a reopening would come within this
        assert.equal(sub.state, "closed", "and nothing reopens it");
        assert.equal(menu.state, "open", "the card's menu still up");
        assert.equal(copyAs.getAttribute("aria-expanded"), "false", "closed again");
        // Opened for real: a command on an item of an OPEN popup is delivered (tests.md).
        pointer(copyAs, ["mousedown", "mouseup", "click"]);
        assert.ok(await wvT.waitFor(() => sub.state === "open" && sub.querySelector("menuitem"), 3000, 20), "open again (" + sub.state + ")");
        const keys = Array.from(sub.querySelectorAll("menuitem")).map(i => i.getAttribute("data-wv-key"));
        for (const k of ["citation", "bibliography", "selectLink", "openLink"]) assert.include(keys, k, "Copy As has " + k + ": " + keys.join(" "));
        const U = Zotero.Utilities.Internal, copied = [], orig = U.copyTextToClipboard;
        U.copyTextToClipboard = (t) => { copied.push(String(t)); };
        try {
            sub.querySelector('menuitem[data-wv-key="selectLink"]').doCommand();
            await wvT.waitFor(() => copied.length > 0, 3000, 20);
        }
        finally { U.copyTextToClipboard = orig; }
        assert.deepEqual(copied, [wv._buildSelectLink(a1)], "zotero://select Link: the cited item's zotero://select link");
        menu.hidePopup();
        await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50);
    });

    // Issue #88 (macOS, 2026-12-15): Copy As's entries took no pointer -- the window under the card
    // took it -- and with Copy As open, leaving the application left the card on the screen.
    // Zotero's macOS menu fade (customElements.js, Zotero.isMac): a capture click / command listener
    // in the SYSTEM group sets an inline pointer-events none on the menupopup (Gecko then makes the
    // popup's window mouse-transparent, nsMenuPopupFrame.cpp IsMouseTransparent), and a popuphiding
    // listener cancels the hide to fade out, except for a submenu -- one whose grandparent is a
    // menupopup; Copy As's sits in a menugroup. A cancelled popuphiding ends Gecko's chain close
    // (nsXULPopupManager.cpp FirePopupHidingEvent), as the rollup at a deactivation does. Off macOS
    // Zotero's code as it is is installed here (refs-menu-children.spec.js "past eight rows" does
    // the same); hiding the card's menu with Copy As open goes through the same chain close.
    it("#88: with Zotero's macOS menu fade, a click on Copy As leaves the card and its menu taking the pointer, and a close from the open Copy As closes the card too", async function () {
        const menu = await openMarkMenu(0);
        const copyAs = btnsOf(menu).find(b => actOf(b) === "copy-as");
        assert.ok(copyAs, "fixture: Copy As");
        const sub = copyAs.querySelector(":scope > menupopup");
        const emulate = !Zotero.isMac;
        let added = [];
        const fades = new Map();
        const on = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); added.push([el, type, fn, opts]); };
        const uninstall = () => { for (const [el, type, fn, opts] of added) el.removeEventListener(type, fn, opts); added = []; };
        // Zotero's code (customElements.js main l.211-301, 10.0 l.208-298), on one menupopup.
        const install = (p, initNow) => {
            if (!emulate) return;
            if (initNow && p.getAttribute("animate") !== "false") p.setAttribute("animate", "open");
            on(p, "popupshowing", (e) => {
                if (e.target !== p) return;
                p.style.removeProperty("pointer-events");
                if (p.getAttribute("animate") === "false") return;
                p.setAttribute("animate", "open");
            });
            on(p, "popuphiding", (e) => {
                if (p !== e.target
                    || p.parentElement?.parentElement?.localName === "menupopup"
                    || (p.getAttribute("open", "true") && p.getAttribute("aria-hidden", "true"))
                    || !p.getAttribute("animate")
                    || ["false", "false-once"].includes(p.getAttribute("animate"))) return;
                e.preventDefault();
                e.stopPropagation();
                p.setAttribute("animate", "cancel");
                // fixed-wait: Zotero's own fade timer, as customElements.js sets it
                fades.set(p, setTimeout(() => { p.removeAttribute("animate"); p.hidePopup(); }, 200));
            });
            const cb = (e) => {
                const st = p.getAttribute("animate");
                if (st === "false") return;
                if (st === "false-once") { e.preventDefault(); e.stopPropagation(); return; }
                p.setAttribute("animate", "false-once");
                p.style.pointerEvents = "none";
            };
            on(p, "command", cb, { capture: true, mozSystemGroup: true });
            on(p, "click", cb, { capture: true, mozSystemGroup: true });
        };
        install(menu, true);
        install(sub, false);
        const got = {};
        try {
            pointer(copyAs, ["mousemove", "mousedown", "mouseup", "click"]);
            assert.ok(await wvT.waitFor(() => sub.state === "open" && sub.querySelector("menuitem"), 3000, 20), "a click opens Copy As (" + sub.state + ")");
            const pe = () => [win.getComputedStyle(menu).pointerEvents, win.getComputedStyle(sub).pointerEvents];
            await wvT.waitFor(() => pe().every(v => v !== "none") || null, 2000, 20);
            await wvT.sleep(100);   // fixed-wait: a late system-group pass would set it again
            got.pointer = pe().map(v => v !== "none").join(" / ");
            got.cardOpen = menu.state;
            // The close from the open submenu: Gecko's chain close, the rollup's way.
            menu.hidePopup();
            await wvT.waitFor(() => (menu.state === "closed" && sub.state === "closed") || null, 3000, 20);
            got.afterClose = menu.state + " / " + sub.state;
            await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50);
            uninstall();
            // Review of 2026-12-16: the card's own click handlers stop the click's propagation (the
            // abstract's More, "N other libraries"), and a DISABLED entry runs no command: in each case
            // the menu stays open and must take the pointer again after Zotero's system-group pass.
            const m2 = await openMarkMenu(0);
            install(m2, true);
            const more = m2.querySelector(".wv-refs-card-more");
            assert.ok(more && await wvT.waitFor(() => !more.hidden || null, 3000, 20), "fixture: the abstract's More");
            // A reference in three libraries: its card's "2 other libraries" toggle, in this open menu.
            const third = { id: 987654321, libraryID: groupB.libraryID };
            const card3 = wv._wvRefsCard(win.document, a4g, [a4g, a4u, third], Zotero.Libraries.userLibraryID, () => {});
            assert.ok(card3, "fixture: a three-library card");
            m2.appendChild(card3);
            const toggle = card3.querySelector(".wv-refs-card-libtoggle");
            assert.ok(toggle, "fixture: the libraries toggle");
            const off = btnsOf(m2).find(b => actOf(b) === "tab");
            assert.ok(off, "fixture: New Tab");
            off.setAttribute("disabled", "true");
            const takes = async (el) => {
                m2.style.removeProperty("pointer-events");
                if (m2.getAttribute("animate") === "false-once") m2.setAttribute("animate", "open");
                el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, view: win, button: 0 }));
                await wvT.waitFor(() => win.getComputedStyle(m2).pointerEvents !== "none" || null, 1000, 20);
                await wvT.sleep(100);   // fixed-wait: a late system-group pass would set it again
                return m2.state + " / " + (win.getComputedStyle(m2).pointerEvents !== "none");
            };
            got.more = await takes(more);
            got.libraries = await takes(toggle);
            got.disabled = await takes(off);
        }
        finally {
            uninstall();
            for (const t of fades.values()) clearTimeout(t);
            const left = win.document.getElementById("wv-refs-menu");
            if (left && left.state !== "closed") { try { left.hidePopup(); } catch (e) {} }
            await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50);
        }
        assert.deepEqual(got, { pointer: "true / true", cardOpen: "open", afterClose: "closed / closed", more: "open / true", libraries: "open / true", disabled: "open / true" },
            "the card's menu and Copy As's take the pointer after the click, the card stays up, and a close from the open Copy As closes both; after More, the libraries toggle and a disabled entry the open menu takes the pointer");
    });

    /** Run `fn(calls)` with the menu's commands recorded instead of done: [act, item id]. */
    async function withActsRecorded(fn) {
        const calls = [];
        const act0 = wv._wvRefsAct, show0 = wv._wvRefsShowInLibrary;
        wv._wvRefsAct = async (_rd, act, ids) => { calls.push([act, ids[0]]); return true; };
        wv._wvRefsShowInLibrary = async (it) => { calls.push(["library", it.id]); return true; };
        try { await fn(calls); }
        finally { wv._wvRefsAct = act0; wv._wvRefsShowInLibrary = show0; }
    }

    it("the buttons: each takes the highlight alone under the pointer, in light and dark, a click runs its own command, and the card's library name shows the item", async function () {
        const P = Services.prefs, PREF = "ui.systemUsesDarkTheme";
        const had = P.prefHasUserValue(PREF) ? P.getIntPref(PREF) : null;
        // "The other buttons plain": none of them carries the open state's selected look.
        await closeCitedTabs();
        try {
            for (const dark of [0, 1]) {
                P.setIntPref(PREF, dark);
                await wvT.sleep(300);
                const menu = await openMarkMenu(0);
                const btns = btnsOf(menu).filter(b => actOf(b) !== "copy-as");
                const theme = dark ? "dark" : "light";
                for (const c of btns) {
                    // A pointer's moves over the button (Gecko may not take the first ones right
                    // after the menu opens).
                    assert.ok(await wvT.waitFor(() => { if (c.hasAttribute("_moz-menuactive")) return true; pointer(c, ["mousemove"]); return null; }, 2000, 50), theme + ": " + actOf(c) + " highlighted under the pointer");
                    assert.deepEqual(activeIn(menu), [actOf(c)], theme + ": " + actOf(c) + " alone");
                    const bgs = btns.map(x => win.getComputedStyle(x).backgroundColor);
                    assert.notEqual(bgs[btns.indexOf(c)], "rgba(0, 0, 0, 0)", theme + ": its highlight drawn");
                    assert.deepEqual(bgs.filter((_b, i) => i !== btns.indexOf(c)), btns.slice(1).map(() => "rgba(0, 0, 0, 0)"), theme + ": the other buttons plain");
                }
                rowGeometry(menu, theme);
                menu.hidePopup();
                assert.ok(await menuGone(), theme + ": closed");
            }
        }
        finally {
            if (had === null) P.clearUserPref(PREF);
            else P.setIntPref(PREF, had);
            await wvT.sleep(300);
        }
        await withActsRecorded(async (calls) => {
            for (const want of ["tab", "split", "window", "viewer"]) {
                const menu = await openMarkMenu(0);
                const c = btnsOf(menu).find(x => actOf(x) === want);
                pointer(c, ["mousemove", "mousedown", "mouseup", "click"]);
                assert.ok(await menuGone(), want + ": the click closes the menu");
                assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), want + ": its command ran");
                // The buttons open their document, [1]'s PDF.
                assert.deepEqual(calls.splice(0), [[want, a1pdf.id]], want + ": its own command, on [1]'s PDF");
            }
            const menu = await openMarkMenu(0);
            // DEC-55 (1.3.8): the library button at the line's start, where the card's library name was.
            pointer(btnsOf(menu).find(x => actOf(x) === "library"), ["mousemove", "mousedown", "mouseup", "click"]);
            assert.ok(await menuGone(), "the library button closes the menu");
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "and shows the item");
            assert.deepEqual(calls.splice(0), [["library", a1.id]], "Show in Library, on [1]");
        });
    });

    it("the buttons by keyboard (trusted keys): Down and Up through them and the rows in reading order, Left and Right along the row, Enter runs a button, Escape closes", async function () {
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        await withActsRecorded(async (calls) => {
            let menu = await openMarkMenu(0);
            const seen = [];
            const press = async (k) => { key(k); seen.push(k.replace("Arrow", "") + ":" + await settled(menu)); };
            for (const k of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown"]) await press(k);
            for (const k of ["ArrowUp", "ArrowUp"]) await press(k);
            // The picture's caption ("Attachment") under the buttons is passed: not an entry
            // (activeIn would name it "menucaption").
            // After the buttons, the column of places beside the card (plan row AC): the card's
            // half first, then the column, in reading order.
            // DEC-55 (1.3.8): the line starts with the library button and has External Viewer.
            assert.deepEqual(seen.splice(0), ["Down:library", "Down:tab", "Down:split", "Down:window", "Down:viewer", "Down:copy-as", "Down:cited-at", "Up:copy-as", "Up:viewer"],
                "Up and Down: the buttons in order, then the column's first place, and back");
            for (const k of ["ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft"]) await press(k);
            assert.deepEqual(seen.splice(0), ["Left:window", "Left:split", "Left:tab", "Left:library", "Left:library", "Right:tab", "Right:split", "Right:window", "Right:viewer", "Right:copy-as", "Left:viewer", "Left:window", "Left:split", "Left:tab"],
                "Left and Right: along the row, nothing past its start");
            assert.equal(calls.length, 0, "no command while moving");
            key("Enter");
            assert.ok(await menuGone(), "Enter closes the menu");
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "and runs the button");
            assert.deepEqual(calls.splice(0), [["tab", a1pdf.id]], "Open in New Tab, on [1]'s PDF");
            menu = await openMarkMenu(0);
            key("ArrowDown");
            await wvT.sleep(150);
            key("Escape");
            assert.ok(await menuGone(), "Escape closes it");
            assert.deepEqual(calls, [], "nothing run");
            // Copy As by keyboard (DEC-23): Enter on it drops its menu, the card's menu stays; Escape
            // closes its menu only. (Down stays the card menu's own step, asserted above.)
            menu = await openMarkMenu(0);
            for (const k of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown"]) await press(k);
            assert.equal(seen.splice(0).pop(), "Down:copy-as", "on Copy As");
            const ca = btnsOf(menu).find(x => actOf(x) === "copy-as");
            const sub = ca.querySelector("menupopup");
            key("Enter");
            assert.ok(await wvT.waitFor(() => sub.state === "open", 3000, 20), "Enter opens Copy As's menu (" + sub.state + ")");
            assert.equal(menu.state, "open", "the card's menu stays");
            assert.equal(ca.getAttribute("aria-expanded"), "true", "open");
            key("Escape");
            assert.ok(await wvT.waitFor(() => sub.state === "closed", 3000, 20), "Escape closes Copy As's menu");
            await wvT.sleep(150); // fixed-wait: the card's menu would close within this
            assert.equal(menu.state, "open", "and only it");
            key("Escape");
            assert.ok(await menuGone(), "a second Escape closes the card's menu");
            assert.deepEqual(calls, [], "nothing run");
        });
    });

    // DEC-55 (1.3.8, MJT 2026-12-17 13:26): the library button names the citing paper's library
    // (My Library holds a copy), "+1 ▾" lists both; refs-card-buttons.spec.js holds the details.
    it("a reference in two libraries ([4]): the library button names My Library and shows its copy, \"+1 ▾\" lists both; the same open buttons", async function () {
        await withActsRecorded(async (calls) => {
            const menu = await openMarkMenu(3);
            assert.deepEqual(btnsOf(menu).map(actOf), ["library", "libraries", "tab", "split", "window", "viewer", "copy-as"], "the library button and +N, then the same buttons");
            assert.isNull(menu.querySelector(".wv-refs-card .wv-refs-card-lib"), "no library line in the menu's card");
            const lib = btnsOf(menu)[0];
            assert.equal(lib.getAttribute("data-wv-refs-copy"), String(a4u.id), "the citing paper's library first: My Library's copy");
            const more = btnsOf(menu)[1];
            const entries = Array.from(more.querySelectorAll(':scope > menupopup > menuitem[data-wv-refs-copy]')).map(n => n.getAttribute("data-wv-refs-copy"));
            assert.sameMembers(entries, [String(a4g.id), String(a4u.id)], "+1 lists both libraries");
            rowGeometry(menu, "two libraries");
            pointer(lib, ["mousemove", "mousedown", "mouseup", "click"]);
            assert.ok(await menuGone(), "the library button closes the menu");
            assert.ok(await wvT.waitFor(() => calls.length, 3000, 20), "and shows its copy");
            assert.deepEqual(calls.splice(0), [["library", a4u.id]], "My Library's copy");
        });
    });

    // MJT 2026-11-26, a reference in seven libraries over three lines of the card: "If more than 2
    // libraries, the one beyond the current library should probably be shown in a dropdown menu".
    // The card itself, in the main window: a third copy stands in for one in wv-refs-group-b (the
    // card reads only a copy's library and id), so nothing is added to any library.
    it("a reference in more than two libraries: the card names the current library, then \"2 other libraries ▾\", which drops the others down, each a click from its copy", function () {
        const doc = win.document;
        wv._wvRefsCardOf(doc, [a4g]);   // the card's sheet in this document
        const ML = userLibName();
        const third = { id: 987654321, libraryID: groupB.libraryID };
        const copyOf = { [ML]: a4u.id, "wv-refs-group": a4g.id, "wv-refs-group-b": third.id };
        const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.style.cssText = "position: fixed; left: 0; top: 0; width: 420px;";
        doc.documentElement.appendChild(host);
        const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        try {
            for (const [label, citingLib, first, others] of [
                // The current library named, though the copy the buttons open is the group's.
                ["from My Library", Zotero.Libraries.userLibraryID, ML, ["wv-refs-group", "wv-refs-group-b"]],
                // No citing paper (a hover card elsewhere): the copy shown.
                ["no citing paper", null, "wv-refs-group", [ML, "wv-refs-group-b"]],
            ]) {
                host.textContent = "";
                const shown = [];
                const card = wv._wvRefsCard(doc, a4g, [a4g, a4u, third], citingLib, (copy) => { shown.push(copy.id); });
                assert.ok(card, label + ": a card");
                host.appendChild(card);
                const line = card.querySelector(".wv-refs-card-lib");
                const toggle = line.querySelector(":scope > .wv-refs-card-libtoggle");
                const list = line.querySelector(":scope > .wv-refs-card-libmore");
                assert.ok(toggle && list, label + ": the button and its list");
                const sentence = plain(Array.from(line.childNodes).filter(n => n !== list).map(n => n.textContent).join(""));
                assert.equal(sentence, "In " + first + " and 2 other libraries", label + ": one library named, the others counted");
                assert.deepEqual(Array.from(line.querySelectorAll(":scope > .wv-refs-card-libname")).map(n => plain(n.textContent)), [first], label + ": one name in the line");
                assert.equal(win.getComputedStyle(list).display, "none", label + ": the others folded");
                assert.equal(toggle.getAttribute("role"), "button");
                assert.equal(toggle.getAttribute("aria-expanded"), "false");
                assert.include(win.getComputedStyle(toggle, "::after").content, "▾", label + ": its arrow down");
                click(toggle);
                assert.equal(win.getComputedStyle(list).display, "flex", label + ": a click drops them down");
                assert.equal(toggle.getAttribute("aria-expanded"), "true");
                assert.include(win.getComputedStyle(toggle, "::after").content, "▴", label + ": its arrow up");
                const items = Array.from(list.querySelectorAll(":scope > .wv-refs-card-libname"));
                assert.deepEqual(items.map(n => plain(n.textContent)), others, label + ": the others, one per line");
                assert.isAbove(items[1].getBoundingClientRect().top, items[0].getBoundingClientRect().bottom - 1, label + ": under each other");
                for (const n of items) {
                    assert.equal(n.getAttribute("role"), "button");
                    assert.equal(plain(n.getAttribute("title")), "Show in " + plain(n.textContent), label + ": each says what a click does");
                    assert.ok(n.querySelector(".wv-refs-libbadge"), label + ": each after its library's icon");
                    click(n);
                }
                assert.deepEqual(shown, /** @type {string[]} */ (others).map(n => copyOf[n]), label + ": each name shows its own copy");
                click(toggle);
                assert.equal(win.getComputedStyle(list).display, "none", label + ": a second click folds them");
                assert.equal(toggle.getAttribute("aria-expanded"), "false");
            }
        }
        finally { host.remove(); }
    });

    it("the edge cases: no PDF -- Show in Library and Copy As, as on the popup; no split view -- New Tab, New Window, Copy As", async function () {
        let menu = await openMarkMenu(1);
        // No report entry in a mark's card (DEC-43 Q2 revised, MJT 2026-12-20 12:14: right-click menus only).
        assert.deepEqual(shapeOf(menu), ["card", "btns", "col"], "[2] without a file: the card and its buttons, the column of where the paper cites it beside them (\"[2]\", page 1); no report entry");
        const b = btnsOf(menu);
        assert.deepEqual(b.map(actOf), ["library", "copy-as"], "Show in Library and Copy As");
        assert.match(String(b[0].getAttribute("image")), /collection-tree\/16\/(light|dark)\/library\.svg$/, "Show in Library wears the library's icon");
        rowGeometry(menu, "without a file");
        menu.hidePopup();
        assert.ok(await menuGone());
        await wvT.withPref("weavero.enableSplitView", false, async () => {
            menu = await openMarkMenu(0);
            assert.deepEqual(btnsOf(menu).map(actOf), ["library", "tab", "window", "viewer", "copy-as"], "no Split View");
            rowGeometry(menu, "without Split View");
            menu.hidePopup();
            assert.ok(await menuGone());
        });
    });

    it("the row right to left: the buttons at the card's foot on its left, in the popup's order from the right; Left and Right follow the screen", async function () {
        await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
        const menu = await openMarkMenu(0, true);
        try {
            assert.equal(win.getComputedStyle(menu).direction, "rtl", "fixture: the menu right to left");
            const R = rowGeometry(menu, "right to left", true);
            const ix = (a) => btnsOf(menu).findIndex(x => actOf(x) === a);
            assert.isAbove(R[ix("tab")].left, R[ix("split")].left, "New Tab on the right, Split View on its left");
            assert.isAbove(R[ix("library")].left, R[ix("tab")].left, "the library button at the start: the right");
            const seen = [];
            for (const k of ["ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowRight"]) { key(k); seen.push(k.replace("Arrow", "") + ":" + await settled(menu)); }
            assert.deepEqual(seen, ["Down:library", "Left:tab", "Left:split", "Right:tab"], "Left goes to the button on the left");
        }
        finally {
            try { menu.hidePopup(); } catch (e) {}
            await menuGone();
        }
    });

    it("the menu leaves nothing behind: its key listener on the window only while the menu is up, the menu gone once closed", async function () {
        const lib = wvT.lib();
        const ours = () => lib.wvListenKeys(win).filter(k => k.key === "lazy:refs-grid-keys").length;
        const left = win.document.getElementById("wv-refs-menu");
        if (left) { left.hidePopup(); await menuGone(); }
        assert.equal(ours(), 0, "none before");
        // A menu replaced while it is up (a new one removes the old at once): one listener, the new menu's.
        try {
            await openMarkMenu(3);
            assert.ok(await wvT.waitFor(() => ours() === 1 || null, 2000, 20), "one while it is up");
            const menu = await openMarkMenu(0);
            assert.ok(await wvT.waitFor(() => ours() === 1 || null, 2000, 20), "one after a menu replaced the other");
            await wvT.waitFor(() => Services.focus.activeWindow === win || (win.focus(), null), 3000, 100);
            key("ArrowDown");
            await settled(menu);
            key("ArrowRight");
            assert.equal(await settled(menu), "tab", "Right acts on the menu that is up (DEC-55: Down lands on the library button)");
        }
        finally {
            // Never left up for the next test, which would take it for its own.
            const up = win.document.getElementById("wv-refs-menu");
            if (up) up.hidePopup();
        }
        assert.ok(await menuGone(), "the menu removed from the document");
        assert.equal(ours(), 0, "none once it is closed");
    });

    // ---- C: the References section of the reader's item pane -----------------

    let cpWas = null;
    const det = () => win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]');
    // By its suffix: the registered key carries the plugin id with a CSS escape
    // in it ("weavero\@mjthoraval-..."), which a quoted selector would read as "@".
    const secEl = () => { const d = det(); return d && wv._wvRefsSecKey ? d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]') : null; };
    const secRows = () => { const s = secEl(); return s ? Array.from(s.querySelectorAll(".wv-refs-sec-row")) : []; };
    async function showSection() {
        ZT.select(reader.tabID);
        await wvT.sleep(300);
        if (cpWas === null) cpWas = !!win.ZoteroContextPane.collapsed;
        win.ZoteroContextPane.collapsed = false;
        const d = await wvT.waitFor(() => det(), 10000, 100);
        assert.ok(d, "the reader tab's item pane");
        assert.ok(await wvT.waitFor(() => secEl(), 10000, 100), "the References section is in it (" + wv._wvRefsSecKey + ")");
        try { await d.scrollToPane(wv._wvRefsSecKey, "instant"); } catch (e) {}
        assert.ok(await wvT.waitFor(() => secRows().length > 0, 10000, 100), "its rows");
    }

    it("C: the reader's References section lists the paper's references in order, with their marks and the counts in its header", async function () {
        await showSection();
        const rows = secRows();
        assert.equal(rows.length, 4, "every entry");
        assert.deepEqual(rows.map(r => r.getAttribute("data-wv-refs-entry")), ["0", "1", "2", "3"], "in document order");
        assert.deepEqual(rows.map(r => r.querySelector(".wv-refs-mark").getAttribute("data-wv-refs-kind")), ["pdf", "nopdf", "web", "pdf"]);
        ENTRIES.forEach(([a], i) => assert.include(rows[i].getAttribute("title"), a.slice(0, 30), "the whole entry in its tooltip"));
        const cs = secEl().querySelector("collapsible-section");
        // "4 References", as Zotero counts its sections; how many are in your library is
        // the chips' (MJT 2026-11-20, "only need to say 20 References").
        assert.deepEqual(JSON.parse(cs.dataset.l10nArgs), { state: "counted", total: 4 });
        assert.ok(await wvT.waitFor(() => (cs.getAttribute("label") || "") === "4 References", 5000, 100), "the header says it: " + cs.getAttribute("label"));
        assert.deepEqual(Array.from(rows[0].querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act")), ["tab", "split", "window"]);
        assert.deepEqual(Array.from(rows[1].querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act")), ["library"]);
        const libPath = rows[1].querySelector('.wv-refs-btn[data-wv-refs-act="library"] svg path');
        assert.equal(libPath && String(libPath.getAttribute("fill")).toLowerCase(), "#4072e5", "Show in Library: My Library's icon");
        // Not in your library: the globe; its card, places and Add to are the dot's menu (cardbtn140,
        // MJT 2026-12-20 20:13: "No cited on option when the reference is not in the library?").
        // CHANGED ON PURPOSE (refmulti140 cut 4, MJT 2026-12-20 23:05 "Where is the button to add to my
        // library?"): Add first, a DOI or not -- one without is looked up on Crossref when pressed.
        assert.deepEqual(Array.from(rows[2].querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act")), ["add", "web"], "not in your library: Add, the globe");
        // No ⋯: the dot opens the reference's menu, a button for the keys too (MJT 2026-12-20 22:33,
        // "the ⋯ goes, a click on the dot opens the reference menu, as on the paper").
        for (const r of rows) {
            const m = r.querySelector(".wv-refs-mark");
            assert.deepEqual([m.getAttribute("role"), m.getAttribute("tabindex"), m.getAttribute("aria-haspopup")], ["button", "-1", "menu"], "the dot is a menu button, not a Tab stop (one per list)");
        }
    });

    // MJT 2026-11-20: "The filters should follow the Weavero filters design: use icons (blue
    // dot, empty circle, ...), allow negative selection if relevant"; then "The focusing
    // position rule should follow the Weavero rule of 1/4th from the top".
    it("C: the filter chips -- a click shows only that kind, Alt+click hides it, the same gesture undoes it; a clicked entry lands a quarter down the PDF", async function () {
        await showSection();
        const click = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
        const chip = (k) => secEl().querySelector('.wv-refs-chips .wv-scope-count[data-kind="' + k + '"]');
        const kinds = () => secRows().map(r => r.querySelector(".wv-refs-mark").getAttribute("data-wv-refs-kind") || "web");
        assert.deepEqual(["pdf", "nopdf", "web"].map(k => chip(k) && chip(k).querySelector(".wv-scope-count-n").textContent), ["2", "1", "1"], "the counts by kind");
        // MJT 2026-12-31 00:09, "I would expect distinct buttons to understand that they are filters": as the funnel's tiles in their tinted group.
        const look = (el) => win.getComputedStyle(el), clear = "rgba(0, 0, 0, 0)", three = ["pdf", "nopdf", "web"].map(chip);
        for (const c of three) assert.notEqual(look(c).borderTopColor, clear, c.dataset.kind + ": an edge of its own");
        assert.isTrue(three.every((c) => c.parentElement === three[0].parentElement) && look(three[0].parentElement).backgroundColor !== clear, "the kinds, one of which each paper is, on one grey ground");
        for (const [x, y] of [[three[0], three[1]], [three[1], three[2]]]) assert.isAtLeast(y.getBoundingClientRect().left - x.getBoundingClientRect().right, 0.9, "space between " + x.dataset.kind + " and " + y.dataset.kind);
        assert.deepEqual(three.map((c) => [c.getAttribute("role"), c.getAttribute("aria-pressed"), c.tabIndex, /\nClick: show only these/.test(c.title)].join()), Array(3).fill("button,false,0,true"), "a button, not pressed, in the keyboard's reach, which says what a click does");
        assert.isNull(chip("away"), "no chip for a kind nothing has");
        assert.match(chip("nopdf").title, /without a PDF: 1/, "its tooltip says what it counts");
        click(chip("pdf"));
        assert.ok(await wvT.waitFor(() => secRows().length === 2 || null, 3000, 50), "the dot alone: 2 rows (" + secRows().length + ")");
        assert.deepEqual(kinds(), ["pdf", "pdf"]);
        assert.equal(chip("pdf").dataset.selected, "true");
        click(chip("nopdf"));
        assert.ok(await wvT.waitFor(() => secRows().length === 3 || null, 3000, 50), "the dot or the ring: 3 rows");
        click(chip("pdf"));
        click(chip("nopdf"));
        assert.ok(await wvT.waitFor(() => secRows().length === 4 || null, 3000, 50), "both undone: all 4");
        click(chip("web"), true);
        assert.ok(await wvT.waitFor(() => secRows().length === 3 || null, 3000, 50), "the globe hidden: 3 rows");
        assert.equal(chip("web").dataset.excluded, "true");
        assert.notInclude(kinds(), "web");
        click(chip("web"), true);
        assert.ok(await wvT.waitFor(() => secRows().length === 4 || null, 3000, 50), "Alt+click again: all 4");
        assert.ok(secEl().querySelector("collapsible-section").open, "a chip's press does not fold the section");
        // The row's buttons: no column of their own (MJT 2026-11-20, "It is still a lot of empty
        // space wasted") and no room of their own either -- OVER the end of the text's first line
        // (MJT 2026-12-20 22:29, "The buttons should appear on top of the text, not reserve space for
        // them"; until then floated in the text, b2d0789a2f): the text keeps the same lines, word for
        // word, with them and without them, and a cover under them hides the words they sit on.
        const row0 = secRows()[0];
        const btns = row0.querySelector(".wv-refs-sec-btns");
        const tx0 = row0.querySelector(".wv-refs-sec-text");
        assert.strictEqual(btns.parentNode, row0, "the row's, after the text: not in the text's box");
        assert.equal(win.getComputedStyle(btns).position, "absolute", "over the text, no room of their own");
        const h0 = row0.getBoundingClientRect().height;
        const tops = wvLineTops(tx0, btns);
        assert.isAtLeast(tops.length, 2, "fixture: the entry runs over two lines");
        row0.setAttribute("data-wv-refs-sel", "");
        try {
            assert.equal(win.getComputedStyle(btns).visibility, "visible", "fixture: shown");
            const [withB, withoutB] = wvTextWithWithout(tx0, btns);
            assert.deepEqual(withB, withoutB, "the same line breaks and height with the buttons and without them");
            assert.approximately(row0.getBoundingClientRect().height, h0, 0.5, "the row keeps its height when they show");
            // One line high, at the row's end, on the first line: the second line stays whole.
            const bR = btns.getBoundingClientRect(), rR = row0.getBoundingClientRect();
            assert.isAtMost(bR.bottom, tops[1] + 0.5, "no taller than the first line (" + bR.bottom + " / line 2 at " + tops[1] + ")");
            assert.ok(bR.right <= rR.right + 0.5 && bR.right > rR.right - 10, "at the row's end (" + bR.right + " in " + rR.right + ")");
            assert.isTrue(wvTextUnder(tx0, btns), "fixture: the first line runs under them");
            // The cover: the selected row's tint over the pane's own background (item-details,
            // --material-sidepane), opaque, with a fade at its start.
            const bcs = win.getComputedStyle(btns);
            assert.include(bcs.backgroundImage, "linear-gradient", "the row's tint on the cover");
            assert.notEqual(bcs.backgroundColor, "rgba(0, 0, 0, 0)", "an opaque cover: " + bcs.backgroundColor);
            assert.include(String(win.getComputedStyle(btns, "::before").maskImage), "linear-gradient", "the fade at their start");
        }
        finally { row0.removeAttribute("data-wv-refs-sel"); }
        // The entry clicked: its first line a quarter down the view (or as far as the end
        // of the document lets it go).
        const viewer = pv._iframeWindow.PDFViewerApplication.pdfViewer;
        viewer.currentPageNumber = 1;
        await wvT.waitFor(() => viewer.currentPageNumber === 1, 3000, 50);
        click(secRows()[3].querySelector(".wv-refs-sec-text"));
        assert.ok(await wvT.waitFor(() => viewer.currentPageNumber === 2, 5000, 50), "the PDF on the entry's page (" + viewer.currentPageNumber + ")");
        await wvT.sleep(300);
        const e3 = (await wv._wvRefsEntries(citingAtt.id))[3];
        const b = e3.rects.reduce((t, r) => (r[0] === e3.rects[0][0] && Math.max(r[2], r[4]) > Math.max(t[2], t[4]) ? r : t), e3.rects[0]);
        const page = Cu.waiveXrays(viewer)._pages[b[0]];
        const cont = pv._iframeWindow.document.getElementById("viewerContainer");
        const pt = page.viewport.convertToViewportPoint(b[1], Math.max(b[2], b[4]));
        const y = page.div.getBoundingClientRect().top - cont.getBoundingClientRect().top + pt[1];
        const quarter = cont.clientHeight / 4;
        const atEnd = cont.scrollTop >= cont.scrollHeight - cont.clientHeight - 2;
        assert.ok(Math.abs(y - quarter) <= 14 || (atEnd && y >= quarter - 14), "the entry's first line at " + Math.round(y) + " px, a quarter is " + Math.round(quarter) + " px" + (atEnd ? " (the document's end)" : ""));
    });

    // MJT 2026-11-20: "A click on the filter makes the items pane scroll down" -- the pane
    // scrolled to its end by hand (no pinned section: no spacer of Zotero's), a chip that
    // hides rows: the range shrank under the view and it jumped by what the filter took.
    it("C: a chip leaves the item pane where it is, scrolled to its end by hand", async function () {
        await showSection();
        const d = det();
        const pp = d._paneParent;
        const chip = (k) => secEl().querySelector('.wv-refs-chips .wv-scope-count[data-kind="' + k + '"]');
        const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const head = () => secEl().querySelector("collapsible-section > .head");
        try {
            // As a scroll by hand leaves it: Zotero's spacer off (showSection's
            // scrollToPane set one), the view at the range's end.
            d._minScrollHeight = 0;
            await wvT.sleep(100);
            pp.scrollTop = pp.scrollHeight;
            await wvT.sleep(200);
            assert.isAbove(pp.scrollTop, 0, "fixture: the pane scrolls (" + pp.scrollHeight + " / " + pp.clientHeight + ")");
            assert.ok(pp.scrollTop >= pp.scrollHeight - pp.clientHeight - 1, "fixture: at its end");
            const top0 = head().getBoundingClientRect().top;
            const h0 = secEl().getBoundingClientRect().height;
            click(chip("pdf"));
            assert.ok(await wvT.waitFor(() => secRows().length === 2 || null, 3000, 50), "the dot alone: 2 rows");
            await wvT.sleep(200);
            assert.isBelow(secEl().getBoundingClientRect().height, h0 - 10, "fixture: the section is shorter");
            assert.approximately(head().getBoundingClientRect().top, top0, 1, "the header stays where it was");
        }
        finally {
            if (chip("pdf") && chip("pdf").dataset.selected) click(chip("pdf"));
            await wvT.waitFor(() => secRows().length === 4 || null, 3000, 50);
        }
    });

    // Study r3-keyboard, finding 7 (2026-12-23), with real keys.
    it("C: a mark chip keeps the focus when pressed from the keyboard, says what it counts, and says when it is excluded", async function () {
        await showSection();
        const chip = (k) => secEl().querySelector('.wv-refs-chips .wv-scope-count[data-kind="' + k + '"]');
        const n = secRows().length;
        try {
            assert.strictEqual(chip("pdf").getAttribute("aria-label"), chip("pdf").title.split("\n")[0], "its name, not only the number");
            chip("pdf").focus();
            wvT.realKey(win, " ");
            assert.ok(await wvT.waitFor(() => chip("pdf").dataset.selected || null, 3000, 50), "on");
            assert.strictEqual(win.document.activeElement, chip("pdf"), "the focus stays on it");
            wvT.realKey(win, " ", { alt: true });
            assert.ok(await wvT.waitFor(() => chip("pdf").dataset.excluded || null, 3000, 50), "excluded");
            assert.strictEqual(chip("pdf").getAttribute("aria-pressed"), "mixed");
            assert.strictEqual(win.document.activeElement, chip("pdf"), "and still");
        }
        finally {
            const c = chip("pdf");
            if (c.dataset.excluded || c.dataset.selected) c.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!c.dataset.excluded }));
            await wvT.waitFor(() => secRows().length === n || null, 3000, 50);
        }
    });

    // MJT 2026-11-19: "Missing a space after the reference number", then "Can you put the
    // citation number in another color, and keep a space after it?"
    // MJT 2026-11-20 (dark theme): the accent blue was too faint -> "Bold, normal colour".
    it("C: a row shows the entry's number apart, bold in the text's own colour, then one space and the text", async function () {
        await showSection();
        const row = secRows()[0];
        const lab = row.querySelector(".wv-refs-sec-text > .wv-ref-what > .wv-refs-sec-label");
        assert.ok(lab, "the number is an element of its own: " + row.querySelector(".wv-refs-sec-text").innerHTML.slice(0, 120));
        assert.equal(lab.textContent, "[1]");
        assert.match(lab.parentNode.textContent, /^\[1\] Adams/, "one space, then the paper");
        const cs = win.getComputedStyle(lab);
        assert.equal(cs.color, win.getComputedStyle(row.querySelector(".wv-refs-sec-text")).color, "the text's own colour");
        assert.isAtLeast(parseInt(cs.fontWeight, 10), 600, "bold");
        assert.match(row.getAttribute("title"), /^\[1\] Adams/, "the tooltip too");
    });

    // refkeys.1 (2026-11-24, MJT "Also ok"; idea from Changed Reference Linker, gesongping, MIT): a
    // reference that several works of the libraries fit about equally keeps its link to the best one,
    // and its mark says so -- the dot inside a dashed ring, its tooltip naming the works.
    it("C and popup: an ambiguous reference's mark is the uncertain one, its tooltip naming the works (title, type, year); [4]'s two copies are no such case", async function () {
        wvT.method("_wvRefsSecBuild");
        wvT.method("_wvRefsRowSet");
        const data = wv._wvRefsDocRows(reader);
        assert.ok(data && data.rows.length === 4, "the fixture's rows");
        for (const r of data.rows) assert.notOk(r.hit && r.hit.amb, "not ambiguous ([4]: one work in two libraries): " + JSON.stringify(r.hit));
        const r1 = data.rows.find(r => r.hit && r.hit.ids.includes(a1.id));
        assert.ok(r1, "[1]'s row");
        // [1] as if a2 fitted it as well (the matcher's own cases: refs-match.spec.js "refkeys: ambiguous").
        const hit = Object.assign({}, r1.hit, { amb: [a1.id, a2.id] });
        const doc = win.document;
        const body = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(body);
        const idoc = reader._iframeWindow.document;
        const prow = idoc.createElement("div");
        prow.className = "reference-row";
        idoc.body.appendChild(prow);
        try {
            wv._wvRefsSecBuild(body, doc, reader, { rows: [{ i: 0, entry: r1.entry, hit, shown: true }, { i: 1, entry: r1.entry, hit: r1.hit, shown: true }], have: 0, total: 2 });
            const marks = Array.from(body.querySelectorAll(".wv-refs-sec-row .wv-refs-mark"));
            assert.equal(marks.length, 2, "two rows");
            wv._wvRefsRowSet(reader, prow, hit, { view: "primary", smart: false });
            const pm = prow.querySelector(":scope > .wv-refs-row-mark");
            assert.ok(pm, "the popup row's mark");
            for (const [m, where] of [[marks[0], "References row"], [pm, "popup row"]]) {
                assert.ok(m.hasAttribute("data-wv-refs-uncertain"), where + ": the uncertain variant");
                assert.equal(m.getAttribute("data-wv-refs-kind"), "pdf", where + ": its colour still says where it is");
                const ring = m.querySelector("circle[stroke-dasharray]");
                assert.ok(ring, where + ": a dashed ring");
                const dot = Array.from(m.querySelectorAll("circle")).find(c => c !== ring);
                assert.ok(dot && Number(dot.getAttribute("r")) < 4.5, where + ": a smaller dot inside it");
                const w = m.ownerDocument.defaultView;
                assert.equal(w.getComputedStyle(ring).stroke, w.getComputedStyle(m).color, where + ": the ring in the mark's own colour");
                const tip = String(m.getAttribute("title"));
                assert.match(tip, /^In your libraries .*\nSeveral items in your libraries could be this reference/, where + ": " + tip);
                const lines = tip.split("\n");
                assert.include(lines[2], "Drop impact on a heated plate in a vacuum chamber", where + ": the one shown first");
                assert.include(lines[2], "2016");
                assert.include(lines[2], "Journal Article");
                assert.include(lines[3], "Bubble entrapment beneath falling droplets of viscous oil");
                assert.include(lines[3], "2019");
                // The popup row's mark does not act (MJT 2026-11-20): no click line. The References row's dot
                // opens the reference's menu (MJT 2026-12-20 22:33): the margin mark's click line last.
                if (where === "popup row") assert.equal(lines.length, 4, where + ": the status, the line, two works -- the mark does not act");
                else assert.match(lines[lines.length - 1], /[Cc]lick/, where + ": the click's line last, as the margin mark's: " + tip);
            }
            assert.notOk(marks[1].hasAttribute("data-wv-refs-uncertain"), "the plain mark beside it");
            assert.notOk(marks[1].querySelector("circle[stroke-dasharray]"));
            assert.notInclude(String(marks[1].getAttribute("title")), "Several items");
            // The margin's mark (B2) says what a click does after the works.
            const full = wv._wvRefsMarkTip(reader, hit, r1.entry);
            assert.match(full, /\nSeveral items[^]*\n“⁨?Bubble entrapment[^\n]*\nCited on [^\n]*\n.*[Cc]lick/, "the click's line last (Fluent's isolation mark before a placeable): " + full);
        }
        finally { body.remove(); prow.remove(); }
    });

    // MJT 2026-11-19: "A click in the item pane of the reader should highlight the reference in the
    // reader, same color as in the preview".
    // MJT 2026-12-04: drawn as Zotero's own mark, blue both ways, 5 s both ways.
    it("C: a click on a row marks the whole entry in the PDF with the jump mark (Zotero's own look) -- one mark, Zotero's outline taken off -- until the next press in the view", async function () {
        await showSection();
        const iw = pv._iframeWindow;
        const doc = iw.document;
        const viewer = iw.PDFViewerApplication.pdfViewer;
        // A LIGHT page, pinned: the reader follows the system's theme (pdf-view.js
        // _updateColorScheme, _preferedColorTheme), and on a dark system its page is dark, the
        // mark then rightly Zotero's dark 30 % (the "dark page" test below). Unpinned, this test
        // was red on the maintainer's dark Windows only (2026-12-07; 19333ac2 never pinned it).
        const W = Cu.waiveXrays(pv);
        const was = { forced: W._forcedColorScheme };
        wvT.trace("[refs C] page theme at start: " + W._themeColorScheme + " (scheme " + W._colorScheme + ", forced " + W._forcedColorScheme + ")");
        try {
            W.setColorScheme("light");
            assert.ok(await wvT.waitFor(() => W._themeColorScheme === "light", 5000, 50), "fixture: a light page (" + W._themeColorScheme + ")");
            viewer.currentPageNumber = 1;
            await wvT.waitFor(() => viewer.currentPageNumber === 1, 3000, 50);
            const entries = await wv._wvRefsEntries(citingAtt.id);
            const e3 = entries[3];
            secRows()[3].querySelector(".wv-refs-sec-text").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            assert.ok(await wvT.waitFor(() => viewer.currentPageNumber === 2, 5000, 50), "the PDF on the entry's page (" + viewer.currentPageNumber + ")");
            const layer = await wvT.waitFor(() => doc.querySelector(".pdfViewer > .wv-refs-entryhl"), 3000, 50);
            assert.ok(layer, "the entry's mark");
            const boxes = Array.from(layer.querySelectorAll(".wv-refs-entryhl-box"));
            assert.equal(boxes.length, e3.rects.length, "a box per line of the entry: " + JSON.stringify(e3.rects));
            // page.js _pushHighlight on a light page: SELECTION_COLOR #71ADFD, opacity 0.4, multiply
            // (the layer blends: it is a stacking context, its boxes inside it).
            assert.equal(iw.getComputedStyle(boxes[0]).backgroundColor, "rgb(113, 173, 253)", "Zotero's selection colour");
            assert.equal(iw.getComputedStyle(boxes[0]).opacity, "0.4", "at Zotero's 40 %");
            assert.equal(iw.getComputedStyle(layer).mixBlendMode, "multiply", "multiplied onto the page, as Zotero's");
            assert.isFalse(layer.hasAttribute("data-wv-dark"), "a light page");
            // Not checked here on screen: the headless runner's drawSnapshot shows neither this mark nor
            // Zotero's own _highlightPosition mark of the same lines (both pure white, runs bluehl2/3 on
            // linux-a, 4 Dec), so a pixel check there proves nothing. The look on screen is checked by eye
            // at install (light and dark), against Zotero's own mark.
            // Each box covers its line: the line's box in the page, converted as pdf.js does.
            const page = viewer._pages[e3.rects[0][0]];
            const p1 = page.viewport.convertToViewportPoint(e3.rects[0][1], e3.rects[0][2]), p2 = page.viewport.convertToViewportPoint(e3.rects[0][3], e3.rects[0][4]);
            const pr = page.div.getBoundingClientRect(), br = boxes[0].getBoundingClientRect();
            assert.approximately(br.left - pr.left, Math.min(p1[0], p2[0]), 2, "the first box's left");
            assert.approximately(br.width, Math.abs(p2[0] - p1[0]), 2, "the first box's width");
            assert.notOk(Cu.waiveXrays(pv)._highlightedPosition, "Zotero's own outline taken off: one mark");
            // A press in the view takes it away.
            iw.document.getElementById("viewerContainer").dispatchEvent(new iw.PointerEvent("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, iw)));
            assert.ok(await wvT.waitFor(() => !doc.querySelector(".wv-refs-entryhl"), 2000, 50), "gone at the next press");
            // Left alone, it goes after WV_JUMP_MARK_MS (5 s): still there past Zotero's own 2 s.
            wv._wvRefsShowEntry(reader, e3);
            assert.ok(await wvT.waitFor(() => doc.querySelector(".wv-refs-entryhl"), 2000, 50), "marked again");
            const t0 = Date.now();
            await wvT.sleep(3000);   // fixed-wait: past Zotero's former 2 s, short of the 5
            assert.ok(doc.querySelector(".wv-refs-entryhl"), "still there after 3 s");
            assert.ok(await wvT.waitFor(() => !doc.querySelector(".wv-refs-entryhl"), 8000, 100), "gone after 5 s");
            wvT.trace("[refs C] the entry mark went " + (Date.now() - t0) + " ms after the 3-s check began");
        }
        finally {
            try { wv._wvRefsEntryMarkClear(doc); } catch (e) {}
            try { W.setColorScheme(was.forced || null); } catch (e) {}
        }
    });

    // MJT 2026-12-04, the way there: a click on a citation lands on its reference under Zotero's
    // own mark (pdf-view.js _navigate -> _highlightPosition, 2 s in Zotero), and it stays as long
    // as the way back's: Zotero's own call goes through the view's resettable highlight
    // (reader.ts _wvEnsureResettableHighlight), WV_JUMP_MARK_MS. Driven through the view's own
    // navigate, as Zotero's click handler calls it: proves the wrapper Weavero sets from chrome
    // is the one Zotero's code reaches.
    it("C (the way there): Zotero's own mark of a position it navigates to stays 5 s, not 2", async function () {
        await showSection();
        const iw = pv._iframeWindow;
        const W = Cu.waiveXrays(pv);
        assert.ok(W._wvHlPatched && W._wvHlOrig, "the view's highlight is Weavero's resettable one");
        const entries = await wv._wvRefsEntries(citingAtt.id);
        const r = entries[3].rects[0];
        W._highlightedPosition = null;
        const p = W.navigate(Cu.cloneInto({ position: { pageIndex: r[0], rects: [[r[1], r[2], r[3], r[4]]] } }, iw));
        if (p && typeof p.catch === "function") p.catch(() => {});
        assert.ok(await wvT.waitFor(() => !!W._highlightedPosition, 3000, 50), "Zotero marked the position");
        const t0 = Date.now();
        await wvT.sleep(3000);   // fixed-wait: past Zotero's own 2 s, short of the 5
        assert.ok(W._highlightedPosition, "still marked after 3 s (Zotero alone: 2 s)");
        assert.ok(await wvT.waitFor(() => !W._highlightedPosition, 6000, 100), "gone after 5 s");
        wvT.trace("[refs C way there] Zotero's mark went " + (Date.now() - t0) + " ms after the 3-s check began");
    });

    // The way back on a DARK page: Zotero's dark recipe (page.js _pushHighlight: 30 %,
    // plus-lighter), from the view's page theme (_themeColorScheme), as Zotero's own mark.
    it("C (dark page): the entry mark takes Zotero's dark look -- 30 %, plus-lighter", async function () {
        await showSection();
        const iw = pv._iframeWindow;
        const doc = iw.document;
        const W = Cu.waiveXrays(pv);
        const was = { forced: W._forcedColorScheme, dark: W._darkTheme };
        const entries = await wv._wvRefsEntries(citingAtt.id);
        try {
            W.setDarkTheme(Cu.cloneInto({ id: "wv-test-dark", label: "Dark", background: "#2E3440", foreground: "#D8DEE9" }, iw));
            W.setColorScheme("dark");
            assert.ok(await wvT.waitFor(() => W._themeColorScheme === "dark", 5000, 50), "fixture: a dark page (" + W._themeColorScheme + ")");
            wv._wvRefsShowEntry(reader, entries[3]);
            const layer = await wvT.waitFor(() => doc.querySelector(".pdfViewer > .wv-refs-entryhl"), 3000, 50);
            assert.ok(layer, "the entry's mark");
            assert.isTrue(layer.hasAttribute("data-wv-dark"), "marked dark");
            assert.equal(iw.getComputedStyle(layer).mixBlendMode, "plus-lighter", "added onto the page, as Zotero's");
            const box = layer.querySelector(".wv-refs-entryhl-box");
            assert.equal(iw.getComputedStyle(box).backgroundColor, "rgb(113, 173, 253)", "Zotero's selection colour");
            assert.equal(iw.getComputedStyle(box).opacity, "0.3", "at Zotero's 30 %");
        }
        finally {
            try { wv._wvRefsEntryMarkClear(doc); } catch (e) {}
            try { W.setDarkTheme(was.dark || null); } catch (e) {}
            try { W.setColorScheme(was.forced || null); } catch (e) {}
        }
    });

    // Review 2026-12-02, refs-ui-10: the mark's sheet stayed in the view's page after a disable
    // (the teardown removed two other sheets only).
    it("C (teardown): the reader page's teardown takes the entry mark and its sheet out of the view's page", async function () {
        await showSection();
        const doc = pv._iframeWindow.document;
        const entries = await wv._wvRefsEntries(citingAtt.id);
        wv._wvRefsShowEntry(reader, entries[3]);
        assert.ok(await wvT.waitFor(() => doc.querySelector(".wv-refs-entryhl"), 5000, 50), "marked");
        assert.ok(doc.getElementById("wv-refs-entryhl-style"), "its sheet in the view's page");
        wv._wvRefsReaderTeardown(reader);
        try {
            assert.notOk(doc.getElementById("wv-refs-entryhl-style"), "the mark's sheet gone");
            assert.notOk(doc.querySelector(".wv-refs-entryhl"), "the mark gone");
        }
        finally { wv._wvRefsWireReader(reader); }
    });

    // ---- citeclick140: a click on a citation shows ONLY its entry ----------------------------
    // MJT 2026-12-20 21:26: "A click on this reference higlights 2 references in the list of
    // references at the end of the paper. Why?" -- Zotero's click goes to its reference's ONE box
    // (pdf-view.js _handlePointerUp -> navigate -> _highlightPosition), and in Josserand &
    // Thoroddsen 2016 that box for "Bartolo et al. 2006b" covers the next entry's first line too.
    // 21:28, "Weavero takes the click (Recommended)": Weavero's jump to the entry it matched.
    // The fixture's real citation [1, 2, 3, 4] with its first reference's box made as tall
    // (entry [1]'s two lines and [2]'s first), clicked with pointer events through Zotero's own
    // handler. Guard of refs.ts _wvRefsCiteClick / _wvRefsEntryAt / _wvRefsShowEntry's Back point.
    const unionOf = (rs) => [Math.min(...rs.map(r => Math.min(r[1], r[3]))), Math.min(...rs.map(r => Math.min(r[2], r[4]))),
        Math.max(...rs.map(r => Math.max(r[1], r[3]))), Math.max(...rs.map(r => Math.max(r[2], r[4])))];
    /** Entry [1]'s two lines and [2]'s first: the tall box, as Zotero's in MJT's PDF. */
    async function tallFixture() {
        const entries = await wv._wvRefsEntries(citingAtt.id);
        const e0 = entries[0], e1 = entries[1];
        const p = e0.rects[0][0];
        assert.isTrue(e0.rects.every(r => r[0] === p) && e1.rects.every(r => r[0] === p), "fixture: entries [1] and [2] on one page");
        // Entry [2]'s first line (9-pt text): the top 9 points of its box.
        const b1 = unionOf(e1.rects);
        const e1top = [p, b1[0], b1[3] - 9, b1[2], b1[3]];
        const tall = unionOf([...e0.rects, e1top]);
        assert.isAbove(tall[1], unionOf(e1.rects)[1], "fixture: the tall box ends inside entry [2] (" + JSON.stringify(tall) + ")");
        citeOverlay = (await findOverlay()) || citeOverlay;
        return { entries, e0, e1, e1top, p, tall, ov: citeOverlay, ref: citeOverlay.references[0] };
    }
    /** A press and a release in the middle of overlay `ov`, as a mouse click: pointer events
     *  at its point, on the element there, through the reader's own handlers. */
    function clickOverlay(ov, mods) {
        const iw = pv._iframeWindow;
        const viewer = iw.PDFViewerApplication.pdfViewer;
        const r = ov.position.rects[0];
        const page = Cu.waiveXrays(viewer)._pages[ov.position.pageIndex];
        const a = page.viewport.convertToViewportPoint(r[0], r[1]), b = page.viewport.convertToViewportPoint(r[2], r[3]);
        const pr = page.div.getBoundingClientRect();
        const x = pr.left + (a[0] + b[0]) / 2, y = pr.top + (a[1] + b[1]) / 2;
        const target = iw.document.elementFromPoint(x, y);
        assert.ok(target, "fixture: something under the citation at " + Math.round(x) + ", " + Math.round(y));
        // A mouse's sequence: the PDF view starts a mouse press on `mousedown` (its
        // pointerdown returns for pointerType "mouse", pdf-view.js _handlePointerDown) and ends
        // it on `pointerup`. A press an earlier case left without its release keeps the view's
        // `_pointerDownTriggered`, and the view then ignores the next press, keeping that press's
        // stale position (measured 2026-12-20: page 2 at x 0, so no click on the citation): cleared.
        try { Cu.waiveXrays(pv)._pointerDownTriggered = false; } catch (e) {}
        const PE = iw.PointerEvent || iw.MouseEvent;
        const init = (buttons, pointer) => Cu.cloneInto(Object.assign({ bubbles: true, cancelable: true, composed: true, button: 0, buttons, detail: 1,
            clientX: x, clientY: y }, pointer ? { pointerType: "mouse", isPrimary: true, pointerId: 1 } : {}, mods || {}), iw);
        target.dispatchEvent(new PE("pointerdown", init(1, true)));
        target.dispatchEvent(new iw.MouseEvent("mousedown", init(1, false)));
        target.dispatchEvent(new PE("pointerup", init(0, true)));
        target.dispatchEvent(new iw.MouseEvent("mouseup", init(0, false)));
        target.dispatchEvent(new iw.MouseEvent("click", init(0, false)));
    }
    /** Page 1 at the top, long enough for the reader to note it as where the view is. */
    async function atPageOne() {
        const iw = pv._iframeWindow;
        const viewer = iw.PDFViewerApplication.pdfViewer;
        const cont = iw.document.getElementById("viewerContainer");
        viewer.currentPageNumber = 1;
        await wvT.waitFor(() => viewer.currentPageNumber === 1, 3000, 50);
        cont.scrollTop = 0;
        await wvT.sleep(500);   // fixed-wait: pdf.js reports the scroll, the reader saves the place (debounced)
        return cont.scrollTop;
    }

    it("citeclick: Zotero's box covering two entries is matched to the one whose text it is; the Ctrl/Shift target is that entry's boxes", async function () {
        await showSection();
        const { e0, p, tall, ov, ref } = await tallFixture();
        const was = ref.position;
        try {
            ref.position = Cu.cloneInto({ pageIndex: p, rects: [tall] }, pv._iframeWindow);
            const m = wv._wvRefsCiteEntry(reader, ref);
            assert.ok(m, "matched although the box is inside no entry");
            assert.equal(m.text, e0.text, "to entry [1], whose text the reference is -- not [2], which the box also covers");
            // Weavero's Ctrl/Shift/middle click on the citation (reader.ts _wvLinkClickTarget):
            // the other pane gets the entry's own boxes, not the tall one.
            const t = wv._wvLinkClickTarget(pv, ov, reader);
            assert.equal(Number(t.position.pageIndex), p, "the entry's page");
            assert.equal(t.position.rects.length, e0.rects.length, "a box per box of the entry");
            assert.deepEqual(Array.from(t.position.rects, r => Array.from(r, Number)), e0.rects.map(r => [r[1], r[2], r[3], r[4]]), "the entry's own boxes");
            // An unrelated text in the same tall box: no entry (Zotero's own click then).
            const tw = ref.text;
            ref.text = "Zimmermann, Q. 1899 Nothing alike in this list at all, whatever it says.";
            try { assert.isNull(wv._wvRefsCiteEntry(reader, ref), "a box crossing entries whose text is none of theirs: no match"); }
            finally { if (tw === undefined) delete ref.text; else ref.text = tw; }
        }
        finally { ref.position = was; }
    });

    it("citeclick: a plain click on a matched citation shows only its entry, a quarter down, no Zotero mark of the tall box; Back returns to the citation", async function () {
        await showSection();
        const iw = pv._iframeWindow;
        const doc = iw.document;
        const W = Cu.waiveXrays(pv);
        const viewer = iw.PDFViewerApplication.pdfViewer;
        const cont = doc.getElementById("viewerContainer");
        const { e0, e1top, p, tall, ov, ref } = await tallFixture();
        const was = ref.position;
        const hadOwn = Object.prototype.hasOwnProperty.call(W, "navigate");
        const nav0 = W.navigate;
        try {
            ref.position = Cu.cloneInto({ pageIndex: p, rects: [tall] }, iw);
            W._highlightedPosition = null;
            const top0 = await atPageOne();
            clickOverlay(ov);
            const layer = await wvT.waitFor(() => doc.querySelector(".pdfViewer > .wv-refs-entryhl"), 3000, 50);
            assert.ok(layer, "Weavero's entry mark (not taken: " + (wv._wvRefsCiteClickWhy || "-") + ")");
            assert.notOk(W._highlightedPosition, "Zotero's own mark (its tall box over two entries): none");
            assert.equal(Object.prototype.hasOwnProperty.call(W, "navigate"), hadOwn, "the view's navigate given back (own property as before)");
            assert.strictEqual(W.navigate, nav0, "the view's navigate given back");
            const boxes = Array.from(layer.querySelectorAll(".wv-refs-entryhl-box"));
            assert.equal(boxes.length, e0.rects.length, "a box per box of entry [1]: " + JSON.stringify(e0.rects));
            // None of them on entry [2]'s first line (which Zotero's box covered).
            const page = Cu.waiveXrays(viewer)._pages[p];
            const pr = page.div.getBoundingClientRect();
            const q1 = page.viewport.convertToViewportPoint(e1top[1], e1top[2]), q2 = page.viewport.convertToViewportPoint(e1top[3], e1top[4]);
            const l2 = { top: pr.top + Math.min(q1[1], q2[1]), bottom: pr.top + Math.max(q1[1], q2[1]) };
            for (const bx of boxes) {
                const br = bx.getBoundingClientRect();
                assert.isAtMost(Math.min(br.bottom, l2.bottom) - Math.max(br.top, l2.top), 0.5, "no box on entry [2]'s line (" + br.top + "-" + br.bottom + " / " + l2.top + "-" + l2.bottom + ")");
            }
            // Landed as every Weavero jump: the entry's first line a quarter down (or the end).
            const b = e0.rects.reduce((t, r) => (Math.max(r[2], r[4]) > Math.max(t[2], t[4]) ? r : t), e0.rects[0]);
            const pt = page.viewport.convertToViewportPoint(b[1], Math.max(b[2], b[4]));
            const quarter = cont.clientHeight / 4;
            let y = NaN, atEnd = false;
            const landed = () => {
                y = page.div.getBoundingClientRect().top - cont.getBoundingClientRect().top + pt[1];
                atEnd = cont.scrollTop >= cont.scrollHeight - cont.clientHeight - 2;
                return Math.abs(y - quarter) <= 14 || (atEnd && y >= quarter - 14);
            };
            await wvT.waitFor(landed, 3000, 50);
            assert.ok(landed(), "entry [1]'s first line at " + Math.round(y) + " px, a quarter is " + Math.round(quarter) + " px" + (atEnd ? " (the document's end)" : ""));
            assert.isAbove(Math.abs(cont.scrollTop - top0), 50, "fixture: the view moved (" + top0 + " -> " + cont.scrollTop + ")");
            // Back, as Zotero's own click allows: to where the view was, at the citation.
            await wvT.sleep(600);   // fixed-wait: the reader saves the jump's place once the scroll has settled (100 ms debounce)
            assert.isTrue(!!(W._history && W._history.canNavigateBack), "a Back point");
            W.navigateBack();
            assert.ok(await wvT.waitFor(() => Math.abs(cont.scrollTop - top0) <= 20, 3000, 50), "Back: the view at the citation again (" + cont.scrollTop + " / " + top0 + ")");
        }
        finally {
            ref.position = was;
            try { wv._wvRefsEntryMarkClear(doc); } catch (e) {}
        }
    });

    it("citeclick: no match -- Zotero's own click (its navigate and mark); a modified or middle click is not Weavero's plain-click take", async function () {
        await showSection();
        const iw = pv._iframeWindow;
        const doc = iw.document;
        const W = Cu.waiveXrays(pv);
        const { p, tall, ov, ref } = await tallFixture();
        const was = ref.position, tw = ref.text;
        try {
            ref.position = Cu.cloneInto({ pageIndex: p, rects: [tall] }, iw);
            ref.text = "Zimmermann, Q. 1899 Nothing alike in this list at all, whatever it says.";
            W._highlightedPosition = null;
            await atPageOne();
            clickOverlay(ov);
            assert.ok(await wvT.waitFor(() => !!W._highlightedPosition, 3000, 50), "Zotero navigated and marked its box");
            assert.equal(Number(W._highlightedPosition.rects[0][3]), tall[3], "its own (tall) box");
            assert.notOk(doc.querySelector(".wv-refs-entryhl"), "nothing of Weavero's");
            // The take is the plain left click's only.
            for (const m of [{ altKey: true }, { ctrlKey: true }, { shiftKey: true }, { metaKey: true }, { button: 1 }]) {
                const e = Object.assign({ button: 0, clientX: 0, clientY: 0 }, m);
                assert.isFalse(wv._wvRefsCiteClick(reader, pv, iw, e), "not taken: " + JSON.stringify(m));
            }
        }
        finally {
            ref.position = was;
            if (tw === undefined) delete ref.text; else ref.text = tw;
            W._highlightedPosition = null;
            try { if (typeof W._render === "function") W._render(); } catch (e) {}
        }
    });

    // refsorder141: the pane keeps one record per PDF; made while the PDF's own row was selected, it named the PDF.
    it("C (library): the menu's Go to the Reference in … names the paper, whichever row was selected first: the PDF's own or the paper's", async function () {
        ZT.select("zotero-pane");
        const libSec = () => { const d = Array.from(win.document.querySelectorAll("item-details")).find(x => (x.tabType === "library" || x.closest("#zotero-item-pane")) && x.getBoundingClientRect().width > 0); return d ? d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]') : null; };
        const rows = () => { const x = libSec(); return x && !x.hidden ? Array.from(x.querySelectorAll(".wv-refs-sec-row")) : []; };
        const named = async (/** @type {Zotero.Item} */ it) => {
            await win.ZoteroPane.selectItem(it.id);
            assert.ok(await wvT.waitFor(() => win.ZoteroPane.getSelectedItems(true)[0] === it.id && rows().length === 4, 15000, 100), "the four references, " + it.itemType + " selected (" + rows().length + ")");
            rows()[3].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
            const menu = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
            assert.ok(menu, "the row's dot menu");
            const go = menu.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
            const label = go ? go.getAttribute("label") : null;
            menu.hidePopup();
            await wvT.waitFor(() => !menu.isConnected || menu.state === "closed", 5000, 20);
            return label;
        };
        const title = String(citing.getDisplayTitle()).slice(0, 20);
        assert.notInclude(String(citingAtt.getDisplayTitle()), title, "fixture: the PDF's own title is another one");
        // As at Zotero's start: no record yet.
        wv._wvRefsLibCtxs = null;
        assert.include(await named(citingAtt), title, "the PDF's row selected: its paper");
        assert.include(await named(citing), title, "then the paper's");
        assert.include(await named(citingAtt), title, "and the PDF's again");
    });

    // MJT 2026-11-19: "Also in the library's item pane". Only for an item whose PDF already has
    // Zotero's structure cache, read from that cache alone: nothing generated, nothing written.
    it("C (library): the library's item pane shows the section for an item whose PDF has a structure cache, hidden for one without; nothing written", async function () {
        const cachePath = PathUtils.join(Zotero.Attachments.getStorageDirectory(citingAtt).path, ".zotero-sdt-cache");
        assert.isTrue(await IOUtils.exists(cachePath), "fixture: the reader built the citing PDF's structure cache");
        const before = await IOUtils.stat(cachePath);
        // An item whose PDF no reader ever opened ([1]'s was, by the Tab case above): made in before().
        const a1Cache = PathUtils.join(Zotero.Attachments.getStorageDirectory(freshPdf).path, ".zotero-sdt-cache");
        assert.isFalse(await IOUtils.exists(a1Cache), "fixture: a PDF never opened has no cache");
        ZT.select("zotero-pane");
        const libDet = () => Array.from(win.document.querySelectorAll("item-details")).find(d => (d.tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
        const libSec = () => { const d = libDet(); return d ? d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]') : null; };
        const libRows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-refs-sec-row")) : []; };
        await win.ZoteroPane.selectItem(citing.id);
        assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 4, 15000, 100),
            "the citing paper: its four references (section " + !!libSec() + ", hidden " + (libSec() && libSec().hidden) + ", rows " + libRows().length + ")");
        assert.deepEqual(libRows().map(r => { const m = r.querySelector(".wv-refs-mark"); return m ? m.getAttribute("data-wv-refs-kind") : null; }), ["pdf", "nopdf", "web", "pdf"], "the same marks as in the reader");
        // Split from the library too, beside the library tab (citations.6, MJT 2026-11-21 "OK").
        assert.deepEqual(Array.from(libRows()[0].querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act")), ["tab", "split", "window"], "Tab, Split, Window -- as beside a PDF; no ⋯, the dot opens the menu (MJT 2026-12-20 22:33)");
        // An item whose PDF has no cache, one without a PDF: no section, and still no cache made.
        for (const it of [fresh, a2]) {
            await win.ZoteroPane.selectItem(it.id);
            await wvT.sleep(800);
            assert.ok(!libSec() || libSec().hidden, "no section for " + it.getField("title"));
        }
        assert.isFalse(await IOUtils.exists(a1Cache), "the library pane made no cache for that PDF");
        const after = await IOUtils.stat(cachePath);
        assert.equal(after.lastModified, before.lastModified, "the citing PDF's cache file untouched");
        assert.equal(after.size, before.size);
        // A click on a row selects it, as a row of the items list, and opens nothing (MJT 2026-12-20
        // ~16:59, "Click selects"); its dot's menu's "Go to the Reference in …" opens the PDF at the entry
        // (its tab, here already open) and marks it -- the click's action until then. The menu the ⋯
        // opened is the dot's (MJT 2026-12-20 22:33, "the ⋯ goes, a click on the dot opens the
        // reference menu, as on the paper").
        await win.ZoteroPane.selectItem(citing.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 4, 10000, 100), "the rows again");
        libRows()[3].querySelector(".wv-refs-sec-text").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        assert.equal(libRows()[3].getAttribute("data-wv-refs-sel"), "true", "the click selects the row");
        libRows()[3].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        const menu = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
        assert.ok(menu, "the row's dot menu");
        assert.equal(libRows()[3].getAttribute("data-wv-refs-sel"), "true", "the dot's click leaves the selection as it was");
        // The menu's opening came after the click's turn (and the old click's open, an await away):
        // the library tab still selected -- the click opened nothing.
        assert.equal(ZT.selectedID, "zotero-pane", "the click opened nothing: the library tab stays");
        const go = menu.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
        assert.ok(go, "its Go to the Reference in …");
        assert.include(go.getAttribute("label"), String(citing.getDisplayTitle()).slice(0, 20), "naming the citing paper");
        go.doCommand();
        try { menu.hidePopup(); } catch (e) {}
        assert.ok(await wvT.waitFor(() => ZT.selectedID === reader.tabID, 10000, 100), "the citing paper's tab selected");
        assert.ok(await wvT.waitFor(() => pv._iframeWindow.document.querySelector(".wv-refs-entryhl"), 10000, 100), "the entry marked in it");
    });

    // Review 2026-12-02, refs-read-10: the library pane opened, materialized and walked a
    // structure cache in one block (162-594 ms for a long book); the reader side walks in a
    // task of its own. Both now go through _wvRefsWalkLater.
    it("C (library): the library pane walks a structure cache in a task of its own, as the reader does", async function () {
        const id = citingAtt.id;
        const now = wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.get(id);
        const rows = wv._wvRefsRowCache && wv._wvRefsRowCache.get(id);
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsWalkLater");
        const orig = wv._wvRefsWalkLater;
        let calls = 0;
        wv._wvRefsWalkLater = function (...args) { calls++; return orig.apply(this, args); };
        try {
            wv._wvRefsForget(id);
            const got = await wv._wvRefsCachedEntries(id);
            assert.ok(got && got.length === 4, "the four entries read from the cache: " + (got && got.length));
            assert.equal(calls, 1, "walked through _wvRefsWalkLater (a task after the materialize)");
        }
        finally {
            if (own) wv._wvRefsWalkLater = orig; else delete wv._wvRefsWalkLater;
            if (now && wv._wvRefsEntriesNow) wv._wvRefsEntriesNow.set(id, now);
            if (rows && wv._wvRefsRowCache) wv._wvRefsRowCache.set(id, rows);
        }
    });

    // Review 2026-12-02, citedby-10: a re-read took the queued items' PDFs out of the
    // attachment map first, then read them back over awaits; a Cited by pass matching in
    // that gap missed them. Now everything is read first and swapped in at once.
    it("a re-read keeps the index and the attachment map whole while it reads, then swaps in at once", async function () {
        const ix = await wv._wvRefsIndexEnsure();
        assert.ok(ix && ix.items.has(citing.id), "fixture: the citing paper in the index");
        const att = wv._wvRefsAttMap();
        assert.equal(att.get(citingAtt.id), citing.id, "fixture: its PDF in the attachment map");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsRead");
        const orig = wv._wvRefsRead;
        let release = null, entered = 0;
        const gate = new Promise((r) => { release = r; });
        wv._wvRefsRead = async function (...args) { entered++; await gate; return orig.apply(this, args); };
        try {
            wv._wvRefsPending = new Set([citing.id]);
            const done = wv._wvRefsFlush();
            assert.ok(await wvT.waitFor(() => entered > 0, 3000, 10), "the re-read under way");
            assert.equal(att.get(citingAtt.id), citing.id, "the PDF stays in the attachment map while its parent is read");
            assert.ok(ix.items.has(citing.id), "the record stays in the index");
            release();
            await done;
            assert.equal(wv._wvRefsAttMap().get(citingAtt.id), citing.id, "and is there after the swap");
            assert.ok(ix.items.has(citing.id));
        }
        finally {
            release();
            if (own) wv._wvRefsRead = orig; else delete wv._wvRefsRead;
        }
    });

    // refrev141 (review of the reading code 2026-12-23, finding 5): a large sync's re-read, still
    // reading when the next change's re-read ended, put its older record back.
    it("two re-reads that overlap: the item's newer record stays; a read that fails is made again with the next change", async function () {
        const ix = await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        const title = ix.items.get(citing.id).title;
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsRead");
        const orig = wv._wvRefsRead;
        let release = null, n = 0;
        const gate = new Promise((r) => { release = r; });
        wv._wvRefsRead = async function (...args) {
            const first = ++n === 1;
            const recs = await orig.apply(this, args);
            if (!first) return recs;
            // Read before the edit, slow to end.
            await gate;
            return new Map(Array.from(recs, ([k, r]) => [k, Object.assign({}, r, { title: "WV-TEST the title before the edit" })]));
        };
        try {
            wv._wvRefsPending = new Set([citing.id]);
            const a = wv._wvRefsFlush();
            assert.ok(await wvT.waitFor(() => n === 1, 3000, 10), "the first re-read under way");
            wv._wvRefsPending.add(citing.id);
            let ended = false;
            const b = wv._wvRefsFlush().then(() => { ended = true; });
            await wvT.waitFor(() => ended, 500, 10); // the second may end first: it did (never now)
            release();
            await Promise.all([a, b]);
            assert.equal(n, 2, "both read");
            assert.equal(ix.items.get(citing.id).title, title, "the newer record");
            wv._wvRefsRead = async () => { throw new Error("spec: the database is busy"); };
            wv._wvRefsPending = new Set([citing.id]);
            let err = null;
            try { await wv._wvRefsFlush(); } catch (e) { err = e; }
            assert.ok(err, "the failure is told");
            assert.isTrue(wv._wvRefsPending.has(citing.id), "the item is still to read");
            if (own) wv._wvRefsRead = orig; else delete wv._wvRefsRead;
            await wv._wvRefsFlush();
            assert.equal(wv._wvRefsPending.size, 0, "read by the next one");
            assert.equal(ix.items.get(citing.id).title, title);
        }
        finally {
            release();
            if (own) wv._wvRefsRead = orig; else delete wv._wvRefsRead;
        }
    });

    // citations.6 (MJT 2026-11-21, "OK"): Split from the LIBRARY's References rows -- the cited
    // PDF beside the library tab through the split view's shared "beside" open (Ctrl+Enter in the
    // items list's): the library on one side, the PDF on the other; the next row's Split puts its
    // PDF on that side, the first PDF's tab kept; the ⋯ menu offers it as well.
    it("C (library): rows with a PDF offer Split when the split view is on, none when off; Split puts the PDF beside the library tab, the next row's Split takes that side", async function () {
        // The split view on, whatever an earlier spec left (macOS CI, Zotero 10, 2026-12-08: row 0
        // without Split before any step of this test). Given back in the finally below.
        const splitPrefs = ["weavero.enableTabsAndWindows", "weavero.enableSplitView"].map((p) => ({ p, user: Services.prefs.prefHasUserValue("extensions.zotero." + p), v: Zotero.Prefs.get(p) }));
        for (const { p } of splitPrefs) Zotero.Prefs.set(p, true);
        ZT.select("zotero-pane");
        const libDet = () => Array.from(win.document.querySelectorAll("item-details")).find(d => (d.tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
        const libSec = () => { const d = libDet(); return d ? d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]') : null; };
        const libRows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-refs-sec-row")) : []; };
        const acts = (r) => Array.from(r.querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-refs-act"));
        // The rows of the library's pane, also while it is a side of a split.
        const rowAt = (i) => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-references"] .wv-refs-sec-row[data-wv-refs-entry="' + i + '"]');
        const pressAt = (i) => rowAt(i).querySelector('.wv-refs-btn[data-wv-refs-act="split"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const pairOf = (att) => { const t = tabOfItem(att.id); const s = t && wv._wvTabSplitOf(win, "zotero-pane"); return s && !s.dock && !s.picker && [s.left, s.right].includes("zotero-pane") && [s.left, s.right].includes(t.id) ? s : null; };
        await win.ZoteroPane.selectItem(citing.id);
        wv._wvRefsSecRefreshFor(null);
        assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 4 && acts(libRows()[0]).includes("split"), 15000, 100), "the citing paper's four references, drawn with the split view on");
        try {
            // [3]: Add and the globe (cut 4, MJT 2026-12-20 23:05: an Add for every reference you do not have).
            assert.deepEqual(libRows().map(acts), [["tab", "split", "window"], ["library"], ["add", "web"], ["tab", "split", "window"]], "Split on the rows with a PDF");
            await wvT.withPref("weavero.enableSplitView", false, async () => {
                wv._wvRefsSecRefreshFor(null);
                assert.ok(await wvT.waitFor(() => libRows().length === 4 && acts(libRows()[0]).join() === "tab,window", 5000, 50), "split view off: no Split (" + acts(libRows()[0]).join() + ")");
                // Nor in the dot's menu (the ⋯'s until 2026-12-20 22:33).
                libRows()[0].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
                const m = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 50);
                assert.ok(m, "the dot's menu");
                assert.notOk(m.querySelector('[data-wv-refs-act="split"]'), "no Open PDF in Split View there");
                assert.deepEqual(btnsOf(m).map(actOf), ["library", "tab", "window", "viewer", "copy-as"], "the buttons without Split View");
                m.hidePopup();
                // The close FINISHED before the next ⋯ click: macOS fades a menu out (~0.3 s) and it
                // keeps its id until its popuphidden (refsMenuIdle); a click inside the fade replaced
                // the fading menu and no new one came up in 5 s (macOS CI, Zotero 10, run 48171925597,
                // 2026-12-09). As refs-menu-children's closeMenu.
                assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 5000, 20), "the split-off ⋯ menu closed (state " + (win.document.getElementById("wv-refs-menu") || {}).state + ")");
            });
            wv._wvRefsSecRefreshFor(null);
            assert.ok(await wvT.waitFor(() => libRows().length === 4 && acts(libRows()[0]).includes("split"), 5000, 50), "on again: Split back");
            libRows()[0].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            const m2 = await wvT.waitFor(() => { const p = win.document.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; }, 5000, 50);
            assert.ok(m2 && m2.querySelector('[data-wv-refs-act="split"]'), "the dot's menu offers Open PDF in Split View");
            assert.deepEqual(btnsOf(m2).map(actOf), ["library", "tab", "split", "window", "viewer", "copy-as"], "the library pane's dot menu: the buttons");
            m2.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 5000, 20), "the second ⋯ menu closed (state " + (win.document.getElementById("wv-refs-menu") || {}).state + ")");
            pressAt(0);
            const s1 = await wvT.waitFor(() => pairOf(a1pdf), 15000, 100);
            assert.ok(s1, "a split of the library tab and [1]'s PDF: " + JSON.stringify(wv._wvTabSplitOf(win, "zotero-pane")));
            assert.equal(ZT.selectedID, tabOfItem(a1pdf.id).id, "the PDF's side selected");
            const t1 = tabOfItem(a1pdf.id).id;
            pressAt(3);
            const s2 = await wvT.waitFor(() => pairOf(a4gpdf), 15000, 100);
            assert.ok(s2, "[4]'s PDF (the group's copy) on the PDF side: " + JSON.stringify(wv._wvTabSplitOf(win, "zotero-pane")));
            assert.ok(ZT._tabs.some(t => t.id === t1), "[1]'s PDF keeps its tab");
            assert.notOk(pairOf(a1pdf), "no longer beside the library");
        }
        finally {
            // A menu a failed step left up (the next attempt would find it).
            try { const up = win.document.getElementById("wv-refs-menu"); if (up) up.hidePopup(); } catch (e) {}
            try { const s = wv._wvTabSplitOf(win, "zotero-pane"); if (s && !s.dock) wv._wvTabSplitSeparate(win, s.id); } catch (e) {}
            await wvT.sleep(300);
            try { ZT.select("zotero-pane"); } catch (e) {}
            for (const { p, user, v } of splitPrefs) { try { if (user) Zotero.Prefs.set(p, v); else Zotero.Prefs.clear(p); } catch (e) {} }
        }
    });

    // WV-TEMP-134867 (main 0787d5b4, merged 2026-11-19): a PDF link's popup over one of Zotero's
    // reference cards becomes the card (preview-highlight.ts _wvCitCardSwap) -- and the card shown
    // that way gets Weavero's marks like any other.
    it("popup: a PDF link over a reference card shows the card, with Weavero's marks (WV-TEMP-134867)", async function () {
        if (typeof wv._wvCitCardFor !== "function") this.skip();
        await closePopup();
        const W = Cu.waiveXrays(reader._iframeWindow);
        const r0 = Array.from(citeOverlay.position.rects[0]).map(Number);
        const ref0 = citeOverlay.references[0];
        const link = { type: "internal-link", source: "annotation", wvTest: "refs-134867",
            position: { pageIndex: 0, rects: [[r0[0] - 1, r0[1] - 1, r0[2] + 1, r0[3] + 1]] },
            destinationPosition: { pageIndex: Number(ref0.position.pageIndex), rects: [Array.from(ref0.position.rects[0]).map(Number)] } };
        const cl = Cu.cloneInto(link, W);
        // version: a made-up link is not on the page, and 11.0-beta.11 desktop (reader 3fd95ec2) opens nothing
        // for it: the Zotero 10 route, the same `_onSetOverlayPopup` Weavero wraps.
        if (typeof pv._openOverlayPopup === "function" && !(pv._options && pv._options.linkScan)) await pv._openOverlayPopup(cl);
        else {
            // Zotero 10.0.8: the open's two steps by hand, as openPopup does (the rect from the
            // reader's own copy: an array of this scope is out of the page's reach).
            const popup = W.Object.assign(new W.Object(), cl);
            popup.rect = Cu.cloneInto(Array.from(pv.getClientRect(cl.position.rects[0], 0)), W);
            pv._onSetOverlayPopup(popup);
        }
        const st = await wvT.waitFor(() => { const s = state(); return s && s.type ? s : null; }, 15000, 50);
        assert.equal(st && st.type, "citation", "the card, not the page picture");
        assert.ok(await wvT.waitFor(() => rowsOf().length === 4 && ctlOf(rowFor(0)), 15000, 50), "its rows, marked (rows " + rowsOf().length + ")");
        assert.equal(kindOf(rowFor(0)), "pdf");
        assert.equal(kindOf(rowFor(1)), "nopdf");
        await closePopup();
    });

    // Zotero renders a hidden section never, its refresh included
    // (itemPaneSectionElementBase.mjs _forceRenderAll): a section hidden while
    // the paper's list was not read yet stayed hidden for good on 1.1.1-refs.2
    // (live check on 11.0-beta.4: every paper, "References", 0 rows).
    it("C: a section hidden while the paper's list was not read yet comes up once it is", async function () {
        await showSection();
        const el = secEl();
        wv._wvRefsEntriesNow.delete(citingAtt.id);
        if (wv._wvRefsRowCache) wv._wvRefsRowCache.delete(citingAtt.id);
        el._handleItemChange();
        assert.isTrue(el.hidden, "fixture: hidden while the list is not known");
        assert.ok(await wvT.waitFor(() => !el.hidden && secRows().length === 4, 10000, 100),
            "shown with its rows once the list is read (hidden " + el.hidden + ", rows " + secRows().length + ")");
    });

    it("C: the section goes with its setting and comes back with it", async function () {
        await showSection();
        await wvT.withPref("weavero.referencesSection", false, async () => {
            assert.ok(await wvT.waitFor(() => !wv._wvRefsSecKey && !(det() && det().querySelector('item-pane-custom-section[data-pane$="weavero-references"]')), 8000, 100),
                "unregistered, gone from the item pane");
        });
        assert.ok(await wvT.waitFor(() => secEl(), 10000, 100), "registered again with the setting on");
        try { if (cpWas !== null) win.ZoteroContextPane.collapsed = cpWas; } catch (e) {}
    });

    // ---- the library badge: copies only in other libraries ---------------------
    // MJT 2026-11-19 ("Group badge", then "the icon of the library that holds
    // the copy"): when no copy of a reference is in the citing paper's library,
    // its mark -- the popup row's, the reference list's, the section row's --
    // carries the badge of the library its best copy is in: the tab strip's
    // teal temple for a group, My Library's blue one; the tooltips say "Only
    // in <library>", and the menus name that library.

    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "");
    const userLibName = () => String(/** @type {any} */ (Zotero.Libraries.get(Zotero.Libraries.userLibraryID)).name);
    /** A mark's library badge: "group", "user", or null; with the mark's own attribute agreeing. */
    const badgeOf = (mark) => {
        if (!mark) return "no mark";
        const b = mark.querySelector(":scope > .wv-refs-libbadge");
        const kind = b ? b.getAttribute("data-wv-lib") : null;
        assert.equal(mark.getAttribute("data-wv-refs-lib"), kind, "the mark says the same as its badge");
        return kind;
    };
    /** A mark's library badge has its corner 40 % across and 30 % down its dot -- on every
     *  surface, as in the PDF's margin (MJT 2026-11-20; refs.ts BADGE_AT). */
    const badgeBeside = (mark, label) => {
        const dot = mark.querySelector(":scope > svg").getBoundingClientRect();
        const b = mark.querySelector(":scope > .wv-refs-libbadge").getBoundingClientRect();
        assert.approximately(b.left, dot.left + 0.4 * (dot.right - dot.left), 1, label + ": the badge's corner 40 % across its dot");
        assert.approximately(b.top, dot.top + 0.3 * (dot.bottom - dot.top), 1, label + ": and 30 % down");
    };
    const popMark = (k) => rowMark(rowFor(k));
    const bibMarkOf = (k) => bibMarks().find(m => m.getAttribute("data-wv-refs-entry") === String(k)) || null;
    const secMarkOf = (k) => { const r = secRows().find(x => x.getAttribute("data-wv-refs-entry") === String(k)); return r ? r.querySelector(".wv-refs-mark") : null; };
    /** Each badge beside the reference list ends before its entry's text. */
    async function badgesClearOfText(label) {
        for (const m of bibMarks()) {
            const b = m.querySelector(".wv-refs-libbadge");
            if (!b) continue;
            const box = await entryBox(Number(m.getAttribute("data-wv-refs-entry")));
            const r = b.getBoundingClientRect();
            assert.isAbove(r.width, 0, label + ": the badge is drawn");
            assert.isAtMost(r.right, box.left + 1, label + ": the badge ends before its entry (" + r.right + " vs " + box.left + ")");
            // Its corner on its dot's centre: half the dot across, half down (MJT 2026-11-20).
            const d = m.querySelector(":scope > svg").getBoundingClientRect();
            assert.approximately(r.left, d.left + 0.4 * (d.right - d.left), 0.75, label + ": the badge's corner 40 % across its dot");
            assert.approximately(r.top, d.top + 0.3 * (d.bottom - d.top), 0.75, label + ": and 30 % down");
        }
    }
    /** Open the reference-list mark k's menu: its buttons as [act, tooltip], its library
     *  button as [copy id, label, tooltip] (DEC-55: the card has no library line in the menu),
     *  and the entries of its "+N" menu as [copy id, name, tooltip] (none with one library). */
    async function bibMenu(k) {
        const m = bibMarkOf(k);
        assert.ok(m, "a mark beside entry " + k);
        const iw = pv._iframeWindow;
        m.dispatchEvent(new iw.MouseEvent("click", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, iw)));
        const menu = await wvT.waitFor(() => { const x = win.document.getElementById("wv-refs-menu"); return x && x.querySelector("menuitem") ? x : null; }, 5000, 50);
        assert.ok(menu, "the menu");
        const out = {
            btns: Array.from(menu.querySelectorAll("menugroup.wv-refs-btn-row > *")).map(i => [i.getAttribute("data-wv-refs-act"), plain(i.getAttribute("tooltiptext"))]),
            lib: Array.from(menu.querySelectorAll('menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"]')).map(n => [n.getAttribute("data-wv-refs-copy"), plain(n.getAttribute("label")), plain(n.getAttribute("tooltiptext") || "")])[0] || null,
            more: Array.from(menu.querySelectorAll('menugroup.wv-refs-btn-row > menu[data-wv-refs-act="libraries"] menuitem[data-wv-refs-act="library"]')).map(n => [n.getAttribute("data-wv-refs-copy"), plain(n.getAttribute("label")), plain(n.getAttribute("tooltiptext") || "")]),
            cardLib: !!menu.querySelector(".wv-refs-card .wv-refs-card-lib"),
        };
        menu.hidePopup();
        await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50);
        return out;
    }
    /** Run `fn` with the spec's helpers (popup, marks, section) on reader `r`. */
    async function onReader(r, fn) {
        const saved = [reader, ir, pv, citeOverlay];
        try {
            reader = r;
            ir = Cu.waiveXrays(r._internalReader);
            pv = await wvT.waitFor(() => {
                try {
                    const v = ir._primaryView;
                    return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages && v._pdfPages[0] ? v : null;
                } catch (e) { return null; }
            }, 30000);
            assert.ok(pv, "its PDF view is up");
            citeOverlay = await findOverlay();
            assert.ok(citeOverlay, "Zotero linked its citation [1, 2, 3, 4]");
            await wvT.waitFor(() => r._wvRefsMO, 15000, 100);
            await fn();
        }
        finally {
            try { await closePopup(); } catch (e) {}
            [reader, ir, pv, citeOverlay] = saved;
        }
    }

    it("badge: a reference only in a group gets the group's badge on its three marks, \"Only in <group>\"; the ones in this library none", async function () {
        // "The plain buttons" below: [1]'s PDF not open (the library Split test opens it).
        await closeCitedTabs();
        const a3g = await article({ title: "Thin films on soft substrates and their slow drainage dynamics", date: "2021", _first: "Foster" }, group.libraryID);
        try {
            assert.ok(await until(async () => { await openPopup(); return badgeOf(popMark(2)) === "group"; }, 10000, 600), "[3] marked with the group's badge in the popup");
            assert.equal(plain(popMark(2).getAttribute("title")), "Only in wv-refs-group, without a PDF.");
            badgeBeside(popMark(2), "the popup");
            for (const k of [0, 1, 3]) assert.isNull(badgeOf(popMark(k)), "[" + (k + 1) + "] has a copy in My Library, the citing paper's: no badge");
            assert.equal(plain(popMark(0).getAttribute("title")), "In your libraries (" + userLibName() + "), with a PDF.", "the popup dot's status line");
            // The reference list's marks.
            assert.ok(await wvT.waitFor(() => bibMarks().length === 4 && bibMarkOf(2) && bibMarkOf(2).getAttribute("data-wv-refs-kind") === "nopdf", 8000, 100), "four marks beside the list, [3] a blue dot now (" + bibMarks().length + ")");
            assert.equal(badgeOf(bibMarkOf(2)), "group");
            assert.equal(plain(bibMarkOf(2).getAttribute("title")), "Only in wv-refs-group, without a PDF.\nCited on p. 1\nClick for its details.");
            for (const k of [0, 1, 3]) assert.isNull(badgeOf(bibMarkOf(k)), "entry " + k + ": no badge");
            await marksBesideEntries("with a badge");
            await badgesClearOfText("with a badge");
            // [4]'s best copy is the group's (with a PDF), a copy is here too:
            // no badge, and the menu names where the copy it opens is.
            const m4 = await bibMenu(3);
            assert.deepEqual(m4.btns.map(x => x[0]), ["library", "libraries", "tab", "split", "window", "viewer", "copy-as"], JSON.stringify(m4));
            assert.isFalse(m4.cardLib, "DEC-55: no library line in the menu's card");
            // The library button names the citing paper's library, which holds a copy; "+1"
            // lists both, each entry showing its own copy (Show in Library, MJT 2026-11-26).
            assert.deepEqual(m4.lib, [String(a4u.id), userLibName(), "Show in " + userLibName() + " (this paper's library)"], "the citing paper's library first");
            assert.sameDeepMembers(m4.more.map(x => [x[0], x[1]]), [[String(a4g.id), "wv-refs-group"], [String(a4u.id), userLibName()]], "its libraries, each with its own copy");
            assert.include(m4.more.map(x => x[2]), "Show in wv-refs-group", "a name says what a click does");
            const m1 = await bibMenu(0);
            assert.deepEqual(m1.btns.slice(1, 4).map(x => x[1]), ["Open in a new tab", "Open in split view", "Open in a new window"], "a copy in this library: the plain buttons");
            assert.deepEqual(m1.lib.slice(1), [userLibName(), "Show in " + userLibName() + " (this paper's library)"], "and its one library on the library button");
            assert.deepEqual(m1.more, [], "no +N with one library");
            // The References section.
            await showSection();
            assert.ok(await wvT.waitFor(() => secMarkOf(2) && secMarkOf(2).getAttribute("data-wv-refs-kind") === "nopdf", 8000, 100), "the section's [3] marked");
            assert.equal(badgeOf(secMarkOf(2)), "group");
            // The row's dot opens the reference's menu (MJT 2026-12-20 22:33): the margin mark's words, its click line too.
            assert.equal(plain(secMarkOf(2).getAttribute("title")), "Only in wv-refs-group, without a PDF.\nCited on p. 1\nClick for its details.");
            badgeBeside(secMarkOf(2), "the References row");
            for (const k of [0, 1, 3]) assert.isNull(badgeOf(secMarkOf(k)), "section row " + k + ": no badge");
        }
        finally { await wvT.erase(a3g); }
        assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "web"; }, 10000, 600), "[3] the grey ring again once the copy is gone");
        assert.ok(await wvT.waitFor(() => bibMarks().length === 4 && bibMarkOf(2) && bibMarkOf(2).getAttribute("data-wv-refs-kind") === "web", 8000, 100), "its mark in the PDF the grey ring again");
    });

    it("badge: from a paper in a group, My Library's badge for a copy only there, the other group's for one only there, none for one in the same group", async function () {
        // "Open in a new tab" below: [1]'s PDF not open.
        await closeCitedTabs();
        const citingG = await article({ title: "WV-TEST references fixture in a group", date: "2026", _first: "Tester" }, group.libraryID);
        const a2b = await article({ title: "Bubble entrapment beneath falling droplets of viscous oil", date: "2019", _first: "Davis" }, groupB.libraryID);
        const a3b = await article({ title: "Thin films on soft substrates and their slow drainage dynamics", date: "2021", _first: "Foster" }, groupB.libraryID);
        let attG = null, readerG = null;
        try {
            attG = await importFile("wv-refs-citing-g", fixturePDF(), { parentItemID: citingG.id });
            assert.equal(attG.libraryID, group.libraryID, "fixture: the citing PDF in the group");
            readerG = await wvT.openReaderTab(attG.id);
            assert.ok(readerG, "the group's citing paper opened");
            const ML = userLibName();
            await onReader(readerG, async () => {
                assert.ok(await until(async () => { await openPopup(); return badgeOf(popMark(2)) === "group"; }, 15000, 600), "[3] marked from the second group");
                assert.equal(badgeOf(popMark(0)), "user", "[1], only in My Library: My Library's badge");
                assert.equal(plain(popMark(0).getAttribute("title")), "Only in " + ML + ", with a PDF.");
                assert.equal(badgeOf(popMark(1)), "user", "[2], in My Library and the second group: My Library's copy first");
                // Every library holding a copy, named (MJT 2026-11-20: "Only in My Library is
                // wrong, because it is also in another group library").
                assert.equal(plain(popMark(1).getAttribute("title")), "Only in \u201c" + ML + "\u201d and \u201cwv-refs-group-b\u201d, without a PDF.", "several names each in quotes");
                assert.equal(plain(popMark(2).getAttribute("title")), "Only in wv-refs-group-b, without a PDF.");
                assert.isNull(badgeOf(popMark(3)), "[4] has a copy in the citing paper's group: no badge");
                assert.equal(plain(popMark(3).getAttribute("title")), "In your libraries (wv-refs-group), with a PDF.");
                // The card: on the row's hover now (several references in this popup).
                const hc = await hoverCardFor(1);
                assert.ok(hc, "[2]'s card on its row's hover");
                // The card's button line in place of its library line (cardbtn140, MJT 2026-12-20
                // 20:11): its library button names the first library and shows its copy, "+1 ▾" the
                // other library holding one (MJT 2026-11-20: "Only in My Library is wrong, because it
                // is also in another group library"), as on the menu's card (DEC-55).
                assert.notOk(hc.querySelector(".wv-refs-card-lib"), "no library line: the button line instead");
                const hline = hc.querySelector(":scope > .wv-refs-ctl[data-wv-refs-line]");
                const hlb = hline && hline.querySelector('.wv-refs-btn[data-wv-refs-act="library"]');
                const hmore = hline && hline.querySelector('.wv-refs-btn[data-wv-refs-act="libraries"]');
                const hl = hlb ? [plain(hlb.textContent), hlb.getAttribute("data-wv-refs-copy"), hmore ? plain(hmore.textContent) : null] : null;
                await hoverLeave(rowFor(1));
                assert.deepEqual(hl, [ML, String(a2.id), "+1"], "My Library's copy first, then +1 for the second group's");
                // The reference list's marks.
                assert.ok(await wvT.waitFor(() => bibMarks().length === 4, 10000, 100), "four marks beside its list (" + bibMarks().length + ")");
                assert.deepEqual([0, 1, 2, 3].map(k => badgeOf(bibMarkOf(k))), ["user", "user", "group", null]);
                assert.equal(plain(bibMarkOf(0).getAttribute("title")), "Only in " + ML + ", with a PDF.\nCited on p. 1\nClick for its details and where to open it.");
                await marksBesideEntries("from the group");
                await badgesClearOfText("from the group");
                const m1 = await bibMenu(0);
                // One library holds [1]: the card names it, and the name shows it there.
                assert.equal(m1.btns[1][1], "Open in a new tab", JSON.stringify(m1));
                assert.deepEqual(m1.lib.slice(1), [ML, "Show in " + ML], "the library button: away from the citing paper's group");
                assert.deepEqual(m1.more, [], "no +N with one library");
                // The References section.
                await showSection();
                assert.ok(await wvT.waitFor(() => secRows().length === 4 && secMarkOf(2) && secMarkOf(2).getAttribute("data-wv-refs-kind") === "nopdf", 10000, 100), "its section's rows");
                assert.deepEqual([0, 1, 2, 3].map(k => badgeOf(secMarkOf(k))), ["user", "user", "group", null]);
                assert.equal(plain(secMarkOf(2).getAttribute("title")), "Only in wv-refs-group-b, without a PDF.\nCited on p. 1\nClick for its details.", "the dot acts: the margin mark's words");
            });
        }
        finally {
            try { if (readerG) wvT.closeReaderTab(readerG); } catch (e) {}
            await wvT.sleep(500);
            try { ZT.select(reader.tabID); } catch (e) {}
            await wvT.erase(a3b, a2b, attG, citingG);
        }
        // The first paper's [3] is the grey ring again, its [2] and [3] badge-free.
        assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "web"; }, 10000, 600), "[3] the grey ring again from My Library's paper");
        assert.ok(await wvT.waitFor(() => bibMarks().length === 4 && bibMarkOf(2) && bibMarkOf(2).getAttribute("data-wv-refs-kind") === "web", 8000, 100), "its mark in the PDF the grey ring again");
    });

    // ---- Open in Browser (1.2.1-refs.9) ---------------------------------------
    // MJT 2026-11-20: a reference in none of your libraries gets a globe (the
    // popup's row, the section's row) and "Open in Browser" in the row's
    // right-click menu. Its own link opens as it is; else Crossref is asked --
    // on the click only -- and a confident answer opens at doi.org, anything else
    // a Google Scholar search. No real network here: Zotero.HTTP.request and
    // Zotero.launchURL are stubbed (the decision itself: test/refs-web.spec.js).

    const FOSTER_DOI = "10.5555/wv.refs.foster";
    // A whole record, as Crossref gives one: since 2026-12-31 its title and its place are compared too, as Add compares them.
    const answer = (title) => ({ message: { items: [{ DOI: FOSTER_DOI, score: 88.5, type: "journal-article", author: [{ family: "Foster", given: "R.", sequence: "first" }], issued: { "date-parts": [[2021]] },
        title: [title], "container-title": ["Annu. Rev. Test Fluid"], volume: "53", page: "33-58" }] } });
    const CONFIDENT = answer("Thin films on soft substrates and their slow drainage dynamics");
    const WEAK = { message: { items: [{ DOI: "10.5555/wv.refs.other", score: 31.2, author: [{ family: "Zheng", sequence: "first" }], issued: { "date-parts": [[2022]] }, title: ["Something else"] }] } };
    /** Run `fn` with Crossref answering `answer(url)` (a value, a promise, or a throw) and the
     *  browser stubbed: `net.calls` the Crossref requests, `net.opened` the URLs opened. */
    async function withNet(answer, fn) {
        const H = Zotero.HTTP;
        const origReq = H.request, origLaunch = Zotero.launchURL;
        const net = { calls: [], opened: [] };
        /** @type {any} */ (H).request = function (method, url, opts) {
            if (!/api\.crossref\.org/.test(String(url))) return origReq.apply(this, /** @type {any} */ (arguments));
            net.calls.push({ method, url: String(url), opts });
            return Promise.resolve(answer(String(url))).then((json) => ({ status: 200, response: json }));
        };
        Zotero.launchURL = (u) => { net.opened.push(String(u)); };
        wv._wvRefsWebForget();
        try { await fn(net); }
        finally { H.request = origReq; Zotero.launchURL = origLaunch; wv._wvRefsWebForget(); }
    }
    const scholarQ = (u) => decodeURIComponent(String(u).replace(/^https:\/\/scholar\.google\.com\/scholar\?q=/, ""));
    const secBtn = (k, act) => { const r = secRows().find(x => x.getAttribute("data-wv-refs-entry") === String(k)); return r ? r.querySelector('.wv-refs-btn[data-wv-refs-act="' + act + '"]') : null; };

    it("Open in Browser: the globe on a reference you do not have -- popup row and section row -- none on the others; nothing asked while they show", async function () {
        // The badge tests above put copies of [3] in groups and erase them; the index lets go of
        // them a moment later (its observer). Set first, never left to their trailing waits
        // (tests.md): a failed badge test skips them (run os1, "['library', 'copy']").
        assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "web"; }, 10000, 600), "fixture: [3] in none of your libraries");
        await withNet(() => CONFIDENT, async (net) => {
            await openPopup();
            assert.deepEqual(actsOf(rowFor(2)), ["add", "web"], "[3]'s popup row: Add and the globe");
            for (const k of [0, 1, 3]) assert.notInclude(actsOf(rowFor(k)), "web", "[" + (k + 1) + "] is in your library: no globe");
            const g = ctlOf(rowFor(2)).querySelector('.wv-refs-btn[data-wv-refs-act="web"]');
            assert.match(g.getAttribute("title"), /Crossref.*Google Scholar/, "its tooltip says what a click does: " + g.getAttribute("title"));
            await showSection();
            assert.ok(secBtn(2, "web"), "[3]'s section row: the globe");
            for (const k of [0, 1, 3]) assert.notOk(secBtn(k, "web"), "section row " + k + ": none");
            assert.equal(net.calls.length, 0, "no request until a click");
        });
    });

    it("Open in Browser: a confident Crossref answer opens doi.org; the request names the entry, two rows, nothing of the user's", async function () {
        await withNet(async () => { await wvT.sleep(400); return CONFIDENT; }, async (net) => {
            await openPopup();
            const btn = press(rowFor(2), "web");
            assert.ok(await wvT.waitFor(() => btn.hasAttribute("data-wv-refs-busy"), 2000, 20), "the globe shows the lookup");
            assert.match(btn.getAttribute("title"), /Looking up/);
            assert.ok(await wvT.waitFor(() => net.opened.length, 5000, 20), "something opened");
            assert.deepEqual(net.opened, ["https://doi.org/" + FOSTER_DOI]);
            assert.equal(net.calls.length, 1, "one request");
            const c = net.calls[0];
            assert.equal(c.method, "GET");
            assert.match(c.url, /^https:\/\/api\.crossref\.org\/works\?query\.bibliographic=[^&]+&rows=2$/);
            assert.include(decodeURIComponent(c.url), "Foster, R. 2021 Thin films on soft substrates", "the entry's text");
            assert.notMatch(c.url, /mailto|%40|@/, "no e-mail");
            assert.isAtMost(c.opts.timeout, 5000, "a timeout of 5 s at most");
            assert.isTrue(c.opts.anon, "no cookies");
            assert.notOk(c.opts.headers && Object.keys(c.opts.headers).some(h => /user-agent|from/i.test(h)), "Zotero's own User-Agent, nothing added");
            assert.ok(await wvT.waitFor(() => !state(), 3000, 50), "the popup closed");
            // Asked again: from this session's memory, nothing requested.
            await openPopup();
            press(rowFor(2), "web");
            assert.ok(await wvT.waitFor(() => net.opened.length === 2, 3000, 20));
            assert.equal(net.opened[1], net.opened[0]);
            assert.equal(net.calls.length, 1, "not asked twice");
        });
    });

    it("Open in Browser: a weak answer, an error, or no answer within 5 s opens a Google Scholar search (title, first author, year)", async function () {
        const want = "Thin films on soft substrates and their slow drainage dynamics Foster 2021";
        await showSection();
        await withNet(() => WEAK, async (net) => {
            secBtn(2, "web").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            assert.ok(await wvT.waitFor(() => net.opened.length, 5000, 20), "opened");
            assert.equal(scholarQ(net.opened[0]), want, net.opened[0]);
            assert.match(net.opened[0], /^https:\/\/scholar\.google\.com\/scholar\?q=/);
        });
        await withNet(() => { throw new Error("offline"); }, async (net) => {
            const t = await wv._wvRefsWebOpen(reader, { text: "[3] Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics.", rects: [] });
            assert.equal(t && t.how, "scholar", "an error: Google Scholar");
            await wv._wvRefsWebOpen(reader, { text: "[3] Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics.", rects: [] });
            assert.equal(net.calls.length, 2, "a failed ask is not kept: the next click asks again");
        });
        await withNet(() => new Promise(() => {}), async (net) => {
            const t0 = Date.now();
            const t = await wv._wvRefsWebOpen(reader, { text: "Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics. Annu. Rev. Test Fluid 53, 33-58.", rects: [] });
            const ms = Date.now() - t0;
            assert.equal(t && t.how, "scholar", "no answer: Google Scholar");
            assert.equal(scholarQ(net.opened[0]), want);
            assert.ok(ms >= 4500 && ms < 9000, "after the 5-s timeout (" + ms + " ms)");
        });
    });

    it("Open in Browser: a DOI or URL written in the entry, or the PDF's own link, opens as it is, nothing asked -- never the citing paper's DOI", async function () {
        await withNet(() => answer("Thin films on soft substrates"), async (net) => {
            const base = "Foster, R. 2021 Thin films on soft substrates. Annu. Rev. Test Fluid 53, 33-58. ";
            let t = await wv._wvRefsWebOpen(reader, { text: base + "doi:10.5555/wv.refs.written", rects: [] });
            assert.deepEqual([t.how, net.opened[0]], ["doi", "https://doi.org/10.5555/wv.refs.written"]);
            t = await wv._wvRefsWebOpen(reader, { text: base + "https://example.org/foster.html", rects: [] });
            assert.deepEqual([t.how, net.opened[1]], ["url", "https://example.org/foster.html"]);
            t = await wv._wvRefsWebOpen(reader, { text: base, rects: [], url: "https://example.org/the-pdf-link" });
            assert.deepEqual([t.how, net.opened[2]], ["pdf", "https://example.org/the-pdf-link"]);
            assert.equal(net.calls.length, 0, "nothing asked");
            t = await wv._wvRefsWebOpen(reader, { text: base + "https://doi.org/10.5555/wv.refs.citing", rects: [] });
            assert.equal(t.how, "crossref", "the citing paper's own DOI (a page footer) is not the entry's: asked");
            assert.equal(net.calls.length, 1);
            // The tooltips name the link a click opens (MJT 2026-11-20, "does it make sense to
            // show also the link that it will open?"); without one, what the click does --
            // and nothing is asked on a hover.
            // One tooltip for the globe on a row and the grey ring in the PDF, which do the
            // same (MJT: "I don't see why the message and icon should be different").
            const ring = (text) => plain(wv._wvRefsWebTip(reader, { text, rects: [] }));
            assert.equal(ring(base + "doi:10.5555/wv.refs.written"), "Not found in your libraries.\nClick to open in your browser: https://doi.org/10.5555/wv.refs.written");
            assert.equal(ring(base + "https://example.org/foster.html"), "Not found in your libraries.\nClick to open in your browser: https://example.org/foster.html");
            assert.equal(ring(base), "Not found in your libraries.\nClick to look it up online (Crossref, else a Google Scholar search).");
            assert.equal(ring(base + "https://doi.org/10.5555/wv.refs.citing"), ring(base), "never the citing paper's own DOI");
            assert.equal(net.calls.length, 1, "no request for a tooltip");
        });
    });

    // CHANGED ON PURPOSE (MJT 2026-12-26, "I would expect a classical menu with action options"): the right-click is a
    // plain menu (row-menu.ts); the grey ring's card and the card of one you have are the dot's (the next case).
    it("Open in Browser: the right-click menu of a section row -- plain entries, no card, for a reference you do not have and for one you have", async function () {
        await showSection();
        const rowOf = (k) => secRows().find(x => x.getAttribute("data-wv-refs-entry") === String(k));
        const rclick = (el) => el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 300, screenY: 300 }));
        const menuNow = () => wvT.waitFor(() => { const m = win.document.getElementById("wv-row-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        const actsOf = (m) => Array.from(m.children).map(c => c.localName === "menuseparator" ? "|" : c.getAttribute("data-wv-am") || c.getAttribute("data-wv-refs-act"));
        await withNet(() => CONFIDENT, async (net) => {
            rclick(rowOf(2).querySelector(".wv-refs-sec-text"));
            const m = await menuNow();
            assert.ok(m, "a menu");
            // (The places of "Cited on" are a group of their own since MJT 2026-12-26 23:01: they scroll.)
            assert.isNull(m.querySelector(".wv-refs-card, menugroup:not(.wv-cites-places)"), "no card, no button row");
            assert.deepEqual(actsOf(m), ["web", "|", "cites", "|", "add", "add-to", "|", "report"]);
            assert.isAbove(m.querySelectorAll('menu[data-wv-refs-act="cites"] menuitem[data-wv-refs-act="cited-at"]').length, 0, "every place, in the submenu");
            const web = m.querySelector('[data-wv-refs-act="web"]');
            assert.equal(web.getAttribute("label"), "Open in Browser");
            assert.equal(net.calls.length, 0, "nothing asked before Open in Browser is chosen");
            web.doCommand();
            assert.ok(await wvT.waitFor(() => net.opened.length, 5000, 20), "the entry opened");
            assert.deepEqual(net.opened, ["https://doi.org/" + FOSTER_DOI]);
            try { m.hidePopup(); } catch (e) {}
            await wvT.waitFor(() => !win.document.getElementById("wv-row-menu"), 3000, 50);
        });
        rclick(rowOf(0).querySelector(".wv-refs-sec-text"));
        const m0 = await menuNow();
        assert.ok(m0, "[1]: its menu");
        assert.isNull(m0.querySelector(".wv-refs-card, menugroup:not(.wv-cites-places)"), "no card, no button row");
        assert.includeMembers(actsOf(m0), ["tab", "split", "window", "viewer", "cites", "copy-as", "report"], actsOf(m0).join(" "));
        m0.hidePopup();
        await wvT.waitFor(() => !win.document.getElementById("wv-row-menu"), 3000, 50);
    });

    // MJT 2026-11-20: "I would remove the popup from the circles, in the citation popup and
    // in the item pane ... In contrast, in the PDF file itself ... everything is collapsed
    // into the click on the circle". CHANGED ON PURPOSE (MJT 2026-12-20 22:29/22:33, cut 3):
    // the item pane's References row lost its ⋯, and a click on its dot opens the reference's
    // menu -- the ⋯ menu with its card for one you have, the grey ring's card for one you do
    // not have -- and no longer shows the entry as the row does. A popup row's mark still does not act
    // (the master 22:48: the 11-20 rule stands for the citation popup).
    it("a popup row's mark does not act; a References row's dot opens the reference's menu, its ring the grey ring's card -- nothing opened online, the entry not shown", async function () {
        const menuNow = () => wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" && m.querySelector("menuitem") ? m : null; }, 5000, 50);
        const closeIt = async (m) => { m.hidePopup(); await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50); };
        // The popup: [1]'s dot.
        await openPopup();
        const iw = reader._iframeWindow;
        const PE = iw.PointerEvent || iw.MouseEvent;
        const pressEl = (el) => el.dispatchEvent(new PE("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }, iw)));
        const noMenu = async (label) => { await wvT.sleep(400); assert.notOk(win.document.getElementById("wv-refs-menu"), label); };
        pressEl(rowMark(rowFor(0)));
        await noMenu("the popup's dot: no menu");
        // The References row: [1]'s dot, then [3]'s ring.
        await showSection();
        const secMark = (k) => secRows().find(x => x.getAttribute("data-wv-refs-entry") === String(k)).querySelector(".wv-refs-mark");
        const shown = [];
        const se = wv._wvRefsShowEntry;
        wv._wvRefsShowEntry = (_rd, entry) => { shown.push(entry && entry.text); };
        try {
            secMark(0).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            const m0 = await menuNow();
            assert.ok(m0 && m0.querySelector('.wv-refs-card[data-wv-refs-card="' + a1.id + '"]'), "the row's dot: [1]'s menu, its card");
            await closeIt(m0);
            await withNet(() => CONFIDENT, async (net) => {
                secMark(2).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
                const m2 = await menuNow();
                assert.ok(m2 && m2.querySelector('.wv-refs-card[data-wv-refs-web="true"]'), "the row's ring: the grey ring's card");
                await closeIt(m2);
                assert.deepEqual(net.opened, [], "the row's ring: nothing opened online");
            });
            assert.deepEqual(shown, [], "a click on the dot opens the menu, it does not show the entry");
        }
        finally { wv._wvRefsShowEntry = se; }
        // And the popup's ring.
        await openPopup();
        await withNet(() => CONFIDENT, async (net) => {
            pressEl(rowMark(rowFor(2)));
            await wvT.sleep(400);
            assert.deepEqual(net.opened, [], "the popup's ring: nothing opened online");
        });
    });

    // CHANGED ON PURPOSE (MJT 2026-12-03, ring card): the ring's click shows its card, and the
    // link it opened at once has left its tooltip -- a title, as the dots' (two lines); until
    // then Weavero's URL tip drew "Click to open in your browser: <link>", the link coloured
    // (MJT 2026-11-20, "Put the tooltip on different lines. Color the link ...").
    it("the grey ring's tip in the PDF: its title, two lines -- where it is cited, or details -- no link, no URL tip", async function () {
        const ring = await wvT.waitFor(() => bibMarks().find(x => x.getAttribute("data-wv-refs-entry") === "2") || null, 10000, 100);
        assert.ok(ring, "the ring beside [3]");
        assert.equal(plain(ring.getAttribute("title")), "Not found in your libraries.\nCited on p. 1\nClick to see where it is cited.", "[3] is cited on page 1: its places");
        assert.notInclude(ring.getAttribute("title"), "http", "no link in it");
        const noPlace = plain(wv._wvRefsMarkTip(reader, null, { text: "[9] Nobody, A. 1999 Nowhere.", rects: [] }));
        assert.equal(noPlace, "Not found in your libraries.\nClick for details.", "no place known: details");
        // A popup row's or a References row's ring (statusOnly): where the reference is, the same first line.
        assert.equal(plain(wv._wvRefsMarkTip(reader, null, { text: "[9] Nobody, A. 1999 Nowhere.", rects: [] }, undefined, true)), "Not found in your libraries.");
        // The dwell ended over the ring: no URL tip (the title shows; two tooltips otherwise).
        const iw = pv._iframeWindow;
        const r = ring.getBoundingClientRect();
        pv._wvExtTipEvt = { target: ring, clientX: r.left + 2, clientY: r.top + 2 };
        try {
            wv._wvExtTipShow(reader, pv);
            assert.isNull(iw.document.getElementById("wv-exttip"), "no URL tip over the ring");
        }
        finally { wv._wvExtTipHide(reader, pv); delete pv._wvExtTipEvt; }
        // The URL tip's lines and their coloured link went with the ring's old tip (they had no
        // other caller; the skeptic review of 2026-12-03): the tip draws a URL alone.
    });

    // CHANGED ON PURPOSE (MJT 2026-12-03, ring card: "Getting to the link should not be done
    // immediately on the first click. I will need to have a card to be able to show the places
    // where the reference is cited in the text"). Until then: "a click on the grey ring beside an
    // entry in the PDF opens it online at once, no menu" (MJT 2026-11-20, the grey circle "also
    // allows me to open the webpage of the article directly from the PDF view") -- that open is
    // now the card's Open in Browser.
    it("the grey ring in the PDF: a click opens its card -- the reference as printed, where it is cited, Open in Browser -- nothing online until that is chosen", async function () {
        const ring = await wvT.waitFor(() => bibMarks().find(x => x.getAttribute("data-wv-refs-entry") === "2") || null, 10000, 100);
        assert.ok(ring, "the ring beside [3]");
        assert.equal(ring.getAttribute("data-wv-refs-kind"), "web");
        const iw = pv._iframeWindow;
        const click = () => ring.dispatchEvent(new iw.MouseEvent("click", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, iw)));
        const title0 = ring.getAttribute("title");
        await withNet(() => CONFIDENT, async (net) => {
            click();
            // Built whole at the click, before its first layout (refs-menu-once.spec.js's rule).
            const m = win.document.getElementById("wv-refs-menu");
            assert.ok(m, "a menu at once");
            const card = m.querySelector(':scope > menugroup.wv-refs-top > menugroup.wv-refs-top-main > .wv-refs-card[data-wv-refs-web="true"]');
            assert.ok(card, "the grey ring's card, in the card's row");
            assert.equal(card.querySelector(".wv-refs-card-ring").getAttribute("data-wv-refs-kind"), "web", "a ring in the item icon's place");
            const num = card.querySelector(".wv-refs-card-num");
            assert.equal(num && num.textContent, "[3]", "the entry's number");
            assert.match(card.querySelector(".wv-refs-card-webref").textContent, /^\[3\] Foster, R\. 2021 Thin films on soft substrates/, "the reference as printed");
            assert.equal(card.querySelector(".wv-refs-card-lib").textContent, "Not found in your libraries");
            assert.notOk(m.querySelector(".wv-refs-btn-row, menucaption, [data-wv-refs-act='child'], [data-wv-refs-act='copy-as']"), "no buttons, no attachments, no Copy As");
            const col = m.querySelector(":scope > menugroup.wv-refs-top > menugroup.wv-refs-cites-col");
            assert.ok(col && col.querySelector("menuitem[data-wv-refs-act='cited-at']"), "the column of places beside it");
            const kids = Array.from(m.children).map(c => c.localName);
            // DEC-43 Q2 revised (MJT 2026-12-20 12:14, "Right-click menus only"): the ring's click opens
            // the card, no report entry; the row's right-click has it (the case "Open in Browser: the
            // right-click menu of a section row").
            // CHANGED ON PURPOSE (refmulti140 cut 4, MJT 2026-12-20 23:05 "Where is the button to add to my
            // library?", his screenshot: this card's shape, Open in Browser alone): [3] writes no DOI, and its
            // card gets "Add to “My Library”" first, with the target's icon, before Open in Browser -- the
            // DOI is looked up on Crossref only when it is chosen.
            assert.deepEqual(kids, ["menugroup", "menuseparator", "menuitem", "menuitem"], "the card's row, the line, Add, Open in Browser; no report entry");
            const am = m.querySelector(":scope > menuitem#wv-am-entry");
            assert.ok(am && am === m.children[2], "Add first under the line");
            assert.equal(am.getAttribute("data-wv-am"), "add");
            assert.include(am.getAttribute("label"), /** @type {any} */ (Zotero.Libraries.userLibrary).name, "it names the target: " + am.getAttribute("label"));
            assert.ok(am.getAttribute("image"), "the target's icon with Zotero's +");
            assert.equal(m.lastElementChild.getAttribute("data-wv-refs-act"), "web", "Open in Browser last");
            const web = m.querySelector(':scope > menuitem[data-wv-refs-act="web"]');
            assert.equal(web.getAttribute("data-wv-refs-act"), "web");
            assert.equal(web.getAttribute("label"), "Open in Browser");
            assert.equal(web.getAttribute("acceltext"), "searches Crossref, then Google Scholar", "[3] writes no link: the lookup, at its end");
            assert.ok(await wvT.waitFor(() => m.state === "open", 3000, 20), "on screen (" + m.state + ")");
            const accel = web.querySelector(".menu-accel");
            assert.ok(accel && win.getComputedStyle(accel).display !== "none", "where it leads, shown");
            assert.equal(net.calls.length + net.opened.length, 0, "nothing online before Open in Browser or Add is chosen");
            // The card's shape for the hand-over (MJT's 23:05 screenshot was this card), only with WV_TEST_OUT:
            // refmulti-shots/card-nodoi-z<major>.json -- each line's words and where its entries sit.
            try {
                if (Services.env.exists("WV_TEST_OUT")) {
                    const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "refmulti-shots");
                    await IOUtils.makeDirectory(dir, { ignoreExisting: true });
                    const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
                    const lines = Array.from(m.children).map((c) => ({
                        kind: c.localName,
                        label: c.getAttribute("label") || (c.localName === "menugroup" ? String(c.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160) : ""),
                        accel: c.getAttribute("acceltext") || "",
                        image: c.getAttribute("image") ? "yes" : "",
                        box: box(c),
                    }));
                    const major = String(Zotero.version).split(".")[0];
                    await IOUtils.writeUTF8(PathUtils.join(dir, "card-nodoi-z" + major + ".json"), JSON.stringify({ menu: box(m), lines }, null, 1));
                }
            } catch (e) { /* the pictures are not the test */ }
            // A second click on the ring closes it, and opens nothing.
            click();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 20), "a second click on the ring closes");
            await wvT.sleep(300);   // fixed-wait: a menu that must not come back
            assert.notOk(win.document.getElementById("wv-refs-menu"), "not opened again");
            assert.equal(net.opened.length, 0);
            // Open in Browser does what the ring did: the entry online, the ring busy meanwhile.
            click();
            const openNow = () => wvT.waitFor(() => { const x = win.document.getElementById("wv-refs-menu"); return x && x.state === "open" ? x : null; }, 3000, 20);
            const gone = () => wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 20);
            let m2 = await openNow();
            assert.ok(m2, "a third click opens it again");
            // A menu closed otherwise (a script, Escape, a command) never blocks the next click, however
            // soon (run rc1: a time window alone left four card tests without their menu).
            m2.hidePopup();
            assert.ok(await gone());
            click();
            m2 = await openNow();
            assert.ok(m2, "closed by a script: the next click opens it at once");
            // The press that rolls the menu up (the widget closes it before the page sees the press),
            // then its click: nothing opens.
            const PE = iw.PointerEvent || iw.MouseEvent;
            m2.hidePopup();
            ring.dispatchEvent(new PE("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }, iw)));
            assert.ok(await gone());
            click();
            await wvT.sleep(300);   // fixed-wait: a menu that must not come back
            assert.notOk(win.document.getElementById("wv-refs-menu"), "the press closed it: its click opens nothing");
            click();
            m2 = await openNow();
            assert.ok(m2, "the next click opens it");
            // The press while the menu is still up, its close after: macOS fades a menu out, so its
            // popuphidden comes ~0.3 s after the press that rolled it up (macOS CI, Zotero 10,
            // 2026-12-08: the click after the fade opened the menu again). Its click opens nothing.
            ring.dispatchEvent(new PE("pointerdown", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }, iw)));
            m2.hidePopup();
            assert.ok(await gone());
            click();
            await wvT.sleep(300);   // fixed-wait: a menu that must not come back
            assert.notOk(win.document.getElementById("wv-refs-menu"), "a press while the menu was up, closed after it: its click opens nothing");
            click();
            m2 = await openNow();
            assert.ok(m2, "then the next click opens it");
            m2.querySelector(':scope > menuitem[data-wv-refs-act="web"]').doCommand();
            assert.ok(await wvT.waitFor(() => net.opened.length, 5000, 20), "the entry opened");
            assert.deepEqual(net.opened, ["https://doi.org/" + FOSTER_DOI]);
            assert.equal(net.calls.length, 1, "one request, after the choice");
            assert.ok(await wvT.waitFor(() => !ring.hasAttribute("data-wv-refs-busy"), 3000, 20), "the lookup is over");
            assert.equal(ring.getAttribute("title"), title0, "the ring's tooltip given back after the lookup's");
        });
    });

    it("the grey ring's card: an entry with its own link shows the address at Open in Browser's end; no place: no column, the card's row alone", async function () {
        const doc = win.document;
        const anchor = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(anchor);
        try {
            await withNet(() => CONFIDENT, async (net) => {
                wv._wvRefsWebMenu(reader, { text: "12 E. N. Harvey et al., War Med. 8, 91 (1945). https://doi.org/10.5555/wv.harvey [CrossRef]", rects: [], label: "12" }, anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 120]);
                const m = await wvT.waitFor(() => { const x = doc.getElementById("wv-refs-menu"); return x && x.state === "open" ? x : null; }, 3000, 20);
                assert.ok(m, "the card");
                assert.notOk(m.querySelector("menugroup.wv-refs-cites-col"), "no place: no column");
                assert.ok(m.querySelector(":scope > menugroup.wv-refs-top > menugroup.wv-refs-top-main > .wv-refs-card"), "the card in its row all the same");
                assert.notInclude(m.querySelector(".wv-refs-card-webref").textContent, "[CrossRef]", "the link label is not shown");
                const web = m.querySelector(':scope > menuitem[data-wv-refs-act="web"]');
                assert.equal(web.getAttribute("acceltext"), "doi.org/10.5555/wv.harvey", "its own link, without https://");
                assert.equal(web.getAttribute("tooltiptext"), "https://doi.org/10.5555/wv.harvey");
                // Its entries: Open in Browser (Down reaching it by real keys: cite-preview.spec.js); the
                // card has no report entry (DEC-43 Q2 revised 2026-12-20: right-click menus only). Since
                // add-missing (MJT 2026-12-20 17:07 "Add it now for the beta"), a reference with a DOI also
                // gets "Add to …" (add-missing.ts, `data-wv-am="add"`), before Open in Browser.
                assert.deepEqual(Array.from(m.querySelectorAll("menuitem")).map(i => i.getAttribute("data-wv-refs-act") || (i.getAttribute("data-wv-am") ? "am:" + i.getAttribute("data-wv-am") : null)), ["am:add", "web"]);
                assert.equal(net.calls.length + net.opened.length, 0, "nothing online");
                m.hidePopup();
                await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20);
            });
        }
        finally { anchor.remove(); }
    });

    // ---- the reference card (1.2.1-refs.9) -------------------------------------
    // MJT 2026-11-20: "more information on the reference when opening that popup,
    // including the most important metadata, and eventually the abstract, even
    // graphical abstract ... More features should not be developed at the cost
    // of speed." Built when the menu opens, from the item in memory (no database
    // query, no request); the picture after the menu is up.

    /** Open mark k's menu (beside entry k of the list), with the database and the network watched. */
    async function markMenu(k) {
        const m = bibMarks().find(x => x.getAttribute("data-wv-refs-entry") === String(k));
        assert.ok(m, "a mark beside entry " + k);
        const iw = pv._iframeWindow;
        const DB = Zotero.DB, H = Zotero.HTTP;
        const q0 = DB.queryAsync, h0 = H.request;
        const seen = { db: 0, net: 0 };
        DB.queryAsync = function () { seen.db++; return q0.apply(this, /** @type {any} */ (arguments)); };
        H.request = function () { seen.net++; return h0.apply(this, /** @type {any} */ (arguments)); };
        let menu = null, atOnce = null;
        try {
            m.dispatchEvent(new iw.MouseEvent("click", Cu.cloneInto({ bubbles: true, cancelable: true, button: 0 }, iw)));
            menu = win.document.getElementById("wv-refs-menu");
            const ga = menu && menu.querySelector(".wv-refs-card-ga");
            atOnce = { ga: !!ga, hidden: ga ? ga.hidden : null, img: ga ? !!ga.querySelector("img") : null };
        }
        finally { DB.queryAsync = q0; H.request = h0; }
        assert.ok(menu, "the menu");
        assert.ok(await wvT.waitFor(() => menu.state === "open", 3000, 20), "on screen (" + menu.state + ")");
        return { menu, card: menu.querySelector(".wv-refs-card"), atOnce, seen };
    }
    async function closeMenu(menu) {
        try { menu.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50);
    }

    it("card: the mark's menu shows the cited work -- as the item pane's header renders it, its library, the abstract with More -- built from memory, nothing queried", async function () {
        ZT.select(reader.tabID);
        await wvT.sleep(300);
        assert.ok(await wvT.waitFor(() => bibMarks().length === 4, 8000, 100), "the marks");
        const { menu, card, seen } = await markMenu(0);
        try {
            assert.ok(card, "a card");
            // Above the entries: the menu's first child, or -- an entry with places (plan row AC,
            // refs-cites.spec.js) -- the first of the row the menu starts with, its column beside
            // it (menugroup.wv-refs-top > .wv-refs-top-main).
            const top = menu.firstElementChild;
            const head = top && top.localName === "menugroup" && top.classList.contains("wv-refs-top") ? top.querySelector(":scope > .wv-refs-top-main > :first-child") : top;
            assert.strictEqual(head, card, "above the entries");
            assert.equal(card.getAttribute("data-wv-refs-card"), String(a1.id), "of the copy the menu opens");
            // The work as the item pane's header shows it in Bibliography Entry mode:
            // Zotero's own rendering in the header's style (MJT 2026-11-20).
            const bib = card.querySelector(".wv-refs-card-bib");
            assert.ok(bib, "the entry in the header's style");
            const S = /** @type {any} */ (Zotero).Styles;
            const style = S.get(String(Zotero.Prefs.get("itemPaneHeader.bibEntry.style") || "")) || S.get("http://www.zotero.org/styles/apa");
            const html = /** @type {any} */ (Zotero).Cite.makeFormattedBibliographyOrCitationList(style.getCiteProc(String(Zotero.Prefs.get("itemPaneHeader.bibEntry.locale") || ""), "html"), [a1], "html", false);
            const ref = new win.DOMParser().parseFromString(html, "text/html").querySelector(".csl-bib-body");
            for (const z of ref.querySelectorAll(".Z3988")) z.remove();
            const norm = (t) => String(t).replace(/\s+/g, " ").trim();
            assert.equal(norm(bib.textContent), norm(ref.textContent), "as the header renders it");
            assert.include(norm(bib.textContent), "Drop impact on a heated plate in a vacuum chamber");
            assert.include(bib.textContent, "2016");
            assert.isNull(bib.querySelector(".Z3988"), "no COinS");
            // Zotero's own text size, the citation popup's (13 px by default), not the menu's 12 px.
            assert.equal(win.getComputedStyle(card).fontSize, win.getComputedStyle(win.document.documentElement).fontSize, "the card at Zotero's font size");
            // 420 px (MJT 2026-11-20, "I would make the card a bit wider").
            assert.approximately(card.getBoundingClientRect().width, 420, 0.5, "the card's width");
            // The item type in front: Zotero's icon, its name as the tooltip, left of the
            // work's first line (MJT 2026-11-20, "the item type icon should be put in front").
            const typeBox = card.querySelector(":scope > .wv-refs-card-ref > .wv-refs-card-type");
            const typeIcon = typeBox && typeBox.querySelector(".icon");
            assert.ok(typeIcon, "the item-type icon");
            assert.equal(typeIcon.getAttribute("data-item-type"), "journalArticle");
            assert.equal(typeBox.getAttribute("title"), Zotero.ItemTypes.getLocalizedString("journalArticle"), "its name as the tooltip");
            const ti = typeIcon.getBoundingClientRect(), tx = card.querySelector(".wv-refs-card-reftext").getBoundingClientRect();
            assert.ok(ti.width > 15 && ti.right <= tx.left, "16 px, before the work (" + ti.left + ".." + ti.right + ", text at " + tx.left + ")");
            assert.ok(ti.top >= tx.top - 1 && ti.top < tx.top + 6, "on its first line (" + ti.top + " / " + tx.top + ")");
            // DEC-55: where it is, on the library button of the button line, not a line of the card.
            assert.isNull(card.querySelector(".wv-refs-card-lib"), "no library line in the menu's card");
            const libBtn = menu.querySelector('menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"]');
            assert.ok(libBtn, "the library button");
            assert.equal(plain(libBtn.getAttribute("label")), userLibName(), "the library");
            assert.equal(libBtn.getAttribute("data-wv-refs-lib"), String(Zotero.Libraries.userLibraryID), "My Library");
            assert.isNull(menu.querySelector('menugroup.wv-refs-btn-row > menu[data-wv-refs-act="libraries"]'), "one library: no +N");
            assert.equal(seen.db, 0, "no database query to build it");
            assert.equal(seen.net, 0, "no request");
            // The abstract: four lines, More where it is cut, Less to fold it back.
            const abs = card.querySelector(".wv-refs-card-abs");
            assert.equal(abs.textContent, A1_ABSTRACT);
            assert.equal(win.getComputedStyle(abs).getPropertyValue("-webkit-line-clamp"), "4", "four lines");
            const more = card.querySelector(".wv-refs-card-more");
            assert.ok(await wvT.waitFor(() => !more.hidden, 3000, 20), "More is offered: the abstract is cut");
            assert.notEqual(win.getComputedStyle(more).display, "none");
            const h0 = abs.getBoundingClientRect().height;
            more.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            assert.isAbove(abs.getBoundingClientRect().height, h0 + 5, "More unfolds it in place");
            assert.equal(more.textContent, "Less");
            assert.equal(menu.state, "open", "the menu stays");
            more.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            assert.approximately(abs.getBoundingClientRect().height, h0, 1, "Less folds it back");
            // Theme: Zotero's own variable for the lesser lines.
            // (The library line that showed it is gone from the menu's card: DEC-55; the
            // citation popup's page card keeps it, checked in the hover-card test below.)
        }
        finally { await closeMenu(menu); }
    });

    it("card: the graphical abstract (an image attachment) comes AFTER the menu is up, small, and a click opens it; none for an item without one", async function () {
        const { menu, card, atOnce } = await markMenu(0);
        const opened = [], asked = [];
        const ZP = win.ZoteroPane, va = ZP.viewAttachment;
        // The click asks before the system's viewer opens the file (security
        // review 2026-11-22, open-guard.spec.js): answered Open here.
        wv._wvAskOpenExternal = (_w, name) => { asked.push(name); return true; };
        try {
            // Its room kept from the start: the menu opens once, at its final size
            // (MJT 2026-11-24, "the menu opens in two steps with a flicker";
            // refs-menu-once.spec.js).
            assert.deepEqual(atOnce, { ga: true, hidden: false, img: false }, "when the menu is built: the picture's place, empty, its room kept");
            const box = card.querySelector(".wv-refs-card-ga");
            assert.equal(box.getAttribute("data-wv-refs-att"), String(a1img.id));
            assert.ok(await wvT.waitFor(() => !box.hidden && box.querySelector("img") && box.querySelector("img").naturalWidth > 0, 5000, 20), "then loaded and shown");
            const img = box.querySelector("img");
            const r = img.getBoundingClientRect();
            assert.ok(r.width <= 240.5 && r.height <= 140.5 && r.width > 50, "at most 240 x 140 (" + r.width + " x " + r.height + ")");
            ZP.viewAttachment = (id) => { opened.push(id); };
            img.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            await wvT.waitFor(() => opened.length, 3000, 20);
            assert.deepEqual(opened, [a1img.id], "a click opens the image");
            assert.lengthOf(asked, 1, "once the user has confirmed");
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), "and closes the menu");
        }
        finally { ZP.viewAttachment = va; delete wv._wvAskOpenExternal; await closeMenu(menu); }
        // [4]'s best copy (the group's): a short abstract, no More, no picture.
        const m3 = await markMenu(3);
        try {
            assert.equal(m3.card.getAttribute("data-wv-refs-card"), String(a4g.id));
            // The copy shown first, then every other library holding one (MJT 2026-11-20).
            // DEC-55: the library button names the citing paper's library (it holds a copy), "+1" the rest.
            const lb3 = m3.menu.querySelector('menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"]');
            assert.equal(lb3 && plain(lb3.getAttribute("label")), userLibName(), "the citing paper's library first");
            const more3 = m3.menu.querySelector('menugroup.wv-refs-btn-row > menu[data-wv-refs-act="libraries"]');
            assert.equal(more3 && plain(more3.getAttribute("label")), "+1", "one other library");
            assert.sameMembers(Array.from(more3.querySelectorAll('menuitem[data-wv-refs-act="library"]')).map(n => plain(n.getAttribute("label"))), ["wv-refs-group", userLibName()], "the libraries holding a copy");
            await wvT.sleep(300);
            assert.ok(m3.card.querySelector(".wv-refs-card-more").hidden, "a short abstract: no More");
            assert.notOk(m3.card.querySelector(".wv-refs-card-ga"), "no picture");
        }
        finally { await closeMenu(m3.menu); }
        // [2]: no abstract at all.
        const m1 = await markMenu(1);
        try { assert.notOk(m1.card.querySelector(".wv-refs-card-abs"), "no abstract block"); }
        finally { await closeMenu(m1.menu); }
    });

    // MJT 2026-11-20: "When multiple, the detailed one could appear on hover".
    it("card: several references -- a row's card beside the popup on its hover, gone when the pointer leaves; a copy only in another library says so with its badge", async function () {
        await openPopup();
        const c = await hoverCardFor(3), row = rowFor(3);
        assert.ok(c, "[4]'s card on its row's hover");
        assert.equal(c.getAttribute("data-wv-refs-card"), String(a4g.id), "the copy that opens (the group's, with a PDF)");
        assert.ok(c.querySelector(".wv-refs-card-type svg"), "its type icon, inlined in the reader's page");
        assert.notOk(row.querySelector(":scope > .wv-refs-pcard"), "not in the row: the row keeps the PDF's text");
        const pr = row.closest(".citation-popup").getBoundingClientRect(), cr = c.parentNode.getBoundingClientRect();
        assert.ok(cr.left >= pr.right - 0.5 || cr.right <= pr.left + 0.5, "beside the popup, not over it (" + cr.left + ".." + cr.right + " / " + pr.left + ".." + pr.right + ")");
        // Another row: its own card in place of the first.
        const c0 = await hoverCardOf(rowFor(0));
        assert.ok(c0 && c0.getAttribute("data-wv-refs-card") === String(a1.id), "[1]'s card");
        assert.equal(row.closest(".citation-popup").querySelectorAll(":scope > .wv-refs-hcard").length, 1, "one card at a time");
        assert.ok(await hoverLeave(rowFor(0)), "gone when the pointer leaves");
        // A reference you do not have: no card.
        rowFor(2).dispatchEvent(new (rowFor(2).ownerDocument.defaultView).MouseEvent("mouseenter", Cu.cloneInto({ bubbles: false }, rowFor(2).ownerDocument.defaultView)));
        rowFor(2).dispatchEvent(new (rowFor(2).ownerDocument.defaultView).MouseEvent("mousemove", Cu.cloneInto({ bubbles: true }, rowFor(2).ownerDocument.defaultView)));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
        await wvT.sleep(700);
        assert.notOk(row.closest(".citation-popup").querySelector(":scope > .wv-refs-hcard"), "[3], not in your libraries: no card");
        // A reference only in the group: "Only in wv-refs-group", the group's badge.
        const a3g = await article({ title: "Thin films on soft substrates and their slow drainage dynamics", date: "2021", _first: "Foster" }, group.libraryID);
        try {
            assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "nopdf"; }, 10000, 600), "[3] in the group now");
            const c2 = await hoverCardOf(rowFor(2));
            assert.ok(c2, "its card on the row's hover");
            // The card's library line gave way to its button line, right under the reference
            // (cardbtn140, MJT 2026-12-20 20:11: "Also the opening buttons in this situation"): its
            // library button names the group, "Only in wv-refs-group" to a screen reader.
            assert.notOk(c2.querySelector(".wv-refs-card-lib"), "no library line: the button line instead");
            const line = c2.querySelector(":scope > .wv-refs-ctl[data-wv-refs-line]");
            assert.ok(line, "the button line in the card");
            assert.isTrue(line.previousElementSibling.classList.contains("wv-refs-card-ref"), "right under the reference");
            const lib = line.querySelector('[data-wv-refs-act="library"]');
            assert.equal(plain(lib.textContent), "wv-refs-group", "the library button names the group");
            assert.equal(lib.getAttribute("aria-label"), "Only in wv-refs-group", "and says so whole");
            assert.equal(lib.getAttribute("data-wv-refs-lib"), String(group.libraryID), "the group's copy");
            await hoverLeave(rowFor(2));
        }
        finally { await wvT.erase(a3g); }
        assert.ok(await until(async () => { await openPopup(); return kindOf(rowFor(2)) === "web"; }, 10000, 600), "[3] back out of your libraries");
    });

    it("zotero#5191: with Zotero's own smart popup, only Window and Split, no mark", async function () {
        wv._wvRefsSmartPopup = () => true;
        try {
            await openPopup(false);
            await wvT.waitFor(() => ctlOf(rowFor(0)), 5000, 50);
            assert.deepEqual(actsOf(rowFor(0)), ["split", "window"]);
            assert.notOk(rowMark(rowFor(0)), "Zotero marks the row itself");
            assert.notOk(ctlOf(rowFor(1)), "without a PDF: Zotero's Show in Library alone");
        }
        finally { delete wv._wvRefsSmartPopup; }
    });

    it("TRIPWIRE zotero#5191: Zotero has no reference recognition of its own yet", function () {
        assert.isUndefined(/** @type {any} */ (Zotero).RecognizeReference,
            "Zotero.RecognizeReference exists: zotero#5191 landed. Check that Weavero's popup steps aside "
            + "(refs.ts _wvRefsSmartPopup) on its real markup, then retire this tripwire.");
    });

    it("TRIPWIRE zotero#6070, reader#265: Zotero's new reference popup is not there yet", function () {
        const ir = Cu.waiveXrays(reader._internalReader);
        const there = [
            Zotero.Prefs.get("reader.citationAndLinkPreviews") !== undefined && "the setting reader.citationAndLinkPreviews",
            "citationAndLinkPreviewsEnabled" in ir._state && "the reader's state citationAndLinkPreviewsEnabled",
            "_referencePopupBridge" in ir && "the reader's _referencePopupBridge",
        ].filter((x) => x);
        assert.deepEqual(there, [], "Zotero has the popup that replaces .citation-popup by .reference-popup: every mark, button and "
            + "card Weavero puts in the old one is gone. Build Weavero's part in the new one (Window, Split, other libraries, "
            + "corrections; no mark on a row Zotero marks), check that it obeys the setting, retire WV-TEMP-134867, then this tripwire.");
    });

    // refs-ui-6 (review 2026-12-02): the link preview's zones and cards (_onSetOverlayPopup),
    // one area per citation (_composePage) and the URL tip (the view frame's listeners) were
    // wired once per reader, on the views there then. Rotate Page / Delete Page reload the
    // reader (xpcom/reader.js onRotatePages -> this.reload(): new views), and the new views
    // had none of it until the tab was closed and opened again. reader.reload() is the step
    // both take (the file itself left as it is).
    it("a page rotated: the new view is wired again -- link previews, citation areas, URL tip", async function () {
        this.timeout(40000);
        const L = wvT.lib();
        for (const f of ["wvWrapLayers", "wvListenKeys"]) if (typeof L[f] !== "function") wvT.absent("lib." + f);
        wvT.method("_wvReaderViewsRewire");
        const layersOf = (v) => ({
            popup: L.wvWrapLayers(v, "_onSetOverlayPopup").map(l => l.layer),
            compose: v._documentData ? L.wvWrapLayers(v._documentData, "_composePage").map(l => l.layer) : [],
            tip: L.wvListenKeys(v._iframeWindow).map(k => k.key).filter(k => k.startsWith("extTip:")),
        });
        // The reader's tab in front: a page in a hidden tab draws late, and the new view is
        // waited for below.
        ZT.select(reader.tabID);
        await wvT.sleep(300); // fixed-wait: the tab's switch, drawn
        // Citation areas on every Zotero 11: asked of the VERSION, never of the private member
        // the code itself tests (_documentData, cite-zones.ts) -- renamed, the feature would stop
        // and this still pass. The Zotero 10 reader has none, and nothing is installed there.
        const areas = (v) => parseInt(String(Zotero.version), 10) >= 11 || !!v._documentData;
        const before = layersOf(pv);
        assert.include(before.popup, "previewZones", "fixture: the view's link previews wired");
        if (areas(pv)) assert.include(before.compose, "citeZones", "fixture: its citation areas");
        assert.include(before.tip, "extTip:pointermove", "fixture: its URL tip");
        const old = pv, hadAreas = areas(pv);
        let fresh = null;
        try {
            await reader.reload();
            fresh = await wvT.waitFor(() => {
                try {
                    const v = ir._primaryView;
                    return v && v !== old && v._iframeWindow && v._iframeWindow.PDFViewerApplication
                        && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages && v._pdfPages[0] ? v : null;
                } catch (e) { return null; }
            }, 30000);
            assert.ok(fresh, "a new view after the reload");
            assert.equal(areas(fresh), hadAreas, "the same kind of view");
            const ok = await wvT.waitFor(() => {
                const now = layersOf(fresh);
                return now.popup.includes("previewZones") && (!hadAreas || now.compose.includes("citeZones")) && now.tip.includes("extTip:pointermove") ? now : null;
            }, 10000, 100);
            assert.ok(ok, "the new view wired again: " + JSON.stringify(layersOf(fresh)));
        }
        finally {
            // The later tests take the view that is there now, also when this one fails.
            try { if (ir._primaryView && ir._primaryView !== old) pv = ir._primaryView; } catch (e) {}
            if (pv !== old) citeOverlay = await findOverlay();
        }
        // The citation areas are one per citation again: Zotero's [1, 2, 3, 4] overlay found.
        assert.ok(citeOverlay, "the citation's area on the new view");
    });

    // Merge review 2026-12-04 (trial1202): the views' rewiring after reader.reload() left out
    // the link-click layer (reader.ts _wvWireReaderLinkClicks), wired once per reader at open:
    // on the new view the jump mark went back to Zotero's 2 s timer, which also cleared an
    // outline mark early (forums #122030), and Ctrl/Shift+click on an internal link did
    // nothing. The new view gets that layer again: its resettable highlight and its keyed
    // pointerup listener.
    it("a page rotated: the new view gets the link-click layer again -- the resettable jump mark, Ctrl/Shift+click", async function () {
        this.timeout(40000);
        const L = wvT.lib();
        if (typeof L.wvListenKeys !== "function") wvT.absent("lib.wvListenKeys");
        wvT.method("_wvReaderViewsRewire");
        const linkLayer = (v) => ({
            hl: !!v._wvHlPatched,
            clicks: L.wvListenKeys(v._iframeWindow).map(k => k.key).filter(k => k.startsWith("linkClicks:")),
        });
        ZT.select(reader.tabID);
        await wvT.sleep(300); // fixed-wait: the tab's switch, drawn
        assert.isTrue(linkLayer(pv).hl, "fixture: the view's jump mark is Weavero's");
        assert.include(linkLayer(pv).clicks, "linkClicks:pointerup", "fixture: the view's link clicks wired");
        const old = pv;
        let fresh = null;
        try {
            await reader.reload();
            fresh = await wvT.waitFor(() => {
                try {
                    const v = ir._primaryView;
                    return v && v !== old && v._iframeWindow && v._iframeWindow.PDFViewerApplication
                        && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 && v._pdfPages && v._pdfPages[0] ? v : null;
                } catch (e) { return null; }
            }, 30000);
            assert.ok(fresh, "a new view after the reload");
            const ok = await wvT.waitFor(() => { const now = linkLayer(fresh); return now.hl && now.clicks.includes("linkClicks:pointerup") ? now : null; }, 10000, 100);
            assert.ok(ok, "the new view's link-click layer: " + JSON.stringify(linkLayer(fresh)));
        }
        finally {
            try { if (ir._primaryView && ir._primaryView !== old) pv = ir._primaryView; } catch (e) {}
            if (pv !== old) citeOverlay = await findOverlay();
        }
    });

    // refs-ui-3 / citedby-7 (review 2026-12-02): with Zotero set to open PDFs in another
    // application, open-where.ts _wvOpenTabFor returns null and New Tab / Split View / a Cited
    // by row did nothing, silently. Now New Tab and Split View are greyed with a tooltip that
    // says why, and the open paths that remain open the file there, as Zotero's double-click
    // does (Zotero.FileHandlers.open -- stubbed here: nothing is launched).
    it("Zotero set to open PDFs in another application: New Tab and Split View greyed, saying why; the open goes to that application", async function () {
        this.timeout(30000);
        for (const m of ["_wvRefsOpenTab", "_wvRefsOpenExternal", "_wvRefsSecRefreshFor"]) wvT.method(m);
        const FH = /** @type {any} */ (Zotero.FileHandlers);
        const ownOpen = Object.prototype.hasOwnProperty.call(FH, "open");
        const origOpen = FH.open;
        const calls = [];
        FH.open = async (item) => { calls.push(item.id); return true; };
        const tabsBefore = ZT._tabs.length;
        const tabBtnOf = () => {
            const row = secRows().find(x => x.getAttribute("data-wv-refs-entry") === "0");
            return row ? row.querySelector('.wv-refs-btn[data-wv-refs-act="tab"]') : null;
        };
        try {
            await showSection();
            await wvT.withPref("fileHandler.pdf", "system", async () => {
                assert.isTrue(await wv._wvRefsOpenTab(a1, win), "New Tab's path: opened, not nothing");
                assert.deepEqual(calls, [a1pdf.id], "in the other application, the way Zotero opens it");
                assert.equal(ZT._tabs.length, tabsBefore, "no tab made");
                wv._wvRefsSecRefreshFor(reader);
                const b = await wvT.waitFor(() => { const t = tabBtnOf(); return t && t.getAttribute("aria-disabled") === "true" ? t : null; }, 8000, 50);
                assert.ok(b, "[1]'s New Tab greyed in the References section");
                assert.include(String(b.getAttribute("title")), "another application", "its tooltip says why");
                const split = b.parentNode.querySelector('.wv-refs-btn[data-wv-refs-act="split"]');
                if (split) assert.equal(split.getAttribute("aria-disabled"), "true", "Split View greyed too");
                const winBtn = b.parentNode.querySelector('.wv-refs-btn[data-wv-refs-act="window"]');
                assert.notEqual(winBtn && winBtn.getAttribute("aria-disabled"), "true", "New Window stays: Zotero opens it in that application");
                b.dispatchEvent(new (b.ownerDocument.defaultView.MouseEvent)("click", { bubbles: true, button: 0 }));
                await wvT.sleep(200);   // fixed-wait: an absence -- an open that should NOT come
                assert.deepEqual(calls, [a1pdf.id], "a click on the greyed button does nothing");
            });
            wv._wvRefsSecRefreshFor(reader);
            assert.ok(await wvT.waitFor(() => { const t = tabBtnOf(); return t && t.getAttribute("aria-disabled") !== "true"; }, 8000, 50), "the setting back: New Tab enabled again");
        }
        finally {
            if (ownOpen) FH.open = origOpen; else delete FH.open;
        }
    });

    it("the setting off: no mark and no button; the reader page's teardown leaves nothing", async function () {
        // version: 11.0-beta.11 desktop (reader 3fd95ec2, pdf-view.js _resetSemanticOverlayState(pageIndex,
        // retained)) closes an open popup whenever its page is published again with new overlay objects, and the
        // References switch makes Weavero compose page 1 again: open the popup once that page is in, as the
        // user's next hover would. The closing itself is WV-TEMP-B11RECOMPOSE (work/upstream-beta11-2026-12-14.md,
        // collision 4; fix in 1.3.6).
        const pageIn = async (before) => {
            if (pv._options && pv._options.linkScan) await wvT.waitFor(() => pv._pdfPages[0] && pv._pdfPages[0].overlays !== before, 3000, 50);
        };
        const why = (before, rev) => " (page 1 composed again since: " + (pv._pdfPages[0].overlays !== before) + "; overlay revision moved: " + (pv._overlayRevision !== rev) + ")";
        let before = pv._pdfPages[0] && pv._pdfPages[0].overlays;
        await wvT.withPref("weavero.enableReferences", false, async () => {
            await pageIn(before);
            before = pv._pdfPages[0].overlays;
            const rev = pv._overlayRevision;
            await openPopup(false);
            await wvT.sleep(300);
            assert.ok(popupEl(), "the popup is still up" + why(before, rev));
            assert.notOk(popupEl().querySelector(".wv-refs-ctl"), "nothing on the rows");
        });
        await pageIn(before);
        await openPopup();
        wv._wvRefsReaderTeardown(reader);
        const doc = reader._iframeWindow.document;
        assert.notOk(doc.querySelector(".wv-refs-ctl"), "the controls gone");
        assert.notOk(doc.getElementById("wv-refs-style"), "the sheet gone");
        assert.notOk(reader._wvRefsMO, "the observer gone");
        assert.notOk(viewDoc().querySelector(".wv-refs-marks"), "the reference list's marks gone");
        assert.notOk(viewDoc().getElementById("wv-refs-marks-style"), "and their sheet");
        wv._wvRefsWireReader(reader);
        assert.ok(reader._wvRefsMO, "wired again");
        assert.ok(await wvT.waitFor(() => bibMarks().length === 4, 8000, 100), "the marks drawn again");
    });

    // Review 2026-12-02, upgrade-7: switching References off kept the index and its item
    // observer (and queued every item change) until a restart.
    it("the setting off frees the index and unregisters its item observer; on builds them again", async function () {
        const g = /** @type {any} */ (Zotero);
        await wv._wvRefsIndexEnsure();
        assert.ok(wv._wvRefsIx && g._wvRefsObsID, "fixture: the index and its observer");
        await wvT.withPref("weavero.enableReferences", false, async () => {
            assert.ok(await wvT.waitFor(() => !wv._wvRefsIx && !g._wvRefsObsID, 3000, 50),
                "off: the index freed (" + !!wv._wvRefsIx + ") and the observer gone (" + !!g._wvRefsObsID + ")");
            wv._wvRefsOnItems("modify", [citing.id]);
            assert.notOk(wv._wvRefsPending && wv._wvRefsPending.size, "off: an item change is not queued");
        });
        assert.ok(await wvT.waitFor(() => !!(wv._wvRefsIx && g._wvRefsObsID), 30000, 100), "on again: the index and its observer built again");
        assert.ok(wv._wvRefsIx.items.has(citing.id), "with the library's items");
    });

    // Plan test 8, the module's own part: zzz-disable-leftovers sweeps a whole
    // disable, but its fixture opens PDFs without a reference list, so the index
    // -- and the item observer that keeps it current -- never comes up there.
    it("destroy gives everything back: the item observer, the index, the section, the menu; init brings them back", async function () {
        const g = /** @type {any} */ (Zotero);
        await wv._wvRefsIndexEnsure();
        const id = g._wvRefsObsID;
        assert.ok(id, "fixture: the item observer is registered (the index is built)");
        assert.ok(Array.isArray(g._wvRefsPrefObs) && g._wvRefsPrefObs.length, "the settings watch sits where destroy()'s _wvReleaseGlobalPrefObservers releases it");
        const N = Zotero.Notifier;
        const unreg = N.unregisterObserver;
        const gone = [];
        N.unregisterObserver = function (x) { gone.push(x); return unreg.apply(this, /** @type {any} */ (arguments)); };
        try { wv._wvRefsDestroy(); }
        finally { N.unregisterObserver = unreg; }
        try {
            assert.include(gone, id, "the item observer unregistered");
            assert.isUndefined(g._wvRefsObsID, "and its id dropped from the Zotero global");
            assert.isUndefined(g._wvRefsObsVer);
            assert.notOk(wv._wvRefsIx, "the index dropped");
            assert.notOk(wv._wvRefsEntriesNow, "the reference lists dropped");
            assert.notOk(wv._wvRefsSecKey, "the References section unregistered");
            assert.notOk(win.document.getElementById("wv-refs-sec-style"), "its sheet gone");
            assert.notOk(win.document.getElementById("wv-refs-menu"), "no menu left");
        }
        finally {
            wv._wvRefsInit();
            await wv._wvRefsIndexEnsure();
        }
        assert.ok(g._wvRefsObsID, "init and the next reader bring the observer back");
        // A register right after an unregister waits for Zotero's removal notice (backlinks.ts _wvBlRegisterSectionFor).
        assert.ok(await wvT.waitFor(() => wv._wvRefsSecKey, 5000, 100), "and the section");
    });

    // Review 2026-12-02, refs-read-7: a group left or deleted kept its items in the index until a
    // restart. Zotero's erase sends one 'delete' of type "group" (group.js _finalizeErase), its
    // libraryID in the extra data, and no item event. No group is touched here: records of a
    // made-up library are put in the index, and the observer's handler is called as Zotero would.
    it("a group left or deleted: its items leave the index; the observer listens to groups", async function () {
        const g = /** @type {any} */ (Zotero);
        const ix = await wv._wvRefsIndexEnsure();
        assert.ok(ix && g._wvRefsObsID, "fixture: the index and its observer");
        wvT.method("_wvRefsOnGroups");
        const L = wvT.lib();
        if (typeof L.wvRefIndexPut !== "function") wvT.absent("lib.wvRefIndexPut");
        const LIB = 987654, GID = 876543;
        const ids = [990000001, 990000002];
        for (const id of ids) L.wvRefIndexPut(ix, { id, lib: LIB, title: "A paper of a group that goes away " + id, first: "Nobody", date: "2001" });
        const att = wv._wvRefsAttMap();
        att.set(990000003, ids[0]);
        const kept = citing.id;
        assert.ok(ix.items.has(ids[0]) && ix.items.has(ids[1]), "fixture: the group's records in the index");
        const n = wv._wvRefsOnGroups("delete", [GID], { [GID]: { libraryID: LIB } });
        assert.equal(n, 2, "both records out");
        assert.notOk(ix.items.has(ids[0]) || ix.items.has(ids[1]), "none left");
        assert.notOk(att.has(990000003), "their PDFs out of the attachment map");
        assert.ok(ix.items.has(kept), "My Library's items kept");
        assert.equal(wv._wvRefsOnGroups("modify", [GID], { [GID]: { libraryID: LIB } }), 0, "a group's modify drops nothing");
        // Zotero sends the delete to observers of "group": the observer is registered for it.
        const N = Zotero.Notifier;
        const reg = N.registerObserver;
        let types = null;
        N.registerObserver = function (_o, t) { if (arguments[2] === "weavero-refs") types = t; return reg.apply(this, /** @type {any} */ (arguments)); };
        const ver = g._wvRefsObsVer;
        try { g._wvRefsObsVer = "a-previous-instance"; wv._wvRefsWireNotifier(); }
        finally { N.registerObserver = reg; if (g._wvRefsObsVer === "a-previous-instance") g._wvRefsObsVer = ver; }
        assert.include(types || [], "group", "the observer hears groups: " + JSON.stringify(types));
        assert.include(types || [], "item");
    });

    it("nothing is written to any library", async function () {
        await closePopup();
        assert.equal(await fingerprint(), fpBefore, "every item's version and dateModified, and the data counts, as before");
    });
});
