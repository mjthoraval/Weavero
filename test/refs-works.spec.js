/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Components */
// One author's several works under one number (refslearn147, 2026-12-26): "[2] C. P. Alder and D. J. Birch, J. Inv.
// Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992)." is a row, a mark and a match per work. The second row has
// the authors written in, its tooltip the words the paper prints; "[2]" in the text shows both works; the choice the
// user made while the entry was one row stays on the work it is about. Invented papers.
describe("Weavero — references: several works under one number", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    let wv, L, win, doc, citing, pdf, X, reader, es;
    const made = [], built = [];
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const WHOLE = "[2] C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991); Phys. Inv. Lett. 69, 3839 (1992).";
    const FIRST = "[2] C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991)", SECOND = "[2] C. P. Alder and D. J. Birch, Phys. Inv. Lett. 69, 3839 (1992).";
    const LIST = [["E. Elm, K. Fir, and L. Oak,", "J. Inv. Drops 812, 101 (2016)."], ["C. P. Alder and D. J. Birch, J. Inv. Drops 352, 318 (1991);", "Phys. Inv. Lett. 69, 3839 (1992)."], ["G. Pine, J. Inv. Drops 820, 1 (2017).", ""], ["H. Yew, J. Inv. Drops 822, 7 (2018).", ""]];
    /** A two-page PDF: a body, then "References" and the numbered entries (cited-by.spec.js's). */
    function fixturePDF(title, entries) {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = line(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us [1].", "The experiments follow the methods of earlier work [2].", "Our results agree with the literature cited below."]) { p1 += line(72, y, 10, t); y -= 14; }
        let p2 = line(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => {
            p2 += line(72, y, 9, "[" + (i + 1) + "]") + line(90, y, 9, a); y -= 11;
            p2 += line(90, y, 9, c); y -= 15;
        });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    async function article(title, first, f, second) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        for (const [k, v] of Object.entries(f)) it.setField(k, v);
        it.setCreators(second ? [{ creatorType: "author", lastName: first, firstName: "C. P." }, { creatorType: "author", lastName: second, firstName: "D. J." }] : [{ creatorType: "author", lastName: first, firstName: "C. P." }]);
        await it.saveTx(); made.unshift(it);
        return it;
    }
    const ctx = () => ({ wvLib: true, itemID: pdf.id, _window: win, tabID: null, type: "pdf" });
    const answer = (entry) => wv._wvRefsChoiceOf(ctx(), entry);
    const hOf = (text) => answer({ text, label: "[2]", rects: [] }).h;

    before(async function () {
        wv = wvT.plugin(); L = wvT.lib(); win = Zotero.getMainWindow(); doc = win.document;
        for (const m of ["_wvRcWorks", "_wvRefsCiteWorks", "_wvRefsSecRow", "_wvRefsChoiceOf"]) wvT.method(m);
        X = await article("Invented drops on a woollen roof", "Alder", { date: "1992", publicationTitle: "Physical Invented Letters", volume: "69", pages: "3839" }, "Birch");
        citing = await article("WV-TEST several works under one number", "Rowan", { date: "2026" });
        const path = PathUtils.join(PathUtils.tempDir, "wv-refsworks-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF("WV-TEST several works under one number", LIST));
        pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: citing.id });
        made.unshift(pdf);
        await IOUtils.remove(path);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        const li = (t) => ({ type: "listitem", reference: true, content: [{ text: t }] });
        es = L.wvRefList({ content: [{ type: "heading", content: [{ text: "REFERENCES" }] }, { type: "list", content: [li("[1] E. Elm, K. Fir, and L. Oak, J. Inv. Drops 812, 101 (2016)."), li(WHOLE), li("[3] G. Pine, J. Inv. Drops 820, 1 (2017).")] }] }).entries;
    });
    after(async function () {
        for (const b of built) b.remove();
        if (reader) wvT.closeReaderTab(reader);
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        for (const i of made) { try { await i.eraseTx(); } catch (e) {} }
    });

    it("a row and a match each; the second with the authors, its tooltip with the printed words", function () {
        assert.deepEqual(es.map((e) => e.text).slice(1, 3), [FIRST, SECOND]);
        const box = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(box); built.push(box);
        const hits = es.map((e) => answer(e).hit);
        assert.deepEqual(hits.map((h) => h && h.ids), [null, null, [X.id], null]);
        es.forEach((entry, i) => wv._wvRefsSecRow(box, doc, ctx(), { i, shown: true, entry, hit: hits[i] }, [], new Set()));
        const rows = Array.from(box.querySelectorAll(".wv-refs-sec-row"));
        const tips = rows.map((r) => plain(Array.from(r.querySelectorAll("[title], [tooltiptext]")).concat(r).map((x) => (x.getAttribute("title") || "") + (x.getAttribute("tooltiptext") || "")).join("\n")));
        assert.include(rows[2].textContent, "Alder and Birch 1992 Invented drops on a woollen roof Physical Invented Letters 69, 3839", "the item's own words, both its authors");
        assert.include(tips[2], plain(L.wvStr("weavero-refs-printed", { text: "Phys. Inv. Lett. 69, 3839 (1992)." }, null)));
        for (const i of [0, 1, 3]) assert.notInclude(tips[i], plain(L.wvStr("weavero-refs-printed", { text: "" }, null)).slice(0, 30));
    });

    it("a choice made on the entry whole goes to the work it is about, and survives the next reading", async function () {
        const who = await wv._wvRcWhoOf(pdf.id), h0 = hOf(WHOLE), h1 = hOf(FIRST), h2 = hOf(SECOND);
        const ref = { lib: who.lib, key: X.key };
        await wv._wvRcSet(who, h0, { ...who, i: 1, h: h0, to: ref, others: [], t: "2026-12-26T00:00:00.000Z" });
        try {
            for (let k = 0; k < 2; k++) await wv._wvRcWorks(pdf.id, es);
            const kept = (await wv._wvRcStoreGet()).choices.filter((c) => c.att === pdf.key);
            assert.deepEqual(kept.map((c) => [c.h, c.i, c.to.key]), [[h2, 2, X.key]]);
            assert.equal(answer(es[2]).hit.how === "choice" || !!answer(es[2]).hit.pick, true, "the second work is the user's");
            assert.isNull(answer(es[1]).hit, "the first has none");
            assert.notEqual(h1, h0);
        }
        finally { for (const h of [h0, h1, h2]) await wv._wvRcSet(who, h, null); }
    });

    it("a choice whose work is not sure stays where it is, on no row: its item named by no work, or in the trash; back again, it moves, once", async function () {
        const who = await wv._wvRcWhoOf(pdf.id), h0 = hOf(WHOLE), h1 = hOf(FIRST), h2 = hOf(SECOND);
        const choose = (key) => wv._wvRcSet(who, h0, { ...who, i: 1, h: h0, to: { lib: who.lib, key }, others: [], t: "2026-12-26T00:00:00.000Z" });
        const kept = async () => (await wv._wvRcStoreGet()).choices.filter((c) => c.att === pdf.key).map((c) => [c.h, c.i, c.to.key]);
        const other = await article("WV-TEST of quite another matter", "Quince", { date: "2003", publicationTitle: "Invented Matters", volume: "4", pages: "55" });
        const take = wv._wvRcTake; let takes = 0;
        try {
            await choose(other.key);
            wv._wvRcTake = function (...a) { takes++; return take.apply(this, a); };
            await wv._wvRcWorks(pdf.id, es);
            assert.deepEqual(await kept(), [[h0, 1, other.key]], "named by no work: as it was");
            assert.notEqual(answer(es[1]).hit && answer(es[1]).hit.how, "choice", "the first work does not take it");
            delete wv._wvRcTake;
            await choose(X.key);
            X.deleted = true; await X.saveTx();
            await wv._wvRefsFlush();
            wv._wvRcTake = function (...a) { takes++; return take.apply(this, a); };
            await wv._wvRcWorks(pdf.id, es);
            assert.deepEqual(await kept(), [[h0, 1, X.key]], "in the trash: as it was");
            assert.equal(takes, 0, "nothing moved: nothing written or drawn again");
            X.deleted = false; await X.saveTx();
            await wv._wvRefsFlush(); await wv._wvRefsIndexEnsure();
            takes = 0;
            await Promise.all([wv._wvRcWorks(pdf.id, es), wv._wvRcWorks(pdf.id, es)]);
            assert.deepEqual(await kept(), [[h2, 2, X.key]], "restored: on its work");
            assert.equal(takes, 1, "two readings at once: moved once");
        }
        finally {
            delete wv._wvRcTake;
            if (X.deleted) { X.deleted = false; await X.saveTx(); }
            for (const h of [h0, h1, h2]) await wv._wvRcSet(who, h, null);
        }
    });

    it("\"[2]\" in the text shows both works, a row each with its own mark", async function () {
        reader = await wvT.openReaderTab(pdf.id);
        assert.ok(reader, "the reader opened");
        const list = await wvT.waitFor(() => { const l = wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.get(pdf.id); return l && l.length ? l : null; }, 40000, 100);
        assert.deepEqual(list.map((e) => [e.label, !!e.part]), [["[1]", false], ["[2]", false], ["[2]", true], ["[3]", false], ["[4]", false]], JSON.stringify(list.map((e) => e.text)));
        const pv = Cu.waiveXrays(await wvT.waitFor(() => { const v = reader._internalReader && reader._internalReader._primaryView; return v && v._wvWraps && v._wvWraps._onSetOverlayPopup ? v : null; }, 20000, 100));
        const rwin = reader._iframeWindow, b = list[1].rects[0];
        const position = { pageIndex: b[0], rects: list[1].rects.map((r) => r.slice(1)) };
        // Zotero's own citation: the entry whole, one reference.
        const popup = Cu.waiveXrays(Cu.cloneInto({ type: "citation", position: { pageIndex: 0, rects: [[80, 690, 90, 700]] }, rect: [300, 200, 320, 212], references: [{ sourceKey: "3.1", position, text: WHOLE, chars: Array.from(WHOLE).map((c) => ({ c })) }] }, rwin));
        pv._onSetOverlayPopup(popup);
        const rows = await wvT.waitFor(() => { const r = Array.from(rwin.document.querySelectorAll(".citation-popup .reference-row")); return r.length === 2 && r[1].querySelector(".wv-refs-row-mark") ? r : null; }, 15000, 50);
        assert.ok(rows, "two rows, decorated: " + rwin.document.querySelectorAll(".citation-popup .reference-row").length);
        assert.include(rows[0].textContent, "352, 318"); assert.include(rows[1].textContent, "69, 3839");
        const keys = Array.from(popup.references, (r) => String(r.sourceKey));
        assert.isTrue(keys.every((k) => k.startsWith("wv:")) && keys[0] !== keys[1], "a key each: " + keys);
        const kind = (r) => { const m = r.querySelector(".wv-refs-row-mark"); return m && m.getAttribute("data-wv-refs-kind"); };
        assert.equal(kind(rows[1]), "nopdf", "the second is in the library");
        assert.notEqual(kind(rows[0]), "nopdf", "the first is not");
        // One card for a citation of one work, as before.
        const one = Cu.waiveXrays(Cu.cloneInto({ type: "citation", references: [{ position: { pageIndex: list[0].rects[0][0], rects: [list[0].rects[0].slice(1)] }, text: list[0].text, chars: [] }] }, rwin));
        assert.isFalse(wv._wvRefsCiteWorks(reader, one));
        assert.equal(one.references.length, 1);
        pv._onSetOverlayPopup(null);
    });
});
