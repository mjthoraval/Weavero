/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// The References section of the LIBRARY's item pane for a PDF never opened (citations.6, MJT
// 2026-11-21, "Ok"): until then it showed only when Zotero's structure cache (`.zotero-sdt-cache`,
// written when Zotero's reader opens the PDF) was there -- 107 of MJT's 18,787 PDFs. Since M1 the
// Cited by index keeps every PDF's entries as it read them from the full text
// (cited-by/entries/NN/<att>.jsonlz4). With no structure cache, the section now shows those
// entries, matched and drawn as usual, with a muted line saying the list comes from the full text
// and that the PDF opened gives the precise one; nothing of it reaches the PDF (no positions, no
// marks). Only a file whose stamp is the PDF's full-text cache NOW is read; a stale or missing one
// is no list (hidden, as before), and the section comes up when the index writes the file again
// (a redraw on the write, no polling). Opened, the PDF gets Zotero's structure cache, and the
// section switches to the precise list.
//
// The fixture: X (with a PDF) and Y (without) in My Library; Q, a paper whose PDF lists [1] X,
// [2] Y, [3] W (a work not in the library), never opened -- its full text indexed by Zotero (its
// own cache file), its entries stored by a Cited by pass. The PDF is written here (Helvetica, two
// pages, the list on page 2), as test/cited-by.spec.js builds its fixture.

describe("Weavero — References from the full text (a PDF never opened)", function () {
    this.timeout(240000);
    const made = [];
    let wv, win, ZT, X, Xpdf, Y, Q, Qpdf, Q2, Q2pdf, Q3, Q3pdf, reader = null;
    let fpBefore = null;
    const NOTE = "From the PDF’s full text. Open the PDF for the precise list.", MARK = "From the PDF’s full text. Click to open the PDF for the precise list.";
    const NO_TEXT = "This PDF’s text cannot be read, so its references cannot be listed.";

    const X_ENTRY = ["Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120."];
    const Y_ENTRY = ["Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601."];
    const W_ENTRY = ["Quinn, R. 2017 Capillary waves on a stretched liquid sheet at high speed.", "J. Test Mech. 820, 1-20."];

    /** Lines of signs: what Zotero reads of a PDF whose fonts do not name their letters (chpdf140). */
    const SIGNS = Array.from({ length: 40 }, (_, i) => "'()*+,-.*+/0" + i % 10 + "2()3'4546478 $%& !#\"' ()*+ ,-./ :;<=>? 45+,-6 #!( &%$#");

    /** `signs`: both pages hold SIGNS and nothing else; "scan": a drawing on each page, no text at all. */
    function fixturePDF(title, entries, /** @type {boolean | string} */ signs = false) {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = line(72, 740, 14, title);
        let y = 700;
        for (const t of ["We study drops and films, as others did before us [1, 2].", "The experiments follow the methods of earlier work [3].",
            "Our results agree with the literature cited below."]) { p1 += line(72, y, 10, t); y -= 14; }
        let p2 = line(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => { p2 += line(72, y, 9, "[" + (i + 1) + "]"); p2 += line(90, y, 9, a); y -= 11; p2 += line(90, y, 9, c); y -= 15; });
        // Not the same lines on both pages: Zotero leaves out what every page repeats (a running header).
        if (signs) [p1, p2] = [0, 1].map(p => SIGNS.map((t, i) => line(72, 740 - 15 * i, 10, p ? t.slice(5 + i % 7) + t.slice(0, 5 + i % 7) : t)).join(""));
        if (signs === "scan") [p1, p2] = ["0.8 g 72 300 400 420 re f\n", "0.6 g 72 200 380 500 re f\n"];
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
    async function importPDF(name, text, parentItemID) {
        const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, text);
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID });
        try { await IOUtils.remove(path); } catch (e) {}
        return att;
    }
    async function article(fields) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) if (!k.startsWith("_")) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: fields._first || "Nobody", firstName: "A." }]);
        await it.saveTx();
        return it;
    }
    async function fingerprint() {
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, dateModified, synced FROM items ORDER BY itemID");
        const parts = rows.map(r => r.itemID + ":" + r.version + ":" + r.dateModified + ":" + r.synced);
        for (const t of ["itemData", "itemTags", "itemRelations", "itemNotes", "itemCreators", "collectionItems"]) {
            parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t));
        }
        return parts.join("|");
    }
    /** Retry an ASYNC check until it holds (wvT.waitFor does not await a promise). */
    async function until(fn, ms, every) {
        const end = Date.now() + ms;
        for (;;) {
            let v = false;
            try { v = await fn(); } catch (e) { v = false; }
            if (v || Date.now() > end) return v;
            await wvT.sleep(every || 200);
        }
    }
    const cacheOf = (att, name) => PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, name);
    /** `att`'s full-text cache made, and no longer changing (Zotero indexes an import twice). */
    async function settled(att) {
        let s0 = "";
        assert.ok(await until(async () => {
            const a = await wv._wvCbFtStampOf(att);
            await wvT.sleep(1500);
            s0 = await wv._wvCbFtStampOf(att);
            return !!a && a === s0;
        }, 30000, 100), "fixture: the full-text cache of " + att.id + " settled (" + s0 + ")");
    }
    const sdtThere = () => !!(/** @type {any} */ (Zotero).SDT && wv._wvCbSdtUsable());
    /** The Cited by pass's state, for a failure's message. */
    const cbState = () => { try { return JSON.stringify(Object.assign({}, wv._wvCbStatsObj(), { waits: wv._wvCbIdles ? wv._wvCbIdles.size : null })); } catch (e) { return "stats err: " + e; } };
    /** One Cited by pass for PDF `att` alone (as test/cited-by.spec.js runs its own). Every wait
     *  asserted and the pass bounded (dev.99 triage, 2026-11-27): a pass that never ended (two
     *  pacing waits shared one handle, cited-by.ts _wvCbPace) took the hook's whole 240 s with no
     *  word of why, and left _wvCbRunning true for the specs after it (sdt-clean). */
    async function passFor(att) {
        assert.ok(await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50), "fixture: no Cited by pass under way before this one: " + cbState());
        const r = await Promise.race([wv._wvCbPass("spec", [att.id]).then(() => "ended"), wvT.sleep(60000).then(() => "stuck")]);
        if (r !== "ended") assert.fail("fixture: the Cited by pass for " + att.id + " did not end in 60 s: " + cbState() + " " + await diag());
        assert.ok(await wvT.waitFor(() => !wv._wvCbRunning, 60000, 50), "fixture: the pass over: " + cbState());
    }
    const libDet = () => Array.from(win.document.querySelectorAll("item-details")).find(d => (/** @type {any} */ (d).tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
    const libSec = () => { const d = libDet(); return d ? /** @type {any} */ (d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]')) : null; };
    const libRows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-refs-sec-row")) : []; };
    /** What the section says of its list: the ⓘ after its title (the full text's list), or the line where the list
     *  would be (a text that cannot be read). */
    const note = () => { const s = libSec(); return s ? s.querySelector(".head .title-box > .wv-sh-info") || s.querySelector(".wv-refs-sec-approx") : null; };
    const kinds = () => libRows().map(r => { const m = r.querySelector(".wv-refs-mark"); return m ? m.getAttribute("data-wv-refs-kind") : null; });
    /** What Zotero holds back of the library pane's References, for a failure's message. */
    const owed = () => {
        const s = libSec(), d = /** @type {any} */ (libDet());
        return JSON.stringify({ hidden: s && s.hidden, skip: s && s.skipRender, sync: s && s._syncRenderPending, async: s && s._asyncRenderPending,
            pane: d && d._pendingRender, inView: !!(s && d && d.isPaneVisible && d.isPaneVisible(s.dataset.pane)) });
    };
    /** The library pane's References scrolled into view: out of view Zotero leaves a section
     *  owing its redraw until the scroll that shows it. */
    async function intoView() {
        try { await /** @type {any} */ (libDet()).scrollToPane(libSec().dataset.pane, "instant"); } catch (e) {}
        assert.ok(await wvT.waitFor(() => /** @type {any} */ (libDet()).isPaneVisible(libSec().dataset.pane), 5000, 50), "fixture: the section in view: " + owed());
    }
    /** Open `att`'s PDF, read its precise list, and wait until Weavero has nothing more to ask
     *  of the library pane of `item`: every redraw it asked for was refused, the pane hidden. */
    async function readPrecisely(item, att) {
        const r = await wvT.openReaderTab(att.id);
        assert.ok(r, "the PDF opened");
        assert.ok(await until(() => IOUtils.exists(cacheOf(att, ".zotero-sdt-cache")), 30000), "Zotero wrote its structure cache");
        assert.ok(await wvT.waitFor(() => { const e = wv._wvRefsEntriesNow.get(att.id); return e && e.length === 3 && e.every(x => x.rects && x.rects.length); }, 20000, 100),
            "the reader's list: the structure's, with positions");
        assert.ok(await wvT.waitFor(() => { const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(item.id); return !p || !p.busy; }, 10000, 50), "the look at the library pane's PDF over");
        // Whatever the look's end asks for lands while the library is still hidden, as it does
        // for a user, who stays in the PDF (the test came back 0.1 s later, a race).
        // fixed-wait: nothing says that no more is asked.
        await wvT.sleep(700);
        assert.isTrue(libSec().skipRender, "fixture: Zotero draws nothing in the hidden library pane: " + owed());
        return r;
    }
    async function preciseIn(what, att) {
        if (await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 3 && !note(), 8000, 100)) return;
        const now = wv._wvRefsEntriesNow.get(att.id);
        assert.fail(what + ": the precise list, no note (rows " + libRows().length + ", note " + !!note()
            + ", list known " + (now ? now.length + (now.every(x => x.rects && x.rects.length) ? " with positions" : " without positions") : "none")
            + ", held back " + owed() + "): " + await diag());
    }
    /** What the library pane and the store hold for Q, for a failure's message. */
    async function diag() {
        try {
            const L = wvT.lib();
            const s = await wv._wvCbFtStampOf(Qpdf);
            const r = await L.wvStoreRead(wv._wvCbEntPath(Qpdf.id), { decompress: true, onParseError: "keep" });
            const d = r.doc || {};
            const ent = await wv._wvCbEntRead(Qpdf.id, s);
            const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(Q.id);
            const now = wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.get(Qpdf.id);
            const rec = wv._wvCbIx && wv._wvCbIx.recs.get(Qpdf.id);
            return JSON.stringify({ stampNow: s, file: { status: r.status, s: d.s, src: d.src, x: Array.isArray(d.x) ? d.x.length : null, x0: Array.isArray(d.x) ? String(d.x[0] || "").slice(0, 60) : null },
                usable: ent ? ent.x.length : null, rec: rec ? { s: rec.s, src: rec.src, c: rec.c } : null,
                probe: p ? { att: p.att, kind: p.kind, atts: p.atts, busy: !!p.busy } : null, known: now ? now.length : null, Qpdf: Qpdf.id });
        } catch (e) { return "diag err: " + e; }
    }
    /** The library pane's probe of Q looked at again (as a selection after its few seconds does). */
    const probeAgain = () => { const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(Q.id); if (p) p.at = 0; wv._wvRefsSecRefreshFor(null); };

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCbPass", "_wvCbEntPath", "_wvCbSdtUsable", "_wvRefsIndexEnsure", "_wvRefsFlush", "_wvRefsSecRefreshFor", "_wvRefsLibCtx"]) wvT.method(m);
        win = Zotero.getMainWindow();
        ZT = win.Zotero_Tabs;
        // The pass init schedules for later: the spec runs its own.
        try { wvT.lib().wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        X = await article({ title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", volume: "812", pages: "101-120", _first: "Adams" });
        Y = await article({ title: "Bubble entrapment beneath falling droplets of viscous oil", date: "2019", _first: "Davis" });
        Q = await article({ title: "WV-TEST a paper whose PDF was never opened, read from its full text", date: "2024", _first: "Tester" });
        Q2 = await article({ title: "WV-TEST another paper whose PDF was never opened", date: "2025", _first: "Tester" });
        made.push(X, Y, Q, Q2);
        Xpdf = await importPDF("wv-rft-x", wvT.minimalPDFBytes(), X.id);
        Qpdf = await importPDF("wv-rft-q", fixturePDF("WV-TEST a paper whose PDF was never opened, read from its full text", [X_ENTRY, Y_ENTRY, W_ENTRY]), Q.id);
        Q2pdf = await importPDF("wv-rft-q2", fixturePDF("WV-TEST another paper whose PDF was never opened", [X_ENTRY, Y_ENTRY, W_ENTRY]), Q2.id);
        made.push(Xpdf, Qpdf, Q2pdf);
        // Zotero's full-text index for Q (its own cache file); no reader opens it. The import
        // indexes the file too (attachments.js _postProcessFile): the stamp is taken once the
        // cache has stopped changing, or the pass would store the entries of a cache Zotero then
        // writes again -- a stale file, rightly no list.
        await Zotero.Fulltext.indexItems([Qpdf.id, Q2pdf.id], { complete: true });
        for (const att of [Qpdf, Q2pdf]) {
            assert.isTrue(await IOUtils.exists(cacheOf(att, ".zotero-ft-cache")), "fixture: the full-text cache");
            await settled(att);
        }
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        // Q's entries stored by the Cited by index, as its pass reads a PDF.
        await passFor(Q2pdf);
        assert.ok(await until(() => IOUtils.exists(wv._wvCbEntPath(Q2pdf.id)), 10000), "fixture: Q2's entries stored");
        await passFor(Qpdf);
        assert.ok(await until(() => IOUtils.exists(wv._wvCbEntPath(Qpdf.id)), 10000), "fixture: Q's entries stored");
        const ent = /** @type {any} */ (await until(async () => { const e = await wv._wvCbEntRead(Qpdf.id, await wv._wvCbFtStampOf(Qpdf)); return e && e.x.length ? e : null; }, 10000));
        if (!ent) assert.fail("fixture: Q's stored entries are those of its full text now: " + await diag());
        assert.equal(ent.x.length, 3, "fixture: its three entries: " + JSON.stringify(ent.x));
        fpBefore = await fingerprint();
        ZT.select("zotero-pane");
    });

    after(async function () {
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);
        try { ZT.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        // The References index takes the erased items NOW, not on its debounce: its flush
        // redraws every open reader's marks and rows (_wvRefsRefreshAll), and landing in the
        // next spec's reader open it put a "match" before that open's own index phase
        // (refs.spec.js's timeline case, citations.6 picked run).
        await wvT.sleep(200);
        try { await wv._wvRefsFlush(); } catch (e) {}
        await wvT.waitFor(() => !wv._wvCbRunning, 60000, 50);
        // No pass left running for the specs after this one (sdt-clean's "a pass under way" case
        // inherited one, dev.99 triage): stopped, and the item observer the stop unwires wired again.
        if (wv._wvCbRunning) {
            try { wv._wvCbStop(); } catch (e) {}
            wv._wvCbRunning = false;
            try { if (wv._wvCbOn()) wv._wvCbWireNotifier(); } catch (e) {}
        }
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("a PDF never opened: the library's References from the entries the index stored, matched and marked as usual, with a muted note -- no structure cache made, no position, nothing written", async function () {
        assert.isFalse(await IOUtils.exists(cacheOf(Qpdf, ".zotero-sdt-cache")), "fixture: no structure cache");
        // Q may have been selected since it was made, before its PDF was attached: the pane's
        // first look found no PDF; the index's write of Q's entries made it look again
        // (_wvRefsLibRecheck: the PDF's parent). A fresh selection, as the user makes one.
        await win.ZoteroPane.selectItem(X.id);
        await win.ZoteroPane.selectItem(Q.id);
        if (!(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 3, 15000, 100))) {
            assert.fail("Q's three references (section " + !!libSec() + ", hidden " + (libSec() && libSec().hidden) + ", rows " + libRows().length + "): " + await diag());
        }
        assert.deepEqual(kinds(), ["pdf", "nopdf", "web"], "X with its PDF, Y without, W in none of your libraries");
        assert.match(libRows()[2].querySelector(".wv-ref-what").textContent, /^\[\d\] \S/, "one you do not have: its number first");
        assert.equal(libRows()[2].querySelector(".wv-ref-who").textContent, "Quinn 2017", "read from what the paper prints");
        assert.equal(libRows()[2].querySelector(".wv-ref-title").textContent, "Capillary waves on a stretched liquid sheet at high speed");
        assert.deepEqual([2, 0].map((i) => libRows()[i].querySelector(".wv-refs-sec-text").dataset.wvRef), ["full", "full"], "yours and it in the same form");
        const lab = libRows()[0].querySelector(".wv-refs-sec-label");
        assert.equal(lab && lab.textContent, "[1]", "its number apart, as the structure's rows show it");
        const cs = libSec().querySelector("collapsible-section");
        assert.deepEqual(JSON.parse(cs.dataset.l10nArgs), { state: "counted", total: 3 }, "the header counts them");
        const n = note();
        assert.ok(n, "the note");
        // A tooltip, no line over the list (MJT 2026-12-23 21:16, "The explanation probably should be in a tooltip,
        // so that the space is used more efficiently"): the title's and the ⓘ's, whose press opens the PDF.
        assert.equal(libSec().querySelector(".head .title").getAttribute("title"), NOTE);
        assert.deepEqual([n.getAttribute("title"), n.getAttribute("aria-label"), n.getAttribute("role"), n.getAttribute("tabindex")], [MARK, MARK, "button", "0"]);
        assert.isNull(libSec().querySelector(".wv-refs-sec-approx"), "no line");
        assert.isAbove(n.getBoundingClientRect().width, 0, "drawn");
        const opened = [];
        wv._wvRefsOpenChild = async (_rd, id) => { opened.push(id); return true; };
        try {
            n.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            n.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        }
        finally { delete wv._wvRefsOpenChild; }
        assert.deepEqual(opened, [Qpdf.id, Qpdf.id], "a click and Enter open the PDF");
        assert.isTrue(libSec().querySelector("collapsible-section").open, "and do not fold the section");
        // No position anywhere: nothing of this list can mark a PDF.
        const ents = wv._wvRefsEntriesNow.get(Qpdf.id);
        assert.ok(ents && ents.length === 3 && ents.every(e => Array.isArray(e.rects) && !e.rects.length), "entries with no positions: " + JSON.stringify(ents && ents.map(e => e.rects)));
        assert.isFalse(await IOUtils.exists(cacheOf(Qpdf, ".zotero-sdt-cache")), "no structure cache made");
        assert.equal(await fingerprint(), fpBefore, "nothing written to the library");
    });

    it("a stale stored file (its stamp not the full text's now) is no list: hidden; the index's next read writes it again and the section comes up by itself", async function () {
        await win.ZoteroPane.selectItem(Q.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 3, 15000, 100), "fixture: the list");
        // The full text changes (Zotero indexed it again): the stored file's stamp is another file's.
        const ft = cacheOf(Qpdf, ".zotero-ft-cache");
        const text = await IOUtils.readUTF8(ft);
        await IOUtils.writeUTF8(ft, text + "\n");
        probeAgain();
        assert.ok(await wvT.waitFor(() => !libSec() || libSec().hidden, 10000, 100), "hidden: the stored entries are another full text's (rows " + libRows().length + ")");
        // The index reads the PDF again and writes its file: the section comes up, Q still selected.
        await passFor(Qpdf);
        assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 3 && note(), 15000, 100),
            "shown again once the index wrote the file (hidden " + (libSec() && libSec().hidden) + ", rows " + libRows().length + ")");
    });

    it("the PDF opened: Zotero writes its structure cache, and the section switches to the precise list, without the note; the reader's own list has the positions", async function () {
        if (!sdtThere()) this.skip(); // version: needs Zotero's structure data (Zotero.SDT)
        await win.ZoteroPane.selectItem(Q.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && note(), 15000, 100), "fixture: the full text's list");
        await intoView();
        reader = await readPrecisely(Q, Qpdf);
        // Back to the library: Zotero does not redo a section's redraw it refused meanwhile
        // (tabs.ts _wvWireOwedSections; red on and off from trial1202f to h, 2026-12-03).
        ZT.select("zotero-pane");
        await preciseIn("the library pane", Qpdf);
        assert.deepEqual(kinds(), ["pdf", "nopdf", "web"], "the same answers");
        // And it stays so when the pane looks again.
        probeAgain();
        await wvT.sleep(600);
        assert.ok(libRows().length === 3 && !note(), "still the precise list");
    });

    it("the PDF opened, then its tab closed: the precise list in the library, without the note", async function () {
        if (!sdtThere()) this.skip(); // version: needs Zotero's structure data (Zotero.SDT)
        ZT.select("zotero-pane");
        await win.ZoteroPane.selectItem(Q2.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && note(), 15000, 100), "fixture: the full text's list: " + owed());
        await intoView();
        const r = await readPrecisely(Q2, Q2pdf);
        wvT.closeReaderTab(r);
        assert.ok(await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50), "back on the library");
        await preciseIn("the library pane after the tab closed", Q2pdf);
        assert.deepEqual(kinds(), ["pdf", "nopdf", "web"], "the same answers");
    });

    // chpdf140 (2026-12-22): two of eight papers of Chinese journals, and old Latin ones, read as signs.
    it("a PDF whose text cannot be read: one line says so where the list would be, in the library and in the reader; another PDF of the item with a list is shown instead", async function () {
        ZT.select("zotero-pane");
        Q3 = await article({ title: "WV-TEST a paper whose text cannot be read", date: "2023", _first: "Tester" });
        made.push(Q3);
        Q3pdf = await importPDF("wv-rft-q3", fixturePDF("", [], true), Q3.id);
        made.push(Q3pdf);
        await Zotero.Fulltext.indexItems([Q3pdf.id], { complete: true });
        await settled(Q3pdf);
        assert.notMatch(await IOUtils.readUTF8(cacheOf(Q3pdf, ".zotero-ft-cache")), /\p{L}{2}/u, "fixture: Zotero reads signs, no word");
        await passFor(Q3pdf);
        await win.ZoteroPane.selectItem(X.id);
        await win.ZoteroPane.selectItem(Q3.id);
        const said = () => { const n = note(); return libSec() && !libSec().hidden && n && n.textContent === NO_TEXT; };
        assert.ok(await wvT.waitFor(said, 15000, 100), "the line, in the library (section " + !!libSec() + ", hidden " + (libSec() && libSec().hidden) + ", note " + (note() && note().textContent) + ")");
        assert.equal(libRows().length, 0, "no row");
        const cs = /** @type {any} */ (libSec().querySelector("collapsible-section"));
        assert.equal(JSON.parse(cs.dataset.l10nArgs).state, "none", "the header counts nothing");
        assert.isFalse(!!cs.empty, "not an empty section: it opens on the line");
        if (sdtThere()) {
            reader = await wvT.openReaderTab(Q3pdf.id);
            const ctxWas = !!win.ZoteroContextPane.collapsed;
            win.ZoteroContextPane.collapsed = false;
            // This tab's own pane: another tab's may be in the deck still, with the same box.
            const sec = () => { const d = win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]'), x = d && d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]'); return x && !x.hidden && x.getBoundingClientRect().width > 0 ? x : null; };
            assert.ok(await wvT.waitFor(() => { const n = sec() && sec().querySelector(".wv-refs-sec-approx"); return n && n.textContent === NO_TEXT; }, 40000, 200), "the line, beside the open PDF: " + (sec() && sec().textContent.slice(0, 200)));
            assert.equal(sec().querySelectorAll(".wv-refs-sec-row").length, 0, "no row there either");
            win.ZoteroContextPane.collapsed = ctxWas;
            wvT.closeReaderTab(reader); reader = null;
            assert.ok(await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50), "back on the library");
            await IOUtils.remove(cacheOf(Q3pdf, ".zotero-sdt-cache"), { ignoreAbsent: true });
        }
        // A second PDF of the same item, readable: its list, not the line.
        const other = await importPDF("wv-rft-q3b", fixturePDF("WV-TEST a paper whose text cannot be read", [X_ENTRY, Y_ENTRY, W_ENTRY]), Q3.id);
        made.push(other);
        await Zotero.Fulltext.indexItems([other.id], { complete: true });
        await settled(other);
        await passFor(other);
        const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(Q3.id); if (p) p.at = 0;
        await win.ZoteroPane.selectItem(X.id);
        await win.ZoteroPane.selectItem(Q3.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && note() && note().getAttribute("title") === MARK, 15000, 100), "the readable PDF's list (rows " + libRows().length + ", note " + (note() && note().textContent) + ")");
    });

    // twopdf360 (2026-12-30): the PDF opened once keeps Zotero's structure cache, and the library's look took the first PDF that has
    // one without asking whether it gives a list (the case above removes the cache, so it never met this).
    it("two PDFs, the first opened before and its text cannot be read: the other's list is shown; the line only while none can be read", async function () {
        if (!sdtThere()) this.skip(); // version: needs Zotero's structure data (Zotero.SDT)
        ZT.select("zotero-pane");
        const D = await article({ title: "WV-TEST a paper with two PDFs, one of signs", date: "2022", _first: "Tester" });
        made.push(D);
        const add = async (name, bytes) => {
            const att = await importPDF(name, bytes, D.id);
            made.push(att);
            await Zotero.Fulltext.indexItems([att.id], { complete: true });
            await settled(att);
            await passFor(att);
            return att;
        };
        const again = async () => {
            const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(D.id); if (p) p.at = 0;
            await win.ZoteroPane.selectItem(X.id);
            await win.ZoteroPane.selectItem(D.id);
        };
        const said = () => { const n = note(); return libSec() && !libSec().hidden && n && n.textContent === NO_TEXT && !libRows().length; };
        const look = () => { const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(D.id); return "rows " + libRows().length + ", note " + (note() && note().textContent) + ", look " + JSON.stringify(p || null); };
        const openOnce = async (att) => {
            const r = await wvT.openReaderTab(att.id);
            assert.ok(r, "the PDF opened");
            assert.ok(await until(() => IOUtils.exists(cacheOf(att, ".zotero-sdt-cache")), 30000), "fixture: Zotero wrote its structure cache");
            wvT.closeReaderTab(r);
            assert.ok(await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50), "back on the library");
        };
        const signs = await add("wv-rft-two-a", fixturePDF("", [], true));
        await openOnce(signs);
        await again();
        assert.ok(await wvT.waitFor(said, 15000, 100), "one PDF, of signs: the line (" + look() + ")");
        // A supplement that can be read and has no reference: opened too, it is no better an answer.
        const supplement = await add("wv-rft-two-s", fixturePDF("WV-TEST supplementary figures, with no reference", []));
        await openOnce(supplement);
        await again();
        // fixed-wait: the look's end is not told apart from the line already there.
        await wvT.sleep(1000);
        assert.ok(await wvT.waitFor(said, 15000, 100), "beside a supplement with no reference, opened: the line still (" + look() + ")");
        await add("wv-rft-two-b", fixturePDF("", [], true));
        await again();
        // fixed-wait: the look's end is not told apart from the line already there.
        await wvT.sleep(1000);
        assert.ok(await wvT.waitFor(said, 15000, 100), "two PDFs, both of signs: the line (" + look() + ")");
        const good = await add("wv-rft-two-c", fixturePDF("WV-TEST a paper with two PDFs, one of signs", [X_ENTRY, Y_ENTRY, W_ENTRY]));
        assert.isTrue(await IOUtils.exists(cacheOf(signs, ".zotero-sdt-cache")), "fixture: the structure cache of the PDF of signs still there");
        assert.isFalse(await IOUtils.exists(cacheOf(good, ".zotero-sdt-cache")), "fixture: none for the readable one, never opened");
        await again();
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && note() && note().getAttribute("title") === MARK, 15000, 100), "the readable PDF's list (" + look() + ")");
        // The cache of the PDF of signs no longer usable: its stored full text still says that it cannot be read.
        await IOUtils.writeUTF8(cacheOf(signs, ".zotero-sdt-cache"), "WV-TEST not a structure");
        await again();
        // fixed-wait: the look's end is not told apart from the list already there.
        await wvT.sleep(1000);
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && note() && note().getAttribute("title") === MARK, 15000, 100), "the other's list still, that cache unusable (" + look() + ")");
        // Opened in its turn, its precise list: the PDF of signs, first of the item still, is passed over again.
        await intoView();
        const r2 = await readPrecisely(D, good);
        wvT.closeReaderTab(r2);
        assert.ok(await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50), "back on the library");
        await preciseIn("the readable PDF opened", good);
        await again();
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && !note(), 15000, 100), "and after another look (" + look() + ")");
    });

    /** A paper and what the cases of a rotated PDF ask of it (twopdf361). */
    async function rotCase(title) {
        ZT.select("zotero-pane");
        const R = await article({ title, date: "2021", _first: "Tester" });
        made.push(R);
        const probe = () => (wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(R.id)) || null;
        const look = () => "rows " + libRows().length + ", hidden " + (libSec() && libSec().hidden) + ", look " + JSON.stringify(probe());
        const again = async () => {
            const p = probe(); if (p) p.at = 0;
            await win.ZoteroPane.selectItem(X.id);
            await win.ZoteroPane.selectItem(R.id);
            assert.ok(await wvT.waitFor(() => { const q = probe(); return q && q.at && !q.busy; }, 15000, 50), "the look over: " + look());
        };
        const opened = async (name, entries) => {
            const att = await importPDF(name, fixturePDF(title, entries), R.id);
            made.push(att);
            const r = await wvT.openReaderTab(att.id);
            assert.ok(r, "the PDF opened");
            assert.ok(await until(() => IOUtils.exists(cacheOf(att, ".zotero-sdt-cache")), 30000), "fixture: Zotero wrote its structure cache");
            wvT.closeReaderTab(r);
            assert.ok(await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50), "back on the library");
            return att;
        };
        /** A page of `att` rotated, as Zotero's reader does it (reader.js onRotatePages). */
        const rotate = (att) => Zotero.PDFWorker.rotatePages(att.id, [0], 90, true);
        /** Its structure cache is there and gives nothing, nor does a stored full text (once its list has left the memory). */
        const useless = async (att) => {
            assert.isTrue(await IOUtils.exists(cacheOf(att, ".zotero-sdt-cache")), "fixture: its structure cache still there");
            assert.isNull(await wv._wvRefsCachedEntries(att.id), "fixture: which can be used no more");
            assert.isNull(await wv._wvRefsStoredEntries(att.id), "fixture: and no list of its full text stored");
        };
        const rows = (n) => wvT.waitFor(() => libRows().length === n && !libSec().hidden && !note(), 15000, 100);
        // Hidden is what the user sees: the rows drawn last stay in the hidden section.
        const none = () => wvT.waitFor(() => { const x = libSec(); return !x || x.hidden; }, 15000, 100);
        return { probe, look, again, opened, rotate, useless, rows, none };
    }

    // twopdf361 (2026-12-30): a page rotated in the first PDF since Zotero read it. Its structure cache is another file's, no
    // list comes of it, and the library had no References section at all, whatever the item's other PDF holds.
    it("two PDFs, both opened before, a page of the first rotated since: the other's list is shown; both rotated: no section, as for one", async function () {
        if (!sdtThere()) this.skip(); // version: needs Zotero's structure data (Zotero.SDT)
        const c = await rotCase("WV-TEST a paper with two PDFs, one rotated");
        // Rotated, then Zotero started again: the list read before is in the memory no more.
        const rotated = async (att) => { await c.rotate(att); wv._wvRefsForget(att.id); await c.useless(att); };
        const first = await c.opened("wv-rft-rot-a", [X_ENTRY, Y_ENTRY]);
        await c.again();
        assert.ok(await c.rows(2), "one PDF: its list (" + c.look() + ")");
        await rotated(first);
        await c.again();
        assert.ok(await c.none(), "alone and rotated: no section, as before (" + c.look() + ")");
        const other = await c.opened("wv-rft-rot-b", [X_ENTRY, Y_ENTRY, W_ENTRY]);
        await c.again();
        assert.deepEqual(c.probe().atts, [first.id, other.id], "fixture: the rotated one is the item's first PDF");
        assert.ok(await c.rows(3), "the other PDF's list (" + c.look() + ")");
        assert.equal(c.probe().att, other.id);
        await rotated(other);
        await c.again();
        assert.ok(await c.none(), "both rotated: no section (" + c.look() + ")");
        assert.equal(c.probe().att, first.id, "the first PDF is the answer, as before");
    });

    // The second reading's T1: the library had shown the first PDF's list, then the file changed and its cache did not.
    it("two PDFs that both have a list, the first one's file changed while Zotero runs: the other's list takes its place by itself", async function () {
        if (!sdtThere()) this.skip(); // version: needs Zotero's structure data (Zotero.SDT)
        const c = await rotCase("WV-TEST a paper with two PDFs, one changed later");
        const first = await c.opened("wv-rft-chg-a", [X_ENTRY, Y_ENTRY]);
        const other = await c.opened("wv-rft-chg-b", [X_ENTRY, Y_ENTRY, W_ENTRY]);
        await c.again();
        assert.deepEqual(c.probe().atts, [first.id, other.id], "fixture: their order");
        assert.ok(await c.rows(2), "the first PDF's list (" + c.look() + ")");
        await c.rotate(first);
        await c.again();
        assert.ok(await c.rows(3), "the other PDF's list (" + c.look() + ")");
        assert.equal(c.probe().att, other.id);
        await c.useless(first);
        // It stays so, and the pane does not look again and again.
        const at = c.probe().at;
        // fixed-wait: that nothing more is asked.
        await wvT.sleep(1500);
        assert.equal(c.probe().at, at, "one look, no round of them");
        assert.ok(await c.rows(3), "the list still (" + c.look() + ")");
    });

    // The master's decision of 2026-12-22 23:53: the same line for a scan, Latin ones too, once its pages have been read.
    it("a scan with no text at all: the same line beside the open PDF and then in the library; nothing is said before it has been read", async function () {
        if (!sdtThere()) wvT.absent("Zotero's structured document text");
        ZT.select("zotero-pane");
        const S = await article({ title: "WV-TEST a scanned paper", date: "1956", _first: "Tester" });
        made.push(S);
        const pdf = await importPDF("wv-rft-scan", fixturePDF("", [], "scan"), S.id);
        made.push(pdf);
        await win.ZoteroPane.selectItem(X.id);
        await win.ZoteroPane.selectItem(S.id);
        const said = () => { const n = note(); return libSec() && !libSec().hidden && n && n.textContent === NO_TEXT; };
        const seen = () => { const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(S.id); return p && !p.busy && p.at; };
        assert.ok(await wvT.waitFor(seen, 10000, 50), "the library's look at the PDF over");
        if (!(await IOUtils.exists(cacheOf(pdf, ".zotero-ft-cache")))) assert.notOk(said(), "no text read yet: no line");
        reader = await wvT.openReaderTab(pdf.id);
        const ctxWas = !!win.ZoteroContextPane.collapsed;
        win.ZoteroContextPane.collapsed = false;
        const sec = () => { const d = win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]'), x = d && d.querySelector('item-pane-custom-section[data-pane$="weavero-references"]'); return x && !x.hidden && x.getBoundingClientRect().width > 0 ? x : null; };
        assert.ok(await wvT.waitFor(() => { const n = sec() && sec().querySelector(".wv-refs-sec-approx"); return n && n.textContent === NO_TEXT; }, 40000, 200), "the line, beside the open scan: " + (sec() && sec().textContent.slice(0, 200)));
        assert.equal(sec().querySelectorAll(".wv-refs-sec-row").length, 0, "no row");
        win.ZoteroContextPane.collapsed = ctxWas;
        wvT.closeReaderTab(reader); reader = null;
        assert.ok(await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50), "back on the library");
        assert.ok(await until(() => IOUtils.exists(cacheOf(pdf, ".zotero-sdt-cache")), 30000), "Zotero wrote the scan's structure cache");
        const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(S.id); if (p) p.at = 0;
        await win.ZoteroPane.selectItem(X.id);
        await win.ZoteroPane.selectItem(S.id);
        assert.ok(await wvT.waitFor(said, 15000, 100), "the line, in the library (section " + !!libSec() + ", hidden " + (libSec() && libSec().hidden) + ", note " + (note() && note().textContent) + ")");
    });

    // Review of beta 5, 2026-12-31: a list read from the full text has no places, and for a reference you do not have the PDF
    // opened where it was last read, without a word.
    it("Go to the Reference on one you do not have, the PDF never opened: its entry, found by its text; one that is not there: said", async function () {
        if (!sdtThere()) this.skip(); // version: needs Zotero's structure data (Zotero.SDT)
        ZT.select("zotero-pane");
        const G = await article({ title: "WV-TEST a paper to go to a reference of", date: "2021", _first: "Tester" });
        made.push(G);
        const att = await importPDF("wv-rft-goto", fixturePDF("WV-TEST a paper to go to a reference of", [X_ENTRY, Y_ENTRY, W_ENTRY]), G.id);
        made.push(att);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        await settled(att);
        await passFor(att);
        const p = wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(G.id); if (p) p.at = 0;
        await win.ZoteroPane.selectItem(X.id);
        await win.ZoteroPane.selectItem(G.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 3 && note() && note().getAttribute("title") === MARK, 15000, 100), "fixture: its three references, from the full text (rows " + libRows().length + ")");
        const said = [], toast = Object.getOwnPropertyDescriptor(wv, "_wvToast"), was = wv._wvToast;
        wv._wvToast = function (title, text, o) { said.push(text); return was.call(this, title, text, o); };
        let r = null;
        const marked = () => {
            // The mark is a layer over all the pages, a box at the top of its page.
            const d = r._internalReader._primaryView._iframeWindow.document, box = d.querySelector(".wv-refs-entryhl > .wv-refs-entryhl-page");
            return box ? Array.from(d.querySelectorAll(".pdfViewer .page")).findIndex((p) => p.offsetTop + "px" === box.style.top) + 1 : 0;
        };
        try {
            libRows()[2].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
            const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 20);
            assert.isOk(menu, "the menu of the third reference, not in the library");
            menu.querySelector(':scope > menuitem[data-wv-refs-act="goto"]').doCommand();
            try { menu.hidePopup(); } catch (e) {}
            r = await wvT.waitFor(() => (Zotero.Reader._readers || []).find((x) => x.itemID === att.id && x._internalReader && x._internalReader._primaryView) || null, 20000, 100);
            assert.isOk(r, "the PDF opened");
            assert.isOk(await wvT.waitFor(() => { try { return marked() === 2 || null; } catch (e) { return null; } }, 40000, 100), "its entry marked, on page 2");
            assert.deepEqual(said, [], "nothing to say");
            const ctx = { wvLib: true, itemID: att.id, _window: win, tabID: null, type: "pdf" };
            assert.isTrue(await wv._wvCbOpenAt(ctx, att.id, 0, { text: "[9] Zoller, V. 1999 Quiet gravel on a sleeping river bed. J. Test Soil 3, 7-9.", label: "[9]" }), "the PDF in front all the same");
            assert.deepEqual(said, ["This reference could not be found in the PDF."]);
        }
        finally {
            if (toast) Object.defineProperty(wv, "_wvToast", toast); else delete wv._wvToast;
            if (r) wvT.closeReaderTab(r);
            await wvT.waitFor(() => ZT.selectedID === "zotero-pane" || String(ZT.selectedType).startsWith("library"), 5000, 50);
        }
    });
});
