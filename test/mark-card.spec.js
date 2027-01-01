/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils */

// The card on the mark beside an author's name (src/modules/mark-card.ts, lib/author-mark.ts; MJT 2026-12-30: "I was also
// asking for the popup that comes from the affiliation mark next to the author"). The PDF links the raised "1" after a name
// to its address on the same page; Zotero shows a picture of that piece of page, Weavero the address itself in Zotero's own
// footnote popup, where the page says surely what the mark stands for. The page is written here; every name is invented.
// The rule's own cases: test/unit/author-mark.unit.ts. The popups open through the view's own path, as in refs-cards.spec.js.

describe("Weavero — the mark beside an author's name shows its address", function () {
    this.timeout(120000);
    const Cu = Components.utils, PREF = "extensions.zotero.weavero.referencesAuthorCard";
    const made = [], LINKS = {};
    let wv, reader, ir, pv, ctxWas = null;

    const NAMES = [["Alice", "Lostrel"], ["Boris", "Mirov"], ["Clara", "Dunefield"]];
    /** Helvetica's widths, for the boxes under the marks (per 1000). */
    const W = { i: 222, l: 222, t: 278, r: 333, f: 278, " ": 278, ",": 278, s: 500, c: 500, v: 500, k: 500, M: 833, m: 833, A: 667, B: 667, C: 722, D: 722, L: 556 };
    const width = (s, size) => Array.from(s).reduce((a, c) => a + (W[c] || 556), 0) * size / 1000;

    function fixturePDF() {
        const esc = s => s.replace(/[\\()]/g, "\\$&").replace(/†/g, "\\206");
        let p = "";
        const put = (x, y, size, t) => { p += "BT /F1 " + size + " Tf " + x.toFixed(2) + " " + y + " Td (" + esc(t) + ") Tj ET\n"; return x + width(t, size); };
        put(72, 740, 16, "WV-TEST waves on an invented film");
        // The authors' line: each raised mark a link to its line below.
        let x = 72;
        const mark = (t, key, y) => { const a = x; x = put(x, 709, 7, t); LINKS[key] = { rect: [a - 0.4, 707, x + 0.4, 716], y }; };
        x = put(x, 705, 11, "Alice Lostrel"); mark("1", "1", 700); x = put(x, 709, 7, ","); mark("†", "dag", 110);
        x = put(x, 705, 11, ", Boris Mirov"); mark("2", "2", 660);
        x = put(x, 705, 11, " and Clara Dunefield"); mark("1", "1c", 700); x = put(x, 709, 7, ","); mark("3", "3", 650);
        const line = (y, m, t) => { put(72, y + 3, 6, m); put(77, y, 9, t); };
        line(680, "1", "Department of Tides and Laboratory of Coastal Engineering, School of Marine Sciences,");
        put(77, 669, 9, "University of Aldmere, Aldmere A1 2BC, United Kingdom");
        line(655, "2", "Institute of Foam, Westhaven 4000, Norland");
        line(644, "3", "Third Institute of Rain, Delvane, Norland");
        line(633, "3", "Fourth Institute of Snow, Delvane, Norland");
        put(72, 610, 9, "(Received 4 May 2020; accepted 1 June 2020)");
        put(72, 580, 10, "We measure waves that nobody has seen [1, 2], on a film that nobody made [3-5].");
        line(100, "†", "Email address for correspondence: a.lostrel@aldmere.example");
        const mx = 77 + width("Email address for correspondence: ", 9);
        const annots = Object.values(LINKS).map(l => "<< /Type /Annot /Subtype /Link /Rect [" + l.rect.map(n => n.toFixed(2)).join(" ") + "] /Border [0 0 0] /Dest [3 0 R /XYZ 72 " + l.y + " 0] >>");
        annots.push("<< /Type /Annot /Subtype /Link /Rect [" + (mx - 1).toFixed(2) + " 98 330 109] /Border [0 0 0] /A << /S /URI /URI (mailto:a.lostrel@aldmere.example) >> >>");
        // A real list on page 2: without one, Zotero takes the numbered addresses for the references and the marks for citations.
        const first = p;
        p = "";
        put(72, 740, 12, "References");
        ["Adams, J. 2016 Drop impact on a heated plate. J. Test Mech. 812, 101-120.", "Baker, K. 2017 Splashing of thin films. J. Test Mech. 813, 201-220.",
            "Clarke, L. 2018 Rims that never close. J. Test Mech. 814, 301-320.", "Dawson, M. 2019 Waves on a wall. J. Test Mech. 815, 401-420.",
            "Ellis, N. 2020 Films at rest. J. Test Mech. 816, 501-520."].forEach((t, i) => put(72, 715 - 16 * i, 10, "[" + (i + 1) + "] " + t));
        const second = p, n0 = 8;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R /Annots [" + annots.map((_a, i) => (n0 + i) + " 0 R").join(" ") + "] >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + first.length + " >>\nstream\n" + first + "endstream",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 7 0 R >>",
            "<< /Length " + second.length + " >>\nstream\n" + second + "endstream"].concat(annots);
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }

    const state = () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } };
    const doc = () => reader._iframeWindow.document;
    const crosses = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
    const linkOverlay = (key) => Array.from(pv._pdfPages[0].overlays || []).find(o => o.type === "internal-link" && Array.from(o.position.rects).some(r => crosses(Array.from(r).map(Number), LINKS[key].rect))) || null;
    /** What stands under each mark, for a failure's message: Zotero replaces the page's areas once it has read the document. */
    const there = () => Object.keys(LINKS).map(k => k + ": " + (Array.from(pv._pdfPages[0].overlays || []).filter(o => o.position && Array.from(o.position.rects).some(r => crosses(Array.from(r).map(Number), LINKS[k].rect)))
        .map(o => o.type + "/" + (o.source || "") + (o.references ? " " + JSON.stringify(Array.from(o.references).map(q => String(q.text).slice(0, 40))) : "")).join(" + ") || "nothing")).join("; ");
    async function close() {
        try { pv._onSetOverlayPopup(null); } catch (e) {}
        // Gone from the page too: React draws a moment after the state, and the next popup may reuse the last one's frame.
        await wvT.waitFor(() => !state() && !doc().querySelector(".footnote-popup"), 5000, 50);
    }
    /** A hover once Zotero's delay is over (refs-cards.spec.js `hover`): Zotero 11's own opener, Zotero 10's two steps. */
    async function hover(key) {
        await close();
        const o = linkOverlay(key);
        assert.ok(o, "Zotero's link area under the mark " + key + " -- " + there());
        if (typeof pv._openOverlayPopup === "function") pv._openOverlayPopup(o);
        else {
            const rwin = reader._iframeWindow, R = Cu.waiveXrays(rwin), popup = R.Object.assign(new R.Object(), o);
            popup.rect = Cu.cloneInto(Array.from(pv.getClientRect(o.position.rects[0], 0)), rwin);
            const pic = Cu.waiveXrays(await pv._pdfRenderer.renderPreviewPage(o.destinationPosition));
            for (const k of ["image", "width", "height", "x", "y"]) popup[k] = pic[k];
            pv._selectedOverlay = o;
            pv._onSetOverlayPopup(popup);
        }
        return wvT.waitFor(() => { const s = state(); return s && (s.type !== "internal-link" || s.image) ? s : null; }, 15000, 50);
    }
    /** The card of `mark` as drawn: its frame's document, once it has its height. */
    const drawn = (mark) => wvT.waitFor(() => {
        const f = doc().querySelector(".footnote-popup:not(.loading) iframe"), d = f && f.contentDocument;
        return d && d.querySelector(".mark") && d.querySelector(".mark").textContent === mark && f.getBoundingClientRect().height > 10 ? { f, d } : null;
    }, 10000, 50);

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvMarkCardSwap", "_wvMarkCardOf"]) wvT.method(m);
        const mw = Zotero.getMainWindow();
        ctxWas = !!mw.ZoteroContextPane.collapsed;
        mw.ZoteroContextPane.collapsed = true;
        const item = await wvT.createItem("journalArticle", { title: "WV-TEST waves on an invented film", date: "2020" });
        item.setCreators(NAMES.map(([firstName, lastName]) => ({ creatorType: "author", firstName, lastName })).concat([{ creatorType: "editor", firstName: "Dora", lastName: "Quill" }]));
        await item.saveTx();
        made.push(item);
        const path = PathUtils.join(PathUtils.tempDir, "wv-markcard-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        try { await IOUtils.remove(path); } catch (e) {}
        made.push(att);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader opened");
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => { try { const v = ir._primaryView; return v && v._pdfPages && v._pdfPages[0] && v._wvWraps && v._wvWraps._onSetOverlayPopup ? v : null; } catch (e) { return null; } }, 30000);
        assert.ok(pv, "the PDF view is up and its popup callback wrapped");
        // Zotero 11's structure data closes a popup when it lands (preview-entry-highlight.spec.js).
        await wvT.waitFor(() => {
            const dd = pv._documentData;
            if (!dd || !dd._semanticPages) return "no structure data here";
            return dd._semanticDocument && dd._semanticPages[0] && !(dd._semanticEntries && dd._semanticEntries.size) ? "settled" : null;
        }, 60000, 50);
        // Both Zoteros replace the page's areas later: 10 with its processed data, 11 after its link scan (refs-cards.spec.js).
        if (pv._processedPageOverlays) assert.ok(await wvT.waitFor(() => pv._processedPageOverlays[0], 30000, 100), "Zotero 10's processed data is in");
        if (pv._options && pv._options.linkScan) assert.ok(await wvT.waitFor(() => pv._documentData && pv._documentData._links, 30000, 100), "Zotero's link scan is in");
        assert.ok(await wvT.waitFor(() => Object.keys(LINKS).every(linkOverlay), 20000, 100), "an area for each of the PDF's links -- " + there());
    });
    after(async function () {
        try { Zotero.Prefs.clear(PREF, true); } catch (e) {}
        try { await close(); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        try { if (ctxWas !== null) Zotero.getMainWindow().ZoteroContextPane.collapsed = ctxWas; } catch (e) {}
        await wvT.waitFor(() => !Zotero.Reader._readers.includes(reader), 5000, 50);
        await wvT.erase(...made.slice().reverse());
    });

    it("the whole address, over its two lines, and the other author who has the mark", async function () {
        const s = await hover("1");
        assert.equal(s && s.type, "footnote", "Zotero's footnote popup, not the picture");
        assert.isNotOk(s.image, "no picture");
        const { f, d } = await drawn("1");
        assert.equal(d.querySelector(".mark + div").textContent, "Department of Tides and Laboratory of Coastal Engineering, School of Marine Sciences, University of Aldmere, Aldmere A1 2BC, United Kingdom");
        // Clara's "3" opens two lines: read all the same, so her "1" is known for sure.
        assert.ok(d.querySelector(".also"), "the other author is named -- " + d.body.textContent + " -- " + JSON.stringify(wv._wvMarkCardOf(reader, pv, linkOverlay("1"))));
        assert.equal(d.querySelector(".also").textContent.replace(/[\u2068\u2069]/g, ""), "Shared with Clara Dunefield");
        assert.isAtMost(f.getBoundingClientRect().width, 372, "as wide as drawn, no wider");
        assert.isAtLeast(f.getBoundingClientRect().width, 250);
        assert.isAtMost(d.documentElement.scrollHeight, Math.ceil(f.getBoundingClientRect().height) + 1, "nothing is cut");
        // The ink against the popup's own ground: the reader's text color, not the frame's default.
        assert.equal(d.defaultView.getComputedStyle(d.body).color, (() => { const e = doc().createElement("i"); e.style.color = "var(--fill-primary)"; doc().body.append(e); const c = reader._iframeWindow.getComputedStyle(e).color; e.remove(); return c; })());
    });
    it("each mark has its own card, a short one is narrow, and nobody is named where nobody shares", async function () {
        assert.equal((await hover("2")).type, "footnote");
        const { f, d } = await drawn("2");
        assert.equal(d.querySelector(".mark + div").textContent, "Institute of Foam, Westhaven 4000, Norland");
        assert.isNull(d.querySelector(".also"));
        assert.isBelow(f.getBoundingClientRect().width, 340);
    });
    it("a note as printed, its e-mail the PDF's own link", async function () {
        assert.equal((await hover("dag")).type, "footnote");
        const { d } = await drawn("†"), a = d.querySelectorAll("a[href]");
        assert.equal(d.querySelector(".mark + div").textContent, "Email address for correspondence: a.lostrel@aldmere.example");
        assert.equal(a.length, 1);
        assert.equal(a[0].getAttribute("href"), "mailto:a.lostrel@aldmere.example");
        assert.equal(a[0].textContent, "a.lostrel@aldmere.example");
    });
    it("two lines open with the mark: Zotero's own preview stays", async function () {
        const s = await hover("3");
        assert.equal(s.type, "internal-link");
        assert.ok(s.image, "with its picture");
        assert.isNull(doc().querySelector(".footnote-popup"));
    });
    it("the pointer resting on the mark opens the card by itself, no click: Zotero's own hover, its delay and its opener", async function () {
        await close();
        const iw = pv._iframeWindow, r = Array.from(pv.getClientRect(Cu.cloneInto(LINKS["2"].rect, iw), 0)).map(Number), x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2;
        let s = null;
        // One move, then still: each further one starts Zotero's delay again. Up to three times, the page may have been busy.
        for (let i = 0; i < 3 && !s; i++) {
            (iw.document.elementFromPoint(x, y) || iw.document.body).dispatchEvent(new iw.PointerEvent("pointermove", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, iw)));
            s = await wvT.waitFor(state, 2500, 50);
        }
        assert.equal(s && s.type, "footnote", "a rest on the mark -- " + there());
        assert.ok(await drawn("2"), "the card is drawn");
    });
    it("the setting off: Zotero's preview; on again: the card", async function () {
        Zotero.Prefs.set(PREF, false, true);
        assert.equal((await hover("1")).type, "internal-link");
        Zotero.Prefs.set(PREF, true, true);
        assert.equal((await hover("1")).type, "footnote");
        await close();
        assert.isNull(doc().querySelector(".footnote-popup"));
    });
    it("the reader's page is given back: no sheet of the card left", function () {
        assert.ok(doc().getElementById("wv-mark-card-style"), "the popup's width is in the page while Weavero runs");
        wv._wvMarkCardOff(doc());
        assert.isNull(doc().getElementById("wv-mark-card-style"));
    });
});
