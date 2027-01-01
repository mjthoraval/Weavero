/* global describe, it, before, after, assert, Zotero, Components, Services, PathUtils, IOUtils, wvT */

// Cited by (src/modules/cited-by.ts, src/lib/ref-citedby.ts; plan
// work/citedby-plan-2026-11-20.md): for an item, the papers of the user's
// libraries whose reference lists cite it -- offline, from what Zotero keeps
// beside each PDF: its structure cache (written when Zotero's reader opens the
// PDF) or else its full-text cache. Nothing generated, nothing written to any
// library.
//
// The fixture library:
//   X "Drop impact on a heated plate in a vacuum chamber" (Adams 2016), with a PDF
//   Y "Bubble entrapment beneath falling droplets of viscous oil" (Davis 2019)
//   Z "Thin films on soft substrates and their slow drainage dynamics" (Foster
//     2021): cited by nobody at first
//   P1 (2024, My Library): a numbered list [1] X, [2] Y, [3] Z' (a work not in
//     the library); its structure cache made as Zotero's reader makes it
//   P2 (2022, My Library): an author-year list citing X, read from its full text
//   P3 (2023, a test group): a numbered list citing Y, read from its full text
// Each PDF is written here (Helvetica, two pages, the list on page 2), as
// test/refs.spec.js builds its fixture.

describe("Weavero — Cited by", function () {
    this.timeout(300000);
    const Cu = Components.utils;
    const made = [];
    let wv, L, win, group = null;
    let X, Xpdf, Y, Z, P1, P1pdf, P2, P2pdf, P3, P3pdf;
    let fpBefore = null;
    const sdtThere = () => !!(/** @type {any} */ (Zotero).SDT && wv._wvCbSdtUsable());

    const X_ENTRY = ["Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120."];
    const Y_ENTRY = ["Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601."];
    const W_ENTRY = ["Quinn, R. 2017 Capillary waves on a stretched liquid sheet at high speed.", "J. Test Mech. 820, 1-20."];
    const Z_ENTRY = ["Foster, R. 2021 Thin films on soft substrates and their slow drainage dynamics.", "Annu. Rev. Test Fluid 53, 33-58."];
    // Cited by P2 alone: the item V, added later, concerns that PDF only.
    const V_ENTRY = ["Ueda, S. 2015 Rim instability of retracting liquid sheets at low Weber number.", "J. Test Mech. 830, 5-30."];

    /** A two-page PDF: a body, then "References" and `entries` on page 2,
     *  numbered ("[1]" before each) or not (author-year). */
    function fixturePDF(title, entries, numbered) {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = line(72, 740, 14, title);
        let y = 700;
        for (const t of ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.",
            "Our results agree with the literature cited below."]) { p1 += line(72, y, 10, t); y -= 14; }
        let p2 = line(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => {
            if (numbered) p2 += line(72, y, 9, "[" + (i + 1) + "]");
            p2 += line(numbered ? 90 : 72, y, 9, a); y -= 11;
            p2 += line(numbered ? 90 : 82, y, 9, c); y -= 15;
        });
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
    async function article(fields, libraryID) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = libraryID || Zotero.Libraries.userLibraryID;
        for (const k of Object.keys(fields)) if (!k.startsWith("_")) it.setField(k, fields[k]);
        it.setCreators([{ creatorType: "author", lastName: fields._first || "Nobody", firstName: "A." }]);
        await it.saveTx();
        return it;
    }
    const cacheOf = (att, name) => PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, name);
    /** What the library holds that the feature must never change. */
    async function fingerprint() {
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, dateModified, synced FROM items ORDER BY itemID");
        const parts = rows.map(r => r.itemID + ":" + r.version + ":" + r.dateModified + ":" + r.synced);
        for (const t of ["itemData", "itemTags", "itemRelations", "itemNotes", "itemCreators", "collectionItems"]) {
            parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t));
        }
        return parts.join("|");
    }
    /** One whole pass, after any pass already running (the one init schedules). */
    async function runPass(only) {
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec", only);
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
    }
    const citers = (it) => L.wvCbCiters(wv._wvCbIx, it.id).slice().sort((a, b) => a - b);
    /** The pass a library change asks for (its own timer waits a minute): the
     *  changed items' PDFs alone. */
    async function runTargeted() {
        await wv._wvRefsFlush();
        await wv._wvCbLibChanged();
        try { L.wvClearTimeout(wv._wvCbTgtT); wv._wvCbTgtT = null; } catch (e) {}
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec-targeted", undefined, true);
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
    }
    /** Which of the fixture's PDFs a step read again (a record read again is a new object). */
    const recsNow = () => [P1pdf, P2pdf, P3pdf].map(a => wv._wvCbIx.recs.get(a.id));
    const reread = (before) => recsNow().map((r, i) => r !== before[i]);
    /** Run `fn`, counting the fixture's PDFs whose caches were read (_wvCbReadOne)
     *  and those matched again from their stored entries (_wvCbReMatchOne
     *  answering), by attachment id, sorted (citations.1). */
    async function counting(fn) {
        const reads = [], rematches = [];
        const proto = Object.getPrototypeOf(wv);
        wv._wvCbReadOne = function (rix, c, ...rest) { reads.push(c.id); return proto._wvCbReadOne.call(this, rix, c, ...rest); };
        wv._wvCbReMatchOne = async function (rix, c, ...rest) { const r = await proto._wvCbReMatchOne.call(this, rix, c, ...rest); if (r) rematches.push(c.id); return r; };
        try { await fn(); }
        finally { delete wv._wvCbReadOne; delete wv._wvCbReMatchOne; }
        const fx = new Set([P1pdf, P2pdf, P3pdf].filter(Boolean).map(a => a.id));
        const num = (a, b) => a - b;
        return { reads: reads.filter(id => fx.has(id)).sort(num), rematches: rematches.filter(id => fx.has(id)).sort(num) };
    }
    const ids = (...atts) => atts.map(a => a.id).sort((a, b) => a - b);
    /** Run `fn`; the slices over budget (15 ms) in it, each with what tells its cause: the
     *  process's own processor time (`cpu`, null where Zotero has no such clock), the longest the
     *  main thread was held (`held`: between two beats of a 5 ms timer), whether a garbage
     *  collection ended in it, the PDF being read, and the functions it began and ended in.
     *  Held and computing: our work. Held, no processor time: the machine. Not held: a wait
     *  counted as work (2026-12-23: our own writes). */
    async function slowSlices(fn) {
        const proto = Object.getPrototypeOf(wv);
        const cpu = () => Number(/** @type {any} */ (ChromeUtils).cpuTimeSinceProcessStart);
        const where = () => String(new Error().stack || "").split("\n").map(l => l.split("@")[0].split("/")[0]).find(n => /^_wvCb/.test(n)) || "";
        const beats = [], gcs = [], out = [];
        let cur = null, pdf = 0;
        const obs = { observe() { gcs.push(Date.now()); } };
        const topics = ["garbage-collector-end", "cycle-collector-end"];
        const begin = (from) => { cur = { t: Date.now(), c: cpu(), from, pdf }; };
        const end = (to) => {
            if (cur && wv._wvCbSliceAt) {
                const t = Date.now(), ms = t - wv._wvCbSliceAt, c = cpu() - cur.c;
                if (ms > 15) out.push({ ms, cpu: Number.isFinite(c) ? Math.round(c) : null, t0: cur.t, t1: t, pdf: cur.pdf, from: cur.from, to });
            }
            cur = null;
        };
        const read = wv._wvCbReadOne, own = Object.prototype.hasOwnProperty.call(wv, "_wvCbReadOne");
        wv._wvCbReadOne = async function (rix, c, ...rest) { pdf = c.id; try { return await read.call(this, rix, c, ...rest); } finally { pdf = 0; } };
        wv._wvCbPace = async function (force) {
            const ran = Date.now() - this._wvCbSliceAt;
            if (!force && this._wvCbSliceAt && ran >= 0 && ran < 8) return;   // the module's own test: the slice goes on
            const at = where();
            end(at);
            await proto._wvCbPace.call(this, force);
            begin(at);
        };
        wv._wvCbIoWait = function () { end(where()); return proto._wvCbIoWait.call(this); };
        wv._wvCbIoDone = function () { proto._wvCbIoDone.call(this); begin(where()); };
        for (const t of topics) Services.obs.addObserver(obs, t);
        const beat = win.setInterval(() => beats.push(Date.now()), 5);
        try { await fn(); }
        finally {
            win.clearInterval(beat);
            for (const t of topics) Services.obs.removeObserver(obs, t);
            delete wv._wvCbPace; delete wv._wvCbIoWait; delete wv._wvCbIoDone;
            if (own) wv._wvCbReadOne = read; else delete wv._wvCbReadOne;
        }
        return out.map(({ t0, t1, ...o }) => {
            const at = [t0, ...beats.filter(b => b >= t0 && b <= t1), t1];
            return Object.assign(o, { held: Math.max(...at.slice(1).map((b, i) => b - at[i])), gc: gcs.some(g => g >= t0 && g <= t1) });
        });
    }
    const cbDir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by");
    /** Every record shard's document, changed by `edit` and written back. */
    async function editShards(edit) {
        await wv._wvCbFlush();
        for (const f of (await IOUtils.getChildren(cbDir())).filter(p => /shard-\d\d\.json$/.test(p))) {
            const doc = JSON.parse(await IOUtils.readUTF8(f));
            edit(doc);
            await IOUtils.writeUTF8(f, JSON.stringify(doc));
        }
    }
    /** A seeded index swapped in for a test (`wv._wvCbIx = ix`), the flush held off while it
     *  is in; `unseed(was)` puts the real one back and writes what came due meanwhile from IT.
     *  _wvCbFlush writes the dirty shards from the index in memory AT FLUSH TIME and marks them
     *  clean: a timer an earlier test armed (FLUSH_MS, 20 s) that fired while a seeded index was
     *  in wrote the fixture's records over the real shards, and destroy (which writes only the
     *  dirty ones) left them so -- "destroy gives everything back" then loaded X's citers without
     *  P2 ([8] vs [8, 9]; red on Zotero 10 and 11 when the timer fell inside "a work cited by
     *  20,000 PDFs": shard-09 on disk held only its 1500100009... records, 2026-12-21). The
     *  product never swaps its index for another: only the spec can do this. */
    async function seed(ix, rix) {
        await wv._wvCbFlush();   // the real index's pending writes, from it, first
        try { L.wvClearTimeout(wv._wvCbFlushT); } catch (e) {}
        wv._wvCbFlushT = null;
        wv._wvCbFlush = async () => {};
        const was = { ix: wv._wvCbIx, rix: wv._wvRefsIx };
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        return was;
    }
    async function unseed(was) {
        wv._wvCbIx = was.ix;
        wv._wvRefsIx = was.rix;
        wv._wvCbWorksCache = null;
        delete wv._wvCbFlush;
        await wv._wvCbFlush();
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvCbPass", "_wvCbLoad", "_wvCbSdtUsable", "_wvCbOpenAt", "_wvCbStats", "_wvCbLibChanged", "_wvCbFlush", "_wvCbDestroy", "_wvCbInit", "_wvRefsFlush",
            "_wvCbReadOne", "_wvCbSecBuild"]) wvT.method(m);
        for (const f of ["wvCbTextEntries", "wvCbSection", "wvCbChunks", "wvCbCiters", "wvCbIndexNew", "wvCbPut", "wvCbDrop", "wvCbShardDoc", "wvCbShardLoad"]) if (typeof L[f] !== "function") wvT.absent("lib." + f);
        win = Zotero.getMainWindow();
        // The pass init schedules for later: the spec runs its own.
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        if (!Zotero.Users.getName(Zotero.Users.getCurrentUserID())) await Zotero.Users.setName(Zotero.Users.getCurrentUserID(), "Name");
        group = new Zotero.Group();
        Object.assign(group, { id: Zotero.Utilities.rand(10000, 1000000), name: "wv-citedby-group", description: "",
            editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
        X = await article({ title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", volume: "812", pages: "101-120", _first: "Adams" });
        Y = await article({ title: "Bubble entrapment beneath falling droplets of viscous oil", date: "2019", _first: "Davis" });
        Z = await article({ title: "Thin films on soft substrates and their slow drainage dynamics", date: "2021", _first: "Foster" });
        P1 = await article({ title: "WV-TEST citing paper one on drops", date: "2024", _first: "Tester", publicationTitle: "WV-TEST Annals of Rheotaxis" });
        P2 = await article({ title: "WV-TEST citing paper two on films", date: "2022", _first: "Writer" });
        P3 = await article({ title: "WV-TEST citing paper three in a group", date: "2023", _first: "Grouper" }, group.libraryID);
        made.push(X, Y, Z, P1, P2, P3);
        Xpdf = await importPDF("wv-cb-x", wvT.minimalPDFBytes(), X.id);
        P1pdf = await importPDF("wv-cb-p1", fixturePDF("WV-TEST citing paper one on drops", [X_ENTRY, Y_ENTRY, W_ENTRY], true), P1.id);
        P2pdf = await importPDF("wv-cb-p2", fixturePDF("WV-TEST citing paper two on films", [X_ENTRY, W_ENTRY, V_ENTRY], false), P2.id);
        P3pdf = await importPDF("wv-cb-p3", fixturePDF("WV-TEST citing paper three in a group", [Y_ENTRY], true), P3.id);
        made.push(Xpdf, P1pdf, P2pdf, P3pdf);
        // Zotero's full-text index for the three papers (its own cache files).
        for (const a of [P1pdf, P2pdf, P3pdf]) await Zotero.Fulltext.indexItems([a.id], { complete: true });
        // P1 opened "in the reader": Zotero's structure cache, where this Zotero has one.
        // Through Weavero's SDT reader (getPack + the module; zotero#6012 removes getReader).
        if (sdtThere()) { const rd = await wvT.lib().wvSdtReader(P1pdf.id); assert.ok(rd, "fixture: P1's structure cache made"); }
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        fpBefore = await fingerprint();
    });

    after(async function () {
        try { for (const r of Zotero.Reader._readers.slice()) if ([P1pdf, P2pdf, P3pdf].some(a => a && r.itemID === a.id)) wvT.closeReaderTab(r); } catch (e) {}
        await wvT.sleep(300);
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
        try { if (group) await group.eraseTx(); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    // ---- the full text's reference section (lib/ref-citedby.ts) ----

    it("a full text's reference section: after its last heading, else a bracketed list; none in a paper without one", function () {
        const body = "Introduction. ".repeat(80);
        const a = L.wvCbSection(body + "\nReferences\n[1] A. Smith, Some title here. J. X 1, 2 (2001).\n[2] B. Jones, Other title. J. Y 3, 4 (2002).");
        assert.equal(a.how, "heading");
        const b = L.wvCbSection(body + " *author@x.org [1] P.-G. de Gennes, Capillarity (Springer, 2004). [2] R. D. Deegan, Nature 389, 827 (1997). [3] Y. O. Popov, Phys. Rev. E 71, 036313 (2005).");
        assert.equal(b.how, "numbered", "APS: no heading, the [1] [2] [3] run");
        assert.equal(L.wvCbSection(body + " See ref [1] and also [2].").how, "none", "a citation in the text is no list");
        // A table of contents' "References" early on is not the section.
        const c = L.wvCbSection("Contents\nReferences\n" + body + "\nREFERENCES\nAarts, D. G. A. L. 2005 Hydrodynamics of droplet coalescence. Phys. Rev. Lett. 95, 164503.");
        assert.equal(c.how, "heading");
        assert.isAbove(c.start, body.length, "the last heading, past the body");
        // The heading glued to the first entry by the text's layout.
        const d = L.wvCbSection(body + "\nReferences Aarts, D. G. A. L. 2005 Hydrodynamics of droplet coalescence. Phys. Rev. Lett. 95, 164503.");
        assert.equal(d.how, "heading");
        // A short paper whose list is most of its text: its heading before 30 % of it.
        const list = "Adams, J. 2016 Drop impact on a heated plate in a vacuum chamber. J. Test Mech. 812, 101-120.\n".repeat(8);
        const e = L.wvCbSection("A short letter\nWe study drops.\nReferences\n" + list);
        assert.equal(e.how, "heading", "found");
        assert.isBelow(e.start, 0.3 * (40 + list.length), "before 30 % of the text");
    });

    it("a reference section cut into entries: numbered, and author-year lists run together by the text's layout", function () {
        const n = L.wvCbChunks("[1] P.-G. de Gennes, Capillarity and Wetting Phenomena (Springer, 2004). [2] R. D. Deegan, Nature 389, 827 (1997). [3] Y. O. Popov, Phys. Rev. E 71, 036313 (2005).");
        assert.equal(n.length, 3, JSON.stringify(n));
        assert.match(n[1], /^\[2\] R\. D\. Deegan/);
        const ay = L.wvCbChunks("Aarts, D. G. A. L., Lekkerkerker, H. N. W. & Bonn, D. 2005\nHydrodynamics of droplet coalescence. Phys. Rev. Lett. 95, 164503. Bird, J. C., Mandre, S. & Stone, H. A. 2008 Short-time dynamics of partial wetting. Phys. Rev. Lett. 100, 234501.\nBONN, D., EGGERS, J. 2009 Wetting and spreading. Rev. Mod. Phys. 81, 739-805.");
        assert.equal(ay.length, 3, JSON.stringify(ay));
        assert.match(ay[0], /^Aarts, D\. G\. A\. L\., Lekkerkerker/, "the author list stays with its entry");
        assert.match(ay[1], /^Bird, J\. C\./);
        assert.match(ay[2], /^BONN, D\./);
        // The styles of MJT's library (plan §7, 2026-11-20): Vancouver numbered and run into one
        // line, and unnumbered; Science's "(2016). 2. D. Foresti"; AIP's superscript glued to the
        // first initial; Annual Reviews' entries ending on their pages; APS's initials-first
        // authors never cut apart.
        const v = L.wvCbChunks("3. Frary CD, Johnson RK, Wang MQ. Food sources and intakes of caffeine in the diets of persons in the United States. J Am Diet Assoc. 2005;105(1):110-3. 4. Doherty M, Smith PM. Effects of caffeine ingestion on exercise testing: a meta-analysis. Int J Sport Nutr Exerc Metab. 2004;14(6):626-46. 5. Pomportes L, Brisswalter J. Cognitive performance in athletes. J Sports Sci. 2017;35:1-9.");
        assert.deepEqual(v.map(e => e.slice(0, 12)), ["3. Frary CD,", "4. Doherty M", "5. Pomportes"], JSON.stringify(v));
        const u = L.wvCbChunks("Frary CD, Johnson RK, Wang MQ. Food sources and intakes of caffeine. J Am Diet Assoc. 2005;105(1):110-3. Doherty M, Smith PM. Effects of caffeine ingestion on exercise testing. Int J Sport Nutr. 2004;14(6):626-46. Pomportes L, Brisswalter J. Cognitive performance in athletes. J Sports Sci. 2017;35:1-9.");
        assert.deepEqual(u.map(e => e.slice(0, 10)), ["Frary CD, ", "Doherty M,", "Pomportes "], JSON.stringify(u));
        const sci = L.wvCbChunks("1. C. Josserand, S. T. Thoroddsen, Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48, 365-391 (2016). 2. D. Foresti, K. T. Kroll, Acoustophoretic printing. Sci. Adv. 4, eaat1659 (2018). 3. C. W. Visser, T. Kamperman, In-air microfluidics. Sci. Adv. 4, eaao1175 (2018).");
        assert.deepEqual(sci.map(e => e.slice(0, 13)), ["1. C. Josserand".slice(0, 13), "2. D. Foresti", "3. C. W. Viss"], JSON.stringify(sci));
        const aip = L.wvCbChunks("1W. K. Melville, “The role of surface-wave breaking in air-sea interaction,” Annu. Rev. Fluid Mech. 28, 279 (1996). 2G. B. Deane and M. D. Stokes, “Scale dependence of bubble creation mechanisms in breaking waves,” Nature 418, 839 (2002). 3R. Wanninkhof, W. E. Asher, “Advances in quantifying air-sea gas exchange,” Annu. Rev. Mar. Sci. 1, 213 (2009).");
        assert.deepEqual(aip.map(e => e.slice(0, 8)), ["1W. K. M", "2G. B. D", "3R. Wann"], JSON.stringify(aip));
        const ar = L.wvCbChunks("Anna L, Bontoux N, Stone HA. 2003. Formation of dispersions using flow focusing in microchannels. Appl. Phys. Lett. 82:364-66 Bartolo D, Josserand C, Bonn D. 2006. Singular jets and bubbles in drop impact. Phys. Rev. Lett. 96:124501 Basaran OA. 2002. Small-scale free surface flows with breakup. AIChE J. 48:1843-48");
        assert.deepEqual(ar.map(e => e.slice(0, 10)), ["Anna L, Bo", "Bartolo D,", "Basaran OA"], JSON.stringify(ar));
        const aps = L.wvCbChunks("R. D. Deegan, O. Bakajin, T. F. Dupont, and T. A. Witten, Nature (London) 389, 827 (1997). Y. O. Popov, Phys. Rev. E 71, 036313 (2005).");
        assert.isTrue(aps.some(e => /R\. D\. Deegan, O\. Bakajin/.test(e)), "an APS author list stays whole: " + JSON.stringify(aps));
    });

    // 2026-11-20 night (MJT: "getting the correct references and cited by, with high
    // accuracy"): in the survey of MJT's library, 123 papers' full texts gave no section --
    // 535 of the 840 cited works the full-text path missed -- their lists printed with no
    // heading at all (AIP, APS, Nature, PNAS, ACS).
    it("a list printed with no heading: its numbering found, never a paper's numbered captions or sections", function () {
        const body = "Introduction. ".repeat(80);
        const forms = {
            aip: "\n1A. Vogel and V. Venugopalan, “Mechanisms of pulsed laser ablation,” Chem. Rev. 103, 577 (2003). 2A. Vogel, K. Lorenz, “Shock wave emission,” J. Acoust. Soc. Am. 100, 148 (1996). 3J. R. Blake and D. C. Gibson, “Cavitation bubbles near boundaries,” Annu. Rev. Fluid Mech. 19, 99 (1987).",
            nature: "\n1. Wirth, W., Storp, S. & Jacobsen, W. Mechanisms controlling leaf retention. Pest. Sci. 33, 411-422 (1991). 2. Chandra, S. & Avedisian, C. T. On the collision of a droplet with a solid surface. Proc. R. Soc. Lond. A 432, 13-41 (1991).\n3. Bergeron, V. et al. Controlling droplet deposition. Nature 405, 772 (2000).",
            aps: "\f1 C. Josserand and S. Zaleski, Phys. Fluids 15, 1650 2003 . 2 S. T. Thoroddsen, J. Fluid Mech. 451, 373 2002 . 3 D. A. Weiss and A. L. Yarin, J. Fluid Mech. 385, 229 1999 .",
            acs: "\n(1) Krol, A.; Grinfeldt, M. G. Eur. Biophys. J. 1990, 19, 93-99. (2) Rabinovich, Y. I.; Vakarelski, I. U. J. Colloid Interface Sci. 2004, 270, 29-36. (3) Butt, H.-J. Biophys. J. 1991, 60, 1438.",
        };
        for (const [k, list] of Object.entries(forms)) {
            const s = L.wvCbSection(body + list);
            assert.equal(s.how, "numbered", k);
            assert.approximately(s.start, body.length + 1, 1, k + ": at its label 1 (or the line break before it)");
            const te = L.wvCbTextEntries(body + list);
            assert.lengthOf(te.entries, 3, k + ": " + JSON.stringify(te.entries));
        }
        // Numbered and printing no year: captions, sections, a numbered procedure.
        assert.equal(L.wvCbSection(body + "\nFIG. 1. Sketch of the set-up. FIG. 2. The drop before impact. FIG. 3. Its spreading on the plate.").how, "none", "captions");
        assert.equal(L.wvCbSection(body + "\n1. Introduction\nDrops are studied.\n2. Methods\nA camera is used.\n3. Results\nThe drop spreads.").how, "none", "sections");
    });

    it("a numbered list's entries run together: each next number cuts, whatever follows it", function () {
        // AIP: most labels glued to an initial and a space ("1D. Liu"), some to a hyphenated
        // initial, a title, a bare surname (two papers of the survey).
        const aipEntries = ["D. Liu and T. Tran, “Emergence of two lamellas,” Appl. Phys. Lett. 112, 203702 (2018).",
            "G. Riboux and J. M. Gordillo, “Experiments of drops impacting a smooth solid surface,” Phys. Rev. Lett. 113, 024507 (2014).",
            "E. Villermaux and B. Bossa, “Drop fragmentation on impact,” J. Fluid Mech. 668, 412 (2011).",
            "H.-R. Liu, C.-Y. Zhang, and H. Ding, “On the maximal spreading of impacting compound drops,” J. Fluid Mech. 854, R6 (2018).",
            "C. Josserand and S. T. Thoroddsen, “Drop impact on a solid surface,” Annu. Rev. Fluid Mech. 48, 365 (2016).",
            "A. L. Yarin, “Drop impact dynamics,” Annu. Rev. Fluid Mech. 38, 159 (2006).",
            "Fundamentals of Inkjet Printing, edited by S. D. Hoath (Wiley-VCH, Weinheim, 2016).",
            "R. D. Deegan, P. Brunet, and J. Eggers, “Complexities of splashing,” Nonlinearity 21, C1 (2008).",
            "Lord Rayleigh, “On the instability of jets,” Proc. London Math. Soc. 10, 4 (1878)."];
        const aip = L.wvCbChunks(aipEntries.map((e, i) => (i + 1) + e).join(" "));
        assert.deepEqual(aip.map(e => e.slice(0, 6)), ["1D. Li", "2G. Ri", "3E. Vi", "4H.-R.", "5C. Jo", "6A. L.", "7Funda", "8R. D.", "9Lord "], JSON.stringify(aip));
        // Nature: no space after the number's period.
        const nat = L.wvCbChunks("1.Quéré, D. Leidenfrost dynamics. Annu. Rev. Fluid Mech. 45, 197–215 (2013). 2.Chaudhury, M. K., Chakrabarti, A. & Daniel, S. Generation of motion of drops. Langmuir 31, 9266–9281 (2015). 3.Chaudhury, M. K. & Whitesides, G. M. How to make water run uphill. Science 256, 1539–1541 (1992).");
        assert.deepEqual(nat.map(e => e.slice(0, 8)), ["1.Quéré,", "2.Chaudh", "3.Chaudh"], JSON.stringify(nat));
        // Springer: an entry ending on its pages or its DOI, the year in parentheses.
        const spr = L.wvCbChunks("Cossali GE, Marengo M, Coghe A (2004) The role of time in single drop splash. Exp Fluids 36:888–900 Fedorchenko AI, Wang AB (2004) On some common features of drop impact. Phys Fluids 16:1349–1365. https://doi. org/10.1039/C4SM00513A Sykes TC, Castrejón-Pita AA, Wilson MCT (2020) Surface jets and internal mixing. Phys Rev Fluids 5:023602");
        assert.deepEqual(spr.map(e => e.slice(0, 10)), ["Cossali GE", "Fedorchenk", "Sykes TC, "], JSON.stringify(spr));
        // IOP: initials spaced, the year bare after the authors.
        const iop = L.wvCbChunks("Bush J W M and Hu D 2006 Walking on water: biolocomotion at the interface Annu. Rev. Fluid Mech. 38 339–69 Bush J W M, Hu D L and Prakash M 2007 The integument of water-walking arthropods Adv. Insect Physiol. 34 117–92 Culick F E C 1960 Comments on a ruptured soap film J. Appl. Phys. 31 1128–9");
        assert.deepEqual(iop.map(e => e.slice(0, 10)), ["Bush J W M", "Bush J W M", "Culick F E"], JSON.stringify(iop));
        // ACS: "(n)".
        const acs = L.wvCbChunks("(1) Krol, A.; Grinfeldt, M. G. Eur. Biophys. J. 1990, 19, 93-99. (2) Rabinovich, Y. I.; Vakarelski, I. U. J. Colloid Interface Sci. 2004, 270, 29-36. (3) Butt, H.-J. Biophys. J. 1991, 60, 1438.");
        assert.deepEqual(acs.map(e => e.slice(0, 8)), ["(1) Krol", "(2) Rabi", "(3) Butt"], JSON.stringify(acs));
    });

    // The survey's next class (2026-11-20 night): entries run together at a particle ("de Gennes",
    // "van der Meer"), an accent the text put apart ("CASTREJ ́ON-PITA"), "2008b", MDPI's "[CrossRef]
    // 16.", "G.C." initials, and JFM's capitals -- never at a journal's capitals or a capital initial.
    it("author names as the lists write them: particles, apart accents, capitals; a journal's capitals are no author", function () {
        const cut = (s, n) => L.wvCbChunks(s).map(e => e.slice(0, n));
        assert.deepEqual(cut("Alben S. 2008a. Optimal flexibility of a flapping appendage. J. Fluid Mech. 614:355–80 Alben S. 2008b. The flapping-flag instability. Phys. Fluids 20:104106 Bergmann R, van der Meer D, Stijnman M. 2006. Giant bubble pinch-off. Phys. Rev. Lett. 96:154505", 12),
            ["Alben S. 200", "Alben S. 200", "Bergmann R, "], "Annual Reviews, a year with a letter");
        assert.deepEqual(cut("Brenner MP, Eggers J. 1997. Breakdown of scaling. Phys. Fluids 9:1573–90 Mart ́ınez-Baza ́n C, Monta ̃ne ́s JL, Lasheras JC. 1999. On the breakup of an air bubble. J. Fluid Mech. 401:157–82 de Gennes PG, Brochard-Wyart F. 2003. Capillarity and wetting. Springer", 12),
            ["Brenner MP, ", "Mart ́ınez-B", "de Gennes PG"], "apart accents, a particle");
        assert.deepEqual(cut("1. Yamamoto, K.; Takezawa, H. Droplet impact on textured surfaces. Colloids Surf. A 2016, 506, 363–370. [CrossRef] 2. Yarin, A.L. Drop Impact Dynamics. Annu. Rev. Fluid Mech. 2006, 38, 159–192. [CrossRef] 3. von Kann, S.; Joubaud, S. Granular jets. Phys. Rev. E 2010, 81, 041306. [CrossRef]", 12),
            ["1. Yamamoto,", "2. Yarin, A.", "3. von Kann,"], "MDPI");
        assert.deepEqual(cut("1 G.C. Stokes, Trans. Cambridge Philos. Soc., 9 (1851) 8. 2 J.C. Maxwell, Philos. Trans. R. Soc. London Ser. A, 170 (1879) 231. 3 W.J. Silliman and L.E. Scriven, J. Comput. Phys., 34 (1980) 287.", 12),
            ["1 G.C. Stoke", "2 J.C. Maxwe", "3 W.J. Silli"], "initials with no space");
        assert.deepEqual(cut("ASHMORE, J. & STONE, H. A. 2004 Instability of a rotating thread in a second immiscible liquid. Phys. Fluids 16 (1), 29–38. CASTREJ ́ON-PITA, A. A., CASTREJ ́ON-PITA, J. R. & HUTCHINGS, I. M. 2012 Experimental observation of von Kármán vortices. Phys. Rev. Lett. 108, 074506. LAMB, H. 1932 Hydrodynamics. Cambridge University Press.", 12),
            ["ASHMORE, J. ", "CASTREJ ́ON-", "LAMB, H. 193"], "JFM's capitals");
        assert.deepEqual(cut("TURNERJ,. S., HUPPERT,H. E. & SPARKS,R. S. J. 1986 Komatiites II: experimental and theoretical investigations. J. Petrol. 27, 397-437. WOODSA, . W. & HUPPERT,H. E. 1989 The cooling of a magma chamber. J. Fluid Mech. 201, 543-565.", 12),
            ["TURNERJ,. S.", "WOODSA, . W."], "an old scan's OCR'd capitals");
        assert.deepEqual(cut("REYNOLDS, O. 1886 On the theory of lubrication. Phil. Trans. R. SOC. 177 (1886) 157-234. TUCK, E. O. 1983 Thin films. J. Fluid Mech. 135 (1983) 51-69.", 12),
            ["REYNOLDS, O.", "TUCK, E. O. "], "a journal's capitals cut nothing");
        assert.deepEqual(cut("REDNIKOV, A. YE., RYAZANTSEV, Y. S. & VELARDE, M. G. 1994 Drop motion with surfactant transfer. Phys. Fluids 6, 451–468. RAYLEIGH, LORD 1879 On the capillary phenomena of jets. Proc. R. Soc. Lond. 29, 71–97.", 12),
            ["REDNIKOV, A.", "RAYLEIGH, LO"], "an initial in capitals cuts nothing");
    });

    // The survey's precision audit (2026-11-20 night): every Annual Reviews PDF ends with its volume's
    // contents, and the full text's titles there were read as references -- each article "cited" the
    // other articles of its volume.
    it("a journal volume's contents after the references are no part of them (Annual Reviews)", function () {
        const body = "Introduction. ".repeat(80);
        const list = "\nLITERATURE CITED\nBird JC, Mandre S, Stone HA. 2008. Short-time dynamics of partial wetting. Phys. Rev. Lett. 100:234501\nBonn D, Eggers J, Indekeu J. 2009. Wetting and spreading. Rev. Mod. Phys. 81:739–805\n";
        for (const contents of ["Annual Review of Fluid Mechanics\nVolume 40, 2008\nContents\nFlows of Dense Granular Media\nYoël Forterre and Olivier Pouliquen 1\nControl of Flow Over a Bluff Body\nHaecheon Choi, Woo-Pyung Jeon, and Jinsung Kim 113\n",
            "Annual Review of Fluid Mechanics\nContents Volume 47, 2015\nLiquid Transfer in Printing Processes: Liquid Bridges with Moving Contact Lines\nSatish Kumar 67\n",
            "Annual Review of Fluid Mechanics Volume 36, 2004\nCONTENTS\nCOATING FLOWS, Steven J. Weinstein and Kenneth J. Ruschak 29\n"]) {
            const te = L.wvCbTextEntries(body + list + "Downloaded from www.annualreviews.org. For personal use only.\n\f" + contents);
            assert.ok(te.entries.some(e => e.startsWith("Bird JC")), "the list read: " + JSON.stringify(te.entries.map(e => e.slice(0, 20))));
            assert.notOk(te.entries.some(e => /Bluff Body|Liquid Transfer|COATING FLOWS|Granular Media/.test(e)), "no title of the volume's contents: " + JSON.stringify(te.entries.map(e => e.slice(0, 40))));
        }
    });

    it("a chapter's numbered exercises after its author-year list do not make the list a numbered one", function () {
        const region = "Fermi, E. (1956). Thermodynamics, New York: Dover Publications, Inc. Lamb, H. (1945). Hydrodynamics, Sixth Edition, New York: Dover Publications, Inc. Probstein, R. F. (1994). Physicochemical Hydrodynamics, Second Edition, New York: John Wiley & Sons.\nExercises\n1. Using indicial notation, show that a × (b × c) = (a · c)b − (a · b)c.\n2. Show that the condition for the vectors a, b, and c to be coplanar is εijk ai bj ck = 0.\n3. Prove the following relationships: δij δij = 3.\n4. Show that C · CT = CT · C = δ.";
        const ch = L.wvCbChunks(region);
        for (const who of ["Fermi, E. (1956)", "Lamb, H. (1945)", "Probstein, R. F. (1994)"]) assert.ok(ch.some(e => e.startsWith(who)), who + " is an entry of its own: " + JSON.stringify(ch.map(e => e.slice(0, 20))));
    });

    it("a book or a thesis: the reference list of every chapter, not only the last", function () {
        const chapter = (n, title) => "Chapter " + n + ". " + "Body text of the chapter about drops and films. ".repeat(1100) + "\nReferences\n"
            + "Adams, J. 2016 " + title + ". J. Test Mech. 812, 101-120.\nBrown, K. 2017 Another work on drops in the chapter " + n + ". J. Test 1, 2.\n";
        const book = chapter(1, "A first chapter's cited work on splashing drops") + chapter(2, "A second chapter's cited work on bouncing drops") + chapter(3, "A third chapter's cited work on spreading films");
        assert.isAtLeast(book.length, 150000, "fixture: a long text");
        const te = L.wvCbTextEntries(book);
        for (const t of ["first chapter", "second chapter", "third chapter"]) assert.ok(te.entries.some(e => e.includes(t)), t + "'s list read: " + te.entries.length + " entries");
    });

    // ---- the long work in steps (citedby.4, plan §13) ----

    /** A book's text as pdf.js writes it: `front` short lines of front
     *  matter, then `chapters` chapters, each a body of `bodyLines` short lines
     *  then "References" and `n` author-year entries, every entry its own
     *  names, title words, year and pages. */
    function bookText(chapters, bodyLines, n, front = 0) {
        const name = (k) => { let s = ""; for (let x = k + 1; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(97 + (x - 1) % 26) + s; return "Q" + s; };
        let t = "", k = 0;
        for (let l = 0; l < front; l++) t += "Preface and contents of the book, line " + l + ".\n";
        for (let c = 1; c <= chapters; c++) {
            t += "Chapter " + c + "\n";
            for (let l = 0; l < bodyLines; l++) t += "The film drains as the drop falls, line " + l + ".\n";
            t += "References\n";
            for (let i = 0; i < n; i++, k++) {
                const words = [];
                for (let j = 0; j < 10; j++) words.push(name(k * 10 + j).toLowerCase() + ["ic", "al", "ous", "ive", "ing"][j % 5]);
                t += name(k) + ", " + String.fromCharCode(65 + k % 26) + ". & " + name(k + 9) + ", B. " + (1950 + k % 70) + " " + words.join(" ") + ". J. Test Mech. " + (100 + k % 800) + ", " + (k % 900 + 1) + "-" + (k % 900 + 19) + ".\n";
            }
        }
        return t;
    }

    it("the text work in steps gives what it gives at once, whatever the window", function () {
        const book = bookText(5, 700, 60);
        assert.isAtLeast(book.length, 150000, "fixture: a long text");
        let steps = 0;
        const g = L.wvCbSectionsSteps(book);
        let r;
        while (!(r = g.next()).done) steps++;
        assert.deepEqual(r.value, L.wvCbSections(book));
        assert.isAtLeast(steps, 5, "the heading scan comes in steps");
        assert.lengthOf(r.value.regions, 5, "a list per chapter");
        const lists = [book.slice(r.value.regions[0][0], r.value.regions[0][1]),
            "[1] P.-G. de Gennes, Capillarity (Springer, 2004). [2] R. D. Deegan, Nature 389, 827 (1997). [3] Y. O. Popov, Phys. Rev. E 71, 036313 (2005).",
            "3. Frary CD, Johnson RK. Food sources of caffeine. J Am Diet Assoc. 2005;105(1):110-3. 4. Doherty M, Smith PM. Effects of caffeine ingestion. Int J Sport. 2004;14(6):626-46. 5. Pomportes L. Cognitive performance. J Sports Sci. 2017;35:1-9.",
            "Anna L, Bontoux N, Stone HA. 2003. Formation of dispersions. Appl. Phys. Lett. 82:364-66 Bartolo D, Josserand C, Bonn D. 2006. Singular jets. Phys. Rev. Lett. 96:124501 Basaran OA. 2002. Small-scale flows. AIChE J. 48:1843-48"];
        for (const s of lists) {
            const whole = L.wvCbChunks(s);
            // Windows far smaller than a list's entries: every cut still where one scan of the whole puts it.
            for (const win of [23, 64, 997]) assert.deepEqual(L.wvCbRun(L.wvCbChunksSteps(s, win)), whole, "window " + win + " on " + s.slice(0, 30));
        }
    });

    it("a filter read from its text answers as the one it was made from; a cut text is none", function () {
        const tokens = new Set();
        for (const e of bookText(1, 0, 400).split("\n")) L.wvCbEntryTokens(e, tokens);
        const f = L.wvCbFilterOf(tokens);
        const enc = L.wvCbFilterEncode(f);
        const g = L.wvCbFilterDecode(enc);
        assert.ok(g, "decoded");
        for (const t of tokens) assert.isTrue(L.wvCbFilterHas(g, t), t);
        for (let i = 0; i < 2000; i++) {
            const q = "absent" + i;
            assert.equal(L.wvCbFilterHas(g, q), L.wvCbFilterHas(f, q), q);
        }
        assert.equal(L.wvCbFilterEncode(g), enc, "written back the same");
        assert.equal(L.wvCbRun(L.wvCbFilterEncodeSteps(f)), enc);
        // The pass keeps the tokens as their hashes only: the same filter.
        const sink = new L.WvCbTokenSink();
        for (const e of bookText(1, 0, 400).split("\n")) L.wvCbEntryTokens(e, sink);
        assert.equal(sink.size, tokens.size, "as many distinct tokens");
        assert.equal(L.wvCbFilterEncode(L.wvCbFilterOf(sink)), enc, "the same filter from the hashes");
        assert.isNull(L.wvCbFilterDecode(enc.slice(0, -4)), "a cut text");
        assert.isNull(L.wvCbFilterDecode("8.5.AA"), "too few characters for its bits");
        assert.isNull(L.wvCbFilterDecode("not a filter"));
    });

    it("a library item's keys as the References index keeps them: its volume|page keys and its first author's other forms", function () {
        const rix = L.wvRefIndexNew();
        L.wvRefIndexPut(rix, { id: 1, lib: 1, title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", volume: "812", pages: "101-120", first: "Adams" });
        L.wvRefIndexPut(rix, { id: 2, lib: 1, title: "Wetting transitions on textured hydrophobic surfaces", date: "2010", first: "van der Veen" });
        const k1 = L.wvCbItemKeys(rix.items.get(1));
        assert.include(k1.vps, "812|101", "the index's volume|page keys: " + JSON.stringify(k1.vps));
        const filt = (entry) => { const t = new Set(); L.wvCbEntryTokens(entry, t); return L.wvCbFilterOf(t); };
        // Named by volume and page alone (no title): the matcher's step 3.
        assert.isTrue(L.wvCbMayCite(filt("Adams, J. 2016 J. Test Mech. 812, 101-120."), k1), "its volume and page");
        assert.isFalse(L.wvCbMayCite(filt("Adams, J. 2016 J. Test Mech. 999, 1-20."), k1), "another volume and page");
        // The first author as the entry writes it: "Der Veen" for van der Veen (ref-match.ts surnameForms).
        const k2 = L.wvCbItemKeys(rix.items.get(2));
        assert.include(k2.forms, "derveen");
        assert.isTrue(L.wvCbMayCite(filt("Der Veen, A. 2010 Wetting transitions on hydrophobic surfaces with textures. Langmuir 26, 1-9."), k2), "by its other form, the year and most of the title");
    });

    // refkeys.1 (2026-11-24): the matcher names an item by its arXiv identifier (ref-match.ts, step 1b),
    // which a physics list often writes alone ("P. Lewin-Jones and J. Sprittles, arXiv:2101.12345").
    it("refkeys: an item known by its arXiv identifier passes the filter of an entry that writes it, with its first author or year", function () {
        const rix = L.wvRefIndexNew();
        L.wvRefIndexPut(rix, { id: 1, lib: 1, title: "Bouncing or merging in drop-bath impacts", archiveID: "arXiv:2101.12345", date: "2021", first: "Lewin-Jones" });
        const k = L.wvCbItemKeys(rix.items.get(1));
        assert.deepEqual(Array.from(k.axs || []), ["2101.12345"], "the index's arXiv identifier");
        const filt = (entry) => { const t = new Set(); L.wvCbEntryTokens(entry, t); return L.wvCbFilterOf(t); };
        assert.isTrue(L.wvCbMayCite(filt("[3] P. Lewin-Jones and J. Sprittles, arXiv:2101.12345 (2021)."), k), "its identifier and first author, no title");
        assert.isTrue(L.wvCbMayCite(filt("[3] P. Lewin-Jones and J. Sprittles, https://arxiv.org/abs/2101.12345v2."), k), "as a link, the version off");
        assert.isFalse(L.wvCbMayCite(filt("[3] P. Lewin-Jones and J. Sprittles, arXiv:2101.54321 (2021)."), k), "another identifier");
    });

    // citations.1 (plan work/citations-plan-2026-11-21.md M1): every entry is stored with what it
    // is known by without the matcher -- M3 groups the unmatched ones by work, M2 names one again.
    it("an entry's keys, without the matcher: first author, year, title head, DOIs, volume|page -- in the lists' styles", function () {
        if (typeof L.wvCbEntryKeys !== "function") wvT.absent("lib.wvCbEntryKeys");
        const k = (e) => L.wvCbEntryKeys(e);
        let x = k("Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber. J. Test Mech. 812, 101-120.");
        assert.deepEqual([x[0], x[1], x[3], x[4]], ["adams", "2016", "", "812|101"], "JFM's author-year: " + JSON.stringify(x));
        assert.equal(x[2], "dropimpactonaheatedplateinavacuumchamber", "its title head, the year before it left out");
        x = k("4. Doherty M, Smith PM. Effects of caffeine ingestion on exercise testing: a meta-analysis. Int J Sport Nutr Exerc Metab. 2004;14(6):626-46.");
        assert.deepEqual([x[0], x[1]], ["doherty", "2004"], "Vancouver: " + JSON.stringify(x));
        assert.match(x[2], /^effectsofcaffeineingestion/);
        x = k("1. Wirth, W., Storp, S. & Jacobsen, W. Mechanisms controlling leaf retention of agricultural spray solutions. Pest. Sci. 33, 411-422 (1991).");
        assert.deepEqual([x[0], x[1]], ["wirth", "1991"], "Nature: " + JSON.stringify(x));
        assert.match(x[2], /^mechanismscontrollingleaf/, "the title after the initials");
        x = k("[3] D. Liu and T. Tran, “Emergence of two lamellas during impact of compound droplets,” Appl. Phys. Lett. 112, 203702 (2018), doi:10.1063/1.5030389.");
        assert.equal(x[0], "liu", "AIP: " + JSON.stringify(x));
        assert.match(x[2], /^emergenceoftwolamellas/, "the quoted title");
        assert.equal(x[3], "10.1063/1.5030389");
        x = k("R. D. Deegan, O. Bakajin, T. F. Dupont, and T. A. Witten, Nature (London) 389, 827 (1997).");
        assert.deepEqual([x[0], x[1], x[2]], ["deegan", "1997", ""], "APS, no title printed: " + JSON.stringify(x));
        assert.include(x[4].split(" "), "389|827");
        x = k("van der Meer D, Bergmann R, Stijnman M. 2006. Giant bubble pinch-off. Phys. Rev. Lett. 96:154505");
        assert.deepEqual([x[0], x[1], x[2]], ["vandermeer", "2006", "giantbubblepinchoff"], "a particle joined to the name: " + JSON.stringify(x));
        x = k("[5] 张三, 李四. 液滴撞击固体表面的实验研究[J]. 力学学报, 2010, 42(3): 1-10.");
        assert.equal(x[1], "2010", JSON.stringify(x));
        assert.match(x[2], /^液滴撞击/, "a script without case: its longest piece");
    });

    it("the works citing an item: one per work -- copies folded, the best copy first as References orders them -- newest first", function () {
        if (typeof L.wvCbWorks !== "function") wvT.absent("lib.wvCbWorks");
        const items = new Map();
        const put = (id, lib, title, year, first, dois) => items.set(id, { id, lib, title, ct: L.wvRefCompact(title), dois: dois || [], first, year });
        // A paper in My Library (1) and its copy in a group (7): the same DOI.
        put(10, 7, "Splashing of drops on dry surfaces", "2020", "lee", ["10.1/a"]);
        put(11, 1, "Splashing of drops on dry surfaces", "2020", "lee", ["10.1/a"]);
        // The same title, the same first author and year, a DOI on one only: copies.
        put(20, 1, "Bouncing drops on a liquid bath", "2018", "couder", []);
        put(21, 9, "Bouncing drops on a liquid bath", "2018", "couder", ["10.1/b"]);
        // The same title by another first author: another work.
        put(30, 1, "Bouncing drops on a liquid bath", "2018", "smith", []);
        // Two DOIs that differ: two works, whatever the title.
        put(40, 1, "Wetting and spreading", "2009", "bonn", ["10.1/c"]);
        put(41, 1, "Wetting and spreading", "2009", "bonn", ["10.1/d"]);
        const ix = L.wvCbIndexNew();
        let att = 100;
        for (const id of [10, 11, 20, 21, 30, 40, 41]) L.wvCbPut(ix, att++, { s: "ft:1:1", src: "ft", p: id, l: items.get(id).lib, g: 1, c: [[0, 5]] });
        // A second PDF of paper 11, with a structure cache: the one that opens.
        L.wvCbPut(ix, 200, { s: "sdt:1:1", src: "sdt", p: 11, l: 1, g: 1, c: [[3, 5]] });
        const works = L.wvCbWorks(ix, 5, id => items.get(id), 1, 1);
        assert.deepEqual(works.map(w => w.ids), [[11, 10], [20, 21], [30], [40], [41]], JSON.stringify(works));
        assert.equal(works[0].att, 200, "the PDF with real entries");
        // From group 9's side (the cited item there): that group's copy first, then My Library's.
        assert.deepEqual(L.wvCbWorks(ix, 5, id => items.get(id), 9, 1).find(w => w.ids.includes(20)).ids, [21, 20]);
        // Gone from the library (the index holds no record): left out; the item never cites itself.
        items.delete(30);
        L.wvCbPut(ix, 300, { s: "ft:1:1", src: "ft", p: 5, l: 1, g: 1, c: [[0, 5]] });
        assert.deepEqual(L.wvCbWorks(ix, 5, id => items.get(id), 1, 1).map(w => w.ids[0]), [11, 20, 40, 41]);
        // A copy with no DOI and no first author fits two papers whose DOIs differ (review of M1,
        // 2026-11-21): the fold is a union, and it must not bridge them into one work.
        const ix2 = L.wvCbIndexNew();
        put(50, 1, "Rupture of thin liquid sheets in air", "2012", "smith", ["10.1/x"]);
        put(51, 1, "Rupture of thin liquid sheets in air", "2012", "", []);
        put(52, 1, "Rupture of thin liquid sheets in air", "2012", "jones", ["10.1/y"]);
        att = 400;
        for (const id of [50, 51, 52]) L.wvCbPut(ix2, att++, { s: "ft:1:1", src: "ft", p: id, l: 1, g: 1, c: [[0, 6]] });
        assert.deepEqual(L.wvCbWorks(ix2, 6, id => items.get(id), 1, 1).map(w => w.ids), [[50, 51], [52]], "two works: the DOIs disagree");
    });

    it("a book's full text is read a few milliseconds at a time: no slice of its reading over the budget", async function () {
        // 45,000 lines of front matter, then 14 chapters of 50 lines and 220 entries: 2.5 MB, 3,000
        // entries read, a filter of 86,000 tokens. Before citedby.4 its headings were looked for in
        // one call and its filter made in one (73 and 18 ms in Node; on MJT's books in Zotero 11,
        // up to 65 and 46 ms: plan §13).
        const book = bookText(14, 50, 220, 45000);
        const path = PathUtils.join(PathUtils.tempDir, "wv-cb-book-" + Date.now() + ".txt");
        await IOUtils.writeUTF8(path, book);
        const rix = await wv._wvRefsIndexEnsure();
        const c = { id: P2pdf.id, parent: P2.id, lib: P2pdf.libraryID, key: P2pdf.key, linkMode: 0, path: "", storageHash: "" };
        // Each step between two paces timed, I/O left out, slices made as _wvCbPace makes them.
        const now = () => win.performance.now();
        let last = null, steps = [];
        const mark = (forced) => { const n = now(); if (last != null) steps.push([n - last, !!forced]); last = n; };
        const pace = async (force) => { if (last == null) last = now(); else mark(force); };
        // The slices as _wvCbPace makes them, from a list of [step ms, forced] pairs.
        const sliceOf = (st) => {
            const slices = [];
            let cur = 0;
            for (const [d, forced] of st) { cur += d; if (forced || cur >= 8) { slices.push(cur); cur = 0; } }
            return { maxSlice: Math.max(...slices), maxStep: Math.max(...st.map(x => x[0])), work: st.reduce((a, x) => a + x[0], 0), slices: slices.length };
        };
        const once = async () => {
            steps = []; last = null;
            const r = await wv._wvCbReadOne(rix, c, { src: "ft", s: "x", path }, 1, pace);
            mark(true);
            return Object.assign({ r, steps }, sliceOf(steps));
        };
        wv._wvCbIoWait = function () { if (last != null) steps.push([now() - last, true]); last = null; };
        wv._wvCbIoDone = function () { last = now(); };
        const runs = [];
        try { for (let k = 0; k < 3; k++) runs.push(await once()); }
        finally { delete wv._wvCbIoWait; delete wv._wvCbIoDone; try { await IOUtils.remove(path); } catch (e) {} }
        // Each run read the whole book: one that stopped early would take few, short steps and pass unmeasured.
        runs.forEach((x, k) => assert.isAtLeast(x.r.filt.length, 80000, "fixture: a book's filter, run " + (k + 1) + " (" + x.r.filt.length + " characters)"));
        // The module's own measure: a slice over 8 + 7 ms is over budget (cited-by.ts _wvCbPace).
        // Measured against load (family 6 of the 1.3.0 queue, 2026-12-08: 17.7 ms and 31.0 ms on loaded Linux
        // runners, 1.4-1.8 s of machine lag, green when re-run): the book is read three times and each step keeps
        // its SHORTEST time of the three before the slices are made. A stall of the machine (another process, a
        // garbage collection) lands in one run's step, not in the same step of all three; a step that is slow in
        // the code is slow in every run and still fails. The runs take the same steps (the same text, the same
        // paces); if they did not, the run with the shortest longest slice is read instead.
        const same = runs.every(x => x.steps.length === runs[0].steps.length && x.steps.every((s, i) => s[1] === runs[0].steps[i][1]));
        const best = same
            ? sliceOf(runs[0].steps.map((s, i) => [Math.min(...runs.map(x => x.steps[i][0])), s[1]]))
            : runs.reduce((p, x) => (x.maxSlice < p.maxSlice ? x : p));
        assert.isAtMost(best.maxSlice, 15, "the longest slice " + best.maxSlice.toFixed(1) + " ms (longest step " + best.maxStep.toFixed(1) + " ms; "
            + Math.round(best.work) + " ms of work in " + best.slices + " slices; " + (same ? "each step's shortest of 3 runs" : "the best of 3 runs, steps differ")
            + "; runs' longest slices " + runs.map(x => x.maxSlice.toFixed(1)).join(", ") + " ms)");
    });

    it("the index: put, drop, citers per copy, a shard written and read back", function () {
        const ix = L.wvCbIndexNew();
        L.wvCbPut(ix, 10, { s: "ft:1:1", src: "ft", p: 1, l: 1, g: 1, c: [[0, 100, 101], [2, 200]] });
        L.wvCbPut(ix, 11, { s: "ft:2:2", src: "ft", p: 2, l: 1, g: 1, c: [[1, 100]] });
        assert.deepEqual(L.wvCbCiters(ix, 100).sort(), [10, 11]);
        assert.deepEqual(L.wvCbCiters(ix, 101), [10], "every copy the match names");
        assert.equal(L.wvCbEntryOf(ix, 10, 200), 2);
        const doc = L.wvCbShardDoc(ix, L.wvCbShardOf(10, 32), 32, 1);
        const back = L.wvCbIndexNew();
        assert.equal(L.wvCbShardLoad(back, JSON.parse(JSON.stringify(doc)), 1), 1);
        assert.deepEqual(L.wvCbCiters(back, 101), [10]);
        assert.equal(L.wvCbShardLoad(L.wvCbIndexNew(), doc, 2), 0, "another format version is not read");
        L.wvCbDrop(ix, 10);
        assert.deepEqual(L.wvCbCiters(ix, 100), [11]);
        assert.deepEqual(L.wvCbCiters(ix, 101), []);
    });

    // ---- the pass ----

    it("a pass reads every PDF: the structure cache where Zotero made one, else the full text; each cited item knows its citing papers", async function () {
        assert.isTrue(await IOUtils.exists(cacheOf(P2pdf, ".zotero-ft-cache")), "fixture: P2's full text indexed");
        // Each attempt measures a pass of its own. The plugin's recorder keeps the longest
        // slice since Zotero started, so a CI retry read the first attempt's slice again (154 ms
        // three times, 2026-12-15): set to 0 here, put back after. And a retry's pass would find
        // the three PDFs read already: their records get a stamp no file has (as a change of the
        // reading code gives them), so this pass reads all three, whatever ran before it. No full
        // match yet either: the pass does a first pass's whole work, the entries folders' sweep too.
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        wv._wvCbFullAt = 0;
        wv._wvCbFullGen = 0;
        const loaded = await wv._wvCbLoad();
        for (const a of [P1pdf, P2pdf, P3pdf]) { const r = loaded.recs.get(a.id); if (r) r.s = ""; }
        const live = wv._wvCbStatsObj();
        const was = { slices: live.slices, over: live.over, max: live.maxSliceMs };
        live.maxSliceMs = 0;
        let n, st, slow = [];
        try { n = await counting(async () => { slow = await slowSlices(() => runPass()); }); }
        finally {
            st = { slices: live.slices - was.slices, over: live.over - was.over, maxSliceMs: live.maxSliceMs };
            live.maxSliceMs = Math.max(was.max, live.maxSliceMs);
        }
        assert.deepEqual(n.reads, ids(P1pdf, P2pdf, P3pdf), "the pass measured read the three PDFs");
        const ix = wv._wvCbIx;
        assert.ok(ix, "the index is there");
        const r1 = ix.recs.get(P1pdf.id), r2 = ix.recs.get(P2pdf.id), r3 = ix.recs.get(P3pdf.id);
        assert.ok(r1 && r2 && r3, "a record per citing PDF");
        assert.equal(r1.src, sdtThere() ? "sdt" : "ft", "P1: its structure cache" + (sdtThere() ? "" : " (none in this Zotero: its full text)"));
        assert.equal(r2.src, "ft", "P2: its full text");
        assert.equal(r3.src, "ft");
        assert.equal(r3.l, group.libraryID, "P3 in the group");
        assert.deepEqual(citers(X), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "X: cited by P1 and P2");
        assert.deepEqual(citers(Y), [P1pdf.id, P3pdf.id].sort((a, b) => a - b), "Y: cited by P1 and P3 (a group's paper too)");
        assert.deepEqual(citers(Z), [], "Z: cited by nobody");
        assert.deepEqual(citers(P1), [], "a paper does not cite itself");
        assert.isAbove(st.slices, 0, "the work went in slices");
        // The budget is 8 ms a slice (cited-by.ts WV_CB_SLICE_MS); a loaded runner adds
        // GC pauses, so the guard is a sanity bound -- the plan's numbers come from the probe.
        const figures = st.maxSliceMs + " ms, " + st.over + " over budget of " + st.slices + "; before this pass: " + was.max + " ms, " + was.over + " of " + was.slices
            + "; over budget: " + JSON.stringify(slow);
        try { if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] cited-by: the pass's longest slice " + figures); } catch (e) {}
        assert.isAtMost(st.maxSliceMs, 100, "no slice blocked for long (" + figures + ")");
    });

    // Each of the three flushes a pass waits for (its first look's signatures, a library change's
    // filters, a weekly match's generation) made to take a second: no slice is that long.
    it("a slow disk is no work: the pass's waits for its own writes are in no slice", async function () {
        const live = wv._wvCbStatsObj(), was = live.maxSliceMs;
        const proto = Object.getPrototypeOf(wv);
        const longest = {};
        const WAIT = 1000;
        try {
            for (const kind of ["first look", "library change", "weekly match"]) {
                await wvT.waitFor(() => !wv._wvCbRunning && !wv._wvCbFlushing, 120000, 50);
                const r = wv._wvCbIx.recs.get(P2pdf.id);
                r.s = "";   // read again: something to write
                if (kind === "first look") wv._wvCbSigs = new Map();
                if (kind === "library change") (wv._wvCbChanged || (wv._wvCbChanged = new Set())).add(X.id);
                if (kind === "weekly match") { wv._wvCbFullAt = 1; wv._wvCbFullGen = 0; }
                const writes = [];
                const slowly = async (self, a) => { await wvT.sleep(WAIT); return proto._wvCbWrite.apply(self, a); };   // fixed-wait: the slow disk
                wv._wvCbWrite = function (...a) { const w = slowly(this, a); writes.push(w); return w; };
                live.maxSliceMs = 0;
                try { await runPass(); await wvT.waitFor(() => !wv._wvCbFlushing, 20000, 20); }
                finally {
                    delete wv._wvCbWrite;
                    // A PDF's entries are written with no one waiting: late, they would land over the next case's.
                    await Promise.all(writes);
                }
                longest[kind] = live.maxSliceMs;
                assert.isNotEmpty(writes, kind + ": something written");
            }
        }
        finally { live.maxSliceMs = Math.max(was, live.maxSliceMs); }
        for (const [kind, ms] of Object.entries(longest)) assert.isBelow(ms, WAIT, kind + ": the wait counted as work (longest slices " + JSON.stringify(longest) + ")");
    });

    it("nothing generated, nothing written to any library: no structure cache made for a PDF read from its full text", async function () {
        assert.isFalse(await IOUtils.exists(cacheOf(P2pdf, ".zotero-sdt-cache")), "P2 has no structure cache");
        assert.isFalse(await IOUtils.exists(cacheOf(P3pdf, ".zotero-sdt-cache")), "P3 has none");
        assert.equal(await fingerprint(), fpBefore, "the library is as it was");
    });

    it("the entries are stored: a compressed file a PDF, its entries as read -- matched or not -- with their keys", async function () {
        wvT.method("_wvCbEntPath");
        const path = wv._wvCbEntPath(P2pdf.id);
        const back = await L.wvStoreRead(path, { decompress: true });
        assert.equal(back.status, "ok", "P2's entries file: " + path);
        const magic = await IOUtils.read(path, { maxBytes: 8 });
        assert.equal(String.fromCharCode(...magic), "mozLz40\0", "mozlz4, as Firefox's session store");
        const doc = back.doc;
        const rec = wv._wvCbIx.recs.get(P2pdf.id);
        assert.equal(doc.s, rec.s, "stamped with the file it was read from");
        const text = await IOUtils.readUTF8(cacheOf(P2pdf, ".zotero-ft-cache"));
        assert.deepEqual(doc.x, L.wvCbTextEntries(text).entries, "the entries as read");
        assert.lengthOf(doc.x, 3, "X's, W's and V's entries: matched or not");
        assert.deepEqual(rec.c.map(m => m[0]), [0], "the record names X's entry alone (W and V are not in the library yet)");
        assert.lengthOf(doc.k, 3, "a key per entry");
        assert.deepEqual([doc.k[0][0], doc.k[0][1]], ["adams", "2016"]);
        assert.match(doc.k[0][2], /^dropimpactonaheatedplate/);
        // The reading code's fingerprint, the one the record shards carry.
        await wv._wvCbFlush();
        const shard = JSON.parse(await IOUtils.readUTF8(PathUtils.join(cbDir(), "shard-" + String(L.wvCbShardOf(P2pdf.id, 32)).padStart(2, "0") + ".json")));
        assert.ok(shard.lv && shard.mv && shard.lv !== shard.mv, "a shard's two fingerprints, reading and matching");
        assert.equal(doc.lf, shard.lv);
        assert.isNotNull(L.wvCbEntriesUsable(doc, doc.v, rec.s, shard.lv), "usable for that file");
        assert.isNull(L.wvCbEntriesUsable(doc, doc.v, "ft:1:2", shard.lv), "another file's stamp: not usable");
        assert.isNull(L.wvCbEntriesUsable(doc, doc.v, rec.s, "another reading code"), "another reading code's: not usable");
    });

    it("a second pass reads nothing unchanged; a changed full text is read again -- that PDF alone, its entries stored again", async function () {
        const ix = wv._wvCbIx;
        const recs0 = [P1pdf, P2pdf, P3pdf].map(a => ix.recs.get(a.id));
        let n = await counting(() => runPass());
        assert.deepEqual(n, { reads: [], rematches: [] }, "nothing read, nothing matched again");
        assert.deepEqual([P1pdf, P2pdf, P3pdf].map((a, i) => ix.recs.get(a.id) === recs0[i]), [true, true, true], "the same records");
        // P2's full text now also cites Z (as a re-index after the file changed would write it).
        const ft = cacheOf(P2pdf, ".zotero-ft-cache");
        const text = await IOUtils.readUTF8(ft);
        await IOUtils.writeUTF8(ft, text + "\n" + Z_ENTRY.join(" ") + "\n");
        n = await counting(() => runPass());
        assert.deepEqual(n, { reads: [P2pdf.id], rematches: [] }, "its stamp changed: P2 alone read again");
        assert.deepEqual([P1pdf, P2pdf, P3pdf].map((a, i) => ix.recs.get(a.id) === recs0[i]), [true, false, true]);
        assert.include(citers(Z), P2pdf.id, "Z: now cited by P2");
        wvT.method("_wvCbEntPath");
        const back = await L.wvStoreRead(wv._wvCbEntPath(P2pdf.id), { decompress: true });
        assert.equal(back.doc && back.doc.s, ix.recs.get(P2pdf.id).s, "its entries stored again, with the new stamp");
        assert.lengthOf(back.doc.x, 4);
    });

    it("an item added that two indexed PDFs cite: those two matched again from their entries -- none read -- not the third, and both list it; the generation stays", async function () {
        const gen0 = wv._wvCbIx.gen;
        const before = recsNow();
        const W = await article({ title: "Capillary waves on a stretched liquid sheet at high speed", date: "2017", _first: "Quinn" });
        made.push(W);
        const n = await counting(() => runTargeted());
        assert.equal(wv._wvCbIx.gen, gen0, "no full re-match");
        assert.deepEqual(n, { reads: [], rematches: ids(P1pdf, P2pdf) }, "P1 and P2 matched again from their stored entries, no PDF read");
        assert.deepEqual(reread(before), [true, true, false], "P1 and P2 have new records, P3 not");
        assert.deepEqual(citers(W), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "W: cited by P1 and P2");
    });

    it("an item added that one indexed PDF cites: only that PDF is matched again, from its entries, and it lists the new item", async function () {
        const before = recsNow();
        const V = await article({ title: "Rim instability of retracting liquid sheets at low Weber number", date: "2015", _first: "Ueda" });
        made.push(V);
        const n = await counting(() => runTargeted());
        assert.deepEqual(n, { reads: [], rematches: [P2pdf.id] }, "P2 alone, from its entries");
        assert.deepEqual(reread(before), [false, true, false], "P2 alone has a new record");
        assert.equal(wv._wvCbStats().lastPassReads, 0, "no PDF read in all");
        assert.equal(wv._wvCbStats().lastPassRematches, 1, "one matched again");
        assert.deepEqual(citers(V), [P2pdf.id], "V: cited by P2");
    });

    it("an item added that nothing cites: no PDF read again", async function () {
        const before = recsNow();
        const U = await article({ title: "Thermal fatigue of ceramic turbine blades in marine engines", date: "2011", _first: "Okonkwo" });
        made.push(U);
        const n = await counting(() => runTargeted());
        assert.deepEqual(n, { reads: [], rematches: [] }, "nothing read, nothing matched again");
        assert.deepEqual(reread(before), [false, false, false], "none of the fixture's PDFs read again");
        assert.equal(wv._wvCbStats().lastPassReads, 0, "no PDF read at all");
        assert.deepEqual(citers(U), []);
    });

    it("a change that does not touch what the matcher reads (a tag): nothing to do", async function () {
        Z.addTag("wv-citedby-tag");
        await Z.saveTx();
        await wv._wvRefsFlush();
        await wv._wvCbLibChanged();
        try { L.wvClearTimeout(wv._wvCbTgtT); wv._wvCbTgtT = null; } catch (e) {}
        assert.equal(wv._wvCbStats().changedPending, 0, "no item changed for the matcher");
    });

    it("a matcher change (the MATCH fingerprint in the store differs): every PDF matched again from its stored entries, none read; the same answers", async function () {
        await editShards(doc => { doc.mv = "an older matcher"; });
        wv._wvCbIx = null;
        await wv._wvCbLoad();
        const before = recsNow();
        assert.deepEqual(before.map(r => r.g), [0, 0, 0], "loaded as matched by another matcher");
        const n = await counting(() => runPass());
        assert.deepEqual(n, { reads: [], rematches: ids(P1pdf, P2pdf, P3pdf) }, "all three matched again, none read");
        assert.deepEqual(reread(before), [true, true, true], "new records");
        assert.deepEqual(citers(X), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "the same answers");
        assert.deepEqual(citers(Y), [P1pdf.id, P3pdf.id].sort((a, b) => a - b));
    });

    it("a reading-code change (the LIST fingerprint in the store differs): every PDF read again, the section answering meanwhile", async function () {
        await editShards(doc => { doc.lv = "an older reading code"; });
        wv._wvCbIx = null;
        await wv._wvCbLoad();
        const before = recsNow();
        assert.deepEqual(before.map(r => r.s), ["", "", ""], "loaded as read by other code: a stamp no file has");
        assert.deepEqual(citers(X), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "kept for the section until read again");
        const n = await counting(() => runPass());
        assert.deepEqual(n, { reads: ids(P1pdf, P2pdf, P3pdf), rematches: [] }, "all three read again");
        assert.deepEqual(citers(X), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "the same answers");
    });

    it("a week after the last full match: every PDF matched again from its entries, none read; then a week from now", async function () {
        const gen0 = wv._wvCbIx.gen;
        wv._wvCbFullAt = Date.now() - 8 * 24 * 3600 * 1000;
        const before = recsNow();
        const n = await counting(() => runPass());
        assert.isAbove(wv._wvCbIx.gen, gen0, "the generation moved");
        assert.deepEqual(n, { reads: [], rematches: ids(P1pdf, P2pdf, P3pdf) }, "all three matched again, none read");
        assert.deepEqual(reread(before), [true, true, true], "new records");
        assert.isAtLeast(wv._wvCbFullAt, Date.now() - 60000, "the last full match is now");
        const again = recsNow();
        await runPass();
        assert.deepEqual(reread(again), [false, false, false], "the next pass reads nothing");
    });

    // Review of M1 (2026-11-21): a re-match put its record in memory only -- its shard was never
    // marked for writing -- so a library change's new match was gone after a restart, and after
    // the weekly match the records kept the old generation on disk: matched again at every start.
    it("a library change's and the week's re-matches are kept on disk: a fresh load has the new match and the new generation, and the next start matches nothing again", async function () {
        const shardOf = async (att) => {
            await wv._wvCbFlush();
            const p = PathUtils.join(cbDir(), "shard-" + String(L.wvCbShardOf(att, 32)).padStart(2, "0") + ".json");
            return JSON.parse(await IOUtils.readUTF8(p)).recs[String(att)];
        };
        const vTitle = "Rim instability of retracting liquid sheets at low Weber number";
        const V = made.find(it => it.getField && it.getField("title") === vTitle);
        assert.ok(V, "fixture: V, added by an earlier case");
        assert.deepEqual(citers(V), [P2pdf.id], "fixture: V cited by P2");
        // The disk as memory first (P2's shard written now), then a change only a re-match sees.
        wv._wvCbDirty(P2pdf.id);
        assert.include(JSON.stringify((await shardOf(P2pdf.id)).c), String(V.id), "on disk: P2 cites V");
        try {
            V.setField("title", "An unrelated title about granular avalanches on inclined planes");
            await V.saveTx();
            const n = await counting(() => runTargeted());
            assert.include(n.rematches, P2pdf.id, "P2 matched again from its entries");
            assert.deepEqual(citers(V), [], "in memory: V no longer cited");
            const disk = await shardOf(P2pdf.id);
            assert.deepEqual(disk.c, wv._wvCbIx.recs.get(P2pdf.id).c, "on disk: P2's new matches, as in memory");
        }
        finally {
            V.setField("title", vTitle);
            await V.saveTx();
            await runTargeted();
        }
        assert.deepEqual(citers(V), [P2pdf.id], "V cited by P2 again");
        assert.include(JSON.stringify((await shardOf(P2pdf.id)).c), String(V.id), "and so on disk");
        // The week: every record matched again in the new generation, and written so.
        wv._wvCbFullAt = Date.now() - 8 * 24 * 3600 * 1000;
        await runPass();
        const gen = wv._wvCbIx.gen;
        for (const a of [P1pdf, P2pdf, P3pdf]) assert.equal((await shardOf(a.id)).g, gen, "on disk in generation " + gen + ": " + a.id);
        await wv._wvCbFlushSigs();
        // A fresh start: the records back from disk; the next pass matches nothing again.
        wv._wvCbIx = null;
        await wv._wvCbLoad();
        assert.equal(wv._wvCbIx.gen, gen, "the generation read back");
        assert.deepEqual(recsNow().map(r => r.g), [gen, gen, gen], "every record of it");
        assert.deepEqual(citers(V), [P2pdf.id], "V's citer read back");
        const n2 = await counting(() => runPass());
        assert.deepEqual(n2, { reads: [], rematches: [] }, "the next start matches nothing again");
    });

    // Review of M1 (2026-11-21): a record without a filter is matched again by every library
    // change (it cannot be told), but without its filter made, so it never got one back.
    it("a record whose filter is gone: the next library change matches it again and makes its filter again", async function () {
        await wv._wvCbFlush();
        const fpath = PathUtils.join(cbDir(), "filter-" + String(L.wvCbShardOf(P3pdf.id, 128)).padStart(3, "0") + ".json");
        const fdoc = JSON.parse(await IOUtils.readUTF8(fpath));
        assert.ok(fdoc.f[String(P3pdf.id)], "fixture: P3's filter");
        delete fdoc.f[String(P3pdf.id)];
        await IOUtils.writeUTF8(fpath, JSON.stringify(fdoc));
        const T = await article({ title: "Granular collapse of a column of glass beads in water", date: "2013", _first: "Ibarra" });
        made.push(T);
        const n = await counting(() => runTargeted());
        assert.include(n.rematches, P3pdf.id, "P3, with no filter, matched again");
        await wv._wvCbFlush();
        const back = JSON.parse(await IOUtils.readUTF8(fpath));
        assert.ok(back.f[String(P3pdf.id)], "its filter made again");
        assert.isTrue(L.wvCbMayCite(L.wvCbFilterDecode(back.f[String(P3pdf.id)]), L.wvCbItemKeys(wv._wvRefsIx.items.get(Y.id))), "and it lets Y through");
    });

    // Review of M1 (2026-11-21): a full text whose read threw left an empty list under its file's
    // stamp, trusted until the file changed; a structure cache's, the full text under its stamp.
    it("a cache whose read throws: no entries kept, no stamp, its matches kept meanwhile; the next pass reads it and stores its entries", async function () {
        wvT.method("_wvCbStamp");
        wvT.method("_wvCbEntPath");
        const ix = wv._wvCbIx;
        const proto = Object.getPrototypeOf(wv);
        const sdtNow = ix.recs.get(P1pdf.id).src === "sdt";
        const fails = new Set([P2pdf.id].concat(sdtNow ? [P1pdf.id] : []));
        const citedX = citers(X);
        // Each cache "moved" for this pass: a stamp that differs (so the pass reads it), a path that throws.
        wv._wvCbStamp = async function (c, ...rest) {
            const r = await proto._wvCbStamp.call(this, c, ...rest);
            return fails.has(c.id) ? Object.assign({}, r, { s: r.s + ":moved", path: r.path + ".gone" }) : r;
        };
        let n;
        try { n = await counting(() => runPass()); }
        finally { delete wv._wvCbStamp; }
        assert.includeMembers(n.reads, Array.from(fails), "tried");
        for (const id of fails) {
            const rec = ix.recs.get(id);
            assert.strictEqual(rec.s, "", "no stamp: read again next time (" + id + ", " + rec.s + ")");
            const ent = await L.wvStoreRead(wv._wvCbEntPath(id), { decompress: true });
            assert.isFalse(ent.status === "ok" && /:moved$/.test(String(ent.doc.s)), "no entries kept under the stamp that failed (" + (ent.doc && ent.doc.s) + ")");
        }
        assert.deepEqual(citers(X), citedX, "the matches kept meanwhile");
        // The next pass: read, entries stored under the real stamp.
        n = await counting(() => runPass());
        assert.includeMembers(n.reads, Array.from(fails), "read again");
        for (const id of fails) {
            const rec = ix.recs.get(id);
            assert.notEqual(rec.s, "", "stamped");
            const ent = await L.wvStoreRead(wv._wvCbEntPath(id), { decompress: true });
            assert.equal(ent.status, "ok", "its entries stored");
            assert.equal(ent.doc.s, rec.s, "under its stamp");
            assert.isAbove(ent.doc.x.length, 0, "not empty");
        }
        assert.deepEqual(citers(X), citedX, "the same answers");
    });

    it("a corrupt entries file: that PDF read again, its file written again; a record shard that does not parse: its PDFs matched again from their entries", async function () {
        wvT.method("_wvCbEntPath");
        const ep = wv._wvCbEntPath(P2pdf.id);
        await L.wvStoreChain(ep);
        await IOUtils.writeUTF8(ep, "not mozlz4 at all");
        // A full match: every record matched again, P2's from a file that does not decompress.
        wv._wvCbFullAt = Date.now() - 8 * 24 * 3600 * 1000;
        let n = await counting(() => runPass());
        assert.deepEqual(n, { reads: [P2pdf.id], rematches: ids(P1pdf, P3pdf) }, "P2 read, the others matched again");
        const back = await L.wvStoreRead(ep, { decompress: true });
        assert.equal(back.status, "ok", "P2's entries written again");
        assert.equal(back.doc.s, wv._wvCbIx.recs.get(P2pdf.id).s);
        // P3's record shard garbled: moved aside on load, its records not in memory.
        await wv._wvCbFlush();
        const sp = PathUtils.join(cbDir(), "shard-" + String(L.wvCbShardOf(P3pdf.id, 32)).padStart(2, "0") + ".json");
        await L.wvStoreChain(sp);
        await IOUtils.writeUTF8(sp, "{ not json");
        wv._wvCbIx = null;
        await wv._wvCbLoad();
        assert.notOk(wv._wvCbIx.recs.has(P3pdf.id), "P3's record lost with its shard");
        n = await counting(() => runPass());
        assert.include(n.rematches, P3pdf.id, "P3 matched again from its entries");
        assert.notInclude(n.reads, P3pdf.id, "never read");
        assert.include(citers(Y), P3pdf.id, "Y: cited by P3 again");
        for (const f of await IOUtils.getChildren(cbDir())) if (f.includes(".corrupt-")) { try { await IOUtils.remove(f); } catch (e) {} }
    });

    it("the index is kept on disk in small shards through the store; a fresh load reads it back", async function () {
        await wv._wvCbFlush();
        const dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by");
        const files = (await IOUtils.getChildren(dir)).map(p => PathUtils.filename(p)).filter(n => /^shard-\d\d\.json$/.test(n));
        assert.isAtLeast(files.length, 1, "shards written: " + files.join(", "));
        const shard = "shard-" + String(L.wvCbShardOf(P1pdf.id, 32)).padStart(2, "0") + ".json";
        const doc = JSON.parse(await IOUtils.readUTF8(PathUtils.join(dir, shard)));
        assert.ok(doc.recs[String(P1pdf.id)], "P1's record in its shard");
        // Its filter in a file of its own, never in memory: it names X's keys and not U's.
        const ff = "filter-" + String(L.wvCbShardOf(P1pdf.id, 128)).padStart(3, "0") + ".json";
        const fdoc = JSON.parse(await IOUtils.readUTF8(PathUtils.join(dir, ff)));
        const filt = L.wvCbFilterDecode(fdoc.f[String(P1pdf.id)]);
        assert.ok(filt, "P1's filter in " + ff);
        assert.isTrue(L.wvCbMayCite(filt, L.wvCbItemKeys(wv._wvRefsIx.items.get(X.id))), "it lets X through");
        assert.isFalse(L.wvCbMayCite(filt, L.wvCbItemKeys({ title: "Thermal fatigue of ceramic turbine blades in marine engines", ct: "thermalfatigueofceramicturbinebladesinmarineengines", dois: [], first: "okonkwo", year: "2011" })), "not an item it does not cite");
        const was = wv._wvCbIx;
        wv._wvCbIx = null;
        try {
            const ix = await wv._wvCbLoad();
            assert.deepEqual(L.wvCbCiters(ix, X.id).sort((a, b) => a - b), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "the same answers");
        }
        finally { if (!wv._wvCbIx) wv._wvCbIx = was; }
    });

    it("without Zotero's structure data (a Zotero that has none): every PDF is read from its full text, the answers stay", async function () {
        const orig = wv._wvCbSdtUsable;
        wv._wvCbSdtUsable = () => null;
        try {
            const ix = wv._wvCbIx;
            for (const a of [P1pdf, P2pdf, P3pdf]) { const r = ix.recs.get(a.id); if (r) r.s = "stale"; }
            await runPass();
            assert.equal(ix.recs.get(P1pdf.id).src, "ft", "P1 from its full text");
            assert.deepEqual(citers(X), [P1pdf.id, P2pdf.id].sort((a, b) => a - b));
            assert.deepEqual(citers(Y), [P1pdf.id, P3pdf.id].sort((a, b) => a - b));
        }
        finally {
            wv._wvCbSdtUsable = orig;
            for (const a of [P1pdf]) { const r = wv._wvCbIx.recs.get(a.id); if (r) r.s = "stale"; }
            await runPass();
        }
    });

    // ---- the section ----

    const libDet = () => Array.from(win.document.querySelectorAll("item-details")).find(d => (/** @type {any} */ (d).tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
    const libSec = () => { const d = libDet(); return d ? /** @type {any} */ (d.querySelector('item-pane-custom-section[data-pane$="weavero-citedby"]')) : null; };
    const libRows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-cb-row")) : []; };

    /** The section's last line, with its link ("" for none): where the papers not in your libraries come from, and when. */
    const keptOf = (sec) => { const e = sec && sec.querySelector(".wv-cb-kept:not([hidden])"); return e && !e.closest("[hidden]") ? e.textContent.replace(/[\u2068\u2069]/g, "").trim() : ""; };
    /** The header's chips: each kind's count. */
    const chipsOf = (sec) => Object.fromEntries(Array.from(sec.querySelectorAll(".wv-refs-chips .wv-scope-count")).map((c) => [c.dataset.kind, Number(c.textContent)]));

    // MJT 2026-11-20, "Implement B for the references icons": a page with the links
    // glyphs' corner arrow, INTO it for Cited by, OUT of it for References.
    it("the section's icon: a page with the arrow pointing in; References' points out", function () {
        // The 20-unit drawing (lib/link-glyph.ts wvPaperSideBody, 2026-12-20 16:37: smaller page, 1-px lines).
        // The arrow's shaft 1.6 px, its head 1 px (MJT 2026-12-20 21:29, "Increase a bit the thickness
        // of the center part of the arrow"; lib/link-glyph.ts WV_SIDE_ARROW).
        const ARROW_IN = 'd="M18.5,18.5L13.2,13.2" stroke=', ARROW_OUT = 'd="M12.5,12.5L17.8,17.8" stroke=', PAGE = "M1.5,1.5H7.5L10.5,4.5V14.5H1.5Z";
        for (const [pane, shaft, head] of [["citedby", "M18.5,18.5L13.2,13.2", "M12.5,17.5V12.5H17.5"], ["references", "M12.5,12.5L17.8,17.8", "M18.5,13.5V18.5H13.5"]]) {
            const s = decodeURIComponent(String((win.document.querySelector('item-pane-sidenav .btn[data-pane$="weavero-' + pane + '"]') || { getAttribute: () => "" }).getAttribute("style") || ""));
            assert.match(s, new RegExp('d="' + shaft + '"[^>]*stroke-width="1\\.6"'), pane + ": the shaft 1.6 px");
            assert.match(s, new RegExp('d="' + head + '"[^>]*stroke-width="1"'), pane + ": the head 1 px");
        }
        const btn = (pane) => win.document.querySelector('item-pane-sidenav .btn[data-pane$="weavero-' + pane + '"]');
        const icon = (pane) => { const b = btn(pane); return b ? decodeURIComponent(String(b.getAttribute("style") || "")) : ""; };
        const cb = icon("citedby"), refs = icon("references");
        assert.ok(cb.includes(PAGE) && cb.includes(ARROW_IN) && !cb.includes(ARROW_OUT), "Cited by: the page, the arrow in (" + cb.slice(0, 80) + ")");
        assert.ok(refs.includes(PAGE) && refs.includes(ARROW_OUT) && !refs.includes(ARROW_IN), "References: the page, the arrow out (" + refs.slice(0, 80) + ")");
        // MJT 2026-12-20 17:33: a third text line, under the amber cut.
        assert.ok(cb.includes("M3.5,10.5H6.5") && refs.includes("M3.5,10.5H6.5"), "the third line under the cut");
        // MJT 2026-12-20 17:30, "Could the chain icon also be made sharper?": Item Links and
        // Backlinks on the same 20-px grid (lib/link-glyph.ts wvLinkSideBody), with the same arrows.
        const lk = icon("links"), bl = icon("backlinks");
        assert.ok(lk.includes('viewBox="0 0 20 20"') && lk.includes(ARROW_OUT) && !lk.includes(ARROW_IN), "Item Links: the 20-px chain, the arrow out (" + lk.slice(0, 80) + ")");
        assert.ok(bl.includes('viewBox="0 0 20 20"') && bl.includes(ARROW_IN) && !bl.includes(ARROW_OUT), "Backlinks: the 20-px chain, the arrow in (" + bl.slice(0, 80) + ")");
    });

    // Review of M1 (2026-11-21): the fingerprints hashed a few functions' own text, so a
    // change made in one of their helpers neither read the PDFs again nor matched them
    // again. The build now hashes lib/ref-match.ts and lib/ref-list.ts whole into them.
    it("the fingerprints take the matcher's and the list reader's modules whole: the build set both source hashes", function () {
        const h = wv._wvCbSrcHashes();
        assert.match(h.match, /^[0-9a-f]{16}$/, "ref-match.ts hashed by the build: " + JSON.stringify(h.match));
        assert.match(h.list, /^[0-9a-f]{16}$/, "ref-list.ts hashed by the build: " + JSON.stringify(h.list));
        assert.notEqual(h.match, h.list);
    });

    it("where a citing paper was published, as its row names it: the journal, the book, the proceedings, the university, the repository", function () {
        // Unsaved items: getField reads them as they are, nothing is written.
        const make = (type, fields) => { const it = new Zotero.Item(type); for (const k of Object.keys(fields)) it.setField(k, fields[k]); return it; };
        assert.equal(wv._wvCbPubOf(make("journalArticle", { publicationTitle: "Journal of Fluid Mechanics", publisher: "Cambridge University Press" })), "Journal of Fluid Mechanics", "the journal, not its publisher");
        assert.equal(wv._wvCbPubOf(make("bookSection", { bookTitle: "Drops and Bubbles" })), "Drops and Bubbles", "a chapter: its book");
        assert.equal(wv._wvCbPubOf(make("conferencePaper", { proceedingsTitle: "Proc. ILASS-Europe" })), "Proc. ILASS-Europe", "a paper: its proceedings");
        assert.equal(wv._wvCbPubOf(make("thesis", { university: "Institut Polytechnique de Paris" })), "Institut Polytechnique de Paris", "a thesis: its university");
        if (Zotero.ItemTypes.getID("preprint")) assert.equal(wv._wvCbPubOf(make("preprint", { repository: "arXiv" })), "arXiv", "a preprint: its repository");
        assert.equal(wv._wvCbPubOf(make("journalArticle", {})), "", "none known: nothing");
    });

    it("the library's item pane: \"2 Citing Papers\", a row per citing paper, newest first, in the References rows' form; hidden for an item nobody cites", async function () {
        await win.ZoteroPane.selectItem(Y.id);
        assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 2, 15000, 100),
            "Y's section (section " + !!libSec() + ", hidden " + (libSec() && libSec().hidden) + ", rows " + libRows().length + ")");
        const sec = libSec();
        const cs = sec.querySelector("collapsible-section");
        assert.deepEqual(JSON.parse(cs.dataset.l10nArgs), { state: "counted", count: 2 });
        // Zotero's count style, as "20 References" (MJT 2026-11-20, one design for the references surfaces).
        assert.ok(await wvT.waitFor(() => (cs.getAttribute("label") || "") === "2 Citing Papers", 5000, 100), "the header: " + cs.getAttribute("label"));
        // One list, no heading (MJT 2026-12-23 21:08, "I prefer having all the Citing Papers in one single
        // list"); an item without a DOI says that OpenAlex was not asked.
        assert.lengthOf(sec.querySelectorAll(".wv-cb-list, [role=heading]"), 1, "one list, no heading in it");
        assert.equal(keptOf(sec), "", "no answer of OpenAlex's");
        // It only explains: in the title's tooltip and the ⓘ's, no line (MJT 2026-12-23 21:16).
        const info = sec.querySelector(".head .title-box > .wv-sh-info"), NODOI = "No DOI, so not compared with OpenAlex.";
        assert.equal(sec.querySelector(".head .title").getAttribute("title"), NODOI);
        assert.deepEqual([info.getAttribute("title"), info.getAttribute("aria-label"), info.getAttribute("role"), info.getAttribute("tabindex")], [NODOI, NODOI, "img", "0"], "nothing to press, the keyboard reaches it");
        assert.isTrue(sec.querySelector(".wv-cb-state").hidden, "no line for it");
        const rows = libRows();
        assert.deepEqual(rows.map(r => Number(r.getAttribute("data-wv-cb-item"))), [P1.id, P3.id], "P1 (2024) before P3 (2023)");
        // MJT 2026-12-20 22:26, "Why use a different format compared to the references?": the
        // References row -- its mark, then the paper as every list draws one (modules/ref-line.ts, MJT 2026-12-26):
        // "Authors Year", the title, the journal on its own line, in italics; a paper with none (P3) has no line for it.
        const text = (r) => r.querySelector(".wv-refs-sec-text").textContent;
        assert.equal(text(rows[0]), "Tester 2024 WV-TEST citing paper one on drops WV-TEST Annals of Rheotaxis");
        assert.equal(win.getComputedStyle(rows[0].querySelector(".wv-ref-pub")).fontStyle, "italic", "the journal in italics");
        assert.isNull(rows[1].querySelector(".wv-ref-where"), "P3: no journal, no line for one");
        assert.match(text(rows[1]), /^Grouper 2023 .+[^.]$/, "P3: authors, year, title");
        assert.include(rows[0].getAttribute("title"), "A. Tester 2024. WV-TEST citing paper one on drops. WV-TEST Annals of Rheotaxis", "the whole citation in the row's tooltip");
        for (const r of rows) {
            assert.ok(r.classList.contains("wv-refs-sec-row"), "a References row");
            assert.isNull(r.querySelector(".icon-item-type, [data-item-type]"), "no item-type icon: the References mark instead");
            const mk = r.querySelector(":scope > .wv-refs-mark");
            assert.equal(mk && mk.getAttribute("data-wv-refs-kind"), "pdf", "the dot of a paper in your libraries with a PDF");
        }
        assert.isNull(rows[0].querySelector(".wv-refs-libbadge"), "P1: in Y's library, no badge");
        assert.ok(rows[1].querySelector(".wv-refs-mark > .wv-refs-libbadge"), "P3: only in a group, the group's badge on its mark");
        assert.match(rows[0].querySelector(".wv-refs-mark").getAttribute("title").split("\n")[0], /^In your libraries \(.+\), with a PDF\.$/, "the mark's tooltip: References' words");
        assert.match(rows[1].querySelector(".wv-refs-mark").getAttribute("title").split("\n")[0], /^Only in .+, with a PDF\.$/, "P3's: only in the group");
        // The marks' colour: the References rows' (one meaning on every surface, MJT 2026-11-20).
        assert.equal(win.getComputedStyle(rows[0].querySelector(".wv-refs-mark")).color, win.getComputedStyle(rows[1].querySelector(".wv-refs-mark")).color, "one colour for the dot");
        // Split from the library too, beside the library tab (citations.6, MJT 2026-11-21 "OK"):
        // the split view is on (its default).
        assert.deepEqual(Array.from(rows[0].querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-cb-act")), ["tab", "split", "window"], "the References rows' buttons (Show in Library in the dot's menu card), Split before Window; no ⋯ (MJT 2026-12-20 22:29-22:33)");
        assert.equal(rows[0].querySelector(".wv-refs-mark").getAttribute("data-wv-refs-dot"), "", "the dot is the menu's button, as References'");
        // The ⋯ menu is the references' one menu: the card, its icon buttons at its foot (the
        // citation popup's design, MJT 2026-11-26). A right-click has the plain menu (row-menu.ts, MJT 2026-12-26).
        for (const open of [
            () => rows[0].querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })),
        ]) {
            const m = await wvT.menuOpen(win, () => win.document.getElementById("wv-refs-menu"), open);
            assert.ok(m, "the menu: " + wvT.menuSaid);
            assert.ok(m.querySelector(".wv-refs-card[data-wv-refs-card='" + P1.id + "']"), "P1's card");
            const btns = Array.from(m.querySelectorAll(":scope > .wv-refs-card > menugroup.wv-refs-btn-row > *")).map(c => c.getAttribute("data-wv-refs-act"));
            assert.deepEqual(btns, ["library", "tab", "split", "window", "viewer", "copy-as"], "the buttons (DEC-55: the library button first)");
            {
                // The row right under the reference, before its abstract (cardbtn140, MJT 2026-12-20 20:08).
                const rowEl = m.querySelector(":scope > .wv-refs-card > menugroup.wv-refs-btn-row");
                assert.strictEqual(rowEl.previousElementSibling, m.querySelector(":scope > .wv-refs-card > .wv-refs-card-ref"), "the row right under the reference");
                const absEl = m.querySelector(":scope > .wv-refs-card > .wv-refs-card-abs");
                if (absEl) assert.isBelow(rowEl.getBoundingClientRect().top, absEl.getBoundingClientRect().top, "above the abstract");
            }
            m.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-refs-menu"), 3000, 50), "closed");
        }
        {
            const m = await wvT.menuOpen(win, () => win.document.getElementById("wv-row-menu"), () => rows[0].dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 300, screenY: 300 })));
            assert.ok(m, "the right-click's menu: " + wvT.menuSaid);
            const acts = Array.from(m.querySelectorAll(":scope > menuitem, :scope > menu")).map(c => c.getAttribute("data-wv-refs-act"));
            assert.isNull(m.querySelector(".wv-refs-card"), "no card");
            assert.includeMembers(acts, ["tab", "split", "window", "viewer", "goto", "library", "copy-as", "report"], "its actions: " + acts.join(" "));
            assert.equal(acts[acts.length - 1], "report", "Report a Problem last");
            m.hidePopup();
            assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-row-menu"), 3000, 50), "closed");
        }
        // Z: cited by P2 since its full text changed.
        await win.ZoteroPane.selectItem(Z.id);
        assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 1, 8000, 100), "Z: one row");
        assert.equal(Number(libRows()[0].getAttribute("data-wv-cb-item")), P2.id, "P2");
        const W2 = await article({ title: "WV-TEST an item nobody cites at all here", date: "2020", _first: "Alone" });
        made.push(W2);
        await win.ZoteroPane.selectItem(W2.id);
        await wvT.sleep(800);
        assert.ok(!libSec() || libSec().hidden, "no section for an item nobody cites");
    });

    // MJT 2026-12-20 22:26: "Why use a different format compared to the references?" -- the rows
    // are drawn by the References section's builder (refs.ts wvRefsSecRowEl). Measured against a
    // References row drawn by refs.ts _wvRefsSecRow itself, in the same list, at the same width.
    it("a Citing Papers row is a References row: the same classes, the same mark, text and buttons' places, two lines", async function () {
        await win.ZoteroPane.selectItem(Y.id);
        assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 2, 15000, 100), "Y's two rows");
        const cb = libRows()[0];
        const list = cb.parentNode;
        // A References row of a paper in your library with a PDF, the long text of a real entry.
        const reader = { wvLib: true, itemID: Y.id, _window: win, tabID: null, type: "pdf" };
        const r = { i: 0, shown: true, entry: { text: cb.getAttribute("title").split("\n")[0], rects: [] }, hit: { ids: [P1.id], how: "doi", pdf: true, away: null, others: 0 } };
        wv._wvRefsSecRow(list, win.document, reader, r, [], new Set(), []);
        const ref = list.lastElementChild;
        try {
            assert.ok(ref.classList.contains("wv-refs-sec-row") && !ref.classList.contains("wv-cb-row"), "fixture: a References row");
            // Both selected: the buttons are laid out only while they show (citespeed141).
            for (const row of [cb, ref]) row.setAttribute("data-wv-refs-sel", "");
            const parts = (row) => ["", ":scope > .wv-refs-mark", ":scope > .wv-refs-sec-text", ".wv-refs-sec-btns"].map((s) => s ? row.querySelector(s) : row);
            const [cr, cm, ct, cbn] = parts(cb), [rr, rm, rt, rbn] = parts(ref);
            for (const [a, b, what] of [[cr, rr, "row"], [cm, rm, "mark"], [ct, rt, "text"], [cbn, rbn, "buttons"]]) {
                assert.ok(a && b, what + " in both");
                const sa = win.getComputedStyle(a), sb = win.getComputedStyle(b);
                for (const p of ["padding-top", "padding-left", "border-radius", "font-size", "line-height", "-webkit-line-clamp", "float", "visibility", "width"]) {
                    if (p === "width" && what !== "mark" && what !== "buttons") continue;
                    assert.equal(sa.getPropertyValue(p), sb.getPropertyValue(p), what + "'s " + p);
                }
            }
            const cut = (el) => win.getComputedStyle(el.querySelector(":scope > .wv-ref-what")).getPropertyValue("-webkit-line-clamp");
            assert.deepEqual([cut(ct), cut(rt)], ["2", "2"], "two lines for who and what, as References");
            const off = (el, row) => { const a = el.getBoundingClientRect(), b = row.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height]; };
            const fmt = (v) => v.map((x) => x.toFixed(1)).join(",");
            const geo = "mark " + fmt(off(cm, cr)) + " / " + fmt(off(rm, rr)) + "; text " + fmt(off(ct, cr)) + " / " + fmt(off(rt, rr)) + "; buttons " + fmt(off(cbn, cr)) + " / " + fmt(off(rbn, rr));
            for (const [a, b] of [[off(cm, cr), off(rm, rr)], [off(ct, cr).slice(0, 3), off(rt, rr).slice(0, 3)], [off(cbn, cr), off(rbn, rr)]]) {
                a.forEach((x, k) => assert.approximately(x, b[k], 0.5, "the same place (Citing Papers / References): " + geo));
            }
            this.test.title += " [" + geo + "]";
            // The same four buttons, in the same order, for a paper with a PDF.
            assert.deepEqual(Array.from(cbn.children).map((b) => b.getAttribute("data-wv-cb-act")), Array.from(rbn.children).map((b) => b.getAttribute("data-wv-refs-act")), "the buttons");
        }
        finally { cb.removeAttribute("data-wv-refs-sel"); ref.remove(); }
    });

    // citefmt140 cut 2 (MJT 2026-12-20 22:26, "References' format + OpenAlex"): the works OpenAlex
    // lists as citing the item, those of your libraries left out, appended below yours -- asked by
    // itself once the section is in view (MJT 22:41 via the master, "use the full data"; the setting
    // citedByOnlineAuto, which the runner sets false, so the tests below turn it on where they
    // test it), else on a click. OpenAlex is answered by a stub (wv._wvPeopleGet, the client the part
    // shares with People); the item's DOI by a stub too (nothing written to Y).
    // Plain tests, not a nested describe: mocha runs a nested suite after ALL of its parent's tests,
    // when later tests have erased one of Y's citing papers (cf2a, 2026-12-20 23:15).
    {
        const DOI = "10.5555/wv-test-cited-y";
        let calls = [];
        let answer = null;
        let dois = new Map();
        const work = (n, title, year, authors, doi, pub) => ({
            id: "https://openalex.org/W90000" + n, doi: doi ? "https://doi.org/" + doi : null, display_name: title, publication_year: year,
            primary_location: pub ? { source: { display_name: pub } } : null,
            authorships: authors.map((a) => ({ author: { display_name: a } })),
        });
        const PAGE1 = {
            meta: { count: 4, next_cursor: "wvc2" },   // four listed: two here, two on the second page
            results: [
                // P1, the citing paper of your library: left out by the matcher.
                work(1, "WV-TEST citing paper one on drops", 2024, ["Alice Tester"], null, "WV-TEST Annals of Rheotaxis"),
                work(2, "WV-TEST an online paper on splashing drops", 2025, ["Mette-Jane Online", "Bo Second", "Cy Third", "Di Fourth"], "10.5555/wv-test-online-2", "WV-TEST Journal of Online Physics"),
            ],
        };
        const PAGE2 = { meta: { count: 4, next_cursor: null }, results: [work(3, "WV-TEST a second page paper on bubbles", 2021, ["Eve Paged"], "10.5555/wv-test-online-3", null),
            { id: "https://openalex.org/W900009", display_name: null }] };   // listed without a title: no row
        // The second page, asked by its number (no key) or by OpenAlex's cursor (with one).
        const second = (url) => /&page=2&/.test(url) || url.includes("cursor=wvc2");
        const line = () => { const s = libSec(); return s && s.querySelector(".wv-cb-online-go:not([hidden])"); };
        // The rows of papers only on OpenAlex, those of yours that came through it, and every row: "P…" / "W…" in order.
        const onRows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-cb-list > .wv-cb-online-row:not([data-wv-cb-inlib])")) : []; };
        const hitRows = () => { const s = libSec(); return s ? Array.from(s.querySelectorAll(".wv-cb-list > .wv-cb-online-row[data-wv-cb-inlib]")) : []; };
        const order = () => Array.from(libSec().querySelectorAll(".wv-cb-list > [data-wv-lf-row]")).map((r) => { const id = Number(r.getAttribute("data-wv-cb-item")); return r.getAttribute("data-wv-cb-work") || (id === P1.id ? "P1" : id === P3.id ? "P3" : "item " + id); });
        // The last line while the first page (2 of 4) is read, and once both are.
        const partLine = (day, off) => "From OpenAlex" + (off ? " (off)" : "") + ", " + day + ": 2 of 4." + (off ? "" : " Ask Again");
        const fullLine = (day) => "From OpenAlex, " + day + ". Ask Again";
        const said = () => { const s = libSec(); const e = s && s.querySelector(".wv-cb-state:not([hidden])"); return e ? e.textContent : ""; };
        // The user's day, as the Researcher pages (lib/people-record.ts wvPpToday).
        const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
        const headIs = async (args, label) => {
            const cs = () => libSec().querySelector("collapsible-section");
            assert.ok(await wvT.waitFor(() => cs().dataset.l10nArgs === JSON.stringify(args) && cs().getAttribute("label") === label, 8000, 50), "the header: " + cs().dataset.l10nArgs + " " + cs().getAttribute("label") + ", want " + label);
        };
        const libOnly = () => libRows();
        const press = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const onSetUp = async function () {
            for (const m of ["_wvPeopleGet", "_wvCbOnlineDoi", "_wvCbOnlineForget", "_wvCbOnlineLoad", "_wvCbKeptForget", "_wvCbKeptLook"]) wvT.method(m);
            calls = [];
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: 4 }
                : second(url) ? PAGE2 : PAGE1;
            wv._wvPeopleGet = async (url) => { calls.push(url); await wvT.sleep(50); const a = answer(url); if (a instanceof Error) throw a; return a; };   // fixed-wait: a network answer's delay, so "busy" is seen
            dois = new Map([[Y.id, DOI]]);
            wv._wvCbOnlineDoi = (item) => (item && dois.get(item.id)) || "";
            await wv._wvCbKeptForget();
            wv._wvOaHold = null;
        };
        const onTearDown = async function () {
            delete wv._wvPeopleGet;
            delete wv._wvCbOnlineDoi;
            await wv._wvCbKeptForget();
            wv._wvOaHold = null;
            wv._wvCbSecRefreshAll();
        };
        const onlineIt = (title, fn) => it("the online part (OpenAlex): " + title, async function () {
            await onSetUp();
            try { return await fn.call(this); }
            finally { await onTearDown(); }
        });

        // The section in the pane's view, as a reader scrolling to it.
        const inView = async () => { try { await libDet().scrollToPane(libSec().dataset.pane, "instant"); } catch (e) {} wv._wvCbSecRefreshAll(); };

        onlineIt("citedByOnlineAuto off (the runner): nothing asked before the click; then OpenAlex's works not in your libraries among yours, by year, as References rows with the grey ring; the header is OpenAlex's count until its list is read, then one total, the sum of the marks", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            assert.equal(line().getAttribute("data-wv-cb-online"), "find");
            assert.equal(line().textContent, "Show the citing papers found only online");
            assert.include(line().getAttribute("title"), "OpenAlex", "whom a click asks: in the tooltip");
            assert.deepEqual(calls, [], "nothing asked of OpenAlex before the click");
            const cs = libSec().querySelector("collapsible-section");
            const mine = libOnly(), before = mine.map((r) => r.getBoundingClientRect().top);
            const lineTop = line().getBoundingClientRect().top;
            press(line());
            assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "busy", 3000, 10), "busy, said in the line");
            assert.approximately(line().getBoundingClientRect().top, lineTop, 0.5, "the busy line in the same place: no spinner moving the rows");
            assert.deepEqual(libOnly().map((r) => r.getBoundingClientRect().top), before, "yours there meanwhile, unmoved");
            assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "one online row (P1, in your library, left out): " + onRows().length);
            assert.equal(calls.length, 2, "the item's id, then the first page");
            assert.match(calls[1], /filter=cites:W8000001&per_page=200&page=1&/, "the cites filter, 200 a page, by page number: OpenAlex wants a key for its cursor");
            assert.deepEqual(order(), ["W900002", "P1", "P3"], "one list, newest first: 2025, yours of 2024 and 2023");
            assert.deepEqual(libOnly().map((r, i) => r === mine[i]), [true, true], "yours are the same rows, not drawn again");
            assert.match(mine[0].getAttribute("title").replace(/[\u2068\u2069]/g, ""), /\nSources: Your PDFs’ reference lists, OpenAlex\n/, "and its tooltip names OpenAlex now, before what a double-click does");
            const r = onRows()[0];
            assert.ok(r.classList.contains("wv-refs-sec-row"), "a References row");
            assert.equal(r.querySelector(":scope > .wv-refs-mark").getAttribute("data-wv-refs-kind"), "web", "the grey ring: in none of your libraries");
            assert.equal(r.querySelector(".wv-refs-sec-text").textContent, "Online et al. 2025 WV-TEST an online paper on splashing drops WV-TEST Journal of Online Physics");
            assert.isNull(r.querySelector("a, [role=link]"), "its title plain text, as every row's (MJT 2026-12-23 21:07)");
            assert.includeMembers(Array.from(r.querySelectorAll(".wv-refs-btn")).map((b) => b.getAttribute("data-wv-cb-act")), ["web"]);
            if (typeof wv._wvAmRowButton === "function") assert.equal(r.querySelector(".wv-refs-btn").getAttribute("data-wv-cb-act"), "add", "Add first, the References rows' Add button");
            // OpenAlex counts 4 and gave 2 so far: its count under its name; the marks count the rows there are, and
            // the last line says how far they go. Never two counts of different things side by side.
            await headIs({ state: "counted", count: 4 }, "4 Citing Papers");
            assert.deepEqual(chipsOf(cs), { pdf: 2, web: 1, away: 1 }, "the marks: the rows of the list");
            assert.equal(keptOf(libSec()), partLine(today()));
            const head = cs.querySelector(":scope > .head");
            assert.equal(head.getAttribute("data-wv-cb-oa"), "live");
            assert.equal(head.getAttribute("title"), "Cited 4 times (OpenAlex, " + today() + ")");
            // The next page: asked by its number, its paper (2021) in its place, here the last.
            assert.equal(line().getAttribute("data-wv-cb-online"), "next");
            assert.equal(line().textContent, "Get the next 2 from OpenAlex");
            const top0 = r.getBoundingClientRect().top;
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 2, 8000, 50), "the second page's work");
            assert.deepEqual(order(), ["W900002", "P1", "P3", "W900003"]);
            assert.match(calls[calls.length - 1], /&page=2&/);
            assert.strictEqual(onRows()[0], r, "the first online row kept, not drawn again");
            assert.approximately(r.getBoundingClientRect().top, top0, 0.5, "and unmoved");
            assert.ok(await wvT.waitFor(() => !line(), 3000, 50), "no line once every page is read and shown");
            // Read to its end: one total, 2 + 2, split by References' marks too.
            await headIs({ state: "counted", count: 4 }, "4 Citing Papers");
            assert.equal(keptOf(libSec()), fullLine(today()));
            assert.deepEqual(chipsOf(libSec()), { pdf: 2, web: 2, away: 1 }, "2 + 2 = 4; one of yours only in a group");
        });

        // OpenAlex refuses its cursor without a key after the first page (HTTP 401, 2026-12-22 22:56). A later page
        // refused keeps the papers already there and says how many of how many; it is no refused key (there is
        // none), which stopped every other request to OpenAlex until a restart.
        onlineIt("no key, a later page refused (HTTP 401): the papers read stay, the line says how many of how many, no key is said refused and OpenAlex is still asked", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 1 && line() && line().getAttribute("data-wv-cb-online") === "next", 8000, 50), "the first page");
            const ok = answer;
            const no = "API key required for cursor paging";
            answer = (url) => second(url) ? Object.assign(new Error("HTTP 401"), { status: 401, xmlhttp: { response: { error: no }, getResponseHeader: () => null } }) : ok(url);
            press(line());
            assert.ok(await wvT.waitFor(() => said() && line() && line().getAttribute("data-wv-cb-online") === "next", 8000, 50), "said, and the press still there: " + said());
            assert.equal(said().replace(/[\u2068\u2069]/g, ""), "OpenAlex answered with an error (HTTP 401).");
            assert.equal(keptOf(libSec()), partLine(today()), "how many of how many");
            assert.equal(onRows().length, 1, "the first page's row stays");
            assert.equal(libOnly().length, 2, "and yours");
            assert.isNotOk(wv._wvOaHoldNow(), "no refusal held");
            assert.isNull(libSec().querySelector(".wv-oa-limit"), "no word of a key");
            assert.isEmpty(calls.filter((u) => u.includes("cursor=")), "no cursor asked without a key");
            answer = ok;
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 2 && !line(), 8000, 50), "asked again, the second page comes");
            assert.equal(said(), "");
        });

        // The master's word, 2026-12-23 00:25: whatever OpenAlex says with its 401, without a key it is that request's alone.
        for (const said401 of ["API key required for cursor paging", "Invalid or missing API key", ""]) {
            onlineIt("no key, a 401 on page 2 (" + (said401 || "no words") + "), then another paper's Citing Papers look-up still asks", async function () {
                assert.isFalse(!!Zotero.Prefs.get(wvT.lib().WV_OA_KEY_PREF), "fixture: no key");
                const ok = answer;
                answer = (url) => second(url) ? Object.assign(new Error("HTTP 401"), { status: 401, xmlhttp: { response: said401 ? { error: said401 } : null, getResponseHeader: () => null } }) : ok(url);
                assert.isTrue(await wv._wvCbOnlineLoad(Y), "the first page");
                assert.isFalse(await wv._wvCbOnlineLoad(Y), "page 2 is refused");
                assert.isTrue(second(calls[calls.length - 1]), "fixture: page 2 was asked: " + calls[calls.length - 1]);
                const n = calls.length;
                dois.set(P2.id, "10.5555/wv-test-cited-p2");
                await wv._wvCbOnlineLoad(P2);
                assert.include(calls.slice(n).map((u) => decodeURIComponent(u)).join(" "), "10.5555/wv-test-cited-p2", "the other paper is asked for");
                assert.isNotOk(wv._wvOaHoldNow(), "nothing held");
            });
        }

        onlineIt("with a key in Settings: OpenAlex's cursor, the first page and the next", async function () {
            wvT.key("openalex", "wvFAKEkey0000");
            try {
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 1 && line() && line().getAttribute("data-wv-cb-online") === "next", 8000, 50), "the first page");
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 2, 8000, 50), "the second page");
                assert.deepEqual(calls.slice(1).map((u) => /&(cursor|page)=([^&]*)/.exec(u)[0]), ["&cursor=*", "&cursor=wvc2"]);
            }
            // Set back to "", never cleared: a cleared pref cannot be created again before a restart.
            finally { wvT.key("openalex", ""); }
        });

        // safe140 (review140 3.3): one failed request hid the section of a paper none of your PDFs cites, with nothing to
        // press, until a restart.
        onlineIt("no answer (offline) for a paper none of your PDFs cites: the section stays, says so, and a press asks again; a paper OpenAlex does not have: no section", async function () {
            const ok = answer;
            answer = () => new Error("offline");
            await wv._wvCbOnlineLoad(Y);
            const st = wv._wvCbOnlineState(Y.id);
            assert.isTrue(st.failed && !st.started && !st.limited && !st.unknown, "fixture: a plain failure");
            assert.isTrue(wv._wvCbShowOf(Y, []), "still shown");
            const l = wv._wvCbOnlineLine(Y, st);
            assert.equal(l.note, "OpenAlex did not answer.");
            assert.equal(l.act, "find", "and there is something to press");
            answer = ok;
            await wv._wvCbOnlineLoad(Y);
            assert.isFalse(wv._wvCbOnlineState(Y.id).failed, "asked again");
            await wv._wvCbKeptForget();
            answer = () => Object.assign(new Error("HTTP 404"), { status: 404 });
            await wv._wvCbOnlineLoad(Y);
            assert.isTrue(wv._wvCbOnlineState(Y.id).unknown);
            assert.isFalse(wv._wvCbShowOf(Y, []), "nothing to come: hidden");
        });

        // safe140 (review140 area 3, minor): the first DOI anywhere in Extra was taken for the item's.
        it("an item with no DOI field: Extra's \"DOI:\" line, else the one DOI there; never one of several", function () {
            const of = (extra) => { const own = Object.prototype.hasOwnProperty.call(wv, "_wvCbOnlineDoi") ? wv._wvCbOnlineDoi : null; if (own) delete wv._wvCbOnlineDoi; try { return wv._wvCbOnlineDoi({ getField: (f) => (f === "extra" ? extra : "") }); } finally { if (own) wv._wvCbOnlineDoi = own; } };
            assert.equal(of("Reviewed in: 10.5555/wv-other\nDOI: 10.5555/wv-mine"), "10.5555/wv-mine");
            assert.equal(of("see https://doi.org/10.5555/wv-alone"), "10.5555/wv-alone");
            assert.equal(of("10.5555/wv-one and 10.5555/wv-two"), "");
        });

        // Seen on a busy machine: the memory was emptied, then the disk; a section drawn in between read the old answer back.
        onlineIt("what was kept is forgotten: a section drawn meanwhile does not bring it back", async function () {
            for (let i = 0; i < 8; i++) {
                await wv._wvCbOnlineLoad(Y);
                assert.isAbove(wv._wvCbOnlineState(Y.id).works.length, 0, "fixture: an answer, " + i);
                let over = false;
                const p = wv._wvCbKeptForget().then(() => { over = true; });
                while (!over) { wv._wvCbKeptLook(Y); await wvT.sleep(0); }   // fixed-wait: a drawing at every turn of the loop.
                await p;
                await wvT.sleep(100);   // fixed-wait: a read under way when it was forgotten would end within this.
                const st = wv._wvCbOnlineState(Y.id);
                assert.isTrue(!st || !st.works.length, "still there, " + i);
            }
        });

        // safe140 (review140 3.4): the answer was kept by item alone.
        onlineIt("the item's DOI corrected: the other paper's citing papers go, the new DOI is asked", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "the wrong paper's");
            const RIGHT = "10.5555/wv-test-cited-right";
            dois.set(Y.id, RIGHT);
            const other = { meta: { count: 1, next_cursor: null }, results: [work(7, "WV-TEST a paper that cites the right one", 2022, ["Flo Right"], "10.5555/wv-test-online-7", null)] };
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000002", doi: "https://doi.org/" + RIGHT, cited_by_count: 1 } : other;
            calls = [];
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => onRows().length === 0 && line() && line().getAttribute("data-wv-cb-online") === "find", 8000, 50), "the wrong paper's gone: " + onRows().length);
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 1 && /cites the right one/.test(onRows()[0].textContent), 8000, 50), "the right paper's");
            assert.include(decodeURIComponent(calls[0]), RIGHT, "asked by the new DOI");
            assert.match(calls[1], /cites:W8000002/);
        });

        onlineIt("the DOI corrected while the first one is being asked: that answer is dropped", async function () {
            const p = wv._wvCbOnlineLoad(Y);
            dois.set(Y.id, "10.5555/wv-test-cited-right");
            wv._wvCbShowOf(Y, []);
            await p;
            const st = wv._wvCbOnlineState(Y.id);
            assert.isTrue(!st || !st.works.length, "the old DOI's works are not this item's");
        });

        onlineIt("more than OpenAlex gives without a key: the count stays OpenAlex's, and the line says how far it goes", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            await wv._wvCbOnlineLoad(Y);
            const st = wv._wvCbOnlineState(Y.id);
            Object.assign(st, { next: "", capped: true, count: 23456, read: 10000 });
            st.rev++;
            wv._wvCbSecRefreshAll();
            await headIs({ state: "counted", count: 23456 }, "23,456 Citing Papers");
            assert.equal(said().replace(/[\u2068\u2069]/g, ""), "OpenAlex gives only the first 10,000 of these 23,456 citing papers without a key.");
            assert.equal(keptOf(libSec()), fullLine(today()));
            assert.isNotOk(line(), "nothing to press");
            // The user gives a key: those words are no longer true, and the rest can be read, from the start (found by
            // reading the code, 2026-12-23: nothing to press until a restart; with an answer kept 30 days, for 30 days).
            wv._wvCbKeep(st);
            wv._wvCbOnlineForget(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => /first 10,000/.test(said()), 8000, 50), "without a key, the answer kept on disk says the same: " + said());
            assert.isNotOk(line(), "nor does it give anything to press");
            wv._wvOaKeyed = () => true;
            try {
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "find", 8000, 50), "with a key, OpenAlex can be asked: " + said());
                assert.equal(said(), "", "no word of a missing key");
                calls = [];
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length && !/key/.test(said()), 8000, 50), "asked again, the list comes");
                assert.isNotEmpty(calls, "by OpenAlex, not from the disk");
            }
            finally { delete wv._wvOaKeyed; }
        });

        // MJT 2026-12-20 22:40 (relayed by the master): "Why 3 times in the researcher tab and only 1 in
        // the items tree?" -- Mou et al. 2026, Physical Review Fluids 11, 013602: the Researcher pages'
        // Cited column says 3 (OpenAlex, 2026-11-26), his PDFs 1. The header shows
        // OpenAlex's until its list is read -- the Researcher pages' own record (count and date) -- then
        // the total listed (citehead140); OpenAlex's rows fill the list up to it;
        // a list behind its count is said in the head's tooltip. Its data as OpenAlex gave it on
        // 2026-12-20 22:47 (W4412403261, cited_by_count 3, three citing works).
        onlineIt("Mou et al. 2026: 3 on OpenAlex as the Researcher pages count it, before anything is asked; then the total listed; the list reaches 3 with OpenAlex's rows; a list behind its count said in the tooltip", async function () {
            for (const m of ["_wvPeopleLoad", "_wvPeopleCreate", "_wvPeopleRemove", "_wvPeopleCacheWrite", "_wvPeopleCachePath", "_wvRefsFlush"]) wvT.method(m);
            const user = Zotero.Libraries.userLibraryID;
            const MOU = "10.1103/sdqh-kfcq";
            const M = await article({ title: "Singular jets and entrapments from compound drop impact", date: "2026", _first: "Mou", publicationTitle: "Physical Review Fluids", volume: "11", issue: "1", pages: "013602", DOI: MOU });
            const C = await article({ title: "Singular jets in free-falling droplets", date: "2026", _first: "Kharbedia", publicationTitle: "Physical Review Fluids", DOI: "10.1103/qq4m-rth6" });
            made.push(M, C);
            await wv._wvRefsFlush();
            const rix = L.wvRefIndexNew();
            L.wvRefIndexPut(rix, { id: M.id, lib: user, title: M.getField("title"), date: "2026", first: "Mou", DOI: MOU });
            L.wvRefIndexPut(rix, { id: C.id, lib: user, title: C.getField("title"), date: "2026", first: "Kharbedia", DOI: "10.1103/qq4m-rth6" });
            const ix = L.wvCbIndexNew();
            L.wvCbPut(ix, 1700000000, { s: "ft:1:1", src: "ft", p: C.id, l: user, g: 1, c: [[0, M.id]] });
            // The Researcher pages' record: a researcher whose list holds the paper, cited 3 times at
            // the Refresh of 2026-11-26 (people.ts's cache, as a Refresh writes it).
            await wv._wvPeopleLoad();
            const rec = await wv._wvPeopleCreate("Mou", "WvTest");
            await wv._wvPeopleCacheWrite(rec.id, { date: "2026-11-26T09:12:00.000Z", works: [
                { id: "W4412403261", doi: MOU, title: "Singular jets and entrapments from compound drop impact", year: 2026, venue: "Physical Review Fluids", authors: ["Mou", "Zheng", "Jian"], nAuthors: 3, cited: 3 },
            ] });
            // Another's, whose last Refresh (20 December) could not read the list and kept that of 1 November: not the newest.
            const kept = await wv._wvPeopleCreate("Zheng", "WvTest");
            await wv._wvPeopleCacheWrite(kept.id, { date: "2026-12-20T09:12:00.000Z", worksDate: "2026-11-01T09:12:00.000Z", works: [
                { id: "W4412403261", doi: MOU, title: "Singular jets and entrapments from compound drop impact", year: 2026, venue: "Physical Review Fluids", authors: ["Mou", "Zheng", "Jian"], nAuthors: 3, cited: 2 },
            ] });
            const KHA = ["Mikheil Kharbedia", "Hugo Leonardo França", "H. K. Schubert"];
            const ALL = [
                work(11, "Laser-driven droplet deformation at low Weber numbers", 2026, KHA, "10.1017/jfm.2026.11470", "Journal of Fluid Mechanics"),
                work(12, "Confinement-Induced Suppression of Jet Drop Size by Bubble Bursting in Shallow Liquids", 2026, ["Zhengyu Yang", "Vatsal Sanjay", "C. Ricardo Constante-Amores"], "10.48550/arxiv.2606.28609", "arXiv"),
                work(13, "Singular jets in free-falling droplets", 2026, KHA, "10.1103/qq4m-rth6", "Physical Review Fluids"),
            ];
            let listed = 2;
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W4412403261", doi: "https://doi.org/" + MOU, cited_by_count: 3 }
                : { meta: { count: listed, next_cursor: null }, results: listed === 3 ? ALL : [ALL[0], ALL[2]] };
            delete wv._wvCbOnlineDoi;   // M's own DOI field
            let was = null;
            const cs = () => libSec() && libSec().querySelector("collapsible-section");
            const head = () => cs() && cs().querySelector(":scope > .head");
            let shapeWatch = null;
            try {
                was = await seed(ix, rix);
                await win.ZoteroPane.selectItem(M.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 1 && line(), 15000, 100), "M's one row of your libraries, and the line");
                // Before any click: OpenAlex's count, the Researcher pages' record, nothing asked. Whose count it is, and
                // that one paper of the three is here, is said in the title's tooltip and its ⓘ, never in the title
                // (MJT 2026-12-23); the tiles, the sort and the magnifier are there.
                await headIs({ state: "counted", count: 3 }, "3 Citing Papers");
                const PART = "OpenAlex’s count: 3. Loaded in this list: 1.", plain = (t) => (t || "").replace(/[\u2068\u2069]/g, "");
                const titleTip = () => plain(head().querySelector(".title").getAttribute("title")), info = () => head().querySelector(".wv-sh-info");
                assert.equal(titleTip(), PART + "\nCited 3 times (OpenAlex, 2026-11-26)");
                assert.equal(info() && plain(info().getAttribute("title")), PART);
                const parts = () => [".wv-refs-chips", ".wv-lf-sortbox", ".wv-lf-toggle"].map((q) => { const el = head().querySelector(q); return !!el && el.getBoundingClientRect().width > 0; });
                assert.deepEqual(parts(), [true, true, true], "the tiles, the sort and the magnifier, for a list of one");
                const shapes = [], high = head().getBoundingClientRect().height;
                shapeWatch = new win.MutationObserver(() => shapes.push(head().getAttribute("data-wv-sh")));
                shapeWatch.observe(head(), { attributes: true, attributeFilter: ["data-wv-sh"] });
                assert.equal(keptOf(libSec()), "");
                assert.equal(head().getAttribute("data-wv-cb-oa"), "researcher");
                assert.equal(head().getAttribute("title"), "Cited 3 times (OpenAlex, 2026-11-26)", "the Researcher pages' words and date");
                assert.deepEqual(calls, [], "nothing asked of OpenAlex for the header");
                // OpenAlex's list behind its count (2 of 3): its rows among yours, the gap said in the tooltip.
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 1 && line() === null, 8000, 50), "one online row (Kharbedia's PRF paper is yours), no line left: " + onRows().length);
                assert.match(onRows()[0].querySelector(".wv-refs-sec-text").textContent, /^Kharbedia et al\. 2026 Laser-driven droplet deformation at low Weber numbers Journal of Fluid Mechanics$/);
                await headIs({ state: "counted", count: 2 }, "2 Citing Papers");
                assert.deepEqual([shapes, head().getBoundingClientRect().height], [[], high], "OpenAlex's answer changes neither the head's lines nor its height");
                assert.deepEqual([titleTip(), info()], ["", null], "all of them listed: nothing more to explain");
                assert.deepEqual(parts(), [true, true, true]);
                assert.ok(await wvT.waitFor(() => (head().getAttribute("title") || "").includes("\n"), 5000, 50), "a second tooltip line");
                assert.equal(head().getAttribute("title"), "Cited 3 times (OpenAlex, 2026-11-26)\nOpenAlex lists 2 of these 3 citing papers for now: its list lags behind its count.");
                // OpenAlex's list caught up: your 1 + OpenAlex's 2 = the 3 of the Cited column.
                await wv._wvCbKeptForget();
                listed = 3;
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "find", 5000, 50), "the line again");
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 2, 8000, 50), "two online rows: " + onRows().length);
                assert.equal(libOnly().length + onRows().length, 3, "the list reaches the Cited column's 3");
                // Under 8 papers there is no search row, so no filter by source: each row's tooltip names its sources.
                const src = (r) => r.getAttribute("title").split("\n").find((x) => /^Sources?:/.test(x)).replace(/[\u2068\u2069]/g, "");
                assert.isNull(libSec().querySelector(".wv-ls-funnel"), "no filter by source on a short list");
                assert.ok(await wvT.waitFor(() => src(libOnly()[0]) === "Sources: Your PDFs’ reference lists, OpenAlex", 5000, 50), "yours, given by both: " + src(libOnly()[0]));
                assert.deepEqual(onRows().map(src), ["Source: OpenAlex", "Source: OpenAlex"]);
                await headIs({ state: "counted", count: 3 }, "3 Citing Papers");
                assert.ok(await wvT.waitFor(() => head().getAttribute("title") === "Cited 3 times (OpenAlex, 2026-11-26)", 5000, 50), "no gap to say: " + head().getAttribute("title"));
            }
            finally {
                if (shapeWatch) shapeWatch.disconnect();
                if (was) await unseed(was);
                for (const r of [rec, kept]) {
                    try { await wv._wvPeopleRemove(r.id); } catch (e) {}
                    try { await IOUtils.remove(wv._wvPeopleCachePath(r.id), { ignoreAbsent: true }); } catch (e) {}
                    try { if (wv._wvPpCacheMem) wv._wvPpCacheMem.delete(r.id); } catch (e) {}
                }
                try { await win.ZoteroPane.selectItem(Y.id); } catch (e) {}
            }
        });

        onlineIt("Add on a row not in your libraries: its right-click menu offers Add, as the References rows' grey ring", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => line(), 15000, 100), "the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "the online row");
            onRows()[0].dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 300, screenY: 300 }));
            const m = await wvT.waitFor(() => { const p = win.document.getElementById("wv-row-menu"); return p && p.state === "open" ? p : null; }, 5000, 50);
            assert.ok(m, "its menu");
            try {
                assert.ok(m.querySelector('[data-wv-am="add"]'), "Add to … in it");
                assert.ok(m.querySelector('[data-wv-refs-act="web"]'), "Open in Browser in it");
                assert.isNull(m.querySelector('[data-wv-refs-act="goto"]'), "no Go to the Reference: no PDF of yours cites the item there");
            }
            finally { m.hidePopup(); }
        });

        onlineIt("asked by itself once the section is in view (citedByOnlineAuto on): no click; kept per item, never asked twice", async function () {
            await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                await win.ZoteroPane.selectItem(Y.id);
                assert.ok(await wvT.waitFor(() => libOnly().length === 2, 15000, 100), "Y's two rows");
                await inView();
                assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "the online row with no click: rows " + onRows().length + ", calls " + calls.length);
                assert.equal(calls.length, 2, "the item's id, then the first page");
                await headIs({ state: "counted", count: 4 }, "4 Citing Papers");
                // Another item and back: Y's works come from memory, nothing asked again.
                await win.ZoteroPane.selectItem(Z.id);
                assert.ok(await wvT.waitFor(() => libOnly().length === 1, 8000, 100), "Z's row");
                await win.ZoteroPane.selectItem(Y.id);
                await inView();
                assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "Y's online row again");
                await wvT.sleep(300);   // fixed-wait: room for a wrong second ask to show
                assert.equal(calls.length, 2, "not asked again: " + calls.join(" "));
            });
        });

        // netgate140 (MJT 2026-12-22 18:29, "Automatic, with a visible switch"): Settings' switch acts on the
        // section in view, with no other item selected and no restart.
        onlineIt("the switch in Settings acts at once: on, the paper in view is asked for; off, the next one waits for a click", async function () {
            dois.set(Z.id, "10.5555/wv-test-cited-z");
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            await inView();
            await wvT.sleep(300);   // fixed-wait: room for a wrong ask to show
            assert.deepEqual(calls, [], "off: nothing asked");
            assert.equal(line().getAttribute("data-wv-cb-online"), "find", "off: the line to press");
            await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "on: asked with no click and no other item: calls " + calls.length);
            });
            const n = calls.length;
            await win.ZoteroPane.selectItem(Z.id);
            assert.ok(await wvT.waitFor(() => libOnly().length === 1 && line(), 8000, 100), "Z's row and line");
            await inView();
            await wvT.sleep(300);   // fixed-wait: room for a wrong ask to show
            assert.equal(calls.length, n, "off again: nothing asked for Z");
        });

        // netgate141 (the master, 2026-12-23 02:16): Settings says "Off, OpenAlex is asked only when you click in the
        // section", so the section is there to click, for the items it is there for with the switch on.
        onlineIt("the switch off, on an item no paper of your libraries cites: its section with the line to press, no count, nothing asked; a failed click leaves the line; an answer of none ends the section", async function () {
            const W4 = await article({ title: "WV-TEST another item only OpenAlex sees cited", date: "2018", _first: "Solitary" });
            made.push(W4);
            const D4 = "10.5555/wv-test-cited-w4";
            const shown = () => !!libSec() && !libSec().hidden;
            // The items OpenAlex could not answer for, as with the switch on: no DOI, or known to be cited by none.
            await win.ZoteroPane.selectItem(W4.id);
            await wvT.sleep(800);   // fixed-wait: room for a wrong section to show
            assert.isFalse(shown(), "no DOI: no section");
            dois.set(W4.id, D4);
            wvT.method("_wvCbOaRecord");
            const own = Object.getOwnPropertyDescriptor(wv, "_wvCbOaRecord");
            try {
                wv._wvCbOaRecord = (doi) => doi === D4 ? { cited: 0, date: "2026-11-26" } : null;
                wv._wvCbSecRefreshAll();
                await wvT.sleep(500);   // fixed-wait: room for a wrong section to show
                assert.isFalse(shown(), "a researcher's publications say it is cited by none: no section");
            }
            finally { if (own) Object.defineProperty(wv, "_wvCbOaRecord", own); else delete wv._wvCbOaRecord; }
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => shown() && line(), 8000, 50), "off: the section and its line");
            await inView();
            await wvT.sleep(300);   // fixed-wait: room for a wrong ask to show
            assert.deepEqual(calls, [], "nothing asked");
            assert.equal(line().getAttribute("data-wv-cb-online"), "find");
            assert.equal(line().textContent, "Show the citing papers found only online");
            assert.include(line().getAttribute("title"), "OpenAlex", "whom a click asks: in the tooltip");
            assert.equal(said(), "", "nothing said of an answer");
            await headIs({ state: "none", count: 0 }, "Citing Papers");
            assert.equal(keptOf(libSec()), "", "no day");
            const cs = libSec().querySelector("collapsible-section");
            assert.deepEqual(chipsOf(cs), {}, "no marks");
            assert.isFalse(cs.empty, "a section that opens");
            assert.isFalse(cs.querySelector(":scope > .head").hasAttribute("data-wv-cb-oa"), "no figure in the header's tooltip");
            const out = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "citedby-toclick") : "";
            if (out) {
                await IOUtils.makeDirectory(out, { createAncestors: true });
                try {
                    for (const dark of [0, 1]) {
                        Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                        await wvT.sleep(500);   // fixed-wait: the theme settles before the picture
                        const r = win.document.querySelector("#zotero-item-pane").getBoundingClientRect();
                        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 700)), 2, "white");
                        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                        c.width = bmp.width; c.height = bmp.height;
                        c.getContext("2d").drawImage(bmp, 0, 0);
                        const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                        await IOUtils.write(PathUtils.join(out, (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
                    }
                }
                finally { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); }
            }
            answer = () => new Error("offline");
            press(line());
            assert.ok(await wvT.waitFor(() => shown() && said() === "OpenAlex did not answer.", 8000, 50), "a click that failed is answered: " + said());
            assert.equal(line().getAttribute("data-wv-cb-online"), "find", "and can be made again");
            answer = () => ({ id: "https://openalex.org/W8000004", doi: "https://doi.org/" + D4, cited_by_count: 0 });
            const n = calls.length;
            press(line());
            assert.ok(await wvT.waitFor(() => calls.length > n && !shown(), 8000, 50), "OpenAlex lists none: gone, as with the switch on");
        });

        onlineIt("the switch, on an item no paper of your libraries cites: on, OpenAlex is asked; off again, the section stays", async function () {
            const W5 = await article({ title: "WV-TEST a third item only OpenAlex sees cited", date: "2017", _first: "Alone" });
            made.push(W5);
            dois.set(W5.id, "10.5555/wv-test-cited-w5");
            // Never answered: what shows is what the switch alone decides.
            wv._wvPeopleGet = (url) => { calls.push(url); return new Promise(() => {}); };
            await win.ZoteroPane.selectItem(W5.id);
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && line(), 8000, 50), "off: the section");
            await inView();
            assert.deepEqual(calls, [], "off: nothing asked");
            await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                assert.ok(await wvT.waitFor(() => calls.length === 1, 8000, 50), "on: asked");
                wv._wvCbOnlineForget();
            });
            // All forgotten (above), an answer kept on disk is looked for again, and the section waits
            // hidden for that look: ~25 ms on a quiet machine, longer on a busy one.
            const there = () => !libSec().hidden && !!line() && line().getAttribute("data-wv-cb-online") === "find";
            assert.ok(await wvT.waitFor(there, 8000, 50), "off: still there, its line to press");
            await wvT.sleep(300);   // fixed-wait: room for a wrong change to show
            assert.isTrue(there(), "and it stays");
            assert.equal(calls.length, 1, "nothing more asked");
        });

        // MJT 22:47 via the master: "Make cut 2's OpenAlex errors (429/limit) show a short status line
        // ..., no retry storm." OpenAlex's daily budget spent (its 429 body, lib/openalex.ts
        // wvOaRefusal): _wvOaGet holds it, no retry; its own line (people.ts _wvOaLimitLine).
        onlineIt("OpenAlex's limit (429, the daily budget): OpenAlex's own line, the rows unmoved; no item asks by itself while it holds; a click asks again once it ends", async function () {
            await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                const ok = answer;
                answer = () => Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { status: 429, response: { reason: "daily_budget" } } });
                await win.ZoteroPane.selectItem(Y.id);
                assert.ok(await wvT.waitFor(() => libOnly().length === 2, 15000, 100), "Y's two rows");
                await inView();
                const oaLimit = () => { const s0 = libSec(); return s0 && s0.querySelector(".wv-cb-online > .wv-oa-limit"); };
                assert.ok(await wvT.waitFor(() => oaLimit(), 8000, 50), "OpenAlex's own limit line: " + (line() && line().getAttribute("data-wv-cb-online")));
                assert.equal(oaLimit().getAttribute("data-wv-oa-limit"), "budget");
                assert.ok(oaLimit().textContent.length > 0, "its words");
                assert.equal(line().getAttribute("data-wv-cb-online"), "find", "under it, the click's line");
                assert.equal(calls.length, 1, "one ask, no retry against a spent budget");
                assert.equal(onRows().length, 0, "no online row");
                assert.equal(libOnly().length, 2, "your rows");
                const n = calls.length;
                // Z, with a DOI of its own: not asked by itself while the limit holds.
                dois.set(Z.id, "10.5555/wv-test-cited-z");
                await win.ZoteroPane.selectItem(Z.id);
                assert.ok(await wvT.waitFor(() => libOnly().length === 1 && line(), 8000, 100), "Z's row and line");
                await inView();
                await wvT.sleep(300);   // fixed-wait: room for a wrong ask to show
                assert.equal(calls.length, n, "nothing asked for Z: " + calls.slice(n).join(" "));
                assert.equal(line().getAttribute("data-wv-cb-online"), "find", "Z's line: the click's");
                // Once the hold ends (the reset, or a key in Settings), a click asks again.
                wv._wvOaHold = null;
                answer = ok;
                press(line());
                assert.ok(await wvT.waitFor(() => calls.length > n, 5000, 50), "the click asked");
                // Its answer in before the next test: an ask still out would answer the next test's stub.
                assert.ok(await wvT.waitFor(() => !line() || line().getAttribute("data-wv-cb-online") !== "busy", 8000, 50), "the click's answer in");
            });
        });

        // MJT 22:47 via the master: "the Citing Papers section shows whenever EITHER source has rows".
        onlineIt("an item no PDF of your libraries cites: the section all the same once OpenAlex lists citing works -- one of your libraries counted as yours; its line to press while OpenAlex is not asked", async function () {
            const W3 = await article({ title: "WV-TEST an item only OpenAlex sees cited", date: "2019", _first: "Lonely" });
            made.push(W3);
            const D3 = "10.5555/wv-test-cited-w3";
            dois.set(W3.id, D3);
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000003", doi: "https://doi.org/" + D3, cited_by_count: 2 }
                : { meta: { count: 2, next_cursor: null }, results: [PAGE1.results[0], PAGE1.results[1]] };
            await win.ZoteroPane.selectItem(W3.id);
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && line(), 8000, 100), "citedByOnlineAuto off: the section, its line to press");
            assert.deepEqual(calls, [], "nothing asked");
            await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                await win.ZoteroPane.selectItem(Y.id);
                await win.ZoteroPane.selectItem(W3.id);
                assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden, 8000, 100), "the section, OpenAlex to be asked");
                await inView();
                assert.ok(await wvT.waitFor(() => onRows().length === 1 && hitRows().length === 1, 8000, 50), "OpenAlex's two works, one of them yours: " + onRows().length + " + " + hitRows().length);
                assert.equal(libOnly().length, 0, "no row of your libraries' PDFs");
                const green = hitRows()[0];
                assert.equal(Number(green.getAttribute("data-wv-cb-inlib")), P1.id, "P1, matched by References' matcher");
                assert.include(["pdf", "nopdf"], green.querySelector(":scope > .wv-refs-mark").getAttribute("data-wv-refs-kind"), "its dot");
                assert.equal(green.querySelector(".wv-refs-sec-text").textContent, "Tester 2024 WV-TEST citing paper one on drops WV-TEST Annals of Rheotaxis", "printed as your item, like every row of yours");
                const cs = libSec().querySelector("collapsible-section");
                await headIs({ state: "counted", count: 2 }, "2 Citing Papers");
                assert.deepEqual(order(), ["W900002", "W900001"], "newest first");
                assert.equal(keptOf(libSec()), fullLine(today()));
                assert.isFalse(cs.empty, "a section that opens");
            });
        });

        onlineIt("offline: the library rows only, OpenAlex said not to answer, the line back as it was", async function () {
            answer = () => new Error("offline");
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => line(), 15000, 100), "the line");
            press(line());
            assert.ok(await wvT.waitFor(() => calls.length >= 1 && line() && line().getAttribute("data-wv-cb-online") === "find", 8000, 50), "the line back to its first words");
            assert.equal(onRows().length, 0, "no online row");
            assert.equal(libOnly().length, 2, "your rows");
            const cs = libSec().querySelector("collapsible-section");
            assert.deepEqual(JSON.parse(cs.dataset.l10nArgs), { state: "counted", count: 2 }, "the header as before");
            assert.equal(said(), "OpenAlex did not answer.");
            assert.equal(keptOf(libSec()), "", "no day of an answer");
            // Never asked again by itself after a failure, even with citedByOnlineAuto on.
            const n = calls.length;
            await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                await inView();
                await wvT.sleep(300);   // fixed-wait: room for a wrong ask to show
                assert.equal(calls.length, n, "no ask by itself after the failure");
            });
        });

        // updlog141: Zotero.HTTP's own errors are no `instanceof Error` here: each was logged "unknown error", and the
        // section said "did not answer" of a server that had answered.
        onlineIt("a request that fails says why, with Zotero's own errors: the section and the log", async function () {
            const H = /** @type {any} */ (Zotero).HTTP, url = "https://api.openalex.org/works/doi:" + DOI;
            const none = (status, channel) => new H.UnexpectedStatusException({ status, channel }, url, "HTTP GET " + url + " failed with status code " + status);
            const log = [], real = Zotero.debug;
            const ask = async (err) => {
                answer = () => { throw err; };
                wv._wvCbOnlineForget();
                log.length = 0;
                Zotero.debug = function (m, ...a) { log.push(String(m)); return real.call(this, m, ...a); };
                try { await wv._wvCbOnlineLoad(Y); } finally { Zotero.debug = real; }
                const st = wv._wvCbOnlineState(Y.id);
                return [(wv._wvCbOnlineLine(Y, st).note || wv._wvCbKeptLine({ only: 0 }, st)).replace(/[\u2068\u2069]/g, ""), log.filter((l) => l.includes("cited by online")).join("|").replace("[Weavero] cited by online: ", "")];
            };
            assert.deepEqual(await ask(none(500, null)), ["OpenAlex answered with an error (HTTP 500).", "OpenAlex did not answer (HTTP 500)"]);
            assert.deepEqual(await ask(new H.TimeoutException(30000)), ["OpenAlex did not answer in time.", "OpenAlex did not answer (Request timed out after 30000 ms)"]);
            assert.deepEqual(await ask(none(0, { status: 0x804b000d })), ["OpenAlex cannot be reached.", "OpenAlex did not answer (no connection, 0x804b000d)"]);
            assert.deepEqual(await ask(new H.CancelledException()), ["OpenAlex did not answer.", "OpenAlex did not answer (Request cancelled)"]);
            assert.deepEqual(await ask(none(404, null)), ["OpenAlex does not have this paper (" + today() + ").", "OpenAlex does not have the paper (HTTP 404)"]);
        });

        // citehead140 (MJT 2026-12-22 15:06, 15:47 "OK" to option A): the states said in plain words.
        onlineIt("nothing to list, in plain words: OpenAlex does not have the paper; it lists no citing paper; every one it lists is yours", async function () {
            const ask = async (a) => {
                answer = a;
                await wv._wvCbKeptForget();
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line() && line().getAttribute("data-wv-cb-online") === "find", 15000, 50), "the line");
                press(line());
                assert.ok(await wvT.waitFor(() => !line() && keptOf(libSec()), 8000, 50), "said, no line left: " + (line() && line().textContent));
                assert.equal(said(), "", "said once, in the last line");
                await headIs({ state: "counted", count: 2 }, "2 Citing Papers");
                return keptOf(libSec());
            };
            const id = { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI };
            assert.equal(await ask(() => Object.assign(new Error("HTTP 404"), { status: 404 })), "OpenAlex does not have this paper (" + today() + "). Ask Again");
            assert.equal(await ask(() => Object.assign({ cited_by_count: 0 }, id)), "OpenAlex lists no citing paper (" + today() + "). Ask Again");
            assert.equal(await ask((url) => url.includes("/works/doi:") ? Object.assign({ cited_by_count: 1 }, id) : { meta: { count: 1, next_cursor: null }, results: [PAGE1.results[0]] }),
                "Every citing paper on OpenAlex is in your libraries (" + today() + "). Ask Again");
        });

        // Until citehead140 OpenAlex's rows vanished while the filter line was in use.
        const NINE = () => ({ meta: { count: 9, next_cursor: null }, results: [PAGE1.results[0]].concat(Array.from({ length: 8 }, (_, i) =>
            work(20 + i, (i % 2 ? "WV-TEST rheology of foams " : "WV-TEST online drops ") + i, 2020 - i, ["Ann Zeta" + i], "10.5555/wv-test-nine-" + i, null))) });
        const nine = async () => {
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: 9 } : NINE();
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 8, 8000, 50), "eight papers only on OpenAlex: " + onRows().length);
            await headIs({ state: "counted", count: 10 }, "10 Citing Papers");
            return libSec().querySelector('collapsible-section > [data-type="body"]');
        };
        onlineIt("the search looks in the whole list, the words marked; every sort is over all the rows, yours first of those with one key", async function () {
            for (const m of ["_wvLfToggle", "_wvLfTyped", "_wvLfSetSort"]) wvT.method(m);
            const body = await nine();
            const titles = (rows) => rows.map((r) => r.querySelector(".wv-refs-sec-text").textContent);
            try {
                wv._wvLfToggle(body, "q", true);
                wv._wvLfTyped(body, "drops", true);
                assert.ok(await wvT.waitFor(() => onRows().length === 4, 5000, 20), "four of OpenAlex's: " + onRows().length);
                assert.equal(libOnly().length, titles(libOnly()).filter((t) => /drops/.test(t)).length, "yours that say drops");
                assert.isAbove(libOnly().length, 0);
                assert.equal(keptOf(libSec()), fullLine(today()), "the last line stays");
                assert.ok(onRows().every((r) => r.querySelector("mark.wv-lf-hl")), "marked");
                await headIs({ state: "counted", count: 10 }, "10 Citing Papers");
                wv._wvLfTyped(body, "foams", true);
                assert.ok(await wvT.waitFor(() => onRows().length === 4 && !libOnly().length, 5000, 20), "none of yours");
                wv._wvLfTyped(body, "wvzznothing", true);
                assert.ok(await wvT.waitFor(() => libSec().querySelector(".wv-lf-none"), 5000, 20), "none said");
                wv._wvLfTyped(body, "", true);
                assert.ok(await wvT.waitFor(() => onRows().length === 8 && libOnly().length === 2, 5000, 20), "all again");
                assert.notOk(libSec().querySelector(".wv-lf-none"));
                // PAGE: 2020 down to 2013; yours, P1 2024 (Tester) and P3 2023 (Grouper).
                const W = Array.from({ length: 8 }, (_, i) => "W90000" + (20 + i));
                assert.deepEqual(order(), ["P1", "P3", ...W], "newest first");
                const first = onRows()[0];
                wv._wvLfSetSort("citedBy", "year:asc");
                assert.ok(await wvT.waitFor(() => order()[0] === W[7], 5000, 20), "oldest first, over the whole list: " + order());
                assert.deepEqual(order(), [...W.slice().reverse(), "P3", "P1"]);
                assert.strictEqual(onRows()[7], first, "the same row");
                wv._wvLfSetSort("citedBy", "author:asc");
                assert.ok(await wvT.waitFor(() => order()[0] === "P3", 5000, 20), "by first author: " + order());
                assert.deepEqual(order(), ["P3", "P1", ...W], "Grouper, Tester, Zeta0 to Zeta7");
                wv._wvLfSetSort("citedBy", "added:desc");
                assert.ok(await wvT.waitFor(() => order().slice(0, 2).sort().join() === "P1,P3" && order()[2] === W[0], 5000, 20), "no date added: last, newest first: " + order());
            }
            finally {
                Zotero.Prefs.clear("weavero.listSort.citedBy");
                wv._wvLfToggle(body, "q", false);
            }
        });

        onlineIt("the header's marks filter as References': a click shows that kind alone, Alt+click hides it, again undoes it; they always sum to the total", async function () {
            await nine();
            assert.deepEqual(chipsOf(libSec()), { pdf: 2, web: 8, away: 1 });
            const chip = (k) => libSec().querySelector('.wv-refs-chips .wv-scope-count[data-kind="' + k + '"]');
            const hit = (k, alt) => chip(k).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
            const cs = libSec().querySelector("collapsible-section");
            try {
                hit("web");
                assert.equal(libOnly().length + ":" + onRows().length, "0:8", "only on OpenAlex");
                assert.equal(chip("web").dataset.selected, "true");
                assert.notEqual(cs.open, false, "the section did not fold");
                hit("web");
                hit("web", true);
                assert.equal(libOnly().length + ":" + onRows().length, "2:0", "yours");
                assert.equal(chip("web").dataset.excluded, "true");
                hit("web", true);
                hit("away");
                assert.deepEqual(libOnly().map((r) => Number(r.getAttribute("data-wv-cb-item"))), [P3.id], "only in a group");
                hit("away");
                assert.equal(libOnly().length + ":" + onRows().length, "2:8", "all again");
                assert.deepEqual(chipsOf(libSec()), { pdf: 2, web: 8, away: 1 }, "the counts never moved");
            }
            finally { for (const c of Array.from(libSec().querySelectorAll(".wv-refs-chips [data-selected], .wv-refs-chips [data-excluded]"))) c.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!c.dataset.excluded })); }
        });

        // The page that arrives holds a paper of yours of 2026: it goes first, above the row under the pointer --
        // which must not move (the design page's "still open").
        onlineIt("a paper that comes with OpenAlex's next page takes its place above; the row under the pointer stays where it is", async function () {
            const own = await article({ title: "WV-TEST a paper of yours without its file", date: "2026", _first: "Zeta", DOI: "10.5555/wv-test-own-late" });
            made.push(own);
            await wv._wvRefsFlush();
            const many = Array.from({ length: 30 }, (_, i) => work(40 + i, "WV-TEST online filler " + i, 2020, ["Ann Filler"], "10.5555/wv-test-many-" + i, null));
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: 32 }
                : second(url) ? { meta: { count: 32, next_cursor: null }, results: [work(90, "WV-TEST a paper of yours without its file", 2026, ["Ann Zeta"], "10.5555/wv-test-own-late", null), work(91, "WV-TEST online last", 2019, ["Ann Last"], null, null)] }
                : { meta: { count: 32, next_cursor: "wvc2" }, results: many };
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 30, 8000, 50), "thirty: " + onRows().length);
            await inView();
            const row = onRows()[3];
            const IU = win.InspectorUtils;
            IU.addPseudoClassLock(row, ":hover", true);
            try {
                assert.ok(row.matches(":hover"), "fixture: the pointer on the row");
                const top = row.getBoundingClientRect().top;
                const tops = [];
                press(line());
                assert.ok(await wvT.waitFor(() => { tops.push(row.getBoundingClientRect().top); return hitRows().length === 1 && onRows().length === 31; }, 8000, 10), "yours came: " + hitRows().length + ", " + onRows().length);
                await wvT.sleep(300);   // fixed-wait: the header's words and chips are placed after
                tops.push(row.getBoundingClientRect().top);
                assert.ok(row.isConnected, "the same row");
                assert.deepEqual(tops.filter((t) => Math.abs(t - top) > 1), [], "never moved from " + top);
                assert.strictEqual(libSec().querySelector(".wv-cb-list").firstElementChild, hitRows()[0], "2026: the first of all");
                assert.equal(Number(hitRows()[0].getAttribute("data-wv-cb-inlib")), own.id);
                assert.equal(hitRows()[0].querySelector(".wv-refs-mark").getAttribute("data-wv-refs-kind"), "nopdf", "yours, without a PDF");
                await headIs({ state: "counted", count: 34 }, "34 Citing Papers");
                assert.deepEqual(chipsOf(libSec()), { pdf: 2, nopdf: 1, web: 31, away: 1 }, "2 + 1 + 31 = 34");
            }
            finally { IU.removePseudoClassLock(row, ":hover"); }
        });

        onlineIt("a paper added to your libraries since is marked as yours, without asking OpenAlex again", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "one only on OpenAlex");
            const n = calls.length;
            const added = await article({ title: "WV-TEST an online paper on splashing drops", date: "2025", _first: "Online", DOI: "10.5555/wv-test-online-2" });
            try {
                await wv._wvRefsFlush();
                // Zotero selects an added item (collectionViewItemTree.jsx, singleSelect): back to the cited paper.
                await win.ZoteroPane.selectItem(Y.id);
                assert.ok(await wvT.waitFor(() => hitRows().length === 1 && !onRows().length, 8000, 50), "yours now: " + hitRows().length + ", " + onRows().length);
                assert.deepEqual(chipsOf(libSec()), { pdf: 2, nopdf: 1, away: 1 }, "three of yours");
                assert.equal(calls.length, n, "nothing asked");
            }
            finally { await added.eraseTx(); await wv._wvRefsFlush(); }
            assert.ok(await wvT.waitFor(() => !hitRows().length && onRows().length === 1, 8000, 50), "erased: back only on OpenAlex");
        });

        // MJT 2026-12-23 21:07, "Why the CIted by section is not formatted the same as the references section?": the
        // title of a paper only on OpenAlex was a cyan underlined link.
        onlineIt("the title of a row not in your libraries is plain text, as References': the same ink, size and lines; a click selects the row, a double-click and Open in Browser open the page the link opened; the menu key opens its menu; Add pressed twice adds once", async function () {
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            press(line());
            assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "one only on OpenAlex");
            await inView();
            const row = onRows()[0], list = row.parentNode, went = [], adds = [];
            // A References row not in your libraries, drawn by refs.ts itself in the same place: as its paper prints it, in
            // the text's own color; the title of a paper whose fields are known is in the secondary one (modules/ref-line.ts).
            wv._wvRefsSecRow(list, win.document, { wvLib: true, itemID: Y.id, _window: win, tabID: null, type: "pdf" }, { i: 0, shown: true, entry: { text: row.getAttribute("title").split("\n")[0], rects: [] }, hit: null }, [], new Set(), []);
            const ref = list.lastElementChild;
            /** The element the title's words are in, and how it is drawn. */
            const ink = (r) => {
                const w = win.document.createTreeWalker(r.querySelector(".wv-refs-sec-text"), 4);
                while (w.nextNode()) if (/splashing drops/.test(w.currentNode.nodeValue)) break;
                const el = w.currentNode.parentElement, cs = win.getComputedStyle(el);
                return { el, look: [cs.textDecorationLine, cs.fontSize, cs.fontStyle, cs.fontWeight, cs.lineHeight, cs.cursor, win.getComputedStyle(r).paddingInlineStart] };
            };
            const launch = wv._launchURL, add = wv._wvAmAdd;
            wv._launchURL = (u) => { went.push(u); };
            wv._wvAmAdd = (...x) => { adds.push(x); return wvT.sleep(300); };   // fixed-wait: an answer's delay, so that the second press meets the first
            try {
                assert.ok(!ref.classList.contains("wv-cb-row") && ref.querySelector(".wv-refs-mark").getAttribute("data-wv-refs-kind") === "web", "fixture: a References row not in your libraries");
                assert.deepEqual(ink(row).look, ink(ref).look, "line, size, style, weight, line height, pointer, indent");
                const on = (el, type, detail) => el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail }));
                on(ink(row).el, "click", 1);
                assert.isTrue(row.hasAttribute("data-wv-refs-sel"), "a click on the title selects the row");
                assert.deepEqual(went, [], "and opens nothing");
                on(ink(row).el, "dblclick", 2);
                on(row.querySelector('[data-wv-cb-act="web"]'), "click", 1);
                assert.deepEqual(went, ["https://doi.org/10.5555/wv-test-online-2", "https://doi.org/10.5555/wv-test-online-2"], "the page the link opened");
                assert.include(row.querySelector('[data-wv-cb-act="web"]').getAttribute("title"), "10.5555/wv-test-online-2", "the button names it");
                const b = row.querySelector('[data-wv-cb-act="add"]');
                if (b) {
                    on(b, "click", 1); on(b, "click", 1);
                    assert.equal(adds.length, 1, "one Add at a time");
                    assert.ok(await wvT.waitFor(() => !b.hasAttribute("data-wv-refs-busy"), 3000, 20), "and it can be pressed again");
                }
                row.focus();
                row.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true, cancelable: true }));
                const m = await wvT.waitFor(() => { const x = /** @type {any} */ (win.document.getElementById("wv-row-menu")); return x && x.state === "open" ? x : null; }, 5000, 20);
                assert.ok(m, "the menu key, as on a References row");
                m.hidePopup();
            }
            finally { if (Object.prototype.hasOwnProperty.call(wv, "_launchURL")) { wv._launchURL = launch; delete wv._launchURL; } delete wv._wvAmAdd; if (typeof wv._wvAmAdd !== "function" && add) wv._wvAmAdd = add; ref.remove(); }
        });

        onlineIt("a long list: \"Show N more\" says how many of yours are behind it; a selected row and the one with the keyboard stay where they are, and drawn, when newer papers come above them", async function () {
            try {
                const many = Array.from({ length: 60 }, (_, i) => work(100 + i, "WV-TEST newer online paper " + i, 2026, ["Ann Newer"], "10.5555/wv-test-newer-" + i, null));
                answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: 60 } : { meta: { count: 60, next_cursor: null }, results: many };
                const more = () => { const e = libSec().querySelector(".wv-cb-more-rows:not([hidden])"); return e ? e.textContent.replace(/[\u2068\u2069]/g, "") : ""; };
                // Nothing held: the section from its head on, no row of it chosen (a row the user holds stays drawn, whatever the page).
                await win.ZoteroPane.selectItem(P1.id);
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
                await inView();
                await wv._wvCbOnlineLoad(Zotero.Items.get(Y.id));
                assert.ok(await wvT.waitFor(() => onRows().length >= 50, 8000, 50), "OpenAlex's come: " + onRows().length);
                // Another order and back: the pages start again (Y's list may have been longer in an earlier case, and a row held then).
                const firstPage = () => { wv._wvLfSetSort("citedBy", "title:asc"); wv._wvLfSetSort("citedBy", "year:desc"); };
                firstPage();
                assert.ok(await wvT.waitFor(() => onRows().length === 50, 8000, 50), "fifty of them: " + onRows().length);
                assert.equal(libOnly().length, 0, "yours, older, are further down");
                assert.equal(more(), "Show 12 more (12 left, 2 in your libraries)");
                press(libSec().querySelector(".wv-cb-more-rows"));
                assert.ok(await wvT.waitFor(() => onRows().length === 60 && libOnly().length === 2, 5000, 20), "all of them");
                assert.equal(more(), "");
                // The same answer coming while one of yours is selected and holds the keyboard; fifty rows a page again.
                firstPage();
                assert.ok(await wvT.waitFor(() => onRows().length === 50, 5000, 20), "fifty again: " + onRows().length);
                await wv._wvCbKeptForget();
                await win.ZoteroPane.selectItem(P1.id);
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 2 && !onRows().length, 15000, 50), "yours alone again");
                await inView();
                const row = libOnly()[1];
                press(row.querySelector(".wv-refs-sec-text"));
                row.setAttribute("tabindex", "0");
                row.focus();
                assert.strictEqual(win.document.activeElement, row, "fixture: the keyboard on it");
                const top = row.getBoundingClientRect().top;
                await wv._wvCbOnlineLoad(Zotero.Items.get(Y.id));
                assert.ok(await wvT.waitFor(() => onRows().length === 60, 8000, 20), "sixty newer ones above, for it to stay drawn: " + onRows().length);
                await wvT.sleep(300);   // fixed-wait: the header's words and chips are placed after
                assert.ok(row.isConnected, "the same row");
                assert.approximately(row.getBoundingClientRect().top, top, 1, "where it was");
                assert.strictEqual(win.document.activeElement, row, "still with the keyboard");
                assert.isTrue(row.hasAttribute("data-wv-refs-sel"), "still selected");
            }
            finally { Zotero.Prefs.clear("weavero.listSort.citedBy"); }
        });

        // facts141 (2026-12-24): every paper OpenAlex lists being yours already, the list is the same one, and the papers that pass
        // the filter are not: the result of before the answer stayed.
        onlineIt("the filter by source with a sort or a search, set before OpenAlex answers with papers that are all yours: its answer is what shows", async function () {
            for (const m of ["_wvCbWorksOf", "_wvLfToggle", "_wvLfTyped", "_wvLfSetSort"]) wvT.method(m);
            const more = [], own = Object.prototype.hasOwnProperty.call(wv, "_wvCbWorksOf"), origWorks = wv._wvCbWorksOf;
            const Yi = Zotero.Items.get(Y.id), bodyOf = () => libSec().querySelector('collapsible-section > [data-type="body"]');
            const click = (el, altKey = false) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey }));
            const pop = () => win.document.getElementById("wv-ls-popup");
            try {
                for (let i = 0; i < 7; i++) more.push(await article({ title: "WV-TEST citing drops of ours " + i, date: String(2015 - i), _first: "Ours" }));
                // Nine papers of yours, as read in nine PDFs.
                const real = origWorks.call(wv, Yi), works = [...real, ...more.map((it, i) => ({ ids: [it.id], att: real[0].att, src: real[0].src, year: 2015 - i, ct: "" }))];
                wv._wvCbWorksOf = function (item) { return item && item.id === Y.id ? works : origWorks.call(this, item); };
                answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: 1 } : { meta: { count: 1, next_cursor: null }, results: [PAGE1.results[0]] };
                const ways = { "a sort": () => wv._wvLfSetSort("citedBy", "title:asc"), "a search": () => wv._wvLfTyped(bodyOf(), "citing", true) };
                for (const [why, way] of Object.entries(ways)) {
                    for (const hide of [false, true]) {
                        const what = why + ", OpenAlex " + (hide ? "hidden" : "chosen");
                        const fresh = async () => {
                            await wv._wvCbKeptForget();
                            await win.ZoteroPane.selectItem(P1.id);
                            await win.ZoteroPane.selectItem(Y.id);
                            wv._wvCbSecRefreshAll();
                        };
                        await fresh();
                        assert.ok(await wvT.waitFor(() => libOnly().length === 9 && line(), 15000, 50), "nine papers of yours, " + what + ": " + libOnly().length);
                        // The funnel is there once two sources have papers; what it is set to stays in the window.
                        await wv._wvCbOnlineLoad(Yi);
                        wv._wvLfToggle(bodyOf(), "q", true);
                        click(await wvT.waitFor(() => libSec().querySelector(".wv-ls-funnel"), 5000, 20));
                        click(pop().querySelector('[data-wv-ls-src="openalex"]'), hide);
                        await fresh();
                        assert.ok(await wvT.waitFor(() => order().length === (hide ? 9 : 0) && libSec().querySelector(".wv-ls-funnel"), 15000, 50), "not answered yet, " + what + ": " + order());
                        wv._wvLfToggle(bodyOf(), "q", true);
                        way();
                        assert.ok(await wvT.waitFor(() => order().length === (hide ? 9 : 0), 5000, 20), "before the answer, " + what + ": " + order());
                        await wv._wvCbOnlineLoad(Yi);
                        assert.ok(await wvT.waitFor(() => (hide ? order().length === 8 && !order().includes("P1") : order().join() === "P1"), 8000, 50), what + ": " + order());
                        assert.isNull(libSec().querySelector(".wv-lf-none"), what);
                        await headIs({ state: "counted", count: 9 }, "9 Citing Papers");
                        wv._wvCbUnfilter(bodyOf());
                        if (pop()) pop().querySelector(".wv-filter-clear-icon").click();
                        wv._wvLfTyped(bodyOf(), "", true);
                        wv._wvLfToggle(bodyOf(), "q", false);
                        Zotero.Prefs.clear("weavero.listSort.citedBy");
                    }
                }
            }
            finally {
                Zotero.Prefs.clear("weavero.listSort.citedBy");
                try { wv._wvCbUnfilter(bodyOf()); if (pop()) pop().querySelector(".wv-filter-clear-icon").click(); } catch (e) {}
                if (own) wv._wvCbWorksOf = origWorks; else delete wv._wvCbWorksOf;
                for (const it of more) await it.eraseTx();
            }
        });

        // MJT 2026-12-23 21:17: "For the Citing papers, also add a filter by source".
        onlineIt("the filter by source: its funnel ends the open search's line, lit before the magnifier once that is closed; a click shows a source's papers, Alt+click hides them, with the marks' filter; the tooltips name the sources; nothing left says so, with the way out", async function () {
            const page = { meta: { count: 9, next_cursor: null }, results: [PAGE1.results[0], PAGE1.results[1], ...Array.from({ length: 7 }, (_, i) => work(20 + i, "WV-TEST filler paper " + i, 2020 - i, ["Ann Filler"], "10.5555/wv-test-filler-" + i, null))] };
            answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: 9 } : page;
            await win.ZoteroPane.selectItem(Y.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
            await wv._wvCbOnlineLoad(Zotero.Items.get(Y.id));
            assert.ok(await wvT.waitFor(() => onRows().length === 8 && libOnly().length === 2, 8000, 50), "ten papers");
            await inView();
            const doc = win.document, all = order(), online = all.filter((x) => x[0] === "W");
            const body = libSec().querySelector(".wv-cb-sec").parentNode, head = libSec().querySelector("collapsible-section > .head");
            const funnel = () => libSec().querySelector(".wv-ls-funnel"), pop = () => doc.getElementById("wv-ls-popup"), tile = (k) => pop().querySelector('[data-wv-ls-src="' + k + '"]');
            const click = (el, altKey = false) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey }));
            const lit = () => funnel().classList.contains("wv-ls-on");
            // addrest141 (2026-12-24): its light alone said that papers are hidden.
            const says = (lines, why) => {
                const now = ["title", "aria-label"].map((k) => funnel().getAttribute(k).replace(/[\u2068\u2069]/g, ""));
                assert.deepEqual(now, [["Filter by source", ...lines].join("\n"), ["Filter by source", ...lines].join(", ")], why);
            };
            const PDFS = "Your PDFs’ reference lists";
            try {
                assert.isNull(funnel(), "the search closed, nothing chosen: no funnel in the head");
                wv._wvLfToggle(body, "q", true);
                assert.strictEqual(funnel().parentNode, libSec().querySelector(".wv-lf-bar"), "the funnel ends the field's line");
                assert.isAtLeast(funnel().getBoundingClientRect().left, libSec().querySelector(".wv-lf-qline").getBoundingClientRect().right, "after the field");
                assert.isFalse(lit());
                says([], "nothing chosen");
                click(funnel());
                assert.ok(pop(), "its popup");
                assert.equal(funnel().getAttribute("aria-expanded"), "true");
                assert.ok(pop().contains(doc.activeElement), "the keyboard in it");
                assert.deepEqual(Array.from(pop().querySelectorAll(".wv-ls-opt")).map((t) => [t.querySelector(".wv-ls-name").textContent, t.querySelector(".wv-ls-n").textContent]), [["Your PDFs’ reference lists", "2"], ["OpenAlex", "9"]], "each source and its papers: P1 is in both");
                click(tile("pdf"));
                assert.deepEqual(order(), ["P1", "P3"], "only those");
                assert.isTrue(lit());
                says(["Source: " + PDFS], "a source shown");
                assert.equal(tile("pdf").getAttribute("aria-pressed"), "true");
                assert.deepEqual(chipsOf(libSec()), { pdf: 2, web: 8, away: 1 }, "the marks count the whole list, as ever");
                click(tile("pdf"));
                assert.deepEqual(order(), all, "again: all of them");
                says([], "nothing chosen again");
                click(tile("pdf"), true);
                assert.deepEqual(order(), online, "Alt+click hides both, P1 too");
                says(["Not Source: " + PDFS], "a source hidden");
                click(tile("pdf"), true);
                click(tile("openalex"), true);
                assert.deepEqual(order(), ["P3"], "what OpenAlex does not list");
                click(tile("openalex"), true);
                click(tile("openalex"));
                assert.deepEqual(order(), all.filter((x) => x !== "P3"));
                // With the marks' filter: both conditions.
                click(libSec().querySelector('.wv-refs-chips [data-kind="pdf"]').closest("button, [role=button]") || libSec().querySelector('.wv-refs-chips [data-kind="pdf"]'));
                assert.deepEqual(order(), ["P1"], "in your libraries, and on OpenAlex");
                // Escape: the popup alone, the keyboard back on the funnel. The search closed: the lit funnel in the head.
                pop().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
                assert.isNull(pop());
                assert.strictEqual(doc.activeElement, funnel());
                wv._wvLfToggle(body, "q", false);
                assert.strictEqual(funnel().parentNode, head, "lit, so never hidden");
                says(["Source: OpenAlex"], "in the head too");
                assert.ok(funnel().nextElementSibling.classList.contains("wv-lf-toggle"), "right before the magnifier");
                // Another item and back: kept, as the marks' filter is.
                await win.ZoteroPane.selectItem(P1.id);
                await win.ZoteroPane.selectItem(Y.id);
                assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && order().join() === "P1", 8000, 50), "both filters kept: " + order());
                // Nothing left.
                click(funnel());
                click(tile("openalex"));
                click(tile("openalex"), true);
                wv._wvCbSecRefreshAll();
                assert.deepEqual(order(), ["P3"]);
                click(tile("pdf"), true);
                assert.deepEqual(order(), []);
                const none = libSec().querySelector(".wv-lf-none");
                assert.equal(none.textContent, "No papers match the filter. Clear filter");
                click(none.querySelector("[role=button]"));
                assert.deepEqual(order(), all, "every filter off");
                click(pop().querySelector(".wv-filter-clear-icon"));
                assert.isNull(funnel(), "nothing chosen, the search closed: no funnel");
                // The rows' tooltips.
                const last = (r) => r.getAttribute("title").split("\n").find((x) => /^Sources?:/.test(x)).replace(/[\u2068\u2069]/g, "");
                const of = (id) => libOnly().find((r) => Number(r.getAttribute("data-wv-cb-item")) === id);
                assert.equal(last(of(P1.id)), "Sources: Your PDFs’ reference lists, OpenAlex");
                assert.equal(last(of(P3.id)), "Source: Your PDFs’ reference lists");
                assert.equal(last(onRows()[0]), "Source: OpenAlex");
            }
            finally { wv._wvCbUnfilter(libSec().querySelector(".wv-cb-sec").parentNode); if (pop()) pop().querySelector(".wv-filter-clear-icon").click(); }
        });

        // The next page's look-up and the look-up again after a library change, one inside the other, in both orders
        // (1.4.0-citehead140.21, the master's review: the page's answers went into a map already replaced, and its
        // paper of yours stayed a paper only on OpenAlex until the libraries changed again).
        for (const inner of ["the look-up again ends inside the page's", "the page ends inside the look-up again"]) {
            onlineIt("a page read while your libraries are looked up again keeps its papers of yours: " + inner, async function () {
                wvT.method("_wvCbOnlineMatch");
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 1 && line() && line().getAttribute("data-wv-cb-online") === "next", 8000, 50), "the first page");
                const real = wv._wvCbOnlineMatch, seen = { page: 0, again: 0 }, ended = { page: 0, again: 0 };
                const pageFirst = inner.startsWith("the look-up");
                wv._wvCbOnlineMatch = async function (item, works, hits) {
                    const me = works.length === 1 && works[0].id === "W900003" ? "page" : "again";
                    const nth = ++seen[me];
                    // The outer one waits for the other's end, with the map it was given.
                    if (nth === 1 && me === (pageFirst ? "page" : "again")) await wvT.waitFor(() => (ended[pageFirst ? "again" : "page"] ? true : null), 10000, 20);
                    const key = await real.call(this, item, works, hits);
                    wvT.sleep(0).then(() => { ended[me]++; });
                    return key;
                };
                let added = null;
                try {
                    // The second page's paper is yours: the libraries moved, so the first page is looked up again.
                    added = await article({ title: "WV-TEST a second page paper on bubbles", date: "2021", _first: "Paged", DOI: "10.5555/wv-test-online-3" });
                    await wv._wvRefsFlush();
                    await win.ZoteroPane.selectItem(Y.id);
                    wv._wvCbSecRefreshAll();
                    assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "next", 8000, 20), "the next page's line");
                    if (!pageFirst) assert.ok(await wvT.waitFor(() => (seen.again ? true : null), 8000, 20), "looked up again");
                    press(line());
                    assert.ok(await wvT.waitFor(() => (ended.page && ended.again ? true : null), 15000, 20), "both ended: " + JSON.stringify([seen, ended]));
                    assert.ok(await wvT.waitFor(() => (hitRows().length === 1 && onRows().length === 1 ? true : null), 8000, 50), "the second page's paper is yours: " + hitRows().length + ", " + onRows().length);
                    assert.include(hitRows()[0].textContent, "second page paper on bubbles");
                }
                finally {
                    delete wv._wvCbOnlineMatch;
                    if (added) { await added.eraseTx(); await wv._wvRefsFlush(); }
                }
            });
        }

        // Pictures for the hand-over (design skill §5.1) and the widths they are taken at, checked: the
        // section never wider than its pane, no line or row cut by it.
        onlineIt("at the item pane's narrowest and a normal width, light and dark: nothing wider than the pane; the pictures with WV_TEST_OUT", async function () {
            const out = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "citehead-shots") : "";
            const z = String(Services.appinfo.version).split(".")[0];
            const ip = L.wvViewEl(win.document, "zotero-item-pane");
            const w0 = ip.getAttribute("width");
            const names = [["Idowu-Hale", "Rim speed in punctured soap films", 2025], ["Brandvold", "Learned models of film rupture", 2026], ["Tasker-Umi", "Foam columns in a rotating drum", 2025], ["Ferro-Lind", "When does a film stop draining?", 2024], ["Nakamori-West", "Interferometry of very slow films", 2022]];
            const some = [PAGE1.results[0]].concat(names.map(([a, t, y], i) => work(60 + i, t, y, ["Ann " + a], "10.5555/wv-test-shot-" + i, "Journal of Thin Layers")));
            const shot = async (name) => {
                const s = libSec();
                const box = s.querySelector("collapsible-section").getBoundingClientRect(), pane = s.closest("item-details").getBoundingClientRect();
                for (const el of [s, ...s.querySelectorAll(".wv-cb-sec, .wv-cb-more-rows, .wv-cb-online, .wv-cb-online-go, .wv-cb-state, .wv-cb-kept, .wv-cb-again, [data-wv-lf-row]")]) {
                    const b = el.getBoundingClientRect();
                    if (b.width) assert.isAtMost(b.right, pane.right + 0.5, name + ": " + el.className + " inside the pane");
                }
                for (const h of s.querySelectorAll(".wv-cb-kept, .wv-cb-online-go")) assert.isAtMost(h.scrollWidth, h.clientWidth + 1, name + ": a line whole");
                if (!out) return;
                const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(box.left, box.top, box.width, Math.min(box.height, 700)), 2, "white");
                const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const bin = atob(c.toDataURL("image/png").split(",")[1]);
                await IOUtils.makeDirectory(out, { ignoreExisting: true, createAncestors: true });
                await IOUtils.write(PathUtils.join(out, name + "-z" + z + ".png"), Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
            };
            try {
                for (const long of [false, true]) {
                    answer = (url) => url.includes("/works/doi:") ? { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI, cited_by_count: long ? 1240 : 6 }
                        : { meta: { count: long ? 1240 : 6, next_cursor: long ? "wvc2" : null }, results: some };
                    await wv._wvCbKeptForget();
                    await win.ZoteroPane.selectItem(Y.id);
                    wv._wvCbSecRefreshAll();
                    assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "the line");
                    press(line());
                    assert.ok(await wvT.waitFor(() => onRows().length === 5, 8000, 50), "five only on OpenAlex");
                    await headIs(long ? { state: "counted", count: 1240 } : { state: "counted", count: 7 }, long ? "1,240 Citing Papers" : "7 Citing Papers");
                    if (long) assert.equal(line().textContent, "Get the next 200 from OpenAlex");
                    for (const [wide, px] of [["narrow", 320], ["normal", 440]]) {
                        ip.setAttribute("width", String(px));
                        ip.style.width = px + "px";
                        for (const dark of [0, 1]) {
                            Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                            await wvT.sleep(400);   // fixed-wait: layout and the theme's repaint
                            await inView();
                            await wvT.sleep(200);   // fixed-wait: the scroll's paint
                            await shot((long ? "long" : "whole") + "-" + wide + "-" + (dark ? "dark" : "light"));
                        }
                    }
                }
            }
            finally {
                Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
                ip.style.width = "";
                if (w0) ip.setAttribute("width", w0); else ip.removeAttribute("width");
            }
        });

        // netset141 (MJT 2026-12-23 06:34, "Automatic, kept 30 days"): an answer is kept on disk 30 days and shows its day;
        // "Ask Again" renews it. A restart is the memory let go (_wvCbOnlineForget): the file is all that is left.
        {
            const DAY = 86400000;
            const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "online");
            const files = async () => ((await IOUtils.exists(dir())) ? IOUtils.getChildren(dir()) : []);
            const dayOf = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
            const kept = () => keptOf(libSec());
            const again = () => libSec().querySelector(".wv-cb-again");
            const isKept = async (t) => assert.ok(await wvT.waitFor(() => kept() === t || null, 8000, 20), "the last line: " + kept() + ", want " + t);
            /** Zotero closed `days` days ago, just after the answers it had were given, and started now. */
            const restart = async (days, open) => {
                let n = 0;
                const at = Date.now() - days * DAY;
                assert.ok(await wvT.waitFor(() => !Object.keys((/** @type {any} */ (Zotero))._wvStoreChains || {}).some((f) => f.startsWith(dir())), 8000, 20), "the answer's write is over");
                assert.isNotEmpty(await files(), "an answer on the disk");
                for (const f of await files()) {
                    const doc = await IOUtils.readJSON(f, { decompress: true });
                    Object.assign(doc, { at, date: dayOf(at), citedDate: dayOf(at) });
                    await IOUtils.writeJSON(f, doc, { compress: true });
                    n++;
                }
                if (!open) wv._wvCbOnlineForget();
                calls = [];
                wv._wvCbSecRefreshAll();
                return { n, day: dayOf(at) };
            };
            /** The item pane with the kept answer, light and dark, when WV_TEST_OUT asks for pictures. */
            const shotKept = async () => {
                if (!Services.env.exists("WV_TEST_OUT")) return;
                const out = PathUtils.join(Services.env.get("WV_TEST_OUT"), "citedby-kept");
                await IOUtils.makeDirectory(out, { createAncestors: true });
                try {
                    for (const dark of [0, 1]) {
                        Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                        await wvT.sleep(500);   // fixed-wait: the theme settles before the picture
                        libSec().querySelector(".wv-cb-kept").scrollIntoView({ block: "center" });
                        const r = win.document.querySelector("#zotero-item-pane").getBoundingClientRect();
                        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 700)), 2, "white");
                        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                        c.width = bmp.width; c.height = bmp.height;
                        c.getContext("2d").drawImage(bmp, 0, 0);
                        const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                        await IOUtils.write(PathUtils.join(out, (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
                    }
                }
                finally { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); }
            };
            const first = async () => {
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libOnly().length === 2 && line(), 15000, 100), "Y's two rows and the line");
                assert.equal(kept(), "", "no day before an answer");
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 50), "the first page");
                await isKept(partLine(today()));
            };

            onlineIt("kept 30 days: after a restart 29 days later the citing papers come from the disk with their day, the switch on, and nothing is asked; the next page adds to them, their day unchanged", async function () {
                await first();
                await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                    const { day } = await restart(29);
                    await inView();
                    assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 20), "from the disk");
                    await isKept(partLine(day));   // its day, never today's
                    assert.equal(libOnly().length, 2, "P1, yours, is still no row of OpenAlex's");
                    await headIs({ state: "counted", count: 4 }, "4 Citing Papers");
                    assert.equal(libSec().querySelector(".head").getAttribute("title"), "Cited 4 times (OpenAlex, " + day + ")");
                    await shotKept();
                    // Another item and back, and the section closed and open: still nothing.
                    await win.ZoteroPane.selectItem(Z.id);
                    await win.ZoteroPane.selectItem(Y.id);
                    await inView();
                    await wvT.sleep(400);   // fixed-wait: room for a wrong ask to show
                    assert.deepEqual(calls, [], "nothing asked");
                    press(line());
                    assert.ok(await wvT.waitFor(() => onRows().length === 2, 8000, 50), "the next page");
                    assert.equal(calls.length, 1, "that page alone: " + calls.join(" "));
                    assert.isTrue(second(calls[0]));
                    await isKept(fullLine(day));
                });
            });

            onlineIt("past 30 days it is not shown: the switch on, asked again; off, the line to press", async function () {
                await first();
                await restart(31);
                assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "find", 8000, 20), "off: the line to press");
                assert.equal(onRows().length + kept(), "0", "nothing of the old answer");
                assert.deepEqual(await files(), [], "and its file is gone");
                assert.deepEqual(calls, [], "nothing asked");
                await first();
                await restart(31);
                await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                    await inView();
                    assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 20), "on: asked");
                    assert.equal(calls.length, 2, "the item's id, then the first page");
                    await isKept(partLine(today()));
                });
            });

            onlineIt("a Zotero open for more than 30 days: the answer in memory ends too", async function () {
                await first();
                const st = wv._wvCbOnlineState(Y.id);
                assert.isAbove(st.at, Date.now() - DAY, "fixture: asked now");
                st.at = Date.now() - 31 * DAY;
                await restart(31, true);
                assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "find" && !onRows().length, 8000, 20), "gone");
            });

            // netset141 (MJT 2026-12-23 06:36, "Kept and marked"): OpenAlex turned off in Settings > Data Sources.
            onlineIt("OpenAlex off: the papers it gave stay with their day, their line marked, and nothing can be asked; an item never asked about offers nothing; on again, all as before", async function () {
                await first();
                const { day } = await restart(3);
                assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 20), "from the disk");
                await wvT.withPref("weavero.citedByOnlineAuto", true, async () => {
                    await wvT.withPref("weavero.sources.openalex", false, async () => {
                        await isKept(partLine(day, true));   // marked, its day stays
                        assert.equal(onRows().length, 1, "and its paper");
                        assert.isNull(line(), "no next page to ask for");
                        // A restart, and another item: still nothing asked, by the section, by itself or by a direct call.
                        wv._wvCbOnlineForget();
                        await inView();
                        assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 20), "from the disk again");
                        dois.set(Z.id, "10.5555/wv-test-cited-z");
                        await win.ZoteroPane.selectItem(Z.id);
                        await inView();
                        await wv._wvCbOnlineLoad(Z);
                        await wvT.sleep(400);   // fixed-wait: room for a wrong ask to show
                        assert.isNull(line(), "no line to press");
                        assert.deepEqual(calls, [], "nothing asked");
                    });
                    await win.ZoteroPane.selectItem(Y.id);
                    await isKept(partLine(day));   // on again
                    assert.ok(line(), "and the next page can be asked for");
                    // Past its 30 days while OpenAlex is off: nothing newer can come, so it stays, with its day.
                    await wvT.withPref("weavero.sources.openalex", false, async () => {
                        calls = [];
                        const { day: old } = await restart(45);
                        assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 20), "from the disk, 45 days old");
                        await isKept(partLine(old, true));
                        for (const f of await files()) await IOUtils.setModificationTime(f, Date.now() - 45 * DAY);
                        assert.equal(await wv._wvCbKeptTidy(), 0, "not removed for its age");
                        wv._wvCbSecRefreshAll();
                        assert.equal(onRows().length, 1, "still there");
                        assert.deepEqual(calls, [], "nothing asked");
                    });
                });
            });

            onlineIt("Ask Again: the rows stay while OpenAlex is asked, as many pages as were read; then the new list, its day today, and it is the one kept", async function () {
                await first();
                press(line());
                assert.ok(await wvT.waitFor(() => onRows().length === 2 && !line(), 8000, 50), "both pages");
                const { day } = await restart(12);
                assert.ok(await wvT.waitFor(() => onRows().length === 2, 8000, 20), "from the disk");
                await isKept(fullLine(day));
                const rows = onRows(), el = again();
                el.focus();   // First: the focus brings a link below the view into it.
                const top = el.getBoundingClientRect().top;
                const low = [];
                PAGE2.results.push(work(4, "WV-TEST a paper that cites it since", 2026, ["Ida Newer"], "10.5555/wv-test-online-4", null));
                try {
                    el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
                    assert.ok(await wvT.waitFor(() => el.textContent === "Asking…", 3000, 5), "said on the link itself");
                    assert.approximately(again().getBoundingClientRect().top, top, 0.5, "nothing moved");
                    press(el);
                    assert.ok(await wvT.waitFor(() => { low.push(onRows().length); return onRows().length === 3; }, 8000, 5), "the new paper: " + onRows().length);
                    assert.isAtLeast(Math.min(...low), 2, "never fewer rows meanwhile");
                }
                finally { PAGE2.results.pop(); }
                assert.deepEqual(rows.map((r) => r.isConnected), [true, true], "the rows kept as they were");
                assert.equal(calls.length, 3, "the item's id and its two pages, once: " + calls.join(" "));
                await isKept(fullLine(today()));
                assert.strictEqual(win.document.activeElement, el, "the keyboard stays on it");
                const now = await restart(3);
                assert.equal(now.n, 1, "one file");
                assert.ok(await wvT.waitFor(() => onRows().length === 3, 8000, 20), "the new one is kept: " + onRows().length);
                assert.deepEqual(calls, []);
            });

            onlineIt("Ask Again with no answer: the papers and their day stay, and it says so; asked again later, the new list", async function () {
                await first();
                const { day } = await restart(12);
                assert.ok(await wvT.waitFor(() => onRows().length === 1, 8000, 20), "from the disk");
                const ok = answer;
                answer = () => new Error("offline");
                press(again());
                assert.ok(await wvT.waitFor(() => /^OpenAlex did not answer/.test(said()), 8000, 20), "said: " + said());
                assert.equal(onRows().length, 1);
                await isKept(partLine(day));
                answer = () => Object.assign(new Error("HTTP 429"), { status: 429, xmlhttp: { status: 429, response: { reason: "daily_budget" } } });
                press(again());
                assert.ok(await wvT.waitFor(() => libSec().querySelector(".wv-cb-online > .wv-oa-limit"), 8000, 20), "OpenAlex's own line for its limit");
                assert.equal(onRows().length, 1);
                await isKept(partLine(day));
                wv._wvOaHold = null;
                answer = ok;
                press(again());
                await isKept(partLine(today()));
                assert.equal(said(), "");
                assert.isNull(libSec().querySelector(".wv-oa-limit"));
            });

            onlineIt("no citing paper, or a paper OpenAlex does not have: kept too, a week", async function () {
                const id = { id: "https://openalex.org/W8000001", doi: "https://doi.org/" + DOI };
                for (const [a, words] of [[() => Object.assign({ cited_by_count: 0 }, id), "OpenAlex lists no citing paper"], [() => Object.assign(new Error("HTTP 404"), { status: 404 }), "OpenAlex does not have this paper"]]) {
                    answer = a;
                    await wv._wvCbKeptForget();
                    await wv._wvCbOnlineLoad(Y);
                    const { day } = await restart(6);
                    assert.isFalse(wv._wvCbShowOf(Y, []), "hidden for a paper none of yours cites, from the first moment");
                    await isKept(words + " (" + day + "). Ask Again");
                    assert.isFalse(wv._wvCbShowOf(Y, []), "and once it is read");
                    assert.deepEqual(calls, []);
                    await restart(8);
                    assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "find", 8000, 20), "after a week, to be asked");
                    assert.isTrue(wv._wvCbShowOf(Y, []));
                }
            });

            onlineIt("two items of one DOI share the answer kept; a damaged file is no answer, and goes; the folder's limits", async function () {
                await first();
                await restart(2);
                dois.set(Z.id, DOI);
                await win.ZoteroPane.selectItem(Z.id);
                assert.ok(await wvT.waitFor(() => libOnly().length && onRows().length, 8000, 20), "Z has it from the disk");
                assert.deepEqual(calls, []);
                const [f] = await files();
                await IOUtils.writeUTF8(f, "{ cut sho");
                wv._wvCbOnlineForget();
                await win.ZoteroPane.selectItem(Y.id);
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => line() && line().getAttribute("data-wv-cb-online") === "find", 8000, 20), "to be asked");
                assert.deepEqual(await files(), [], "nothing left of it, nor a copy set aside");
                for (let i = 0; i < 5; i++) {
                    await IOUtils.writeUTF8(PathUtils.join(dir(), i + ".jsonlz4"), "x", { mode: "overwrite" }).catch(async () => { await IOUtils.makeDirectory(dir(), { ignoreExisting: true, createAncestors: true }); await IOUtils.writeUTF8(PathUtils.join(dir(), i + ".jsonlz4"), "x"); });
                    await IOUtils.setModificationTime(PathUtils.join(dir(), i + ".jsonlz4"), Date.now() - (i === 4 ? 31 : i) * DAY);
                }
                assert.equal(await wv._wvCbKeptTidy(), 1, "the one past its time");
                assert.equal(await wv._wvCbKeptTidy(2), 2, "then the oldest beyond the limit");
                assert.sameMembers((await files()).map((x) => PathUtils.filename(x)), ["0.jsonlz4", "1.jsonlz4"]);
            });
        }
    }

    // citations.6 (MJT 2026-11-21, "OK"): Split from the LIBRARY's rows too -- the citing PDF
    // beside the library tab through the split view's shared "beside" open, as Ctrl+Enter in the
    // items list does: the library on one side, the PDF on the other; the next row's Split puts
    // its PDF on that side (the pair's other side), the first PDF's tab kept.
    it("the library's rows: Split when the split view is on, none when off; it puts the citing PDF beside the library tab, the next row's Split takes that side", async function () {
        for (const m of ["_wvTabSplitOf", "_wvTabSplitSeparate", "_wvCbSecRefreshAll"]) wvT.method(m);
        const ZT = win.Zotero_Tabs;
        const acts = (r) => Array.from(r.querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-cb-act"));
        const tabOf = (att) => ZT._tabs.find(t => t && t.data && t.data.itemID === att.id && String(t.type).startsWith("reader")) || null;
        // The rows of the library's pane, also while it is a side of a split.
        const rowOf = (it) => win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-citedby"] .wv-cb-row[data-wv-cb-item="' + it.id + '"]');
        const press = (it) => rowOf(it).querySelector('.wv-refs-btn[data-wv-cb-act="split"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        const pairOf = (att) => { const t = tabOf(att); const s = t && wv._wvTabSplitOf(win, "zotero-pane"); return s && !s.dock && !s.picker && [s.left, s.right].includes("zotero-pane") && [s.left, s.right].includes(t.id) ? s : null; };
        ZT.select("zotero-pane");
        await win.ZoteroPane.selectItem(Y.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 2, 15000, 100), "Y's two rows");
        try {
            for (const r of libRows()) assert.deepEqual(acts(r), ["tab", "split", "window"], "split view on: Split before Window");
            await wvT.withPref("weavero.enableSplitView", false, async () => {
                wv._wvCbSecRefreshAll();
                assert.ok(await wvT.waitFor(() => libRows().length === 2 && libRows().every(r => acts(r).join() === "tab,window"), 5000, 50),
                    "split view off: no Split (" + libRows().map(r => acts(r).join()).join(" | ") + ")");
            });
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libRows().length === 2 && acts(libRows()[0]).includes("split"), 5000, 50), "on again: Split back");
            press(P1);
            const s1 = await wvT.waitFor(() => pairOf(P1pdf), 15000, 100);
            assert.ok(s1, "a split of the library tab and P1's PDF: " + JSON.stringify(wv._wvTabSplitOf(win, "zotero-pane")));
            assert.equal(ZT.selectedID, tabOf(P1pdf).id, "the PDF's side selected");
            const t1 = tabOf(P1pdf).id;
            press(P3);
            const s2 = await wvT.waitFor(() => pairOf(P3pdf), 15000, 100);
            assert.ok(s2, "P3's PDF on the PDF side: " + JSON.stringify(wv._wvTabSplitOf(win, "zotero-pane")));
            assert.ok(ZT._tabs.some(t => t.id === t1), "P1's PDF keeps its tab");
            assert.notOk(pairOf(P1pdf), "no longer beside the library");
        }
        finally {
            try { const s = wv._wvTabSplitOf(win, "zotero-pane"); if (s && !s.dock) wv._wvTabSplitSeparate(win, s.id); } catch (e) {}
            for (const a of [P1pdf, P3pdf]) { const t = tabOf(a); if (t) { try { ZT.close(t.id); } catch (e) {} } }
            await wvT.sleep(300);
            try { ZT.select("zotero-pane"); } catch (e) {}
            try { Zotero.Prefs.clear("weavero.tabSplits"); } catch (e) {}
        }
    });

    // MJT 2026-11-21: a paper with copies in My Library and a group showed twice.
    it("a paper with a copy in another library: ONE row -- the copy in the item's library first, \"also in\" the other -- counted once", async function () {
        wvT.method("_wvCbWorksOf");
        const P1g = await article({ title: "WV-TEST citing paper one on drops", date: "2024", _first: "Tester" }, group.libraryID);
        const P1gpdf = await importPDF("wv-cb-p1g", fixturePDF("WV-TEST citing paper one on drops", [X_ENTRY], true), P1g.id);
        try {
            await Zotero.Fulltext.indexItems([P1gpdf.id], { complete: true });
            await wv._wvRefsFlush();
            await runPass([P1gpdf.id]);
            assert.include(citers(X), P1gpdf.id, "fixture: the group's copy cites X too");
            await win.ZoteroPane.selectItem(X.id);
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 2 && libRows().some(r => r.hasAttribute("data-wv-cb-copies")), 15000, 100),
                "X: two rows, not three (" + libRows().length + ")");
            const cs = libSec().querySelector("collapsible-section");
            assert.equal(JSON.parse(cs.dataset.l10nArgs).count, 2, "counted once");
            const row = libRows().find(r => Number(r.getAttribute("data-wv-cb-item")) === P1.id);
            assert.ok(row, "the row is P1's: the copy in X's library");
            assert.equal(row.getAttribute("data-wv-cb-copies"), String(P1g.id), "the group's copy folded into it");
            assert.isNull(row.querySelector(".wv-refs-libbadge"), "in X's library: no badge");
            // MJT 2026-11-21: "the 'also in' information should be in a distinct format from the
            // rest of the citation" -- a line of its own under it, one chip a library with its badge.
            const line = row.querySelector(".wv-cb-libs");
            assert.ok(line, "an \"also in\" line");
            assert.isNull(row.querySelector(".wv-cb-text .wv-cb-libs, .wv-cb-text .wv-cb-lib"), "not inside the citation's text (whose 2 lines may be cut)");
            {
                // Level with the text, under it: the row's second line, its start the text's.
                const tR0 = row.querySelector(".wv-cb-text").getBoundingClientRect(), lR0 = line.getBoundingClientRect();
                assert.approximately(lR0.left, tR0.left, 0.5, "the line starts where the text does");
            }
            assert.equal(line.querySelector(".wv-cb-libs-label").textContent, "Also in");
            const chips = Array.from(line.querySelectorAll(".wv-cb-lib"));
            assert.equal(chips.length, 1, "one chip: the group");
            assert.equal(chips[0].querySelector(".wv-cb-lib-name").textContent, Zotero.Libraries.getName(group.libraryID));
            assert.equal(chips[0].getAttribute("data-wv-cb-lib"), String(group.libraryID));
            assert.ok(chips[0].querySelector('svg[data-wv-lib="group"]'), "the group's badge in the chip");
            assert.include(chips[0].getAttribute("title"), Zotero.Libraries.getName(group.libraryID), "its tooltip names it");
            assert.notEqual(win.getComputedStyle(chips[0]).backgroundColor, win.getComputedStyle(row).backgroundColor, "a chip, set off from the row");
            const tR = row.querySelector(".wv-cb-text").getBoundingClientRect(), lR = line.getBoundingClientRect();
            assert.isAtLeast(lR.top, tR.bottom - 0.5, "under the citation, not beside it");
        }
        finally {
            await wvT.erase(P1gpdf, P1g);
            await wv._wvRefsFlush();
        }
        assert.ok(await wvT.waitFor(() => !wv._wvCbIx.recs.has(P1gpdf.id), 5000, 50), "the copy's record dropped");
    });

    // Review of M1 (2026-11-21): "Show N more" added the next page from the list as it was
    // computed again meanwhile (a pass running), after rows drawn from the old one.
    it("Show more while the list moved under it: the rows are one list's -- none twice, none left out", async function () {
        wvT.method("_wvCbWorksOf");
        const user = Zotero.Libraries.userLibraryID;
        const C2 = await article({ title: "WV-TEST a work cited by sixty papers", date: "1995", _first: "Sixty" });
        made.push(C2);
        const reals = [];
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 61; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = user;
                it.setField("title", "WV-TEST paging citing paper " + String(i).padStart(3, "0"));
                it.setField("date", String(2000 + i));
                it.setCreators([{ creatorType: "author", lastName: "Pager", firstName: "A." }]);
                await it.save();
                reals.push(it);
            }
        });
        made.push(...reals);
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew();
        L.wvRefIndexPut(rix, { id: C2.id, lib: user, title: C2.getField("title"), date: "1995", first: "Sixty" });
        for (const it of reals) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: "Pager" });
        const ix = L.wvCbIndexNew();
        const ATT = 1600000000;
        // Sixty of them cite C2; the sixty-first, the newest, only once the first page is drawn.
        for (let i = 0; i < 60; i++) L.wvCbPut(ix, ATT + i, { s: "ft:1:1", src: "ft", p: reals[i].id, l: user, g: 1, c: [[0, C2.id]] });
        let was = null;
        try {
            was = await seed(ix, rix);
            await win.ZoteroPane.selectItem(C2.id);
            // The index swapped by hand: its redraw asked for, as Weavero asks for one when it
            // moves the index itself. With C2 selected already (Zotero 10 selects a single added
            // item at once) selecting it again draws nothing, and the rows were the item's before
            // (red once, Zotero 10, 2026-12-03).
            wv._wvCbSecRefreshAll();
            if (!(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 50, 15000, 100))) {
                const s = libSec(), row = libRows()[0];
                assert.fail("50 rows first (" + JSON.stringify({ rows: libRows().length, C2: C2.id, selected: win.ZoteroPane.getSelectedItems().map(i => i.id),
                    item: s && s.item && s.item.id, hidden: s && s.hidden, firstRow: row && row.getAttribute("data-wv-cb-item") }) + ")");
            }
            assert.equal(libSec().querySelector(".wv-cb-more").textContent, "Show 10 more");
            L.wvCbPut(ix, ATT + 60, { s: "ft:1:1", src: "ft", p: reals[60].id, l: user, g: 1, c: [[0, C2.id]] });
            // What Remove Built Data leaves behind (_wvCbReset's hold, released): a drawn list
            // still redraws. The hold's name was once a method's too, and no redraw came after it.
            wv._wvCbHold = null;
            libSec().querySelector(".wv-cb-more").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            const want = wv._wvCbWorksOf(C2).map(w => w.ids[0]);
            assert.lengthOf(want, 61, "the list now");
            assert.deepEqual(libRows().map(r => Number(r.getAttribute("data-wv-cb-item"))), want, "every row of the list now, once each, in its order");
            assert.notOk(libSec().querySelector(".wv-cb-more"), "nothing left to show");
            // And back: "Show Less" in the head, which stays in view over the list (connless143, MJT 2026-12-25 23:11).
            const head = libSec().querySelector("collapsible-section > .head"), less = () => head.querySelector(":scope > .wv-sh-less"), top = () => head.getBoundingClientRect().top;
            assert.equal(less() && less().textContent, "Show Less");
            assert.isTrue(!!(less().compareDocumentPosition(head.querySelector(".wv-lf-sortbox")) & 4), "before the sort");
            libRows()[58].scrollIntoView({ block: "center" });
            await wvT.sleep(200);   // fixed-wait: the pinned head is the layout's; the scroll's own listeners run meanwhile.
            const at = top();
            less().focus({ preventScroll: true });
            less().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.lengthOf(libRows(), 50, "the first fifty");
            assert.equal(libSec().querySelector(".wv-cb-more").textContent, "Show 11 more");
            assert.approximately(top(), at, 1, "the head stays where it is");
            assert.isAtLeast(libRows()[0].getBoundingClientRect().bottom, head.getBoundingClientRect().bottom, "the list from its first row");
            assert.isNull(less(), "and none while it is short");
            assert.isTrue(win.document.activeElement === head, "the keyboard is on the head");
            assert.isTrue(libSec().querySelector("collapsible-section").open, "not folded");
        }
        finally {
            if (was) await unseed(was);
            try { await win.ZoteroPane.selectItem(Y.id); } catch (e) {}
        }
    });

    // The rows that could not be drawn took the 40 places of each step again and again, with a whole redraw each time.
    it("put in the order of the relevance while a library is not loaded: a few drawings, not one after the other until it is; then the rows come", async function () {
        this.timeout(90000);
        for (const m of ["_wvFdRank", "_wvFdRankHad", "_wvLfSetSort", "_wvCbSecRedraw", "_wvFdOn"]) wvT.method(m);
        const user = Zotero.Libraries.userLibraryID, onWas = wv._wvFdOn();
        const C4 = await article({ title: "WV-TEST a work cited by papers not loaded", date: "1996", _first: "Sixtytwo" });
        made.push(C4);
        const reals = [];
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 60; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = user;
                it.setField("title", "WV-TEST turning citing paper " + String(i).padStart(3, "0"));
                it.setField("date", String(2000 + i));
                it.setCreators([{ creatorType: "author", lastName: "Pager", firstName: "C." }]);
                await it.save();
                reals.push(it);
            }
        });
        made.push(...reals);
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew(), ix = L.wvCbIndexNew();
        L.wvRefIndexPut(rix, { id: C4.id, lib: user, title: C4.getField("title"), date: "1996", first: "Sixtytwo" });
        for (const it of reals) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: "Pager" });
        for (let i = 0; i < 60; i++) L.wvCbPut(ix, 1700000000 + i, { s: "ft:1:1", src: "ft", p: reals[i].id, l: user, g: 1, c: [[0, C4.id]] });
        // The five newest are there; the others in a library Zotero is still loading.
        const late = new Set(reals.slice(0, 55).map((it) => it.id));
        const I = /** @type {any} */ (Zotero.Items), lib = /** @type {any} */ (Zotero.Libraries.get(user));
        const ownGet = Object.prototype.hasOwnProperty.call(I, "get"), origGet = I.get;
        const ownWait = Object.prototype.hasOwnProperty.call(lib, "waitForDataLoad"), origWait = lib.waitForDataLoad;
        let was = null, unloaded = false, loaded = () => {}, scored = false, giveScores = () => {}, n = 0;
        const load = new Promise((r) => { loaded = () => { unloaded = false; r(undefined); }; });
        const scores = new Promise((r) => { giveScores = () => { scored = true; r(true); }; });
        const redraw = wv._wvCbSecRedraw;
        try {
            Zotero.Prefs.set("weavero.enableFeeds", true);
            assert.ok(await wvT.waitFor(() => wv._wvFdOn(), 15000, 20), "fixture: Rank by Relevance on");
            was = await seed(ix, rix);
            I.get = function (ids) {
                if (unloaded && (Array.isArray(ids) ? ids : [ids]).some((id) => late.has(id))) throw new (/** @type {any} */ (Zotero).Exception.UnloadedDataException)("not yet loaded");
                return origGet.apply(this, arguments);
            };
            lib.waitForDataLoad = () => load;
            wv._wvFdRankHad = (k) => (scored ? { g: "wv", score: Number(String(k).replace(/\D/g, "")) % 97, lack: false } : null);
            wv._wvFdRank = () => scores;
            wv._wvCbSecRedraw = function (...a) { n++; return redraw.apply(this, a); };
            await win.ZoteroPane.selectItem(C4.id);
            unloaded = true;
            wv._wvLfSetSort("citedBy", "relevance:desc");
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 5, 15000, 50), "fixture: the five that are there (" + libRows().length + ")");
            await wvT.sleep(1500);   // fixed-wait: what the start of the list still draws, and the wait before the scores are asked for
            n = 0;
            giveScores();
            await wvT.sleep(1500);   // fixed-wait: it went on for as long as the library loaded
            assert.isAbove(n, 0, "fixture: put in order");
            assert.isBelow(n, 10, "a few drawings");
            loaded();
            assert.ok(await wvT.waitFor(() => libRows().length === 50, 15000, 50), "loaded: the page is whole (" + libRows().length + ")");
        }
        finally {
            loaded(); giveScores();
            delete wv._wvFdRank; delete wv._wvFdRankHad; delete wv._wvCbSecRedraw;
            if (ownGet) I.get = origGet; else delete I.get;
            if (ownWait) lib.waitForDataLoad = origWait; else delete lib.waitForDataLoad;
            wv._wvLfSetSort("citedBy", "year:desc");
            Zotero.Prefs.clear("weavero.listSort.citedBy");
            Zotero.Prefs.set("weavero.enableFeeds", onWas);
            if (was) await unseed(was);
        }
    });

    // Merge review 2026-12-04 (trial1202): "Show N more" wrote the section's drawn signature
    // even when a row of its page was left out because its library's items were not loaded
    // yet (citedby-6: _wvCbSecRow, draw.unloaded). The redraw that follows the library's load
    // then found the signature unchanged and drew nothing: the row never came. The first
    // drawing already leaves the signature off in that case; Show more now does the same.
    it("Show more meets a row whose library is not loaded yet: once it is, the row comes", async function () {
        this.timeout(60000);
        for (const m of ["_wvCbWorksOf", "_wvCbSecShowMore", "_wvRefsLibLoad"]) wvT.method(m);
        const user = Zotero.Libraries.userLibraryID;
        const C3 = await article({ title: "WV-TEST a work cited by sixty papers, one not loaded", date: "1996", _first: "Sixtyone" });
        made.push(C3);
        const reals = [];
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 60; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = user;
                it.setField("title", "WV-TEST unloaded-page citing paper " + String(i).padStart(3, "0"));
                it.setField("date", String(2000 + i));
                it.setCreators([{ creatorType: "author", lastName: "Pager", firstName: "B." }]);
                await it.save();
                reals.push(it);
            }
        });
        made.push(...reals);
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew();
        L.wvRefIndexPut(rix, { id: C3.id, lib: user, title: C3.getField("title"), date: "1996", first: "Sixtyone" });
        for (const it of reals) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: "Pager" });
        const ix = L.wvCbIndexNew();
        const ATT = 1700000000;
        for (let i = 0; i < 60; i++) L.wvCbPut(ix, ATT + i, { s: "ft:1:1", src: "ft", p: reals[i].id, l: user, g: 1, c: [[0, C3.id]] });
        // The oldest citing paper -- the second page's last row -- held in a library whose
        // items Zotero has not loaded: Zotero.Items.get throws for it (UnloadedDataException)
        // until the library's waitForDataLoad, stubbed (nothing is read or written).
        const late = reals[0];
        const I = /** @type {any} */ (Zotero.Items);
        const ownGet = Object.prototype.hasOwnProperty.call(I, "get");
        const origGet = I.get;
        const lib = /** @type {any} */ (Zotero.Libraries.get(user));
        const ownWait = Object.prototype.hasOwnProperty.call(lib, "waitForDataLoad");
        const origWait = lib.waitForDataLoad;
        let unloaded = false, waited = 0;
        let was = null;
        try {
            was = await seed(ix, rix);
            await win.ZoteroPane.selectItem(C3.id);
            wv._wvCbSecRefreshAll();
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 50, 15000, 100), "fixture: 50 rows first (" + libRows().length + ")");
            I.get = function (ids) {
                const list = Array.isArray(ids) ? ids : [ids];
                if (unloaded && list.some((id) => id === late.id)) throw new (/** @type {any} */ (Zotero).Exception.UnloadedDataException)("Item " + late.id + " not yet loaded");
                return origGet.apply(this, arguments);
            };
            lib.waitForDataLoad = async function () { waited++; unloaded = false; };
            unloaded = true;
            libSec().querySelector(".wv-cb-more").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            assert.ok(await wvT.waitFor(() => waited > 0, 3000, 20), "fixture: the row's library asked to load");
            const want = wv._wvCbWorksOf(C3).map(w => w.ids[0]);
            assert.lengthOf(want, 60, "the list");
            const ok = await wvT.waitFor(() => libRows().length === 60 || null, 8000, 50);
            assert.ok(ok, "the row left out comes once its library is loaded: " + libRows().length + " rows, the late one " + (libRows().some(r => Number(r.getAttribute("data-wv-cb-item")) === late.id) ? "there" : "missing"));
            assert.deepEqual(libRows().map(r => Number(r.getAttribute("data-wv-cb-item"))), want, "every row, once each, in the list's order");
        }
        finally {
            if (ownGet) I.get = origGet; else delete I.get;
            if (ownWait) lib.waitForDataLoad = origWait; else delete lib.waitForDataLoad;
            if (was) await unseed(was);
            try { await win.ZoteroPane.selectItem(Y.id); } catch (e) {}
        }
    });

    // Plan §0's bounds (MJT 2026-11-21: "Some papers could be cited many thousands times ...
    // prevent these cases from breaking or slowing down Zotero"): his most cited work has 1,308
    // citing PDFs; the stress fixture, 20,000.
    it("a work cited by 20,000 PDFs: its works in idle slices, its first 50 rows drawn and each next page of 100 within budget; the header counts them all", async function () {
        this.timeout(240000);
        wvT.method("_wvCbWorksOf");
        wvT.method("_wvCbSecShowMore");
        wvT.method("_wvCbWorksSteps");
        const N = 20000, REAL = 160, WORST = 1308, user = Zotero.Libraries.userLibraryID;
        // Budgets (ms): a slice of the works' computation at most the plan's 20 (best of two runs: a
        // GC may land in one); MJT's worst at once, the median of three samples (the same reason
        // -- a RELAXED criterion since 1.3.0-dev.118, see where it is measured); the drawing, a
        // sanity bound for a loaded runner, on the median of five with the layout (linux-a, 2026-12-23: 24 to 26
        // ms for 50 rows, 45 to 47 ms for 100 more). `cold`: the FIRST of the three samples, the one a user
        // gets (the works are cached per item), asserted on its own against a bound no one notices
        // (MJT 2026-12-04: "First call, own budget": 100 ms; the 20 ms stays on the median).
        // The slice on the Linux runner: 25 (MJT 2026-12-06, "Widen to 25 ms"). 16 runs on Zotero 10
        // there: 1.3.0-beta.3 mean 17.12 ms (sd 4.97, max 24), beta.2 14.25 (sd 3.62, max 21, over
        // 20 once too): a gap under one sd, the runner's noise, not a regression. Windows keeps 20.
        const BUDGET = { slice: Services.appinfo.OS === "Linux" ? 25 : 20, worst: 20, cold: 100, build: 50, page: Services.env.exists("CI") ? 120 : 60, model: 60 };   // page: 84 ms on GitHub's Windows with 2.7 s of lag (2026-12-28)
        // A page of 100 takes 1.7 to 2.5 times the 50 rows of the same run, on a quiet computer (30 to 44 ms) as in a whole suite
        // with others beside it (43 to 69 ms, 2026-12-31). So over its budget it is too slow only if it is also over 3 times
        // those 50 rows; and never over 150 ms, for a slowdown of both.
        const pageMost = (rows) => Math.min(150, Math.max(BUDGET.page, 3 * rows));
        const C = await article({ title: "WV-TEST the most cited work of the stress fixture", date: "1990", _first: "Famous" });
        made.push(C);
        // The first rows are real papers (Zotero draws their icon and title); the others are in the indexes only.
        const reals = [];
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < REAL; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = user;
                it.setField("title", "WV-TEST stress citing paper " + String(i).padStart(4, "0"));
                it.setField("date", "2099");
                it.setCreators([{ creatorType: "author", lastName: "Stress", firstName: "A." }]);
                await it.save();
                reals.push(it);
            }
        });
        made.push(...reals);
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew();
        L.wvRefIndexPut(rix, { id: C.id, lib: user, title: C.getField("title"), date: "1990", first: "Famous" });
        for (const it of reals) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: "2099", first: "Stress" });
        const ix = L.wvCbIndexNew();
        const FAKE = 1500000000;
        let twins = 0;
        for (let i = 0; i < N; i++) {
            const pid = i < REAL ? reals[i].id : FAKE + i;
            if (i >= REAL) {
                // Every tenth paper has a copy in a group (the same DOI): one row for the two.
                const twin = i % 10 === 0 && i - 1 >= REAL;
                if (twin) twins++;
                L.wvRefIndexPut(rix, { id: pid, lib: twin ? user + 100000 : user, title: "Synthetic citing paper number " + i, DOI: "10.9999/stress." + (twin ? i - 1 : i),
                    date: String(1950 + i % 140), first: "Synth" + (i % 500) });
            }
            // MJT's most cited work (1,308 citing PDFs) among them: computed at once.
            L.wvCbPut(ix, FAKE + 100000 + i, { s: "ft:1:1", src: "ft", p: pid, l: user, g: 1, c: i < WORST ? [[0, C.id], [1, FAKE + 50000]] : [[0, C.id]] });
        }
        let was = null;
        const now = () => win.performance.now();
        const timing = {};
        // Every step of a works computation timed, from outside: the instance's own
        // _wvCbWorksSteps hands the plugin its generator behind a `next` that notes how long each
        // step took (two clock reads a step; a computation is a few steps to a few dozen, of about
        // 1,000 PDFs each). Per computation: the steps, the longest and which one it is, the
        // median, their sum; and, since every computation of one item does the same work step by
        // step, the longest step of all with what THAT step took in each computation. A budget
        // missed by ONE HEAVY STEP shows that step about as long every time; a PAUSE of the engine
        // or of the machine shows it long once and short the other times, or a slice far longer
        // than its steps (1.3.0-dev.118's Linux gate: 42.3 ms at once, then a slice of 26 in
        // another run, and nothing to tell which).
        const hadOwnSteps = Object.prototype.hasOwnProperty.call(wv, "_wvCbWorksSteps");
        const realSteps = wv._wvCbWorksSteps;
        /** @type {Array<{ item: number, ms: number[] }>} */
        const stepRuns = [];
        const r2 = (x) => Math.round(x * 100) / 100;
        const runsOf = (id) => stepRuns.filter((r) => r.item === id && r.ms.length);
        const stepStat = (ms) => {
            const sorted = ms.slice().sort((a, b) => a - b);
            const max = sorted[sorted.length - 1];
            return { n: ms.length, max: r2(max), at: ms.indexOf(max), med: r2(sorted[Math.floor(sorted.length / 2)]), sum: r2(ms.reduce((a, b) => a + b, 0)) };
        };
        const stepsOf = (id) => runsOf(id).map((r) => stepStat(r.ms));
        /** The longest step of all of item `id`'s computations, and that same step in each of them. */
        const longestOf = (id) => {
            const runs = runsOf(id);
            let at = -1, top = -1;
            for (const r of runs) r.ms.forEach((v, i) => { if (v > top) { top = v; at = i; } });
            return at < 0 ? null : { at, ms: runs.map((r) => (at < r.ms.length ? r2(r.ms[at]) : null)) };
        };
        /** The figures on the run's own log (the scaffold's) and in Zotero's, on every platform,
         *  pass or fail; and as a file beside the run's other temporary files. The line ends
         *  with "COLD CALL OVER BUDGET" when the first "at once" sample missed the budget that
         *  the median of the three met: the test passes all the same (the median is what is
         *  asserted), and every gate log shows it without reading the JSON. */
        const report = async () => {
            const cold = Array.isArray(timing.worstAll) && timing.worstAll.length ? timing.worstAll[0] : null;
            const coldOver = cold !== null && cold > BUDGET.worst && typeof timing.worst === "number" && timing.worst <= BUDGET.worst;
            timing.coldOver = coldOver;
            const line = "[wv-test] cited-by stress (ms), Zotero " + Zotero.version + " / Gecko " + Services.appinfo.platformVersion
                + ", budgets " + JSON.stringify(BUDGET) + ": " + JSON.stringify(timing, (_k, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v))
                + (coldOver ? " -- COLD CALL OVER BUDGET (the first \"at once\" sample " + r2(cold) + " ms > " + BUDGET.worst + " ms; the median, " + r2(timing.worst) + " ms, passed)" : "");
            try { Zotero.debug(line); } catch (e) {}
            try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
            // A record to compare runs, only when WV_TEST_OUT names a folder (.claude/rules/tests.md).
            try { if (Services.env.exists("WV_TEST_OUT")) await IOUtils.writeUTF8(PathUtils.join(Services.env.get("WV_TEST_OUT"), "wv-cb-stress-" + Services.appinfo.platformVersion + ".json"), JSON.stringify(timing)); } catch (e) {}
        };
        try {
            was = await seed(ix, rix);
            wv._wvCbWorksSteps = function (...args) {
                const g = realSteps.apply(this, args);
                const ms = [];
                stepRuns.push({ item: args[0] && args[0].id, ms });
                return {
                    next() { const t1 = now(); const r = g.next(); ms.push(now() - t1); return r; },
                    return(v) { return g.return(v); },
                    throw(e) { return g.throw(e); },
                    [Symbol.iterator]() { return this; },
                };
            };
            // MJT's worst: at once, within a slice's budget -- the MEDIAN of three samples, each
            // computed from nothing. It was one sample, taken right after the 20,000-record loop
            // above: 42.3 ms on the Linux headless gate of 1.3.0-dev.118, 4.3 ms for the same call
            // in the run before it, and one sample cannot say whether a pause landed in it. A call
            // that is slow two times out of three still fails; the three are printed, the first
            // one first (the cold call, the one a user gets).
            // THIS RELAXES THE CRITERION, it does not keep it (review of green118, 2026-12-02):
            // the works are cached per item and index state (cited-by.ts _wvCbWorksOf), so a
            // user gets ONE uncached computation per display, the first sample's kind, never
            // three in a row; and the three do the same work (wvCbWorksSteps keeps nothing
            // between calls), so the median only drops what the first call alone pays -- a
            // one-off pause, or a cost EVERY first computation pays (a collection its own
            // allocations trigger, a cold path). The test cannot tell these apart in one run:
            // the printed line says "COLD CALL OVER BUDGET" when the first sample missed the
            // budget and the median met it. Since 2026-12-04 (MJT, the trial1202 merge gate) the
            // first sample is ALSO asserted, against its own budget BUDGET.cold (100 ms): what a
            // user feels is checked again, on a bound a loaded runner keeps.
            let t, worst = null;
            timing.worstAll = [];
            for (let k = 0; k < 3; k++) {
                wv._wvCbWorksCache = null;
                t = now();
                worst = wv._wvCbWorksOf({ id: FAKE + 50000, libraryID: user });
                timing.worstAll.push(now() - t);
            }
            timing.worst = timing.worstAll.slice().sort((a, b) => a - b)[1];
            timing.worstSteps = stepsOf(FAKE + 50000);
            timing.worstLongest = longestOf(FAKE + 50000);
            assert.lengthOf(worst, WORST - Math.floor((WORST - 1 - REAL) / 10), "1,308 citing PDFs at once");
            // 20,000: in idle slices once the item is shown; the section comes up when they are done.
            assert.isNull(wv._wvCbWorksOf(C), "not computed at once");
            await win.ZoteroPane.selectItem(C.id);
            const done = () => wv._wvCbWorksStat && wv._wvCbWorksStat.item === C.id && wv._wvCbWorksStat.done;
            assert.ok(await wvT.waitFor(done, 30000, 50), "computed in slices: " + JSON.stringify(wv._wvCbWorksStat));
            const st1 = Object.assign({}, wv._wvCbWorksStat);
            const works = wv._wvCbWorksOf(C);
            assert.lengthOf(works, N - twins, "a row per work: " + N + " PDFs, " + twins + " of them a copy's");
            assert.deepEqual(works.slice(0, REAL).map(w => w.ids[0]), reals.map(r => r.id), "newest first, then by title");
            assert.ok(works.some(w => w.ids.length === 2), "the copies folded");
            t = now();
            assert.strictEqual(wv._wvCbWorksOf(C), works, "cached for the item and the indexes' state");
            timing.cached = now() - t;
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 50, 20000, 100), "50 rows first (" + libRows().length + ")");
            const sec = libSec();
            assert.equal(JSON.parse(sec.querySelector("collapsible-section").dataset.l10nArgs).count, N - twins, "the header counts every work");
            assert.equal(sec.querySelector(".wv-cb-more").textContent, "Show 100 more", "then a Show more row");
            // The first 50 rows, then a page of 100 more: medians of five, each from nothing (another item's
            // section drawn in between: C's rows are gone and it starts at 50 again), the browser's layout of
            // the new rows included. Until 2026-12-23 one sample of each, without it: the build kept its 50 rows
            // (since 480b58d9d a row stays while it shows the same) and timed no drawing, and the page went from
            // 29 to 47 ms while a user waited 43 then 45 to 47 ms -- the header chips' measure (refs.ts
            // _wvRefsChipsPlace) had only brought the layout inside the timed part.
            const host = sec.querySelector(".wv-cb-sec"), bodyEl = host.parentNode;
            const laidOut = () => { sec.getBoundingClientRect(); sec.querySelector(".wv-cb-list").getBoundingClientRect(); };
            const builds = [], pages = [];
            for (let k = 0; k < 5; k++) {
                wv._wvCbSecBuild(bodyEl, win.document, Y, []);
                assert.equal(libRows().length, 0, "another item's section: no row of C left");
                sec.getBoundingClientRect();
                t = now();
                wv._wvCbSecBuild(bodyEl, win.document, C, works);
                laidOut();
                builds.push(now() - t);
                assert.equal(libRows().length, 50, "50 rows again");
                const more = sec.querySelector(".wv-cb-more");
                t = now();
                more.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
                laidOut();
                pages.push(now() - t);
                assert.equal(libRows().length, 150, "a hundred more");
                assert.equal(sec.querySelector(".wv-cb-more").textContent, "Show 100 more");
            }
            const mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
            Object.assign(timing, { build: mid(builds), page: mid(pages), builds, pages });
            // One source: the search open has no funnel (list-source.ts), as Weavero's other funnels leave out a group of one value.
            wv._wvLfToggle(bodyEl, "q", true);
            assert.ok(sec.querySelector(".wv-lf-qline"), "the search line");
            assert.isNull(sec.querySelector(".wv-ls-funnel"), "nothing to choose between");
            wv._wvLfToggle(bodyEl, "q", false);
            // The one list (MJT 2026-12-23 21:08): 10,000 papers only on OpenAlex among them, all it gives without a
            // key, 75 of them newer than all of yours. What the section shows is put together anew when an answer
            // comes (`model`), then drawn within the same budgets.
            const oaSt = { state: "done", doi: "x", wid: "W1", count: 40000, read: 10000, date: "2026-12-23", next: "", rev: 1, started: true, cited: 40000, citedDate: "2026-12-23",
                failed: false, limited: false, unknown: false, pages: 50, listed: 10000, capped: true, at: Date.now(), again: false, hits: new Map(), mkey: "", matching: true,
                works: Array.from({ length: 10000 }, (_, i) => ({ id: "W77" + i, doi: "10.5555/stress-online." + i, title: "WV-TEST online stress paper " + i, year: String(i < 75 ? 2100 : 1950 + i % 140), authors: ["Ann Online"], pub: "Journal of Tests" })) };
            const hadOnlineOf = Object.prototype.hasOwnProperty.call(wv, "_wvCbOnlineOf"), realOnlineOf = wv._wvCbOnlineOf;
            const models = [], mixed = [], mixedPages = [];
            wv._wvCbOnlineOf = function (it) { return it.id === C.id ? oaSt : realOnlineOf.call(this, it); };
            try {
                for (let k = 0; k < 5; k++) {
                    wv._wvCbSecBuild(bodyEl, win.document, Y, []);
                    oaSt.rev++;
                    sec.getBoundingClientRect();
                    t = now();
                    const m = wv._wvCbModel(C, works);
                    models.push(now() - t);
                    assert.deepEqual([m.rows.length, m.yours, m.only], [N - twins + 10000, N - twins, 10000], "all of them, once");
                    t = now();
                    wv._wvCbSecBuild(bodyEl, win.document, C, works);
                    laidOut();
                    mixed.push(now() - t);
                    assert.equal(sec.querySelectorAll(".wv-cb-list [data-wv-cb-work]").length, 50, "the newest fifty are OpenAlex's");
                    const more = sec.querySelector(".wv-cb-more"), left = N - twins + 10000 - 50;
                    assert.equal(more.textContent.replace(/[\u2068\u2069]/g, "").replace(/\D+/g, " ").trim(), "100 " + left.toLocaleString("en-US").replace(/\D/g, " ") + " " + (N - twins).toLocaleString("en-US").replace(/\D/g, " "), "how many are left, and how many of yours: " + more.textContent);
                    t = now();
                    more.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
                    laidOut();
                    mixedPages.push(now() - t);
                    assert.equal(sec.querySelectorAll(".wv-cb-list [data-wv-lf-row]").length, 150, "a hundred more");
                    assert.equal(sec.querySelectorAll(".wv-cb-list [data-wv-cb-work]").length, 75, "yours after the newer ones");
                }
            }
            finally { if (hadOnlineOf) wv._wvCbOnlineOf = realOnlineOf; else delete wv._wvCbOnlineOf; }
            wv._wvCbSecBuild(bodyEl, win.document, C, works);
            Object.assign(timing, { model: mid(models), mixed: mid(mixed), mixedPage: mid(mixedPages), models, mixeds: mixed, mixedPages });
            // Once more from nothing, the item still shown: the longest slice of the better run.
            wv._wvCbWorksCache = null;
            wv._wvCbWorksStat = null;
            assert.isNull(wv._wvCbWorksOf(C));
            assert.ok(await wvT.waitFor(done, 30000, 50), "computed again: " + JSON.stringify(wv._wvCbWorksStat));
            const st2 = Object.assign({}, wv._wvCbWorksStat);
            // A window that never calls back (closed while the computation waits on it): it
            // still ends, on the sandbox clock -- never "running" for good.
            wv._wvCbWorksCache = null;
            wv._wvCbWorksStat = null;
            // Put back, never deleted: Window is a WebIDL [Global], its operations are the
            // window's OWN properties, so a delete took requestIdleCallback away for the rest
            // of the run -- Zotero's note editor and item pane threw, Zotero.crash() (every
            // spec after this one in a picked set, 2026-11-21).
            const ric = win.requestIdleCallback;
            win.requestIdleCallback = () => 0;
            try {
                assert.isNull(wv._wvCbWorksOf(C));
                assert.ok(await wvT.waitFor(done, 30000, 50), "computed without the window's idle callbacks: " + JSON.stringify(wv._wvCbWorksStat));
            }
            finally { win.requestIdleCallback = ric; }
            assert.strictEqual(typeof win.requestIdleCallback, "function", "the window's own requestIdleCallback back");
            timing.slices = [st1.slices, st2.slices];
            timing.workMs = [st1.workMs, st2.workMs];
            timing.slice = Math.min(st1.maxSliceMs, st2.maxSliceMs);
            timing.slicesMax = [st1.maxSliceMs, st2.maxSliceMs];
            assert.isAtLeast(Math.min(st1.slices, st2.slices), 3, "several slices");
        }
        finally {
            if (hadOwnSteps) wv._wvCbWorksSteps = realSteps; else delete wv._wvCbWorksSteps;
            if (was) await unseed(was);
            try { await win.ZoteroPane.selectItem(Y.id); } catch (e) {}
            // The computations of the 20,000 in order: the two sliced runs, then the one without
            // the window's idle callbacks. Printed whatever happened above, with what was measured.
            timing.steps = stepsOf(C.id);
            timing.stepLongest = longestOf(C.id);
            await report();
        }
        assert.isAtMost(timing.slice, BUDGET.slice, "the longest slice of the works of 20,000 citing PDFs: " + JSON.stringify(timing));
        assert.isAtMost(timing.worst, BUDGET.worst, "MJT's worst, 1,308 PDFs, at once, the median of " + JSON.stringify(timing.worstAll.map((x) => Math.round(x * 10) / 10)) + ": " + timing.worst.toFixed(1) + " ms");
        assert.isAtMost(timing.worstAll[0], BUDGET.cold, "MJT's worst, 1,308 PDFs, at once, the FIRST call (the one a user gets): " + timing.worstAll[0].toFixed(1) + " ms");
        assert.isAtMost(timing.build, BUDGET.build, "50 rows drawn and laid out, the median: " + timing.build.toFixed(1) + " ms");
        assert.isAtMost(timing.page, pageMost(timing.build), "a page of 100 more, drawn and laid out, the median: " + timing.page.toFixed(1) + " ms, 50 rows " + timing.build.toFixed(1) + " ms");
        assert.isAtMost(timing.model, BUDGET.model, "20,000 PDFs and 10,000 papers of OpenAlex put in one list, the median: " + timing.model.toFixed(1) + " ms");
        assert.isAtMost(timing.mixed, BUDGET.build, "the one list: 50 rows, the median: " + timing.mixed.toFixed(1) + " ms");
        assert.isAtMost(timing.mixedPage, pageMost(timing.mixed), "the one list: 100 more, the median: " + timing.mixedPage.toFixed(1) + " ms, 50 rows " + timing.mixed.toFixed(1) + " ms");
    });

    // Zotero refuses a section's redraw while its tab is hidden and does not redo it on the way
    // back (tabs.ts _wvWireOwedSections, 2026-12-03; References in refs-fulltext.spec.js).
    it("the index moved while another tab was in front: back in the library the rows are the new ones; a section out of view, and a pane Zotero draws itself, are left to Zotero", async function () {
        const ZT = win.Zotero_Tabs, user = Zotero.Libraries.userLibraryID;
        const C3 = await article({ title: "WV-TEST a work whose citers arrive meanwhile", date: "1996", _first: "Later" });
        const A = await article({ title: "WV-TEST its first citing paper", date: "2001", _first: "Aone" });
        const B = await article({ title: "WV-TEST its second citing paper", date: "2002", _first: "Btwo" });
        made.push(C3, A, B);
        await wv._wvRefsFlush();
        const rix = L.wvRefIndexNew();
        for (const it of [C3, A, B]) L.wvRefIndexPut(rix, { id: it.id, lib: user, title: it.getField("title"), date: it.getField("date"), first: "X" });
        const ix = L.wvCbIndexNew();
        const ATT = 1700000000;
        const cite = (n, it) => L.wvCbPut(ix, ATT + n, { s: "ft:1:1", src: "ft", p: it.id, l: user, g: 1, c: [[0, C3.id]] });
        const moved = () => { wv._wvCbWorksCache = null; wv._wvCbSecRefreshAll(); };
        const rowIDs = () => libRows().map(r => Number(r.getAttribute("data-wv-cb-item"))).sort((a, b) => a - b);
        const held = () => { const s = libSec(), d = libDet(); return JSON.stringify({ rows: rowIDs(), hidden: s && s.hidden, skip: s && s.skipRender, sync: s && s._syncRenderPending, async: s && s._asyncRenderPending, pane: d && d._pendingRender }); };
        let was = null;
        let reader = null, det = null, own = null;
        const seenAgain = () => { if (!det || !Object.prototype.hasOwnProperty.call(det, "isPaneVisible")) return; if (own) Object.defineProperty(det, "isPaneVisible", own); else delete det.isPaneVisible; };
        const toReader = async () => {
            ZT.select(reader.tabID);
            assert.ok(await wvT.waitFor(() => libSec().skipRender === true, 5000, 20), "fixture: the library pane is put away");
        };
        const toLib = () => { ZT.select("zotero-pane"); return wvT.waitFor(() => libSec().skipRender === false, 5000, 20); };
        try {
            reader = await wvT.openReaderTab(Xpdf.id);
            ZT.select("zotero-pane");
            was = await seed(ix, rix);
            cite(0, A);
            await win.ZoteroPane.selectItem(Y.id);
            await win.ZoteroPane.selectItem(C3.id);
            moved();
            assert.ok(await wvT.waitFor(() => libSec() && !libSec().hidden && libRows().length === 1, 15000, 100), "fixture: one citing paper: " + (libSec() && held()));
            det = /** @type {any} */ (libDet());
            try { await det.scrollToPane(libSec().dataset.pane, "instant"); } catch (e) {}
            assert.ok(await wvT.waitFor(() => det.isPaneVisible(libSec().dataset.pane), 5000, 50), "fixture: the section in view: " + held());
            // Away, the index moves, back.
            await toReader();
            cite(1, B);
            moved();
            assert.isTrue(libSec()._syncRenderPending, "fixture: the redraw put aside: " + held());
            // No other redraw on the way back hides a missing one (the index's own work after the
            // new papers asks for one a little later; Zotero redraws a pane it marked).
            wv._wvCbSecRefreshAll = () => {};
            det._pendingRender = false;
            assert.ok(await toLib(), "back in the library");
            assert.ok(await wvT.waitFor(() => rowIDs().length === 2, 5000, 50), "both citing papers: " + held());
            delete wv._wvCbSecRefreshAll;
            // Out of view: owed still, Zotero draws it at the scroll that shows it.
            await toReader();
            L.wvCbDrop(ix, ATT + 1);
            moved();
            own = Object.getOwnPropertyDescriptor(det, "isPaneVisible");   // pane-lock.ts wraps it on the pane
            det.isPaneVisible = () => false;
            assert.ok(await toLib(), "back again");
            assert.isTrue(libSec()._syncRenderPending || libSec()._asyncRenderPending, "out of view, the section still owes its redraw: " + held());
            seenAgain();
            // A pane Zotero draws itself on the way back: Weavero adds nothing.
            await toReader();
            let drew = 0;
            wv._wvOwedSectionsDraw = () => { drew++; };
            det._pendingRender = true;
            assert.ok(await toLib(), "back once more");
            assert.strictEqual(drew, 0, "left to Zotero's own render");
        }
        finally {
            delete wv._wvCbSecRefreshAll;
            delete wv._wvOwedSectionsDraw;
            seenAgain();
            if (was) await unseed(was);
            try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
            await wvT.waitFor(() => !ZT._tabs.some(t => reader && t.id === reader.tabID), 5000, 50);
            ZT.select("zotero-pane");
            try { await win.ZoteroPane.selectItem(Y.id); } catch (e) {}
        }
    });

    it("a window opened later draws what Zotero held back too", async function () {
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second main window");
        try {
            const on = () => { const C = w.customElements.get("item-details"); return !!C && L.wvWrapLayers(C.prototype, "_handleTabSelect").some(l => l.layer === "owedSections"); };
            assert.ok(await wvT.waitFor(on, 8000, 100), "the layer is on that window's item pane");
        }
        finally {
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
        }
    });

    /** The library pane's way to the citation (MJT 2026-12-20 ~16:59, "Click selects"): a row's click
     *  selects it and opens nothing; its ⋯ menu's "Go to the Reference in …" opens the citing paper at
     *  its reference to the item -- what the click did until then. */
    async function goToFromMenu(row) {
        row.querySelector(".wv-cb-text").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        assert.equal(row.getAttribute("data-wv-refs-sel"), "true", "the click selects the row");
        const m = await wvT.menuOpen(win, () => win.document.getElementById("wv-refs-menu"),
            () => row.querySelector(".wv-refs-mark").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 })));
        assert.ok(m, "the row's menu, from its dot: " + wvT.menuSaid);
        const go = m.querySelector(':scope > menuitem[data-wv-refs-act="goto"]');
        assert.ok(go, "its Go to the Reference in …");
        go.doCommand();
        try { m.hidePopup(); } catch (e) {}
    }

    it("the row's ⋯ menu, Go to the Reference in …: the citing paper at its reference to the item, the entry marked", async function () {
        if (!sdtThere()) this.skip();   // the entry is found in the reader's structure data: none in this Zotero (the PDF opens, unmarked)
        await win.ZoteroPane.selectItem(X.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 2, 15000, 100), "X's rows");
        const row = libRows().find(r => Number(r.getAttribute("data-wv-cb-item")) === P1.id);
        await goToFromMenu(row);
        const reader = await wvT.waitFor(() => Zotero.Reader._readers.find(r => r.itemID === P1pdf.id && r._window === win), 20000, 100);
        assert.ok(reader, "P1's PDF opened in a tab");
        assert.ok(await wvT.waitFor(() => win.Zotero_Tabs.selectedID === reader.tabID, 10000, 100), "and selected");
        const pv = await wvT.waitFor(() => { try { const v = Cu.waiveXrays(reader._internalReader)._primaryView; return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 ? v : null; } catch (e) { return null; } }, 30000);
        assert.ok(pv, "its view");
        const mark = await wvT.waitFor(() => pv._iframeWindow.document.querySelector(".pdfViewer > .wv-refs-entryhl"), 20000, 100);
        assert.ok(mark, "the entry marked");
        // In view: its first box inside the view's container (whether pdf.js calls page 1 or 2
        // the current one depends on the view's height -- the entry is near the top of page 2).
        const doc = pv._iframeWindow.document;
        const inView = () => {
            const b = doc.querySelector(".wv-refs-entryhl-box"), cont = doc.getElementById("viewerContainer");
            if (!b || !cont) return false;
            const r = b.getBoundingClientRect(), c = cont.getBoundingClientRect();
            return r.top >= c.top - 1 && r.bottom <= c.bottom + 1;
        };
        assert.ok(await wvT.waitFor(inView, 5000, 50), "the entry in view");
        wvT.closeReaderTab(reader);
        await wvT.sleep(300);
        win.Zotero_Tabs.select("zotero-pane");
    });

    // Zotero 10, the citing PDF open only in a reader window: the row's Go to (its click until MJT's
    // "Click selects", 2026-12-20) reaches that
    // window (open-state.ts, question 1) and lands there as in a tab -- the entry marked, in
    // view, no tab added. It only brought the window forward until review 2026-12-06
    // (cited-by.ts _wvCbOpenAt, open-state.ts _wvOpenReaderAt). Zotero 11: retired
    // (NATIVE_RETIRED), it has no reader windows.
    it("Zotero 10: the citing paper open in a reader window: Go to the Reference in … lands there, the entry marked", async function () {
        if (!sdtThere()) this.skip();   // the entry is found in the reader's structure data: none in this Zotero (the PDF opens, unmarked)
        const tabOfP1 = () => win.Zotero_Tabs._tabs.find(t => t && t.data && t.data.itemID === P1pdf.id) || null;
        const open = tabOfP1();
        if (open) win.Zotero_Tabs.close(open.id);
        assert.ok(await wvT.waitFor(() => !tabOfP1(), 5000, 50), "fixture: no tab of P1's PDF");
        wvT.purgeDeadReaders();
        const before = new Set(Zotero.Reader._readers);
        await Zotero.Reader.open(P1pdf.id, null, { openInWindow: true });
        const r = await wvT.waitFor(() => Zotero.Reader._readers.find(x => !before.has(x) && x.itemID === P1pdf.id && x._window && !x._window.Zotero_Tabs) || null, 20000, 100);
        assert.ok(r, "fixture: P1's PDF in a reader window");
        const rw = r._window;
        try {
            const pv = await wvT.waitFor(() => { try { const v = Cu.waiveXrays(r._internalReader)._primaryView; return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 2 ? v : null; } catch (e) { return null; } }, 30000);
            assert.ok(pv, "fixture: its view");
            const doc = pv._iframeWindow.document;
            assert.notOk(doc.querySelector(".pdfViewer > .wv-refs-entryhl"), "fixture: no entry marked yet");
            win.focus();
            await win.ZoteroPane.selectItem(X.id);
            assert.ok(await wvT.waitFor(() => libRows().length === 2, 15000, 100), "X's rows");
            const row = libRows().find(x => Number(x.getAttribute("data-wv-cb-item")) === P1.id);
            assert.ok(row, "fixture: P1's row");
            const nTabs = win.Zotero_Tabs._tabs.length;
            await goToFromMenu(row);
            const mark = await wvT.waitFor(() => doc.querySelector(".pdfViewer > .wv-refs-entryhl"), 20000, 100);
            assert.ok(mark, "the entry marked in the reader window");
            const inView = () => {
                const b = doc.querySelector(".wv-refs-entryhl-box"), cont = doc.getElementById("viewerContainer");
                if (!b || !cont) return false;
                const a = b.getBoundingClientRect(), c = cont.getBoundingClientRect();
                return a.top >= c.top - 1 && a.bottom <= c.bottom + 1;
            };
            assert.ok(await wvT.waitFor(inView, 5000, 50), "the entry in view");
            assert.equal(win.Zotero_Tabs._tabs.length, nTabs, "no tab added in the main window");
            assert.notOk(tabOfP1(), "the PDF not opened in a tab");
        }
        finally {
            // As open-state.spec.js's reader-window test: let reader.xhtml load, close it,
            // wait for the close, drop a dead ReaderWindow (Reader.open would reuse it).
            const loaded = () => { try { return rw.document.documentElement.getAttribute("windowtype") === "zotero:reader" && rw.document.readyState === "complete"; } catch (e) { return false; } };
            await wvT.waitFor(() => rw.closed || loaded() || null, 20000, 100);
            try { if (!rw.closed) rw.close(); } catch (e) {}
            await wvT.waitFor(() => rw.closed || null, 10000, 100);
            wvT.purgeDeadReaders();
            win.focus();
            win.Zotero_Tabs.select("zotero-pane");
        }
    });

    it("the reader's item pane: the paper open in a tab shows who cites it, with Split there", async function () {
        const reader = await wvT.openReaderTab(Xpdf.id);
        assert.ok(reader, "X's PDF opened");
        const cpWas = !!win.ZoteroContextPane.collapsed;
        try {
            win.Zotero_Tabs.select(reader.tabID);
            win.ZoteroContextPane.collapsed = false;
            const det = () => win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + reader.tabID + '"]');
            const sec = () => { const d = det(); return d ? /** @type {any} */ (d.querySelector('item-pane-custom-section[data-pane$="weavero-citedby"]')) : null; };
            const rows = () => { const s = sec(); return s ? Array.from(s.querySelectorAll(".wv-cb-row")) : []; };
            const d = await wvT.waitFor(() => det(), 10000, 100);
            assert.ok(d, "the reader tab's item pane");
            assert.ok(await wvT.waitFor(() => sec() && !sec().hidden, 10000, 100), "the Cited by section in it");
            try { await d.scrollToPane(wv._wvCbSecKey, "instant"); } catch (e) {}
            assert.ok(await wvT.waitFor(() => rows().length === 2, 10000, 100), "X's two citing papers (" + rows().length + ")");
            assert.deepEqual(Array.from(rows()[0].querySelectorAll(".wv-refs-btn")).map(b => b.getAttribute("data-wv-cb-act")), ["tab", "split", "window"], "Split beside this paper, before Window");
        }
        finally {
            try { win.ZoteroContextPane.collapsed = cpWas; } catch (e) {}
            wvT.closeReaderTab(reader);
            await wvT.sleep(300);
            win.Zotero_Tabs.select("zotero-pane");
        }
    });

    it("the setting: off, the section goes and no pass runs; on, it comes back", async function () {
        await win.ZoteroPane.selectItem(Y.id);
        assert.ok(await wvT.waitFor(() => libRows().length === 2, 15000, 100), "fixture: Y's rows");
        await wvT.withPref("weavero.referencesCitedBy", false, async () => {
            assert.ok(await wvT.waitFor(() => !wv._wvCbSecKey && !libSec(), 8000, 100), "the section unregistered");
            assert.isFalse(wv._wvCbOn());
            const st0 = wv._wvCbStats().passes;
            await wv._wvCbPass("spec-off");
            assert.equal(wv._wvCbStats().passes, st0, "no pass while off");
        });
        assert.ok(await wvT.waitFor(() => libSec() && libRows().length === 2, 15000, 100), "back with its rows");
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
    });

    it("a citing PDF erased leaves the index at once", async function () {
        const pdf = P3pdf;
        await pdf.eraseTx();
        assert.ok(await wvT.waitFor(() => !wv._wvCbIx.recs.has(pdf.id), 5000, 50), "P3's record dropped");
        assert.deepEqual(citers(Y), [P1pdf.id], "Y: P1 alone now");
    });

    // The spec's own seeded indexes never reach the disk (seed() above; red 2026-12-21). Without
    // seed()'s hold this fails every time: the flush made due here writes the fixture's records
    // over the real shards and marks them clean, and the real flush after it has nothing to write.
    it("a flush that comes due while a seeded index is in writes none of it: the shards on disk keep the real records", async function () {
        this.timeout(30000);
        const FAKE = 1800000000;
        const user = Zotero.Libraries.userLibraryID;
        const ix = L.wvCbIndexNew();
        for (let i = 0; i < 64; i++) L.wvCbPut(ix, FAKE + i, { s: "ft:1:1", src: "ft", p: X.id, l: user, g: 1, c: [[0, Y.id]] });
        const was = await seed(ix, L.wvRefIndexNew());
        try {
            // Every shard of the seeded records dirty, as the timer armed by a change would find
            // them, and that timer due at once.
            for (let i = 0; i < 64; i++) wv._wvCbDirty(FAKE + i);
            try { L.wvClearTimeout(wv._wvCbFlushT); } catch (e) {}
            wv._wvCbFlushT = null;
            wv._wvCbFlushArm(0);
            assert.ok(await wvT.waitFor(() => !wv._wvCbFlushT, 5000, 20), "fixture: the flush timer fired");
        }
        finally { await unseed(was); }
        const onDisk = new Set();
        for (const f of (await IOUtils.getChildren(cbDir())).filter(p => /shard-\d\d\.json$/.test(p))) {
            for (const k of Object.keys(JSON.parse(await IOUtils.readUTF8(f)).recs || {})) onDisk.add(Number(k));
        }
        assert.deepEqual([...onDisk].filter(id => id >= FAKE), [], "none of the seeded records on disk");
        assert.deepEqual([P1pdf.id, P2pdf.id].filter(id => !onDisk.has(id)), [], "X's citing PDFs still on disk");
    });

    it("destroy gives everything back: the section, the item observer, the timers, the index in memory; init brings them back", async function () {
        wv._wvCbDestroy();
        try {
            assert.notOk(wv._wvCbSecKey, "the section unregistered");
            assert.notOk(/** @type {any} */ (Zotero)._wvCbObsID, "the item observer gone");
            // Let go once what was still to be written is (the test before erased a PDF; 07a8cc15):
            // waited for here, so init below never starts before the drop -- in the product the
            // only caller is the plugin's end, and a new start is another instance.
            assert.ok(await wvT.waitFor(() => !wv._wvCbIx, 10000, 20), "the index dropped from memory, once what was still to be written is written");
            assert.notOk(wv._wvCbPassT, "no pass pending");
        }
        finally {
            wv._wvCbInit();
            try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        }
        assert.ok(await wvT.waitFor(() => wv._wvCbSecKey, 5000, 100), "registered again");
        assert.ok(/** @type {any} */ (Zotero)._wvCbObsID, "observing again");
        const ix = await wv._wvCbLoad();
        assert.deepEqual(L.wvCbCiters(ix, X.id).sort((a, b) => a - b), [P1pdf.id, P2pdf.id].sort((a, b) => a - b), "the index back from disk");
    });

    it("nothing written to any library over the whole spec, the shards aside (Weavero's own folder)", async function () {
        // The items this spec made since (W, W2) and the erased P3 PDF aside: the fixture's own rows unchanged.
        const now = await fingerprint();
        const keep = (s) => s.split("|").filter(p => [X, Y, P1, P2].some(it => p.startsWith(it.id + ":"))).join("|");
        assert.equal(keep(now), keep(fpBefore));
    });

    // Review of 26 Dec 2026, J19 (after the check above: it saves a paper): the row kept the old words until another paper was selected.
    it("the journal or an author of a citing paper corrected: its row says so while the section stays open", async function () {
        await win.ZoteroPane.selectItem(X.id);
        const title = P2.getField("title"), row = () => libRows().find((r) => r.textContent.includes(title)), says = (t) => () => { const r = row(); return !!r && r.textContent.includes(t); };
        assert.ok(await wvT.waitFor(row, 15000, 50), "fixture: the row");
        const journal = P2.getField("publicationTitle"), who = P2.getCreators();
        try {
            await wvT.sleep(1100);   // fixed-wait: an item's change date counts in seconds
            P2.setField("publicationTitle", "WV-TEST Corrected Journal"); await P2.saveTx();
            await wvT.waitFor(says("WV-TEST Corrected Journal"), 8000, 50);
            assert.isTrue(says("WV-TEST Corrected Journal")(), "the journal: " + (row() || {}).textContent);
            await wvT.sleep(1100);   // fixed-wait: the same
            P2.setCreators([{ firstName: "Mette-Jane", lastName: "Thoranel", creatorType: "author" }]); await P2.saveTx();
            await wvT.waitFor(says("Thoranel"), 8000, 50);
            assert.isTrue(says("Thoranel")(), "the author: " + (row() || {}).textContent);
        }
        finally { P2.setField("publicationTitle", journal); P2.setCreators(who); await P2.saveTx(); }
    });
});

describe("Weavero — Cited by: the researchers' counts, one list read again meanwhile", function () {
    this.timeout(20000);
    it("a list written again while they are read: its new count comes", async () => {
        const wv = wvT.plugin();
        for (const m of ["_wvCbOaRecord", "_wvCbOaBuild", "_wvCbOaKey"]) wvT.method(m);
        const DOI = "10.5555/wv-test-oa-again", names = ["_wvPeopleLoad", "_wvCbSecRefreshAll"], own = names.filter((k) => Object.prototype.hasOwnProperty.call(wv, k)), was = Object.fromEntries(names.map((k) => [k, wv[k]]));
        const mem = wv._wvPpCacheMem || (wv._wvPpCacheMem = new Map());
        const list = (cited) => ({ works: [{ doi: DOI, cited }], fetched: "2026-12-20T10:00:00Z" });
        const next = () => { wv._wvPpCacheGen = (wv._wvPpCacheGen || 0) + 1; };
        let ends = 0, again = false;
        wv._wvPeopleLoad = async () => [{ id: "wv-oa-1" }, { id: "wv-oa-2" }];
        wv._wvCbSecRefreshAll = () => { ends++; };
        try {
            mem.set("wv-oa-1", list(4));
            // The first researcher, read already, is refreshed while the second is read.
            mem.set("wv-oa-2", { get works() { if (!again) { again = true; mem.set("wv-oa-1", list(9)); next(); } return []; } });
            next();
            wv._wvCbOaRecord(DOI);
            assert.ok(await wvT.waitFor(() => again && ends > 0, 5000, 20), "read once");
            const cited = () => { const r = wv._wvCbOaRecord(DOI); return r && r.cited; };
            assert.ok(await wvT.waitFor(() => cited() === 9, 3000, 20), "the new count: " + cited());
        }
        finally {
            for (const k of names) { if (own.includes(k)) wv[k] = was[k]; else delete wv[k]; }
            mem.delete("wv-oa-1"); mem.delete("wv-oa-2");
            next();
        }
    });
});
