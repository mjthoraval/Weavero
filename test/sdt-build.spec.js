/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// "Build Zotero's structure data for all PDFs" (citations M5, MJT 2026-11-21: "let Zotero build the
// full index, same as if all PDF files where opened in Zotero ... The option should be off by
// default, and get a proper warning when activated regarding the costs."). modules/sdt-build.ts:
// a Settings option under References, OFF by default, offered where Zotero has Zotero.SDT.ensure;
// on, it first counts THIS library and shows the costs (lib/sdt-build.ts's measured model); the run
// builds one PDF at a time through Zotero.SDT.ensure, most recently added first, waits while a
// reader opens a PDF, while Zotero's PDF worker is busy, after a memory-pressure notice, stops at
// Pause / off / quit and starts again from what is missing; a PDF Zotero could not build is kept in
// a memo with its file's stamp and not tried again until the file changes; each PDF built is handed
// to References (it looks again) and to Cited by (it reads it again).
//
// The run's specs STUB Zotero.SDT.ensure (`_wvSbEnsure`): it records the call and writes a stand-in
// `.zotero-sdt-cache` for the fixture's PDFs, so nothing real is built and the order, the pause and
// the memo can be watched. The fixture: standalone PDF attachments in the runner's own user
// library (a throwaway profile); no group library is involved.

describe("Weavero — Build Zotero's structure data for all PDFs (citations M5)", function () {
    this.timeout(180000);
    const PREF = "weavero.referencesBuildStructure", PAUSE = "weavero.referencesBuildStructurePaused", SKIP = "weavero.referencesBuildStructureSkipGroups";
    const made = [];
    const stubs = [];
    let wv, L, proto;

    const stub = (name, fn) => { wv[name] = fn; if (!stubs.includes(name)) stubs.push(name); };
    const unstub = (name) => { delete wv[name]; const i = stubs.indexOf(name); if (i >= 0) stubs.splice(i, 1); };
    const cacheOf = (att) => PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache");
    const memoPath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "sdt-build.json");
    async function fingerprint() {
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, dateModified, synced FROM items ORDER BY itemID");
        const parts = rows.map(r => r.itemID + ":" + r.version + ":" + r.dateModified + ":" + r.synced);
        for (const t of ["itemData", "itemTags", "itemRelations", "itemNotes", "itemCreators", "collectionItems", "itemAttachments"]) {
            parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t));
        }
        return parts.join("|");
    }
    async function importPDF(name, pad, added) {
        const path = PathUtils.join(PathUtils.tempDir, name + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes() + "%" + "x".repeat(pad) + "\n");
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        try { await IOUtils.remove(path); } catch (e) {}
        if (added) { att.setField("dateAdded", added); await att.saveTx(); }
        made.push(att);
        return att;
    }
    /** The run's settings changed by a spec: the run they would schedule is the spec's to start. */
    async function quiet() {
        await wvT.sleep(150);
        try { L.wvClearTimeout(wv._wvSbT); } catch (e) {}
        wv._wvSbT = null;
    }
    async function setPrefs(on, paused) {
        Zotero.Prefs.set(PAUSE, !!paused);
        Zotero.Prefs.set(PREF, !!on);
        await quiet();
    }
    async function idle() { await wvT.waitFor(() => !wv._wvSbRunning, 60000, 20); }

    /** The fixture: four PDFs, added in an order their ids do not follow. */
    let A, B, C, D, BAD, ids, calls, gate;
    const fixtureOnly = () => stub("_wvSbList", async (p) => {
        const all = await proto._wvSbList.call(wv, p);
        return all && all.filter(c => ids.has(c.id));
    });
    const ensureStub = () => stub("_wvSbEnsure", async (id) => {
        calls.push(id);
        if (gate && gate.id === id) await gate.promise;
        if (BAD && id === BAD.id) return false;
        const att = made.find(a => a.id === id);
        if (att) await IOUtils.writeUTF8(cacheOf(att), "stand-in structure data");
        return true;
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvSbApi", "_wvSbOn", "_wvSbRun", "_wvSbList", "_wvSbCount", "_wvSbAskOn", "_wvSbWarningText", "_wvSbStatusL10n", "_wvSbEnsure", "_wvSbMemoFlush"]) wvT.method(m);
        for (const f of ["wvSbOrder", "wvSbQueue", "wvSbMemoPrune", "wvSbEstimate", "wvSbEta", "wvSbDurationRange", "wvSbBytesRange"]) if (typeof L[f] !== "function") wvT.absent("lib." + f);
        proto = Object.getPrototypeOf(wv);
        // Neither a reader nor Zotero's PDF worker (another spec's, the fixture's indexing)
        // holds the run here unless a case says so.
        stub("_wvSbReaders", () => []);
        stub("_wvSbWorkerBusy", () => false);
        // The user away (the runner's real idle time is MJT's own input): the idle gate
        // has its own spec, sdt-build-priority.spec.js.
        stub("_wvSbIdleMs", () => 1e9);
        stub("_wvCbOn", () => true);
        stub("_wvCbPass", async (why, list) => { cbPasses.push({ why, list: list ? list.slice() : null }); });
        stub("_wvRefsLibRecheck", (id) => { rechecks.push(id); });
        wv._wvSbTuneO = { gap: 5, poll: 30, readerQuiet: 0, pressure: 0 };
    });
    let cbPasses = [], rechecks = [];

    after(async function () {
        if (gate && gate.release) gate.release();
        gate = null;
        try { Zotero.Prefs.set(PREF, false); Zotero.Prefs.set(PAUSE, false); } catch (e) {}
        await quiet();
        try { wv._wvSbWakeAll(); } catch (e) {}
        await idle();
        try { Zotero.Prefs.clear(PREF); Zotero.Prefs.clear(PAUSE); } catch (e) {}
        try { if (Zotero.Prefs.get(SKIP) !== undefined) Zotero.Prefs.set(SKIP, ""); } catch (e) {}
        for (const s of stubs.slice()) unstub(s);
        delete wv._wvSbTuneO;
        await wvT.erase(...made.slice().reverse());
        wv._wvSbMemo = null; wv._wvSbMemoIsDirty = false;
        try { await IOUtils.remove(memoPath(), { ignoreAbsent: true }); } catch (e) {}
        try { L.wvClearTimeout(wv._wvSbCbT); } catch (e) {}
        wv._wvSbCbT = null; wv._wvSbCbIds = null; wv._wvSbStO = null;
    });

    // ---- pure -------------------------------------------------------------------------------

    it("the order is newest first (dateAdded, then the later id), the queue skips what has a cache, no file, a skipped library, and a failure on the SAME file", function () {
        const c = (id, added, extra) => Object.assign({ id, lib: 1, key: "K" + id, added, bytes: 100, pages: 1, has: false, stamp: "100:" + id }, extra || {});
        assert.deepEqual(L.wvSbOrder([c(1, "2026-01-01 00:00:00"), c(2, "2026-02-01 00:00:00"), c(3, "2026-02-01 00:00:00")]).map(x => x.id), [3, 2, 1]);
        const cands = [c(1, "2026-01-01 00:00:00"), c(2, "2026-03-01 00:00:00", { has: true }), c(3, "2026-05-01 00:00:00", { bytes: 0 }),
            c(4, "2026-04-01 00:00:00", { lib: 7 }), c(5, "2026-02-01 00:00:00"), c(6, "2026-06-01 00:00:00"), c(7, "2025-01-01 00:00:00")];
        const failed = { "1/K5": "100:5", "1/K7": "an older file" };
        assert.deepEqual(L.wvSbQueue(cands, failed, [7]).map(x => x.id), [6, 1, 7],
            "6 newest; 2 has its cache; 3 has no file; 4 in a skipped library; 5 failed on this file; 7 failed on another file: tried again");
        assert.deepEqual(L.wvSbMemoPrune({ "1/K5": "100:5", "1/K7": "an older file", "1/K2": "100:2", "1/K99": "x" }, cands), { "1/K5": "100:5" },
            "the memo keeps only PDFs still there, still without a cache, on the same file");
    });

    it("the costs: the measured model per PDF (pages, else bytes), the range's ends, and the words' rounding", function () {
        const M = L.WV_SB_MODEL;
        const e = L.wvSbEstimate([{ pages: 10, bytes: 1000000 }, { pages: 0, bytes: M.bytesPerPage * 3 }]);
        assert.equal(e.pdfs, 2);
        assert.equal(e.pages, 13, "10 counted by Zotero, 3 from the second's bytes");
        assert.closeTo(e.secMid, 2 * M.sec0 + 13 * M.secPerPage, 1e-9);
        assert.closeTo(e.secLo, e.secMid * M.timeLo, 1e-9);
        assert.closeTo(e.secHi, e.secMid * M.timeHi, 1e-9);
        assert.closeTo(e.diskMid, 2 * M.cache0 + 13 * M.cachePerPage, 1e-6);
        assert.closeTo(e.diskLo, e.diskMid * M.diskLo, 1e-6);
        assert.closeTo(e.diskHi, e.diskMid * M.diskHi, 1e-6);
        // MJT's library on 2026-11-22 (work/citations-log-2026-11-21.md, M5): 6.27-11.76 h, 2.25-3.31 GB.
        assert.deepEqual(L.wvSbDurationRange(22570, 42318), { lo: 6.5, hi: 12, unit: "hours" });
        assert.deepEqual(L.wvSbBytesRange(2413800315, 3549706345), { lo: 2.2, hi: 3.3, unit: "GB" });
        assert.deepEqual(L.wvSbDurationRange(3000, 5000), { lo: 50, hi: 83, unit: "minutes" });
        assert.deepEqual(L.wvSbDurationRange(20, 40), { lo: 1, hi: 1, unit: "minutes" });
        assert.deepEqual(L.wvSbDurationRange(200000, 400000), { lo: 2.5, hi: 4.5, unit: "days" });
        assert.deepEqual(L.wvSbBytesRange(5e6, 9e6), { lo: 4.8, hi: 8.6, unit: "MB" });
        // Time left: the model's middle, scaled to the run's own pace once it has enough.
        const left = { pdfs: 100, pages: 1000 };
        const mid = 100 * M.sec0 + 1000 * M.secPerPage;
        assert.closeTo(L.wvSbEta({ pdfs: 0, pages: 0, ms: 0 }, left), mid, 1e-9);
        const done = { pdfs: 50, pages: 500, ms: 0 };
        done.ms = 2 * (50 * M.sec0 + 500 * M.secPerPage) * 1000;
        assert.closeTo(L.wvSbEta(done, left), 2 * mid, 1e-6, "twice as slow as the model: twice the time left");
        assert.equal(L.wvSbEta(done, { pdfs: 0, pages: 0 }), 0);
    });

    it("the warning states the costs it is given, every point MJT asked for", function () {
        const est = { pdfs: 18680, bytes: 60110943384, pages: 574839, secMid: 28212, secLo: 22570, secHi: 42318, diskMid: 2839765076, diskLo: 2413800315, diskHi: 3549706345 };
        const t = wv._wvSbWarningText(est);
        assert.equal(t.title, "Build the structure data of all your PDFs?");
        assert.equal(t.ok, "Build");
        const body = t.body.replace(/[⁨⁩]/g, "");
        assert.include(body, "the 18,680 PDFs that have none yet", "the PDFs without a cache");
        assert.include(body, "about 6.5–12 hours of background work", "a time range");
        assert.include(body, "only while you are not using the computer", "only while the user is away (citations M5 priority)");
        assert.include(body, "about 2.2–3.3 GB more", "a disk range");
        assert.include(body, "Nothing is synced or uploaded");
        assert.include(body, "Zotero’s own cache (.zotero-sdt-cache)");
        assert.include(body, "can be deleted at any time");
        // One line per point (MJT 2026-12-20 16:45); the longer wording is in the guide, behind "Learn more".
        for (const line of body.split(/\n+/)) assert.isBelow(line.length, 140, "one line: " + line);
        assert.equal(t.guide, "https://mjthoraval.github.io/Weavero/features/references#dialog-sdt-build");
    });

    // ---- the option, off by default ---------------------------------------------------------

    it("the option is OFF by default: the default branch says false, nothing is scheduled at start, no status line", async function () {
        const db = Services.prefs.getDefaultBranch("extensions.zotero.");
        assert.strictEqual(db.getBoolPref(PREF), false, "registered default: off");
        assert.strictEqual(db.getBoolPref(PAUSE), false);
        assert.isFalse(Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(PREF), "the runner's profile never turned it on");
        assert.isFalse(wv._wvSbOn());
        assert.isNull(wv._wvSbT || null, "no run scheduled by init");
        assert.isFalse(!!wv._wvSbRunning);
        assert.isNull(wv._wvSbStatusL10n(), "Settings shows no status line");
        // Settings: the box, with no native binding (the warning first), under References.
        const rootURI = await Zotero.Plugins.getRootURI("weavero@mjthoraval");
        const html = await (await fetch(rootURI + "prefs.html")).text();
        const frag = Zotero.getMainWindow().MozXULElement.parseXULToFragment(html);
        const cb = frag.querySelector("#wv-sdt-build");
        assert.ok(cb, "the checkbox");
        assert.isFalse(cb.hasAttribute("preference"), "never bound natively: on only through the warning");
        assert.equal(cb.closest("#wv-sdt-build-block").getAttribute("data-gated-by"), "enableReferences", "under References' own switch (the G5 Settings: the old section switches are not read)");
    });

    it("offered exactly where Zotero has Zotero.SDT.ensure (feature test; Zotero 10.0.8 has it too); without it: nothing at all", async function () {
        const SDT = /** @type {any} */ (Zotero).SDT;
        assert.equal(!!wv._wvSbApi(), !!(SDT && typeof SDT.ensure === "function"));
        stub("_wvSbApi", () => null);
        let prompted = 0;
        stub("_wvSbPrompt", async () => { prompted++; return true; });
        calls = [];
        ensureStub();
        try {
            assert.isFalse(await wv._wvSbAskOn(null), "no warning, not turned on");
            assert.equal(prompted, 0);
            Zotero.Prefs.set(PREF, true);
            await quiet();
            assert.isFalse(wv._wvSbOn(), "the pref alone does not run it");
            await wv._wvSbRun("spec");
            assert.deepEqual(calls, [], "nothing built");
            assert.isNull(wv._wvSbStatusL10n(), "no status line");
        }
        finally {
            Zotero.Prefs.set(PREF, false);
            await quiet();
            unstub("_wvSbApi"); unstub("_wvSbPrompt"); unstub("_wvSbEnsure");
        }
    });

    it("steps aside while Zotero builds them itself (zotero#6012's AutoIndex on)", async function () {
        stub("_wvSbZoteroBuilds", () => true);
        calls = [];
        ensureStub();
        try {
            Zotero.Prefs.set(PREF, true);
            await quiet();
            assert.isFalse(wv._wvSbOn());
            await wv._wvSbRun("spec");
            assert.deepEqual(calls, []);
            assert.deepEqual(wv._wvSbStatusL10n(), { id: "weavero-sdt-build-status-zotero" });
            assert.isFalse(await wv._wvSbAskOn(null));
        }
        finally {
            Zotero.Prefs.set(PREF, false);
            await quiet();
            unstub("_wvSbZoteroBuilds"); unstub("_wvSbEnsure");
        }
    });

    // ---- the fixture library: the warning's figures, then the run ---------------------------

    it("the warning's figures are this library's: the PDFs without a cache, their pages and bytes; Cancel leaves it off, Build turns it on", async function () {
        if (!wv._wvSbApi()) this.skip(); // version: Zotero without Zotero.SDT.ensure (the case above covers it)
        // Added in an order their ids do not follow: D newest, then B, A, C.
        A = await importPDF("wv-sb-a", 1000, "2026-01-03 10:00:00");
        B = await importPDF("wv-sb-b", 2000, "2026-01-04 10:00:00");
        C = await importPDF("wv-sb-c", 3000, "2026-01-02 10:00:00");
        D = await importPDF("wv-sb-d", 4000, "2026-01-05 10:00:00");
        ids = new Set([A.id, B.id, C.id, D.id]);
        // C has its structure data already (Zotero's reader opened it, say).
        await IOUtils.writeUTF8(cacheOf(C), "stand-in structure data");
        const c = await wv._wvSbCount();
        const mine = c.cands.filter(x => ids.has(x.id));
        assert.equal(mine.length, 4, "the four PDFs listed");
        assert.deepEqual(mine.filter(x => x.has).map(x => x.id), [C.id], "C has its cache");
        const sizes = {};
        for (const a of [A, B, D]) sizes[a.id] = (await IOUtils.stat(await a.getFilePathAsync())).size;
        for (const x of mine.filter(y => !y.has)) assert.equal(x.bytes, sizes[x.id], "the file's own bytes");
        const q = c.queue.filter(x => ids.has(x.id)).map(x => x.id);
        assert.deepEqual(q, [D.id, B.id, A.id], "to build: newest first, C left out");
        // The estimate is the model over exactly the queue (the whole library's queue).
        const e = L.wvSbEstimate(c.queue);
        assert.deepEqual(c.est, e);
        assert.equal(c.est.pdfs, c.cands.filter(x => !x.has && x.bytes > 0).length, "every PDF of the library without a cache");
        // The warning shown is built from these figures; Cancel: off.
        const shown = [];
        stub("_wvSbPrompt", async (_win, text) => { shown.push(text); return false; });
        assert.isFalse(await wv._wvSbAskOn(null));
        assert.equal(shown.length, 1);
        assert.strictEqual(Zotero.Prefs.get(PREF), false, "Cancel: still off");
        const body = shown[0].body.replace(/[⁨⁩]/g, "");
        assert.include(body, wv._wvSbDurText(c.est.secLo, c.est.secHi).replace(/[⁨⁩]/g, ""));
        assert.include(body, wv._wvSbSizeText(c.est.diskLo, c.est.diskHi).replace(/[⁨⁩]/g, ""));
        assert.match(body, new RegExp("\\b" + c.est.pdfs.toLocaleString("en-US") + " PDF"), "the count");
        // Build: on, not paused (the run's stand-in ensure first: no real work in this spec).
        calls = [];
        ensureStub();
        fixtureOnly();
        stub("_wvSbPrompt", async () => true);
        assert.isTrue(await wv._wvSbAskOn(null));
        await quiet();
        assert.strictEqual(Zotero.Prefs.get(PREF), true);
        assert.strictEqual(Zotero.Prefs.get(PAUSE), false);
        assert.isTrue(wv._wvSbOn());
        Zotero.Prefs.set(PREF, false);
        await quiet();
        unstub("_wvSbPrompt");
    });

    it("the run: one PDF at a time, newest first; what Zotero could not build is kept with its file's stamp and not tried again, a new file is; References and Cited by get each PDF built; nothing written to the library", async function () {
        if (!A) this.skip(); // version: the fixture needs Zotero.SDT.ensure (the case above)
        BAD = B;
        calls = []; cbPasses = []; rechecks = [];
        const fp0 = await fingerprint();
        let concurrent = 0, maxConcurrent = 0;
        const inner = wv._wvSbEnsure;
        stub("_wvSbEnsure", async (id) => { concurrent++; maxConcurrent = Math.max(maxConcurrent, concurrent); try { await wvT.sleep(20); return await inner(id); } finally { concurrent--; } });
        await setPrefs(true, false);
        await wv._wvSbRun("spec");
        assert.deepEqual(calls, [D.id, B.id, A.id], "newest first, C (a cache already) never asked");
        assert.equal(maxConcurrent, 1, "one at a time");
        assert.equal(wv._wvSbSt().state, "done");
        assert.equal(wv._wvSbSt().built, 2);
        assert.isTrue(await IOUtils.exists(cacheOf(D)));
        assert.isFalse(await IOUtils.exists(cacheOf(B)), "B failed");
        // The memo: B's library/key with its file's stamp, on disk.
        const st = await IOUtils.stat(await B.getFilePathAsync());
        const key = B.libraryID + "/" + B.key;
        assert.equal(wv._wvSbMemo.failed[key], st.size + ":" + st.lastModified);
        await wv._wvSbMemoFlush();
        const disk = JSON.parse(await IOUtils.readUTF8(memoPath()));
        assert.equal(disk.failed[key], st.size + ":" + st.lastModified, "kept in weavero/sdt-build.json");
        // References looked again at each PDF built, at once; Cited by got them at the run's end,
        // in one pass. Only the run's own pass counts: Cited by's own timers (its start, periodic,
        // "library changed" and "new PDFs" passes, armed earlier in the run of the suite) call the
        // same stub and can land inside the run -- a full gate counted 2 (Zotero 11.0-beta.14,
        // 2026-12-17; green alone and in the same order again).
        assert.deepEqual(rechecks, [D.id, A.id]);
        const runPasses = cbPasses.filter(p => p.why === "structure data built" && p.list && p.list.some(id => ids.has(id)));
        assert.equal(runPasses.length, 1, "the run's Cited by passes; all recorded: " + JSON.stringify(cbPasses.map(p => [p.why, p.list && p.list.length])));
        assert.sameMembers(runPasses[0].list, [D.id, A.id]);
        // A restart: the memo read again from disk, nothing tried again.
        wv._wvSbMemo = null;
        calls = [];
        await wv._wvSbRun("spec again");
        assert.deepEqual(calls, [], "B not retried, the others have their cache");
        // Nothing left to build: up to date; B is in the counts, not in the status line
        // (it said "every PDF has its structure data but 1" until 4 Dec 2026, from the memo
        // alone, and hid every PDF left out for another reason).
        assert.deepEqual(wv._wvSbStatusL10n(), { id: "weavero-sdt-build-status-uptodate" });
        const t = wv._wvSbTallyM.tally;
        assert.deepEqual([t.pdfs, t.have, t.failed, t.slow, t.file, t.library, t.todo], [4, 3, 1, 0, 0, 0, 0], "every PDF in one count");
        const rows = wv._wvSbStatsL10n().rows;
        assert.deepEqual(rows.map(r => r.key), ["pdfs", "built", "failed", "disk"], "on: the lines, none for a count of nothing else");
        assert.deepEqual(rows.find(r => r.key === "failed").args, { n: 1 });
        // B's file changes: tried again.
        const p = await B.getFilePathAsync();
        await IOUtils.writeUTF8(p, wvT.minimalPDFBytes() + "%" + "y".repeat(2500) + "\n");
        BAD = null;
        calls = [];
        await wv._wvSbRun("spec new file");
        assert.deepEqual(calls, [B.id], "a new file is tried again");
        assert.isUndefined(wv._wvSbMemo.failed[key], "and leaves the memo once built");
        assert.equal(await fingerprint(), fp0, "nothing written to the library");
        await setPrefs(false, false);
    });

    it("Pause stops the run after the PDF in hand; Resume goes on from what is missing", async function () {
        if (!A) this.skip(); // version: the fixture needs Zotero.SDT.ensure
        for (const a of [A, B, D]) await IOUtils.remove(cacheOf(a), { ignoreAbsent: true });
        wv._wvSbMemo = { v: 1, failed: {} };
        calls = [];
        let release;
        gate = { id: D.id }; gate.promise = new Promise(r => { release = r; gate.release = r; });
        ensureStub();
        await setPrefs(true, false);
        const run = wv._wvSbRun("spec");
        await wvT.waitFor(() => calls.length === 1, 10000, 10);
        assert.equal(wv._wvSbSt().current, D.id, "building D");
        Zotero.Prefs.set(PAUSE, true);
        await quiet();
        release();
        gate = null;
        await run;
        assert.deepEqual(calls, [D.id], "stopped after D");
        assert.equal(wv._wvSbSt().state, "stopped");
        assert.deepEqual(wv._wvSbStatusL10n(), { id: "weavero-sdt-build-status-paused" });
        // Resume: the run (as the setting starts it) builds the rest, D not again.
        Zotero.Prefs.set(PAUSE, false);
        await quiet();
        await wv._wvSbRun("spec resume");
        assert.deepEqual(calls, [D.id, B.id, A.id]);
        await setPrefs(false, false);
    });

    it("waits while a reader opens a PDF, while Zotero's PDF worker is busy, and after a memory-pressure notice; stops when the option goes off", async function () {
        if (!A) this.skip(); // version: the fixture needs Zotero.SDT.ensure
        for (const a of [A, B, D]) await IOUtils.remove(cacheOf(a), { ignoreAbsent: true });
        wv._wvSbMemo = { v: 1, failed: {} };
        calls = [];
        ensureStub();
        const seen = [];
        const watch = setInterval(() => { const s = wv._wvSbSt(); if (s.state === "waiting") seen.push(s.wait + "@" + calls.length); }, 10);
        try {
            // A reader just opened: wait readerQuiet after it was first seen.
            const reader = {};
            wv._wvSbTuneO = { gap: 5, poll: 30, readerQuiet: 400, pressure: 400 };
            stub("_wvSbReaders", () => [reader]);
            await setPrefs(true, false);
            let release;
            gate = { id: D.id }; gate.promise = new Promise(r => { release = r; gate.release = r; });
            const t0 = Date.now();
            const run = wv._wvSbRun("spec");
            await wvT.waitFor(() => calls.length >= 1, 10000, 10);
            assert.isAtLeast(Date.now() - t0, 350, "the first PDF waited for the reader's open");
            assert.ok(seen.some(s => s === "reader@0"), "waiting (reader) before any build: " + seen.slice(0, 5));
            // Zotero's PDF worker busy with something else once D is done.
            let busy = true;
            stub("_wvSbWorkerBusy", () => busy);
            // States, not wall-clock windows (dev.99 triage, 2026-11-27): a fixed 250 ms was
            // shorter than D's after-build work under load, and a 1.5-s pressure window could be
            // over before the run's first turn (the notice's own observers -- Gecko's purge, a GC
            // -- and the run's scan of every PDF come first), so the run never waited for memory.
            release();
            gate = null;
            assert.ok(await wvT.waitFor(() => seen.includes("busy@1"), 10000, 10), "waiting (busy) once D is done: " + seen.slice(-3));
            assert.deepEqual(calls, [D.id], "nothing more while the worker is busy");
            busy = false;
            await run;
            assert.deepEqual(calls, [D.id, B.id, A.id]);
            // Memory pressure: Gecko's own notice. The run is held at a reader wait first (its
            // turn reached, nothing built), the notice turns that wait into a memory wait, and
            // both are ended by hand.
            for (const a of [A, B, D]) await IOUtils.remove(cacheOf(a), { ignoreAbsent: true });
            calls = [];
            gate = { id: D.id }; gate.promise = new Promise(r => { release = r; gate.release = r; });
            wv._wvSbTuneO = { gap: 5, poll: 30, readerQuiet: 60000, pressure: 60000 };
            wv._wvSbPressureAt = 0;
            const reader2 = {};
            stub("_wvSbReaders", () => [reader2]);
            seen.splice(0);
            const run2 = wv._wvSbRun("spec memory");
            assert.ok(await wvT.waitFor(() => seen.includes("reader@0"), 20000, 10), "held at a reader wait before any build: " + seen.slice(-3));
            Services.obs.notifyObservers(null, "memory-pressure", "low-memory");
            assert.isAbove(wv._wvSbPressureAt || 0, 0, "the run heard Gecko's notice (observer wired: " + !!wv._wvSbObs + ")");
            assert.ok(await wvT.waitFor(() => seen.includes("memory@0"), 10000, 10), "waiting (memory): " + seen.slice(-3));
            assert.deepEqual(calls, [], "nothing built while memory is low");
            wv._wvSbPressureAt = 0;
            stub("_wvSbReaders", () => []);
            assert.ok(await wvT.waitFor(() => calls.length >= 1, 10000, 10), "the build goes on once the notice is over: " + seen.slice(-3));
            // The option off while D is in hand: the run stops at its next turn.
            Zotero.Prefs.set(PREF, false);
            await quiet();
            release();
            gate = null;
            await run2;
            assert.deepEqual(calls, [D.id], "stopped after the PDF in hand");
            assert.equal(wv._wvSbSt().state, "stopped");
        }
        finally {
            clearInterval(watch);
            // A failed assertion above must not leave the run waiting on a shut gate.
            if (gate && gate.release) gate.release();
            gate = null;
            stub("_wvSbReaders", () => []);
            stub("_wvSbWorkerBusy", () => false);
            wv._wvSbTuneO = { gap: 5, poll: 30, readerQuiet: 0, pressure: 0 };
            wv._wvSbPressureAt = 0;
            await setPrefs(false, false);
        }
    });

    it("a group named in the hidden skip list is left alone; this runner has no group of the stand-in id", async function () {
        if (!A) this.skip(); // version: the fixture needs Zotero.SDT.ensure
        // A stand-in group id for the user library: the skip list's mapping, not a real
        // group, never one of the maintainer's real groups, and none of this profile's.
        const GID = 999999001;
        assert.isNotOk(Zotero.Groups.getLibraryIDFromGroupID(GID), "no such group in the throwaway profile");
        for (const a of [A, B, D]) await IOUtils.remove(cacheOf(a), { ignoreAbsent: true });
        wv._wvSbMemo = { v: 1, failed: {} };
        calls = [];
        ensureStub();
        const G = Zotero.Groups;
        const orig = G.getLibraryIDFromGroupID;
        G.getLibraryIDFromGroupID = (g) => (g === GID ? Zotero.Libraries.userLibraryID : orig.call(G, g));
        try {
            Zotero.Prefs.set(SKIP, String(GID));
            assert.deepEqual(Array.from(wv._wvSbSkipLibs()), [Zotero.Libraries.userLibraryID]);
            await setPrefs(true, false);
            await wv._wvSbRun("spec skip");
            assert.deepEqual(calls, [], "nothing in that library built");
            // In the counts all the same: "Not built for another reason" (MJT's library,
            // 4 Dec 2026: 28 such PDFs were in no figure).
            const t = wv._wvSbTallyM.tally;
            assert.deepEqual([t.pdfs, t.have, t.library, t.todo], [4, 1, 3, 0], "C has its cache; A, B, D left out with their library");
            const other = wv._wvSbStatsL10n().rows.find(r => r.key === "other");
            assert.deepEqual(other && other.args, { n: 3 });
            assert.deepEqual(wv._wvSbStatusL10n(), { id: "weavero-sdt-build-status-uptodate" }, "nothing left to build");
        }
        finally {
            G.getLibraryIDFromGroupID = orig;
            Zotero.Prefs.set(SKIP, "");
            await setPrefs(false, false);
        }
        assert.deepEqual(Array.from(wv._wvSbSkipLibs()), []);
    });

    it("Settings: the box under References, unchecked; checked -> the warning (Cancel: unchecked, off); Build -> on, a status line, Pause / Resume while live or paused, Stop -> off", async function () {
        if (!wv._wvSbApi()) this.skip(); // version: Zotero without Zotero.SDT.ensure (hidden: the case below)
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        calls = [];
        ensureStub();
        fixtureOnly();
        let answer = false, prompted = 0;
        stub("_wvSbPrompt", async () => { prompted++; return answer; });
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const cb = await wvT.waitFor(() => pw.document.getElementById("wv-sdt-build"), 15000, 50);
            assert.ok(cb, "the checkbox");
            const block = pw.document.getElementById("wv-sdt-build-block");
            // The pane's script binds after the fragment is in (prefs/index.ts start()): a click
            // before that would only tick the box.
            assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "the pane's script bound the box");
            // The G5 Settings fold every group until opened (2026-12-09): open the one around the block
            // the way a deep link does (prefs/index.ts, the "wv-prefs-reveal" event).
            assert.ok(await wvT.waitFor(() => !!pw.document.querySelector(".main-section.wv-pane[data-wv-fold-ready]"), 15000, 50), "the folds bound");
            pw.document.dispatchEvent(new pw.CustomEvent("wv-prefs-reveal", { detail: "#wv-sdt-build-block" }));
            assert.notEqual(pw.getComputedStyle(block).display, "none", "shown: the API is there");
            assert.isFalse(cb.checked, "unchecked");
            const status = pw.document.getElementById("wv-sdt-build-status");
            const btns = pw.document.getElementById("wv-sdt-build-btns");
            const pause = pw.document.getElementById("wv-sdt-build-pause");
            const stop = pw.document.getElementById("wv-sdt-build-stop");
            assert.isTrue(status.hidden, "no status line while off");
            // Off: Details… alone (MJT 2026-12-04, sdtui Q4); Pause and Stop only while on.
            assert.isFalse(btns.hidden, "off: the row stays, for Details…");
            assert.isTrue(pause.hidden && stop.hidden, "off: no Pause, no Stop");
            // Checked -> the warning; Cancel.
            cb.click();
            assert.ok(await wvT.waitFor(() => prompted === 1 && !wv._wvSbAsking, 15000, 50),
                "the warning was shown (prompted " + prompted + ", asking " + !!wv._wvSbAsking + ", checked " + cb.checked + ", disabled " + cb.disabled + ")");
            await wvT.sleep(100);
            assert.isFalse(cb.checked, "Cancel: unchecked");
            assert.strictEqual(Zotero.Prefs.get(PREF), false);
            // Build.
            answer = true;
            cb.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === true, 15000, 50), "Build: on");
            assert.ok(await wvT.waitFor(() => cb.checked && !status.hidden && !btns.hidden, 5000, 50), "checked, a status line, the button row");
            // Pause and Stop only while there is a run (a count, a build, a wait for an idle
            // computer) or while paused: up to date, they read as a build under way (MJT
            // 2026-12-20 16:42, "Is it currently being built?").
            const live = () => Zotero.Prefs.get(PAUSE) === true || !!wv._wvSbRunning
                || ["scanning", "running", "waiting"].includes(String((wv._wvSbStO && wv._wvSbStO.state) || ""));
            assert.ok(await wvT.waitFor(() => pause.hidden === !live() && stop.hidden === !live(), 3000, 50),
                "Pause and Stop follow the run: live " + live() + ", state " + (wv._wvSbStO && wv._wvSbStO.state) + ", hidden " + pause.hidden + "/" + stop.hidden);
            if (!pause.hidden) {
                assert.equal(pause.getAttribute("data-l10n-id"), "weavero-sdt-build-pause");
                pause.click();
            }
            else Zotero.Prefs.set(PAUSE, true); // the run already over: paused from elsewhere
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PAUSE) === true, 5000, 50), "Pause");
            assert.ok(await wvT.waitFor(() => !pause.hidden && !stop.hidden && pause.getAttribute("data-l10n-id") === "weavero-sdt-build-resume" && status.getAttribute("data-l10n-id") === "weavero-sdt-build-status-paused", 5000, 50), "paused: Resume and Stop shown, the line says paused");
            pause.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PAUSE) === false, 5000, 50), "Resume");
            Zotero.Prefs.set(PAUSE, true); // Stop shown whatever the run's state
            assert.ok(await wvT.waitFor(() => !stop.hidden, 5000, 50), "Stop shown while paused");
            stop.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === false && !cb.checked && !btns.hidden && pause.hidden && stop.hidden, 5000, 50), "Stop: off, unchecked, Details… alone");
        }
        finally {
            try { pw.close(); } catch (e) {}
            await wvT.waitFor(() => !prefsOpen(), 8000, 50);
            Zotero.Prefs.set(PREF, false);
            Zotero.Prefs.set(PAUSE, false);
            await quiet();
            await idle();
            unstub("_wvSbPrompt");
        }
    });

    // g5cf.4 (MJT 2026-12-10 09:24, "Ok" to: "Should Structure Data get a box before its name that
    // opens the cost window first, like its own checkbox does?"): the band's box IS the option --
    // the same path (the warning first; Cancel leaves both off), the two in sync both ways -- and
    // the Literature group's box never starts a build nor counts it.
    it("Settings: the Structure Data band's box is the option -- the warning first, Cancel off, in sync both ways; the Literature group box never touches it", async function () {
        if (!wv._wvSbApi()) this.skip(); // version: Zotero without Zotero.SDT.ensure (the band keeps its slot: the case below)
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        calls = [];
        ensureStub();
        fixtureOnly();
        let answer = false, prompted = 0;
        stub("_wvSbPrompt", async () => { prompted++; return answer; });
        const LIT = ["enableReferences", "referencesBibliographyMarks", "referencesSection", "referencesCitedBy", "connectionsWindow", "suggestedTab", "enableFeeds", "enablePeople"];
        const MEM = "weavero._g5AggOn";
        const saved = LIT.map(k => [k, Zotero.Prefs.get("weavero." + k)]);
        const savedMem = Zotero.Prefs.get(MEM);
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const doc = pw.document;
            const block = await wvT.waitFor(() => doc.getElementById("wv-sdt-build-block"), 15000, 50);
            assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "the pane's script bound the option");
            assert.ok(await wvT.waitFor(() => !!doc.querySelector(".main-section.wv-pane[data-wv-fold-ready]"), 15000, 50), "the folds bound");
            doc.dispatchEvent(new pw.CustomEvent("wv-prefs-reveal", { detail: "#wv-sdt-build-block" }));
            const cb = /** @type {HTMLInputElement} */ (doc.getElementById("wv-sdt-build"));
            const lab = doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-sdtdata"] > label');
            const boxes = /** @type {NodeListOf<HTMLInputElement>} */ (lab.querySelectorAll(":scope > checkbox"));
            assert.equal(boxes.length, 1, "one box on the band");
            const band = boxes[0];
            assert.isTrue(band.classList.contains("wv-g11-sdt") && !band.classList.contains("wv-g11-slot"), "the build box, not the empty slot: " + band.className);
            assert.isFalse(band.classList.contains("wv-g5-agg"), "not a G5 aggregate box");
            assert.isTrue(!!(band.compareDocumentPosition(lab.querySelector(":scope > h2")) & pw.Node.DOCUMENT_POSITION_FOLLOWING), "before the name");
            assert.equal(pw.getComputedStyle(band).visibility, "visible", "shown");
            assert.ok(band.getAttribute("aria-labelledby") && doc.getElementById(band.getAttribute("aria-labelledby")), "named by the band's title");
            assert.isFalse(band.checked || cb.checked, "both unchecked");
            // Ticked from the band: the warning; Cancel -> both off, nothing built.
            band.click();
            assert.ok(await wvT.waitFor(() => prompted === 1 && !wv._wvSbAsking, 15000, 50), "the band's box showed the warning (prompted " + prompted + ")");
            // fixed-wait: a check that nothing comes on after Cancel -- no state to wait for.
            await wvT.sleep(100);
            assert.isFalse(band.checked, "Cancel: the band's box unchecked");
            assert.isFalse(cb.checked, "Cancel: the option unchecked");
            assert.strictEqual(Zotero.Prefs.get(PREF), false, "Cancel: referencesBuildStructure false");
            assert.deepEqual(calls, [], "no build started");
            // Build from the band: both on.
            answer = true;
            band.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === true, 15000, 50), "Build: on");
            assert.ok(await wvT.waitFor(() => band.checked && cb.checked, 5000, 50), "both checked");
            assert.equal(prompted, 2, "the warning each time");
            // Unticked from the band: stopped, both off.
            band.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === false && !band.checked && !cb.checked, 5000, 50), "the band's untick stops it: both off");
            await quiet();
            await idle();
            // The other way: the option's own box moves the band's.
            cb.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === true && band.checked, 15000, 50), "the option on: the band's box ticked");
            assert.equal(prompted, 3);
            cb.click();
            assert.ok(await wvT.waitFor(() => Zotero.Prefs.get(PREF) === false && !band.checked, 5000, 50), "the option off: the band's box empty");
            await quiet();
            await idle();
            // The Literature group's box: its state ignores the option, its toggles never touch it.
            const g = /** @type {HTMLInputElement} */ (doc.querySelector("#wv-g5-literature .wv-g5-agg"));
            const st = () => !g.checked ? "off" : g.classList.contains("wv-g5-mixed") ? "mixed" : "on";
            for (const k of LIT) Zotero.Prefs.set("weavero." + k, true);
            assert.ok(await wvT.waitFor(() => st() === "on", 5000, 50), "fixture: every Literature switch on, the group ticked");
            Zotero.Prefs.set(PREF, true);
            assert.ok(await wvT.waitFor(() => band.checked, 5000, 50), "the pane took the option on (the band's box ticked)");
            assert.equal(st(), "on", "the option on changes nothing in the group's box");
            Zotero.Prefs.set(PREF, false);
            await quiet();
            await idle();
            Zotero.Prefs.clear(MEM);
            const before = prompted;
            g.click();
            assert.ok(await wvT.waitFor(() => st() === "off" && LIT.every(k => Zotero.Prefs.get("weavero." + k) === false), 5000, 50), "the group unticked: its switches off");
            assert.strictEqual(Zotero.Prefs.get(PREF), false, "the option untouched");
            g.click();
            assert.ok(await wvT.waitFor(() => st() === "on" && LIT.every(k => Zotero.Prefs.get("weavero." + k) === true), 5000, 50), "the group ticked again: its switches back");
            assert.strictEqual(Zotero.Prefs.get(PREF), false, "the option still off: the group never starts a build");
            assert.equal(prompted, before, "and never shows the warning");
            // The pref was set on and off above from outside Settings: the boxes follow it at the
            // pane's 1-s refresh (bindSdtBuild's sync), the option's own box too.
            assert.ok(await wvT.waitFor(() => !band.checked && !cb.checked, 3000, 50), "the band's box (and the option's) empty: " + band.checked + " / " + cb.checked);
        }
        finally {
            try { pw.close(); } catch (e) {}
            await wvT.waitFor(() => !prefsOpen(), 8000, 50);
            Zotero.Prefs.set(PREF, false);
            Zotero.Prefs.set(PAUSE, false);
            for (const [k, v] of saved) { try { if (v === undefined) Zotero.Prefs.clear("weavero." + k); else Zotero.Prefs.set("weavero." + k, v); } catch (e) {} }
            try { if (savedMem === undefined) Zotero.Prefs.clear(MEM); else Zotero.Prefs.set(MEM, savedMem); } catch (e) {}
            await quiet();
            await idle();
            unstub("_wvSbPrompt");
        }
    });

    it("Settings without Zotero.SDT.ensure: the option is not shown", async function () {
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50));
        stub("_wvSbApi", () => null);
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50));
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const block = await wvT.waitFor(() => pw.document.getElementById("wv-sdt-build-block"), 15000, 50);
            assert.ok(block);
            assert.ok(await wvT.waitFor(() => pw.getComputedStyle(block).display === "none", 5000, 50), "hidden");
            // g5cf.4: and the Structure Data band keeps its empty slot, no build box.
            const lab = pw.document.querySelector('.wv-pane .wv-g11[data-wv-head="g11-sdtdata"] > label');
            assert.ok(await wvT.waitFor(() => !!lab.querySelector(":scope > checkbox.wv-g11-slot"), 5000, 50), "the band's empty slot");
            assert.isNull(lab.querySelector(":scope > checkbox.wv-g11-sdt"), "no build box");
            assert.equal(lab.querySelectorAll(":scope > checkbox").length, 1, "one slot only");
        }
        finally {
            try { pw.close(); } catch (e) {}
            await wvT.waitFor(() => !prefsOpen(), 8000, 50);
            unstub("_wvSbApi");
        }
    });
});
