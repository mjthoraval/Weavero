/* global describe, it, before, beforeEach, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The card on an author's name under the title (src/modules/author-card.ts, lib/byline.ts, lib/author-refs.ts; MJT 2026-12-30:
// "keep removing them from references citations, but add the option to make them show all the references from that author").
// The page is written here, the paper's list is handed to Weavero as refs.ts keeps it, every name is invented. Which names and
// which references: test/unit/byline.unit.ts, author-refs.unit.ts. The pointer's own events, as in link-entry-click.spec.js.

describe("Weavero — an author's name under the title shows the paper's references by that name", function () {
    this.timeout(120000);
    const Cu = Components.utils, PREF = "extensions.zotero.weavero.referencesAuthorCard";
    const made = [];
    const TITLE = "WV-TEST slow drops in shallow jars of glass";
    const PEOPLE = [["Dana", "Lostrel"], ["Kim", "Orvan"], ["Mira", "Tamfin"]];
    let wv, reader, pv, W, iw, idoc, att, ctxWas = null, mark = null, listNow = null;

    const entry = (text, i) => ({ text, rects: [[1, 72, 700 - 20 * i, 540, 712 - 20 * i]] });
    const LIST = [
        "Lostrel, D. 2008. Slow drops in jars. J. Test Mech. 12, 3-14.",
        "Brask, P. and Lostrel, D. 2010. Films of oil. J. Test Mech. 14, 5-16.",
        "Lostrel, C. 2011. Jars of glass. J. Test Mech. 15, 7-18.",
        "Lostrel, 2004. Notes on drops. J. Test Mech. 8, 9-20.",
        "Welk, A. et al. 2015. Rims that close. J. Test Mech. 19, 1-12.",
        "Orvan, K. and Tamfin, M. 2012. Two jars. J. Test Mech. 16, 2-13.",
    ].map(entry);
    const width = (s, size) => Array.from(s).reduce((a, c) => a + ({ i: 222, l: 222, t: 278, r: 333, f: 278, " ": 278, ",": 278, s: 500, k: 500, v: 500, D: 722, K: 667, O: 778, M: 833, m: 833, T: 611 }[c] || 556), 0) * size / 1000;

    function pdf() {
        let p1 = "";
        const put = (x, y, size, t) => { p1 += "BT /F1 " + size + " Tf " + x.toFixed(2) + " " + y + " Td (" + t.replace(/[\\()]/g, "\\$&") + ") Tj ET\n"; return x + width(t, size); };
        put(72, 740, 16, TITLE);
        let x = put(72, 705, 11, "Dana Lostrel");
        const a = x;
        x = put(x, 709, 7, "1");
        mark = [a - 0.4, 707, x + 0.4, 716];
        put(x, 705, 11, ", Kim Orvan and Mira Tamfin");
        put(72, 683, 6, "1");
        put(77, 680, 9, "School of Jars, Oslo, Norland");
        put(72, 640, 10, "Slow drops were seen by Dana Lostrel and by Kim Orvan in jars that nobody else has filled since then.");
        const p2 = "BT /F1 10 Tf 72 740 Td (The page of the list.) Tj ET\n";
        const page = (c, more) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + c + " 0 R" + more + " >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6, " /Annots [8 0 R]"), page(7, ""),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
            "<< /Type /Annot /Subtype /Link /Rect [" + mark.map(n => n.toFixed(2)).join(" ") + "] /Border [0 0 0] /Dest [3 0 R /XYZ 72 692 0] >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const at = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + at + "\n%%EOF\n";
    }

    const doc = () => reader._iframeWindow.document;
    const popup = () => { const s = Cu.waiveXrays(reader._internalReader)._state.primaryViewOverlayPopup; return s || null; };
    /** The paper's list as refs.ts keeps it: the reader's own reading may put another in its place. */
    const list = (l) => { listNow = l; if (!wv._wvRefsEntriesNow) wv._wvRefsEntriesNow = new Map(); wv._wvRefsEntriesNow.set(att.id, l); };
    const nameOf = (who) => wv._wvAuthorNamesOn(reader, pv, 0).find(n => n.who === who);
    const at = (rect) => { const r = Array.from(pv.getClientRect(Cu.cloneInto(Array.from(rect), iw), 0)).map(Number); return /** @type {[number, number]} */ ([(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]); };
    function send(type, [x, y], more) {
        const el = idoc.elementFromPoint(x, y) || idoc.body, E = type === "mousedown" ? iw.MouseEvent : iw.PointerEvent;
        el.dispatchEvent(new E(type, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0 }, type === "mousedown" ? {} : { pointerType: "mouse", isPrimary: true, pointerId: 1 }, more || {}), iw)));
    }
    const lines = () => idoc.querySelectorAll(".wv-author-line").length;
    const EMPTY = [300, 760, 310, 770];
    /** The pointer goes to `rect` and stays there: each further move starts Zotero's 100 ms again (popup-delayer.js). Up to three
     *  times, since Zotero reads one move in 50 ms and the page may have been busy. */
    async function rest(rect, done) {
        for (let i = 0; i < 3; i++) {
            list(listNow);
            send("pointermove", at(rect));
            const got = await wvT.waitFor(done, 2500, 50);
            if (got) return got;
        }
        return null;
    }
    async function away() {
        send("pointermove", at(EMPTY));
        try { pv._onSetOverlayPopup(null); } catch (e) { Zotero.debug("author-card.spec: " + e); }
        W._selectedOverlay = null;
        await wvT.waitFor(() => !popup() && !doc().querySelector(".citation-popup"), 5000, 50);
    }
    /** The card as drawn, once its heading is `name`. */
    const card = (name) => wvT.waitFor(() => { const p = doc().querySelector(".citation-popup"), h = p && p.querySelector(":scope > .wv-author-head"); return h && h.textContent === name ? p : null; }, 8000, 50);
    const plain = (s) => s.replace(/[\u2068\u2069]/g, "");
    /** The popup's parts and rows in their order: a row as its text shown, the name in it between stars. */
    const said = (p) => Array.from(p.querySelectorAll(".wv-author-head, .wv-author-count, .wv-author-foot, .reference-row")).map(e => {
        if (!e.classList.contains("reference-row")) return plain(e.textContent);
        const t = e.querySelector(".wv-refs-rowtext") || e.querySelector(":scope > div:not([class])"), b = t.querySelector(".wv-author-name");
        return "- " + (b ? t.textContent.replace(b.textContent, "*" + b.textContent + "*") : t.textContent).trim();
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvAuthorNamesWire", "_wvAuthorCardPass", "_wvAuthorNamesOn", "_wvRefsPrepare"]) wvT.method(m);
        const mw = Zotero.getMainWindow();
        ctxWas = !!mw.ZoteroContextPane.collapsed;
        mw.ZoteroContextPane.collapsed = true;
        const item = await wvT.createItem("journalArticle", { title: TITLE, date: "2020" });
        item.setCreators(PEOPLE.map(([firstName, lastName]) => ({ creatorType: "author", firstName, lastName })));
        await item.saveTx();
        made.push(item);
        const path = PathUtils.join(PathUtils.tempDir, "wv-authorcard-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        made.push(att);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader opened");
        const ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => { try { const v = ir._primaryView; return v && v._pdfPages && v._pdfPages[0] && v._pdfPages[0].chars && v._wvWraps && v._wvWraps._getSelectableOverlay ? v : null; } catch (e) { return null; } }, 30000);
        assert.ok(pv, "the PDF view is up, its names wired");
        W = Cu.waiveXrays(pv);
        iw = pv._iframeWindow;
        idoc = iw.document;
        // Zotero 11's structure data closes a popup when it lands, both versions replace the page's areas (mark-card.spec.js).
        await wvT.waitFor(() => { const dd = pv._documentData; return !dd || !dd._semanticPages || (dd._semanticDocument && dd._semanticPages[0] && !(dd._semanticEntries && dd._semanticEntries.size)); }, 60000, 50);
        if (pv._processedPageOverlays) assert.ok(await wvT.waitFor(() => pv._processedPageOverlays[0], 30000, 100), "Zotero 10's processed data is in");
        if (pv._options && pv._options.linkScan) assert.ok(await wvT.waitFor(() => pv._documentData && pv._documentData._links, 30000, 100), "Zotero's link scan is in");
        // The reader's own reading of the list (none here) is over: it would take the place of the one handed over.
        let own = false;
        wv._wvRefsPrepare(reader).then(() => { own = true; }, () => { own = true; });
        assert.ok(await wvT.waitFor(() => own, 60000, 50), "the reader's own list is read");
    });
    beforeEach(async function () { list(LIST); await away(); });
    after(async function () {
        try { Zotero.Prefs.clear(PREF, true); } catch (e) {}
        try { await away(); } catch (e) {}
        try { if (wv._wvRefsEntriesNow) wv._wvRefsEntriesNow.delete(att.id); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        try { if (ctxWas !== null) Zotero.getMainWindow().ZoteroContextPane.collapsed = ctxWas; } catch (e) {}
        await wvT.waitFor(() => !Zotero.Reader._readers.includes(reader), 5000, 50);
        await wvT.erase(...made.slice().reverse());
    });

    it("under the pointer: the hand and a dotted line in the text's color, no gray ground, nothing added to the page's areas", async function () {
        assert.deepEqual(wv._wvAuthorNamesOn(reader, pv, 0).map(n => n.who), [0, 1, 2], "each name once, those under the title");
        assert.equal(lines(), 0, "at rest: nothing");
        const areas = Array.from(W._pdfPages[0].overlays || []).length;
        assert.ok(await rest(nameOf(0).rects[0], () => lines() === 1), "a line under the name");
        assert.equal(idoc.getElementById("viewerContainer").style.cursor, "pointer");
        assert.isNull(W._hover);
        const el = idoc.querySelector(".wv-author-line"), r = el.getBoundingClientRect(), [x, y] = at(nameOf(0).rects[0]);
        assert.isTrue(r.left < x && x < r.right && r.top > y && r.top < y + 25, "under it, as wide: " + [r.left, r.top, r.right, x, y].map(Math.round));
        assert.equal(iw.getComputedStyle(el).borderTopStyle, "dotted");
        assert.equal(Array.from(W._pdfPages[0].overlays || []).length, areas, "no citation there, so none counted");
        send("pointermove", at(EMPTY));
        assert.ok(await wvT.waitFor(() => { send("pointermove", at(EMPTY)); return !popup() && !lines(); }, 5000, 60), "away: the line and the card go");
        assert.notEqual(idoc.getElementById("viewerContainer").style.cursor, "pointer");
    });
    it("a rest opens the card: co-author places too, the last name alone apart, another first name left out, those cut counted", async function () {
        assert.ok(await rest(nameOf(0).rects[0], () => popup()), "a popup");
        const p = await card("Dana Lostrel");
        assert.ok(p, "the card's heading");
        assert.ok(await wvT.waitFor(() => p.querySelectorAll(".wv-author-name").length === 3, 5000, 50), "the name marked in each row: " + said(p).join(" / "));
        assert.deepEqual(said(p), ["Dana Lostrel", "2 of 6 references by this name", "- *Lostrel, D.* 2008. Slow drops in jars. J. Test Mech. 12, 3-14.", "- Brask, P. and *Lostrel, D.* 2010. Films of oil. J. Test Mech. 14, 5-16.",
            "1 possible, last name only", "- *Lostrel*, 2004. Notes on drops. J. Test Mech. 8, 9-20.", "1 more ends in “et al.” and may include this author."]);
        const g = reader._iframeWindow.getComputedStyle(p.querySelector(".wv-author-name"));
        assert.equal(g.fontWeight, "600");
        assert.isTrue(await wvT.waitFor(() => p.querySelectorAll(".reference-row > .wv-refs-row-mark").length === 3, 10000, 50), "Weavero's marks on the rows");
        const box = p.getBoundingClientRect(), view = doc().documentElement;
        assert.isTrue(box.top >= 0 && box.bottom <= view.clientHeight && box.left >= 0 && box.right <= view.clientWidth, "whole in the window");
    });
    it("the same name in the text answers nothing; on the mark the PDF's own link wins", async function () {
        const pos = (rect) => Cu.cloneInto({ pageIndex: 0, rects: [[(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2]] }, iw);
        const kind = (rect) => { const o = W._getSelectableOverlay(pos(rect)); return o ? o.type + (o.wvAuthor === undefined ? "" : " of ours") : null; };
        const x = 72 + width("Slow drops were seen by Dana ", 10);
        assert.isNull(kind([x, 640, x + 20, 648]));
        assert.equal(kind(mark), "internal-link");
        assert.equal(kind(nameOf(1).rects[0]), "reference of ours");
    });
    it("no reference by the name: said so, no rows", async function () {
        list(LIST.slice(0, 5));
        assert.ok(await rest(nameOf(2).rects[0], () => popup()));
        const p = await card("Mira Tamfin");
        assert.ok(p, "the card's heading");
        assert.deepEqual(said(p), ["Mira Tamfin", "No reference by this name in this paper’s list.", "1 more ends in “et al.” and may include this author."]);
    });
    it("a reference that prints the name where no author was read is said so", async function () {
        list([LIST[0], entry("Orvan, K. 2016. Jars after D. Lostrel. J. Test Mech. 20, 1-12.", 1)]);
        assert.ok(await rest(nameOf(0).rects[0], () => popup()));
        const p = await card("Dana Lostrel");
        assert.deepEqual(said(p).filter(t => !t.startsWith("- ")), ["Dana Lostrel", "1 of 2 references by this name", "1 more prints this name outside the authors Weavero could read."]);
    });
    it("a click opens the card at once and it stays; the page does not move", async function () {
        const box = idoc.getElementById("viewerContainer"), top = box.scrollTop, on = at(nameOf(0).rects[0]);
        send("pointermove", on);
        send("mousedown", on, { buttons: 1 });
        send("pointerup", on);
        assert.ok(await card("Dana Lostrel"), "the card");
        assert.isNotOk(W._overlayPopupDelayer._closingTimeout, "Zotero's closing after a click is called off");
        assert.equal(box.scrollTop, top);
        // With a modifier: a citation's gestures, not a name's.
        await away();
        send("mousedown", on, { buttons: 1, shiftKey: true });
        send("pointerup", on, { shiftKey: true });
        await new Promise(r => iw.setTimeout(r, 0));
        assert.isNull(popup());
    });
    it("from one name to the next with the same references, then to a citation of them: the heading follows", async function () {
        list([LIST[5]]);
        wv._wvAuthorCardOpen(reader, pv, nameOf(1));
        assert.ok(await card("Kim Orvan"));
        wv._wvAuthorCardOpen(reader, pv, nameOf(2));
        assert.ok(await card("Mira Tamfin"), "the heading is the second name's");
        const rwin = reader._iframeWindow, was = popup();
        pv._onSetOverlayPopup(Cu.cloneInto({ type: "citation", position: { pageIndex: 0, rects: [[100, 640, 140, 650]] }, rect: Array.from(was.rect).map(Number), references: [{ position: { pageIndex: 1, rects: [LIST[5].rects[0].slice(1)] }, text: LIST[5].text, chars: Array.from(LIST[5].text).map(c => ({ c })) }] }, rwin));
        assert.ok(await wvT.waitFor(() => { const p = doc().querySelector(".citation-popup"); return p && !p.querySelector(".wv-author-part"); }, 5000, 50), "a citation's popup has no heading");
    });
    it("Escape closes the card and it stays closed while the pointer is on the name; back on it later, it opens", async function () {
        assert.ok(await rest(nameOf(0).rects[0], () => popup()));
        assert.ok(await card("Dana Lostrel"));
        Cu.waiveXrays(reader._internalReader)._updateState(Cu.cloneInto({ primaryViewOverlayPopup: null, secondaryViewOverlayPopup: null }, reader._iframeWindow));   // keyboard-manager.js, Escape
        assert.isNull(popup());
        const [x, y] = at(nameOf(0).rects[0]);
        send("pointermove", [x + 2, y]);
        assert.equal(lines(), 1, "still under the pointer");
        assert.ok(W._selectedOverlay && W._selectedOverlay.wvAuthor !== undefined, "held: Zotero opens nothing over it");
        assert.ok(await wvT.waitFor(() => { send("pointermove", at(EMPTY)); return !lines() && !W._selectedOverlay; }, 5000, 60), "let go once the pointer has left");
        assert.ok(await rest(nameOf(0).rects[0], () => popup()), "and it opens again");
    });
    it("after a zoom under a resting pointer the line comes back", async function () {
        assert.ok(await rest(nameOf(0).rects[0], () => lines() === 1), "a line");
        for (const el of idoc.querySelectorAll(".wv-author-line")) el.remove();   // what pdf.js does to the page's element
        assert.ok(await rest(nameOf(0).rects[0], () => lines() === 1), "again");
    });
    it("two halves: the other one takes the card away and the name answers again; each popup has its own heading", async function () {
        const ir = Cu.waiveXrays(reader._internalReader);
        ir.toggleHorizontalSplit(true);
        try {
            const two = await wvT.waitFor(() => { const v = ir._secondaryView; return v && v._pdfPages && v._pdfPages[0] && v._pdfPages[0].chars && v._wvWraps && v._wvWraps._getSelectableOverlay ? v : null; }, 60000, 100);
            assert.ok(two, "the second half, wired");
            assert.equal(ir._primaryView, W, "the first is the same view");
            ir.focusView(true);
            assert.ok(await rest(nameOf(0).rects[0], () => popup()), "a card in the first half");
            assert.ok(await card("Dana Lostrel"));
            // The pointer leaves for the second half, which takes the focus: the reader drops the popup in its state directly.
            idoc.body.dispatchEvent(new iw.MouseEvent("mouseout", Cu.cloneInto({ bubbles: true, relatedTarget: null }, iw)));
            ir.focusView(false);
            assert.ok(await wvT.waitFor(() => !popup(), 5000, 50), "the card is gone");
            assert.equal(lines(), 0, "its line too");
            assert.isNotOk(W._selectedOverlay, "nothing held as selected");
            ir.focusView(true);
            assert.ok(await rest(nameOf(0).rects[0], () => popup()), "the same name opens its card again");
            await away();
            // Two popups of one row at once: a citation's in the second half.
            list([LIST[5]]);
            wv._wvAuthorCardOpen(reader, pv, nameOf(1));
            assert.ok(await card("Kim Orvan"));
            const cite = Cu.cloneInto({ type: "citation", position: { pageIndex: 0, rects: [[100, 640, 140, 650]] }, rect: Array.from(popup().rect).map(Number), references: [{ position: { pageIndex: 1, rects: [LIST[5].rects[0].slice(1)] }, text: LIST[5].text, chars: Array.from(LIST[5].text).map(c => ({ c })) }] }, reader._iframeWindow);
            two._onSetOverlayPopup(cite);
            const row = await wvT.waitFor(() => doc().querySelector(".secondary-view .citation-popup .wv-refs-row-mark"), 10000, 50);
            assert.ok(row, "the citation's popup, its row marked");
            assert.isNull(doc().querySelector(".secondary-view .wv-author-part"), "no name over a citation's popup");
            assert.equal(doc().querySelector(".primary-view .wv-author-head").textContent, "Kim Orvan");
            two._onSetOverlayPopup(null);
        }
        finally { await away(); ir.toggleHorizontalSplit(false); await wvT.waitFor(() => !ir._secondaryView, 10000, 50); }
    });
    it("without the paper's list, or with the setting off, the names do nothing", async function () {
        const on = () => { const n = nameOf(0), r = n.rects[0], x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2; return W._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[x, y, x, y]] }, iw)) || null; };
        assert.ok(on());
        wv._wvRefsEntriesNow.delete(att.id);
        assert.isNull(on());
        list(LIST);
        Zotero.Prefs.set(PREF, false, true);
        assert.isNull(on());
        Zotero.Prefs.set(PREF, true, true);
        assert.ok(on());
    });
    it("the view is given back: Zotero's own functions, no line, no heading; wired again after", async function () {
        wv._wvAuthorCardOpen(reader, pv, nameOf(0));
        assert.ok(await card("Dana Lostrel"));
        wv._wvAuthorNamesOff(pv);
        wv._wvAuthorCardOff(doc());
        assert.equal(lines(), 0);
        assert.isNull(doc().querySelector(".wv-author-part"));
        assert.isNull(doc().getElementById("wv-author-card-style"));
        assert.isFalse(Object.prototype.hasOwnProperty.call(W, "_getSelectableOverlay"), "Zotero's own again");
        assert.isFalse(Object.prototype.hasOwnProperty.call(W, "updateCursor"));
        // Zotero 11: the page previews' switch (reader-looks.ts) keeps its own layer on the opener.
        const layers = W._openOverlayPopup && pv._wvWraps && pv._wvWraps._openOverlayPopup;
        assert.notInclude(layers ? Array.from(layers.recs).map(r => r.layer) : [], "authorNames");
        wv._wvAuthorNamesWire(reader, pv);
        assert.isTrue(Object.prototype.hasOwnProperty.call(W, "_getSelectableOverlay"));
    });
});
