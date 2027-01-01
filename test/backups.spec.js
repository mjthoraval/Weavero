/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, IOUtils, PathUtils, Services, ChromeUtils, Components */

// Backups of Weavero's own data (branch backups, MJT 2026-11-22; modules/
// backups.ts, lib/backup.ts). Contracts:
//   - the inventory: data and session state copied, caches and transient files
//     never; an unknown store is data;
//   - a backup is self-describing (manifest, settings, sizes, SHA-256) and
//     complete only with its marker, the manifest's hash, written last; a
//     damaged or unfinished one is never offered and is removed;
//   - daily: once per local day, never twice, none when automatic backups are
//     off; retention: the last 7 daily, the last 5 of every other reason;
//   - the startup gate: an update backup copies a store BEFORE the new
//     version's first write; a staged restore is written at the next start
//     before any store reads, the current state backed up first, undone by
//     restoring that copy; settings set, cleared, or kept (no default); a file
//     another process holds for a moment (Windows) delays it, never undoes it;
//   - Export -> Import gives the same data and settings back; Import refuses a
//     tampered, oversized, newer or foreign file;
//   - Settings -> Weavero -> Backups drives all of it.
// The fixtures are files named _wv-test-bk* in the runner's weavero/ folder;
// every data file of that folder, the backups folder and the prefs are put
// back after.
// FAILS before branch backups (no module, no section).

describe("Weavero — backups of Weavero's own data", function () {
    this.timeout(120000);
    /** @type {any} */ let wv;
    /** @type {any} */ let lib;
    let root = "", bk = "";
    /** @type {Map<string, Uint8Array>} */ let savedData = new Map();
    let savedState = null;
    // What a restore says opens 2.5 s after it, over the buttons of whichever file runs by then: asked for here, never opened.
    /** @type {Array<[string, boolean, any]>} */ let notices = [];
    const FIX = "_wv-test-bk.json", FIX_NEST = "_wv-test-bk/nested.json", FIX_BIN = "_wv-test-bk.bin", FIX_EXTRA = "_wv-test-bk-extra.json";
    const CACHE_FIX = ["cited-by/_wv-test-bk-cache.json", "doc-layer/_wv-test-bk-layer.jsonlz4", "trace-_wv-test-bk.json", "_wv-test-bk.json.corrupt-1", "_wv-test-bk.json.tmp", "_wv-test-bk-old.json.migrated", "drag-ring.json"];
    const enc = (s) => new TextEncoder().encode(s);
    // Fluent may wrap a placeable in bidi isolation marks.
    const plain = (s) => String(s).replace(/[⁨⁩]/g, "");
    const at = (rel) => PathUtils.join(root, ...rel.split("/"));
    const write = async (rel, text) => {
        await IOUtils.makeDirectory(PathUtils.parent(at(rel)), { ignoreExisting: true, createAncestors: true });
        await IOUtils.writeUTF8(at(rel), text);
    };
    const readText = async (rel) => { try { return await IOUtils.readUTF8(at(rel)); } catch (e) { return null; } };
    const BIN = new Uint8Array([0, 255, 128, 7, 192, 193, 254, 10, 13, 0, 1]);

    /** Every data file under weavero/ now: rel -> bytes. */
    const dataFiles = async () => {
        const out = new Map();
        const walk = async (dir, prefix, depth) => {
            let kids = [];
            try { kids = await IOUtils.getChildren(dir); } catch (e) { return; }
            for (const c of kids) {
                const name = PathUtils.filename(c);
                const rel = prefix + name;
                const st = await IOUtils.stat(c);
                if (st.type === "directory") {
                    if (depth === 0 && ["backups", "cited-by", "doc-layer", "refs-online", "win-icons", "restart-test", "people-cache"].includes(name)) continue;
                    if (depth < 5) await walk(c, rel + "/", depth + 1);
                }
                else if (lib.wvBkClassify(rel) === "data") out.set(rel, await IOUtils.read(c));
            }
        };
        await walk(root, "", 0);
        return out;
    };
    const resetBackups = async () => { await IOUtils.remove(bk, { recursive: true, ignoreAbsent: true }); };
    const setLastVersion = async (v) => {
        const s = await wv._wvBkStateRead();
        s.lastVersion = v;
        await wv._wvBkStateWrite(s);
    };
    const keepDaily = () => Zotero.Prefs.get("weavero.backup.keepDaily");
    const setKeep = (n) => Zotero.Prefs.set("weavero.backup.keepDaily", n);
    const clearKeep = () => { try { Zotero.Prefs.clear("weavero.backup.keepDaily"); } catch (e) {} };
    // "update" is any copy made before an update: the first one at a new main version has a reason of its own ("before-1-4").
    const listOf = async (reason) => (await wv._wvBkList()).filter((e) => !reason || e.reason === reason || (reason === "update" && /^before-\d+-\d+$/.test(e.reason)));
    const fixtures = async () => {
        await write(FIX, JSON.stringify({ v: "A", list: [1, 2, 3] }));
        await write(FIX_NEST, JSON.stringify({ nested: true }));
        await IOUtils.write(at(FIX_BIN), BIN);
        for (const c of CACHE_FIX) await write(c, "{\"cache\":1}");
    };
    // The startup path, on this instance (a restart's twin): _wvBkBoot, then
    // its async part; the daily timer it arms is cancelled.
    const boot = async (reason = 1) => {
        wv._wvBkBoot(wv._version, reason);
        const p = wv._wvBkBootPromise;
        return { p, done: async () => { await p; await wv._wvBkSerial(async () => {}); wv._wvBkDestroy(); } };
    };
    // A staged restore of backup `name` applied at the last boot(): its own
    // verdict (state.lastRestore), with what it said when it is not that.
    const assertRestored = async (name, what) => {
        const r = (await wv._wvBkStateRead()).lastRestore;
        const staged = await IOUtils.exists(wv._wvBkPendingPath());
        assert.deepInclude(r || {}, { ok: true, name }, what + ": " + JSON.stringify(r) + (staged ? "; still staged, never read" : ""));
        assert.isFalse(staged, what + ": the staged restore is done");
    };
    // kernel32 (Windows), for "another process holds the file": a handle opened
    // with FILE_SHARE_READ only lets others read the file but refuses its
    // replace or removal, and the rename of the folder around it, until it is
    // closed -- as an antivirus scan or an indexer reading a file just written
    // does (lib-store.spec.js holds a store the same way).
    const kernel32 = () => {
        const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
        const k32 = ctypes.open("kernel32.dll");
        const CreateFileW = k32.declare("CreateFileW", ctypes.winapi_abi, ctypes.voidptr_t, ctypes.char16_t.ptr,
            ctypes.uint32_t, ctypes.uint32_t, ctypes.voidptr_t, ctypes.uint32_t, ctypes.uint32_t, ctypes.voidptr_t);
        const CloseHandle = k32.declare("CloseHandle", ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t);
        const MoveFileExW = k32.declare("MoveFileExW", ctypes.winapi_abi, ctypes.int32_t, ctypes.char16_t.ptr, ctypes.char16_t.ptr, ctypes.uint32_t);
        const invalid = String(ctypes.voidptr_t(-1));
        return {
            // GENERIC_READ, FILE_SHARE_READ only (no delete sharing), OPEN_EXISTING; null when it cannot be opened.
            hold: (path) => { const h = CreateFileW(path, 0x80000000, 1, null, 3, 0x80, null); return String(h) === invalid ? null : h; },
            release: (h) => { CloseHandle(h); },
            // MOVEFILE_REPLACE_EXISTING, the flag Gecko's own move passes.
            rename: (from, to) => MoveFileExW(from, to, 1) !== 0,
            close: () => k32.close(),
        };
    };
    // The .partial- folder being written in `dir` now, or null. Synchronous:
    // called from inside a synchronous method of the plugin. The listing is
    // closed on every return: Gecko's Windows enumerator keeps its find handle
    // on `dir` open until the listing reaches its end, close() or a GC
    // (nsLocalFileWin.cpp nsDirEnumerator, esr140), so the early return left
    // the backups folder open under the next test's removal and re-creation of
    // it (review, 2026-11-28).
    const partialIn = (dir) => {
        const it = /** @type {any} */ (Zotero.File.pathToFile(dir)).directoryEntries;
        try {
            while (it.hasMoreElements()) {
                const f = it.getNext().QueryInterface(Components.interfaces.nsIFile);
                if (f.leafName.startsWith(".partial-")) return f.path;
            }
            return null;
        }
        finally { it.close(); }
    };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvBackupNow", "_wvBkBoot", "_wvBkList", "_wvBkStageRestore", "_wvBkPreview", "_wvBkExport", "_wvBkImportRead", "_wvBkDailyCheck"]) wvT.method(m);
        if (!lib || typeof lib.wvBkClassify !== "function") wvT.absent("lib.wvBkClassify");
        root = lib.wvStoreDir();
        bk = wv._wvBkDir();
        notices = ["_wvBkNotifyRestore", "_wvBkNotifyFailure"].map((k) => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]);
        for (const [k] of notices) { wvT.method(k); wv[k] = () => {}; }
        wv._wvBkDestroy();   // no daily check in the middle of a count
        await wv._wvBkSerial(async () => {});
        savedData = await dataFiles();
        try { savedState = await IOUtils.readUTF8(PathUtils.join(bk, "state.json")); } catch (e) { savedState = null; }
        await resetBackups();
    });

    after(async function () {
        try {
            await wv._wvBkSerial(async () => {});
            wv._wvBkDestroy();
            for (const rel of (await dataFiles()).keys()) if (!savedData.has(rel)) await IOUtils.remove(at(rel), { ignoreAbsent: true });
            for (const [rel, b] of savedData) { await IOUtils.makeDirectory(PathUtils.parent(at(rel)), { ignoreExisting: true, createAncestors: true }); await IOUtils.write(at(rel), b); }
            for (const c of [...CACHE_FIX, FIX_NEST]) await IOUtils.remove(at(c), { ignoreAbsent: true });
            await IOUtils.remove(at("_wv-test-bk"), { recursive: true, ignoreAbsent: true });
            await resetBackups();
            if (savedState != null) { await IOUtils.makeDirectory(bk, { ignoreExisting: true }); await IOUtils.writeUTF8(PathUtils.join(bk, "state.json"), savedState); }
            clearKeep();
            for (const w of Zotero.getMainWindows()) { const t = w.document.getElementById("wv-bk-toast"); if (t) t.remove(); }
        }
        finally {
            for (const [k, own, was] of notices) { if (own) wv[k] = was; else delete wv[k]; }
            try { wv._wvBkScheduleDaily(60 * 60 * 1000); } catch (e) {}
        }
    });

    it("the inventory: data and session state are copied, caches and transient files never; an unknown store is data", () => {
        /** @type {Array<[string, string]>} */
        const T = [
            ["bookmarks.json", "data"], ["outlines.json", "data"], ["ann-order.json", "data"], ["note-view.json", "data"],
            ["tab-sessions.json", "data"], ["saved-windows.json", "data"], ["tab-groups.json", "data"], ["tab-groups.json.bak", "data"],
            ["outline-eval.json", "data"], ["feeds/settings.json", "data"], ["feeds/alerts.json", "data"],
            ["ref-corrections.json", "data"], ["something-new/inside.json", "data"],
            ["windows.json", "session"], ["session.json", "session"], ["colstore.json", "session"], ["hidden-collections.json", "session"],
            ["cited-by/sigs.json", "cache"], ["cited-by/entries/01/x.jsonlz4", "cache"], ["feeds/scores.json", "cache"], ["sdt-build.json", "cache"],
            ["win-icons/1-32.ico", "cache"], ["doc-layer/u/A/ABCD2345.jsonlz4", "cache"], ["doc-layer/g12345/Z/Z9H8R8HS.jsonlz4", "cache"],
            ["backups/state.json", "transient"], ["disable-closed.json", "transient"], ["reader-migration.json", "transient"],
            ["drag-ring.json", "transient"], ["trace-quit.json", "transient"], ["boot-groups-trace.json", "transient"],
            ["restart-test/report.md", "transient"], ["live-report.json", "transient"], ["filter-matrix-report.json", "transient"],
            ["bench-profile.json", "transient"], ["bookmarks.json.tmp", "transient"], ["bookmarks.json.corrupt-1795000000000", "transient"],
            ["hidden-collections.json.migrated", "transient"],
            // Found in MJT's weavero/ at the merge into citations (2026-11-22):
            // the filter's persistent trace and its previous session, a bench
            // harness's pre-run copy, the unread pre-0.14 reader-window store.
            ["filter-trace.json", "transient"], ["filter-trace.prev.json", "transient"], ["boot-groups-trace.prev.json", "transient"],
            ["pre-test/2026-10-13T14-59-21-956Z-before-bench-next34/bookmarks.json", "transient"],
            ["reader-tab-windows.json", "transient"],
            // People (people2, 2026-11-22): the records are data, the tab of each
            // window session state, the raw source records a cache a Refresh rebuilds.
            ["people.json", "data"], ["people-tabs.json", "session"], ["people-map-places.json", "session"],
            ["people-cache/p1abc.jsonlz4", "cache"],
            // The Suggested tab (2026-12-26): what the user is not interested in, data.
            ["suggested.json", "data"], ["suggested-tabs.json", "session"], ["libover-tabs.json", "session"], ["suggested/similar.jsonlz4", "cache"],
            // Citing my work (2026-12-06, MJT "Keep and back it up"): the seen state, data.
            ["citing/p1abc.json", "data"],
        ];
        const bad = T.filter(([rel, kind]) => lib.wvBkClassify(rel) !== kind).map(([rel, kind]) => rel + ": " + lib.wvBkClassify(rel) + " (want " + kind + ")");
        assert.deepEqual(bad, []);
        assert.isTrue(lib.wvBkValidRel("feeds/settings.json"));
        for (const r of ["../x.json", "a/../b", "/abs.json", "C:/x", "a//b", "", ".", "a/.", "x.json "]) assert.isFalse(lib.wvBkValidRel(r), r);
    });

    it("folder names round-trip; retention keeps the last N daily and the last 5 of every other reason", () => {
        const d = new Date(2031, 2, 4, 7, 8, 9);
        const name = lib.wvBkFolderName(d, "pre-sync", 2);
        assert.strictEqual(name, "2031-03-04_070809-2_pre-sync");
        const p = lib.wvBkParseName(name);
        assert.deepEqual([p.day, p.n, p.reason, p.at], ["2031-03-04", 2, "pre-sync", d.getTime()]);
        assert.isNull(lib.wvBkParseName(".partial-" + name));
        assert.isNull(lib.wvBkParseName("2031-03-04_070809_../x"));
        const day = 86400000, t0 = new Date(2031, 0, 1, 12).getTime();
        const entries = [];
        for (let i = 0; i < 8; i++) entries.push({ name: lib.wvBkFolderName(new Date(t0 + i * day), "daily"), reason: "daily", created: t0 + i * day });
        for (let i = 0; i < 6; i++) entries.push({ name: lib.wvBkFolderName(new Date(t0 + i * 1000), "update"), reason: "update", created: t0 + i * 1000 });
        const gone = lib.wvBkRetention(entries, 7);
        assert.deepEqual(gone, [entries[0].name, entries[8].name].sort(), "the oldest daily, the oldest update");
        assert.deepEqual(lib.wvBkRetention(entries, 7, entries[0].name).includes(entries[0].name), false, "the one just written stays");
        assert.strictEqual(lib.wvBkRetention(entries, 3).filter((n) => n.endsWith("_daily")).length, 5, "keepDaily 3");
    });

    it("a preview counts each store's records in plain words (Bookmarks: 3 removed, 1 changed)", async () => {
        const bm = (ids, title2) => ({
            version: 2,
            bookmarks: [
                { id: "f1", type: "folder", name: "Folder", expanded: true, children: ids.filter((i) => i !== "b1").map((i) => ({ id: i, type: "item", libraryID: 1, key: "K" + i, title: i === "b2" ? title2 : i })) },
                ...(ids.includes("b1") ? [{ id: "b1", type: "collection", libraryID: 1, key: "C1" }] : []),
            ],
            readerBookmarks: { "1:ATT1": { local: [{ id: "r1", type: "page", position: { pageIndex: 3 } }], global: [] } },
        });
        const now = bm(["b1", "b2", "b3", "b4", "b5"], "two");
        const then = bm(["b2", "b5"], "TWO");
        const cur = new Map([["bookmarks.json", enc(JSON.stringify(now))], ["note-view.json", enc("{\"outline\":{}}")]]);
        const src = { files: new Map([["bookmarks.json", enc(JSON.stringify(then))], ["feeds/settings.json", enc("{\"v\":1,\"myNames\":[\"Doe, J.\"]}")]]), prefs: { tabGroups: JSON.stringify([{ id: "g1", name: "A" }]), debug: true } };
        const r = await wv._wvBkPreview(src, { current: cur, currentPrefs: { tabGroups: JSON.stringify([{ id: "g1", name: "A" }, { id: "g2", name: "B" }]) } });
        const byRel = Object.fromEntries(r.stores.map((s) => [s.rel, s]));
        assert.deepInclude(byRel["bookmarks.json"], { added: 0, removed: 3, changed: 1, whole: null }, "b1, b3, b4 removed; b2 renamed");
        assert.strictEqual(byRel["note-view.json"].whole, "removed", "not in the backup: removed");
        assert.strictEqual(byRel["feeds/settings.json"].whole, "added");
        assert.deepInclude(r.tabGroups, { added: 0, removed: 1, changed: 0 });
        assert.deepInclude(r.settings, { added: 1, removed: 0, changed: 0 }, "debug: set by the backup");
        assert.include(r.lines.map(plain), "Bookmarks: 3 removed, 1 changed");
        assert.strictEqual(r.changes, 5);
        const none = await wv._wvBkPreview({ files: new Map(cur), prefs: {} }, { current: cur, currentPrefs: {} });
        assert.deepEqual(none.stores, []);
        assert.strictEqual(none.changes, 0);
        assert.lengthOf(none.lines, 1, "one line says nothing would change");
    });

    it("Back Up Now: a self-describing, verified backup; caches and transient files stay out; this installation's state stays out of its settings", async () => {
        await resetBackups();
        await fixtures();
        setKeep(9);
        Zotero.Prefs.set("weavero._prefsCollapsed", "wv-test-bk");
        const FAKE = "wvFAKEkey0000", KEYS = ["weavero.openalexApiKey", "weavero.semanticScholarApiKey", "weaveroKeys.crossrefEmail", ...Object.values(lib.WV_KEY_SERVICES).flatMap((r) => [r.clear, r.sealed])];
        try {
            for (const k of KEYS) Zotero.Prefs.set(k, FAKE);
            const r = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(r.ok, "backed up: " + r.error);
            assert.match(r.name, /^\d{4}-\d{2}-\d{2}_\d{6}_manual$/);
            const m = JSON.parse(await IOUtils.readUTF8(PathUtils.join(r.dir, "manifest.json")));
            assert.deepInclude(m, { format: "weavero-backup", schema: 1, reason: "manual", weaveroVersion: wv._version, zoteroVersion: Zotero.version });
            assert.isOk(Date.parse(m.created) && m.createdMs, "dated");
            const marker = (await IOUtils.readUTF8(PathUtils.join(r.dir, "complete.sha256"))).trim();
            assert.strictEqual(marker, await lib.wvBkSha256(await IOUtils.read(PathUtils.join(r.dir, "manifest.json"))), "the marker is the manifest's hash");
            const byPath = Object.fromEntries(m.files.map((f) => [f.path, f]));
            for (const rel of [FIX, FIX_NEST, FIX_BIN]) {
                assert.isOk(byPath[rel], rel + " is in the backup");
                const src = await IOUtils.read(at(rel));
                const copy = await IOUtils.read(PathUtils.join(r.dir, "data", ...rel.split("/")));
                assert.deepEqual([...copy], [...src], rel + ": the same bytes");
                assert.strictEqual(byPath[rel].size, src.length);
                assert.strictEqual(byPath[rel].sha256, await lib.wvBkSha256(src));
            }
            for (const c of CACHE_FIX) assert.notOk(byPath[c], c + " stays out");
            assert.notOk(m.files.some((f) => /^(backups|cited-by|doc-layer|refs-online|win-icons|people-cache)\//.test(f.path)), "no backup, cache or icon folder inside");
            const s = JSON.parse(await IOUtils.readUTF8(PathUtils.join(r.dir, "settings.json")));
            assert.deepInclude(s, { format: "weavero-settings", schema: 1 });
            assert.strictEqual(s.prefs["backup.keepDaily"], 9, "a user-set pref");
            assert.notProperty(s.prefs, "_prefsCollapsed", "the pane's folds: this installation's");
            assert.notProperty(s.prefs, "nextWindowId");
            assert.notInclude(JSON.stringify(s), FAKE, "nor the user's own service keys");
            const out = PathUtils.join(PathUtils.tempDir, "wv-test-bk-keys-" + Date.now() + ".json");
            try {
                assert.isTrue((await wv._wvBkExport(out)).ok, "exported");
                assert.notInclude(await IOUtils.readUTF8(out), FAKE, "nor in an export");
            }
            finally { await IOUtils.remove(out, { ignoreAbsent: true }); }
            assert.strictEqual(m.settings.sha256, await lib.wvBkSha256(await IOUtils.read(PathUtils.join(r.dir, "settings.json"))));
            assert.isFalse(await IOUtils.exists(PathUtils.join(bk, ".partial-" + r.name)), "no partial folder left");
            const list = await listOf("manual");
            assert.strictEqual(list.length, 1);
            assert.isTrue(list[0].valid);
        }
        finally {
            // Set back to "", never cleared: a cleared pref cannot be created again before a restart.
            for (const k of KEYS) { try { Zotero.Prefs.set(k, ""); } catch (e) {} }
            try { Zotero.Prefs.clear("weavero._prefsCollapsed"); } catch (e) {} clearKeep();
        }
    });

    it("the daily backup: once per local day, never twice; none while automatic backups are off", async () => {
        await resetBackups();
        await fixtures();
        const d1 = new Date(2030, 0, 10, 9, 0, 0).getTime();
        await wvT.withPref("weavero.backup.auto", true, async () => {
            const a = await wv._wvBkDailyCheck(d1);
            assert.isTrue(a.took, "the first of the day");
            const b = await wv._wvBkDailyCheck(d1 + 2 * 3600000);
            assert.isFalse(b.took, "not twice the same day");
            const c = await wv._wvBkDailyCheck(d1 + 86400000);
            assert.isTrue(c.took, "the next day");
        });
        await wvT.withPref("weavero.backup.auto", false, async () => {
            const d = await wv._wvBkDailyCheck(d1 + 2 * 86400000);
            assert.isFalse(d.took, "off: none");
        });
        assert.strictEqual((await listOf("daily")).length, 2);
    });

    it("retention: the 8th daily backup removes the oldest; the other reasons keep their last 5", async function () {
        await resetBackups();
        await fixtures();
        const day = 86400000, t0 = new Date(2030, 1, 1, 9).getTime();
        await wvT.withPref("weavero.backup.auto", true, async () => {
            for (let i = 0; i < 8; i++) assert.isTrue((await wv._wvBkDailyCheck(t0 + i * day)).took, "daily " + i);
        });
        const dailies = await listOf("daily");
        assert.strictEqual(dailies.length, 7, "seven kept");
        assert.notInclude(dailies.map((e) => e.name), lib.wvBkFolderName(new Date(t0), "daily"), "the oldest went");
        for (let i = 0; i < 6; i++) assert.isTrue((await wv._wvBackupNow("manual", { quiet: true, at: t0 + i * 1000 })).ok, "manual " + i);
        assert.strictEqual((await listOf("manual")).length, 5, "the last five manual");
        assert.strictEqual((await listOf("daily")).length, 7, "the dailies untouched");
        setKeep(3);
        try {
            await wv._wvBkPrune();
            assert.strictEqual((await listOf("daily")).length, 3, "keepDaily 3");
        }
        finally { clearKeep(); }
    });

    it("retention: the copy made before the first 1.4 stays after six updates of 1.4, beside the last five", async function () {
        await resetBackups();
        await fixtures();
        const t0 = new Date(2030, 1, 1, 9).getTime();
        const from = ["1.3.9", "1.3.10", "1.4.0-beta.1", "1.4.0-beta.2", "1.4.0-beta.3", "1.4.0-beta.4", "1.4.0-beta.5", "1.4.0-beta.6"];
        for (let i = 0; i < from.length; i++) {
            const r = await wv._wvBkCreateNow("update", { fromVersion: from[i], toVersion: from[i + 1] || "1.4.0", at: t0 + i * 1000 });
            assert.isTrue(r.ok, from[i]);
            await wv._wvBkPrune(r.name);
        }
        assert.deepEqual((await listOf("update")).map((e) => e.fromVersion).sort(), [from[1], ...from.slice(3)].sort());
    });

    // upgrev141c (2026-12-23): the copy made at the first change from 1.3 to 1.4 went when the user came and went between
    // them: the newest one from 1.3 took its place, holding what both versions had written since. And 1.3.x, which keeps
    // the last five of each reason, removed it at its first start after five updates.
    it("retention: the copy made at the first change from 1.3 to 1.4 stays, whatever comes after, and is named as an update's", async function () {
        const here = /^(\d+)\.(\d+)/.exec(wv._version);
        const own = "before-" + here[1] + "-" + here[2];
        await resetBackups();
        await fixtures();
        await write(FIX, JSON.stringify({ v: "from the first 1.3" }));
        await wvT.withPref("weavero.backup.auto", true, async () => {
            await setLastVersion("1.3.10");
            await (await boot(7)).done();
            const first = await listOf("update");
            assert.deepEqual(first.map((e) => [e.reason, e.fromVersion]), [[own, "1.3.10"]]);
            assert.include(wv._wvBkReasonText(first[0]), "before the update from 1.3.10 to " + wv._version, "in the list of Restore");
            // Seven more round trips.
            await write(FIX, JSON.stringify({ v: "later" }));
            for (let i = 0; i < 7; i++) {
                await wv._wvBkCreateNow("update", { fromVersion: wv._version, toVersion: "1.3.10" });
                await setLastVersion("1.3.10");
                await (await boot(7)).done();
                await wv._wvBkPrune();
            }
            const now = await listOf("update");
            assert.deepEqual(now.filter((e) => e.reason === own).map((e) => e.name), [first[0].name], "one of its own, the first");
            assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(first[0].dir, "data", FIX))), { v: "from the first 1.3" });
            assert.isAtMost(now.length, 1 + 5 + 1, "the others as before: the last five, and the newest from 1.3");
        });
    });

    // safe141 (2026-12-23): the oldest daily chosen to be restored went with the next daily backup, and the restore
    // failed at the next start.
    it("retention: the backup staged for a restore stays until it is restored or cancelled", async function () {
        await resetBackups();
        await fixtures();
        const day = 86400000, t0 = new Date(2030, 1, 1, 9).getTime();
        const first = lib.wvBkFolderName(new Date(t0), "daily");
        const names = async () => (await listOf("daily")).map((e) => e.name);
        await wvT.withPref("weavero.backup.auto", true, async () => {
            for (let i = 0; i < 7; i++) assert.isTrue((await wv._wvBkDailyCheck(t0 + i * day)).took, "daily " + i);
            assert.isTrue((await wv._wvBkStageRestore(first, { data: true, settings: false })).ok, "staged");
            try {
                assert.isTrue((await wv._wvBkDailyCheck(t0 + 7 * day)).took, "the 8th");
                assert.include(await names(), first, "the staged one stays");
                assert.strictEqual((await names()).length, 8, "beside the seven kept");
            }
            finally { await wv._wvBkCancelPending(); }
            await wv._wvBkPrune();
            assert.notInclude(await names(), first, "cancelled: it goes as the others do");
        });
    });

    // Review of 30 Dec 2026: the file that names it held by another program for a moment was read as none staged.
    it("retention: the staged one stays when the file that names it cannot be read just then", async function () {
        await resetBackups();
        await fixtures();
        const day = 86400000, t0 = new Date(2030, 1, 1, 9).getTime();
        const first = lib.wvBkFolderName(new Date(t0), "daily");
        const names = async () => (await listOf("daily")).map((e) => e.name);
        const io = Components.utils.getGlobalForObject(wv).IOUtils, orig = io.readUTF8, path = wv._wvBkPendingPath();
        let refused = 0;
        await wvT.withPref("weavero.backup.auto", true, async () => {
            for (let i = 0; i < 7; i++) assert.isTrue((await wv._wvBkDailyCheck(t0 + i * day)).took, "daily " + i);
            assert.isTrue((await wv._wvBkStageRestore(first, { data: true, settings: false })).ok, "staged");
            try {
                io.readUTF8 = async function (p, ...a) {
                    if (p === path) { refused++; throw new DOMException("Could not open the file: access denied", "NotAllowedError"); }
                    return orig.call(this, p, ...a);
                };
                assert.isTrue((await wv._wvBkDailyCheck(t0 + 7 * day)).took, "the 8th");
            }
            finally { io.readUTF8 = orig; }
            try {
                assert.isAbove(refused, 0, "fixture: refused");
                assert.include(await names(), first, "the staged one stays");
                await wv._wvBkPrune();
                assert.include(await names(), first, "and at the next clean-up");
            }
            finally { await wv._wvBkCancelPending(); }
            await wv._wvBkPrune();
            assert.strictEqual((await names()).length, 7, "cancelled: seven again");
        });
    });

    it("a damaged or unfinished backup is never offered and is removed; one being written is left alone", async function () {
        await resetBackups();
        await fixtures();
        const good = await wv._wvBackupNow("manual", { quiet: true });
        assert.isTrue(good.ok);
        const copy = async (i, edit) => {
            const name = lib.wvBkFolderName(new Date(2031, 5, 1, 10, 0, i), "manual");
            const dir = PathUtils.join(bk, name);
            await IOUtils.copy(good.dir, dir, { recursive: true });
            await edit(dir);
            return name;
        };
        const noMarker = await copy(1, (d) => IOUtils.remove(PathUtils.join(d, "complete.sha256")));
        const badMarker = await copy(2, (d) => IOUtils.writeUTF8(PathUtils.join(d, "complete.sha256"), "0".repeat(64)));
        const badSize = await copy(3, (d) => IOUtils.writeUTF8(PathUtils.join(d, "data", FIX), "{\"v\":\"A, longer now\"}"));
        const sameSize = await copy(4, async (d) => {
            const b = await IOUtils.read(PathUtils.join(d, "data", FIX));
            b[b.length - 2] = b[b.length - 2] === 0x31 ? 0x32 : 0x31;
            await IOUtils.write(PathUtils.join(d, "data", FIX), b);
        });
        const stale = PathUtils.join(bk, ".partial-" + lib.wvBkFolderName(new Date(2031, 5, 1, 9), "manual"));
        const fresh = PathUtils.join(bk, ".partial-" + lib.wvBkFolderName(new Date(), "manual"));
        for (const p of [stale, fresh]) { await IOUtils.makeDirectory(p); await IOUtils.writeUTF8(PathUtils.join(p, "manifest.json"), "{}"); }
        await IOUtils.setModificationTime(stale, Date.now() - 2 * 3600000);
        const list = Object.fromEntries((await wv._wvBkList()).map((e) => [e.name, e]));
        for (const n of [noMarker, badMarker, badSize]) assert.deepInclude(list[n], { valid: false, damaged: true }, n);
        assert.isTrue(list[sameSize].valid, "the quick check sees sizes only");
        const st = await wv._wvBkStageRestore(sameSize, { data: true, settings: true });
        assert.deepEqual(st, { ok: false, problem: "damaged" }, "never staged");
        assert.isFalse(await IOUtils.exists(PathUtils.join(bk, sameSize)), "and removed");
        assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()), "nothing staged");
        const src = await wv._wvBkSourceOf(badSize);
        assert.isFalse(src.ok, "no preview of a damaged backup");
        await wv._wvBkPrune();
        for (const n of [noMarker, badMarker, badSize]) assert.isFalse(await IOUtils.exists(PathUtils.join(bk, n)), n + " removed");
        assert.isFalse(await IOUtils.exists(stale), "a partial folder an hour old: removed");
        assert.isTrue(await IOUtils.exists(fresh), "one being written: left");
        assert.isTrue(await IOUtils.exists(good.dir), "the good one stays");
        await IOUtils.remove(fresh, { recursive: true });
    });

    it("the startup gate: the update backup copies a store before the new version's first write of it", async function () {
        await resetBackups();
        await fixtures();
        await write(FIX, JSON.stringify({ v: "before the update" }));
        await setLastVersion("0.0.0-wvtest");
        const path = at(FIX);
        await wvT.withPref("weavero.backup.auto", true, async () => {
            const b = await boot(7);
            // The new version's first write and read, issued during the gate.
            const w = lib.wvStoreWrite(path, { v: "after the update" });
            const r = lib.wvStoreRead(path);
            await b.done();
            await w;
            assert.deepEqual((await r).doc, { v: "after the update" }, "the store went on after the gate");
        });
        const up = await listOf("update");
        assert.strictEqual(up.length, 1, "one update backup");
        assert.strictEqual(up[0].fromVersion, "0.0.0-wvtest");
        assert.strictEqual(up[0].toVersion, wv._version);
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(up[0].dir, "data", FIX))), { v: "before the update" }, "copied before the write");
        assert.deepEqual(JSON.parse(await readText(FIX)), { v: "after the update" });
        assert.strictEqual((await wv._wvBkStateRead()).lastVersion, wv._version, "the version is recorded");
        // The same version again: no backup.
        const again = await boot(1);
        await again.done();
        assert.strictEqual((await listOf("update")).length, 1, "no update backup without a version change");
    });

    // citations.43 in MJT's profile (2026-11-22): an install, then the verify
    // cycle's reload a second later, took TWO update backups of one version
    // (2026-11-22_201849_update, _201850_update): the reload's start read
    // state.json before the install's start had recorded the version. Five
    // update copies are kept, so each dev install would have pushed out two.
    it("two starts of one version close together (an install, then a reload) take ONE update backup", async function () {
        await resetBackups();
        await fixtures();
        await setLastVersion("0.0.0-wvtest");
        await wvT.withPref("weavero.backup.auto", true, async () => {
            // The second start begins while the first is still copying.
            const b1 = await boot(7);
            const b2 = await boot(7);
            await b1.done();
            await b2.done();
            // A start that read the state before the first one recorded the version, and the copy with it.
            await wv._wvBkStatePatch({ lastVersion: "0.0.0-wvtest", lastBackup: undefined });
            const b3 = await boot(7);
            await b3.done();
        });
        const up = await listOf("update");
        assert.strictEqual(up.length, 1, "one update backup for one version: " + up.map((e) => e.name).join(", "));
        assert.strictEqual(up[0].toVersion, wv._version);
        const st = await wv._wvBkStateRead();
        assert.strictEqual(st.lastVersion, wv._version, "the version is recorded");
        assert.strictEqual(st.lastBackup && st.lastBackup.name, up[0].name, "the last backup names the one kept");
    });

    // Review of 30 Dec 2026: the copy of the first update passed for one of the second, and what was done in between was in none.
    it("an update made again after going back with automatic backups off: a copy of its own", async function () {
        const X = "0.0.0-wvtest", start = async (version) => { wv._wvBkBoot(version, 7); await wv._wvBkBootPromise; await wv._wvBkSerial(async () => {}); wv._wvBkDestroy(); };
        await resetBackups();
        await fixtures();
        await setLastVersion(X);
        await wvT.withPref("weavero.backup.auto", true, () => start(wv._version));
        assert.strictEqual((await listOf("update")).length, 1, "fixture: the first update's");
        await wvT.withPref("weavero.backup.auto", false, () => start(X));
        assert.strictEqual((await wv._wvBkStateRead()).lastVersion, X, "fixture: back");
        await write(FIX, JSON.stringify({ v: "done in between" }));
        await wvT.withPref("weavero.backup.auto", true, () => start(wv._version));
        const up = await listOf("update");
        assert.strictEqual(up.length, 2, "one for each update");
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(up[0].dir, "data", FIX))), { v: "done in between" });
        assert.strictEqual((await wv._wvBkStateRead()).lastBackup.name, up[0].name);
    });

    // Review r3 (2026-12-23), finding 7: the version was recorded before the copy, and nothing
    // read the mark left by a copy cut short (Zotero closed or killed during it), so the update
    // had no backup. FAILS before the fix: no update backup at the second start.
    it("an update backup cut short by the end of Zotero is taken at the next start; a reload in the same run takes no second one", async function () {
        await resetBackups();
        await fixtures();
        const V = wv._version;
        const claim = async (at) => {
            const s = await wv._wvBkStateRead();
            s.lastVersion = V;
            s.updateClaim = { from: "0.0.0-wvtest", to: V, at };
            await wv._wvBkStateWrite(s);
        };
        await wvT.withPref("weavero.backup.auto", true, async () => {
            // A claim of this run: its copy is still being made (or was, by the instance a reload replaced).
            await claim(Date.now());
            await (await boot(7)).done();
            assert.strictEqual((await listOf("update")).length, 0, "a reload leaves the running copy alone");
            // A claim older than this Zotero: whoever made it is gone.
            await claim(Date.now() - 24 * 60 * 60 * 1000);
            await (await boot(1)).done();
            const up = await listOf("update");
            assert.strictEqual(up.length, 1, "the update backup is taken now");
            assert.strictEqual(up[0].fromVersion, "0.0.0-wvtest", "as the copy before the update");
            assert.strictEqual(up[0].toVersion, V);
            const st = await wv._wvBkStateRead();
            assert.isUndefined(st.updateClaim, "the mark is gone");
            assert.strictEqual(st.lastVersion, V);
            await (await boot(1)).done();
            assert.strictEqual((await listOf("update")).length, 1, "and not again");
        });
    });

    it("a staged restore is written at the next start before any store reads it, the current state backed up first; restoring that copy undoes it", async function () {
        await resetBackups();
        await fixtures();
        const winBefore = await readText("windows.json");
        setKeep(9);
        let b1;
        try {
            b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b1.ok);
            // What happens after the backup: a change, a new store, a setting.
            await write(FIX, JSON.stringify({ v: "C" }));
            await write(FIX_EXTRA, JSON.stringify({ extra: 1 }));
            setKeep(11);
            const st = await wv._wvBkStageRestore(b1.name, { data: true, settings: true });
            assert.isTrue(st.ok, "staged: " + st.problem);
            assert.isTrue(await IOUtils.exists(wv._wvBkPendingPath()));
            assert.deepEqual(JSON.parse(await readText(FIX)), { v: "C" }, "nothing written before the next start");
            // The next start.
            const b = await boot(1);
            assert.strictEqual(keepDaily(), 9, "the settings are back before init reads them (synchronously)");
            const firstRead = lib.wvStoreRead(at(FIX));
            await b.done();
            assert.deepEqual((await firstRead).doc, { v: "A", list: [1, 2, 3] }, "the first store read sees the restored file");
            assert.deepEqual(JSON.parse(await readText(FIX)), { v: "A", list: [1, 2, 3] });
            assert.isNull(await readText(FIX_EXTRA), "a store the backup lacks is removed");
            assert.deepEqual([...(await IOUtils.read(at(FIX_BIN)))], [...BIN]);
            assert.strictEqual(await readText("windows.json"), winBefore, "session state left as it is");
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()), "the staged restore is done");
            const state = await wv._wvBkStateRead();
            assert.deepInclude(state.lastRestore, { ok: true, name: b1.name, kind: "restore" });
            const pre = await listOf("pre-restore");
            assert.strictEqual(pre.length, 1, "the current state was backed up first");
            assert.strictEqual(pre[0].name, state.lastRestore.pre);
            assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(pre[0].dir, "data", FIX))), { v: "C" });
            assert.isTrue(await IOUtils.exists(PathUtils.join(pre[0].dir, "data", FIX_EXTRA)));
            assert.strictEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(pre[0].dir, "settings.json"))).prefs["backup.keepDaily"], 11);
            // Undo: restore the pre-restore copy.
            assert.isTrue((await wv._wvBkStageRestore(pre[0].name, {})).ok);
            const u = await boot(1);
            await u.done();
            // The restore's own verdict first, so a failure names its step ("backup
            // first:", "write:", "settings:") or a staged undo never read: the file
            // check alone said only "{v:'A'}, not {v:'C'}" (Zotero 11 full run,
            // 2026-11-28).
            await assertRestored(pre[0].name, "the undo");
            assert.deepEqual(JSON.parse(await readText(FIX)), { v: "C" }, "undone");
            assert.deepEqual(JSON.parse(await readText(FIX_EXTRA)), { extra: 1 });
            assert.strictEqual(keepDaily(), 11);
            // Data only: the settings stay.
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
            const d = await boot(1);
            await d.done();
            await assertRestored(b1.name, "the data-only restore");
            assert.deepEqual(JSON.parse(await readText(FIX)), { v: "A", list: [1, 2, 3] });
            assert.strictEqual(keepDaily(), 11, "settings untouched");
        }
        finally { clearKeep(); }
    });

    // The outline evaluation tool left in 1.4.0 (MJT 2026-12-30): nothing reads or writes its file, which is the user's.
    it("outline-eval.json, of the removed evaluation tool: a start leaves it, a backup holds it, and an older version's backup brings it back", async function () {
        const OE = "outline-eval.json";
        const TEXT = JSON.stringify({ producer: "weavero", schemaVersion: 2, cases: { "1:SPECKEY1": { verdict: "good", source: "extracted", snapshot: [{ title: "Introduction", items: [] }] } },
            classifications: { "1:SPECKEY1": { source: "extracted", flags: ["spacing"] } } }, null, 1);
        await resetBackups();
        await fixtures();
        await write(OE, TEXT);
        const b0 = await boot(1);
        await b0.done();
        assert.strictEqual(await readText(OE), TEXT, "a start: byte for byte");
        const r = await wv._wvBackupNow("manual", { quiet: true });
        assert.isTrue(r.ok, "backed up: " + r.error);
        assert.strictEqual(await IOUtils.readUTF8(PathUtils.join(r.dir, "data", OE)), TEXT, "in the backup");
        // As 1.3.9 made it: its version in the manifest, and the marker of that manifest.
        const mf = PathUtils.join(r.dir, "manifest.json");
        const m = JSON.parse(await IOUtils.readUTF8(mf));
        m.weaveroVersion = "1.3.9";
        await IOUtils.writeUTF8(mf, JSON.stringify(m));
        await IOUtils.writeUTF8(PathUtils.join(r.dir, "complete.sha256"), await lib.wvBkSha256(await IOUtils.read(mf)));
        await IOUtils.remove(at(OE));
        const st = await wv._wvBkStageRestore(r.name, { data: true, settings: false });
        assert.isTrue(st.ok, "staged: " + st.problem);
        const b1 = await boot(1);
        await b1.done();
        await assertRestored(r.name, "the restore");
        assert.strictEqual(await readText(OE), TEXT, "back, byte for byte");
    });

    // The other way a store's file changes under Weavero: the guard of lib/store.ts must take a restored file as its own.
    it("bookmarks, sessions and saved windows restored from Settings: the next start's first saves keep what came back, and copy nothing aside", async function () {
        const url = { type: "url", url: "https://example.org/wv-restored", label: "wv-restored" };
        const S = [
            { rel: "bookmarks.json", load: () => wv._bmInit(), save: () => wv._bmPersistSilent(), reset: () => { wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false; },
                list: () => wv._bmDoc.bookmarks, one: Object.assign({ id: "wv-restored" }, url) },
            { rel: "tab-sessions.json", load: () => wv._wvTabSessionInit(), save: () => wv._wvTabSessionPersist(true), reset: () => { wv._wvTabSessionInitPromise = null; wv._wvTabSessionDoc = null; wv._wvTabSessionReadOnly = false; },
                list: () => wv._wvTabSessionDoc.sessions, one: { id: "wv-restored", name: "x", created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [] }] } },
            { rel: "saved-windows.json", load: () => wv._wvSavedWindowsInit(), save: () => wv._wvSavedWindowsPersist(true), reset: () => { wv._wvSavedWinInitPromise = null; wv._wvSavedWinDoc = null; wv._wvSavedWinReadOnly = false; },
                list: () => wv._wvSavedWinDoc.windows, one: { id: "wv-restored", name: "x", kind: "reader", tabs: [], count: 0, sessionId: null } },
        ];
        const replaced = async () => (await IOUtils.getChildren(root)).filter((p) => /\.replaced-\d+$/.test(p)).sort();
        const has = async (s) => (await readText(s.rel)).includes("wv-restored");
        await resetBackups();
        for (const s of S) { await s.load(); await s.save(); }
        const before = new Map();
        for (const s of S) before.set(s.rel, await readText(s.rel));
        const had = await replaced();
        try {
            // A restore marks the saved windows as put back and writes them without indent (backups.ts bkSavedWindows): marked and
            // written so here already, the file restored is, to the byte, the one last saved, as said below.
            for (const s of S) {
                s.list().push(s.one);
                if (s.rel === "saved-windows.json") for (const e of s.list()) e.putBack = true;
                await s.save();
                if (s.rel === "saved-windows.json") await lib.wvStoreWrite(at(s.rel), wv._wvSavedWinDoc, { pretty: null });
                assert.isTrue(await has(s), "fixture: " + s.rel);
            }
            const b = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b.ok);
            // A real start has read no file yet; here the run goes on, and a second read with another content than Weavero's last
            // save is not taken for its own (lib/store.ts wvKnowRead). So it goes by hand: the file last saved is the one restored.
            for (const s of S) { await write(s.rel, before.get(s.rel)); assert.isFalse(await has(s), "fixture: gone, " + s.rel); }
            assert.isTrue((await wv._wvBkStageRestore(b.name, { data: true, settings: false })).ok);
            for (const s of S) s.reset();
            const st = await boot(1);
            const loads = S.map((s) => s.load());
            await st.done();
            await Promise.all(loads);
            await assertRestored(b.name, "the restore");
            for (const s of S) {
                assert.isTrue(s.list().some((e) => e.id === "wv-restored"), "read back: " + s.rel);
                await s.save();
                assert.isTrue(await has(s), "and kept by the first save: " + s.rel);
            }
            assert.deepEqual(await replaced(), had, "no copy: the restored files are Weavero's own");
        }
        finally {
            for (const s of S) { await lib.wvStoreChain(at(s.rel)); await write(s.rel, before.get(s.rel)); s.reset(); await s.load(); }
        }
    });

    /** `paths` cannot be removed nor written: their folder on Linux and macOS, the files themselves on Windows, as when
     *  another program holds them. Returns what lets them go. */
    const holdFiles = async (paths) => {
        const dirs = [...new Set(paths.map((p) => PathUtils.parent(p)))];
        const set = async (on) => {
            if (Zotero.isWin) { for (const p of paths) if (await IOUtils.exists(p)) await IOUtils.setWindowsAttributes(p, { readOnly: on }); }
            else for (const d of dirs) await IOUtils.setPermissions(d, on ? 0o555 : 0o755);
        };
        await set(true);
        return () => set(false);
    };

    // It ran at the next start that could read it, over what was done since (2026-12-26). Not on Windows: see below.
    // 2026-12-29: a file whose look at the disk was refused, and a folder that could not be listed, were left out without
    // a word: the backup passed as whole, and a restore of it took the file for one it lacks and removed it.
    describe("a file or a folder that is there and cannot be looked at", () => {
        const text = (v) => JSON.stringify({ v });
        const refusal = (path) => new DOMException("Could not look at `" + path + "': access denied", "NotAllowedError");
        const gone = (path) => new DOMException("Could not look at `" + path + "': file does not exist", "NotFoundError");
        /** `fn` with the plugin's own IOUtils[`op`] failing for `rel` ("" is weavero/ itself), `times` times. */
        const failing = async (op, rel, error, fn, times = Infinity) => {
            const io = Components.utils.getGlobalForObject(wv).IOUtils, orig = io[op], path = rel ? at(rel) : root;
            let n = 0;
            io[op] = async function (p, ...a) {
                if (p === path && n < times) { n++; throw error(p); }
                return orig.call(io, p, ...a);
            };
            let r;
            try { r = await fn(); } finally { io[op] = orig; }
            assert.isAbove(n, 0, "fixture: " + op + " of " + (rel || "weavero/") + " failed");
            return r;
        };
        const FILE = ["stat", FIX], FOLDER = ["getChildren", "_wv-test-bk"];
        const names = (r) => r.manifest.files.map((f) => f.path);
        const list = async () => (await wv._wvBkList()).length;
        beforeEach(async () => { await resetBackups(); await fixtures(); });
        after(async () => { await resetBackups(); });

        for (const [what, op, rel] of [["a file", ...FILE], ["a folder", ...FOLDER], ["the folder of Weavero's data", "getChildren", ""]]) {
            it("Back Up Now, " + what + " refused: no backup, and it says what holds it", async function () {
                const r = await failing(op, rel, refusal, () => wv._wvBackupNow("manual", { quiet: true }));
                assert.deepEqual([r.ok, r.kind], [false, "locked"], JSON.stringify(r));
                assert.include(r.error, rel || "weavero", "named");
                assert.strictEqual(await list(), 0, "none kept");
                assert.strictEqual((await wv._wvBkStateRead()).lastError.kind, "locked", "recorded");
            });
        }

        // The real refusal of the system, as a check of the ones made above. Windows takes no permission from a file's owner.
        if (!Zotero.isWin) it("Back Up Now, a folder without the permission to list it: no backup", async function () {
            await IOUtils.setPermissions(at("_wv-test-bk"), 0o000);
            let r;
            try { r = await wv._wvBackupNow("manual", { quiet: true }); }
            finally { await IOUtils.setPermissions(at("_wv-test-bk"), 0o755); }
            assert.deepEqual([r.ok, r.kind], [false, "locked"], JSON.stringify(r));
        });

        it("refused once, then not: the backup is whole", async function () {
            for (const [op, rel] of [FILE, FOLDER]) {
                const r = await failing(op, rel, refusal, () => wv._wvBackupNow("manual", { quiet: true }), 1);
                assert.isTrue(r.ok, r.error);
                assert.includeMembers(names(await wv._wvBkValidate(r.dir, true)), [FIX, FIX_NEST]);
            }
        });

        it("gone meanwhile: passed over, as before; the whole folder gone: an empty backup", async function () {
            for (const [op, rel, left] of [[...FILE, FIX], [...FOLDER, FIX_NEST]]) {
                const r = await failing(op, rel, gone, () => wv._wvBackupNow("manual", { quiet: true }));
                assert.isTrue(r.ok, r.error);
                assert.notInclude(names(await wv._wvBkValidate(r.dir, true)), left);
            }
            assert.deepEqual((await failing("getChildren", "", gone, () => wv._wvBkCollect(["data"], {}))).files, []);
        });

        it("a cache refused does not stop a backup, which never holds it", async function () {
            for (const rel of ["trace-_wv-test-bk.json", "cited-by"]) {
                const r = await failing("stat", rel, refusal, () => wv._wvBackupNow("manual", { quiet: true }));
                assert.isTrue(r.ok, rel + ": " + r.error);
                assert.includeMembers(names(await wv._wvBkValidate(r.dir, true)), [FIX, FIX_NEST]);
            }
        });

        it("a restore stops before its first write: every file here stays as it is", async function () {
            await write(FIX, text("in the backup"));
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b1.ok, b1.error);
            await write(FIX, text("here now"));
            await write(FIX_EXTRA, text("not in the backup"));
            const manifest = (await wv._wvBkValidate(b1.dir, true)).manifest;
            const here = async () => [...(await dataFiles())].map(([rel, b]) => rel + " " + String(b)).sort();
            const before = await here();
            for (const [op, rel] of [["stat", FIX_EXTRA], FOLDER]) {
                const e = await failing(op, rel, refusal, () => wv._wvBkPutData(b1.dir, manifest).then(() => null, (x) => x));
                assert.strictEqual(e && e.kind, "locked", rel);
                assert.deepEqual(await here(), before, "nothing written, " + rel);
                // The whole way: staged, then the next start, whose own copy of what is here comes first.
                assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
                await failing(op, rel, refusal, async () => { await (await boot(1)).done(); });
                const last = (await wv._wvBkStateRead()).lastRestore;
                assert.deepEqual([last.ok, last.problem], [false, "backup first: locked"], JSON.stringify(last));
                assert.deepEqual(await here(), before, "nothing written at the start, " + rel);
            }
        });
    });

    it("a staged restore that cannot be read at the start does not run later: called off, and said", async function () {
        if (Zotero.isWin) this.skip();
        const text = (v) => JSON.stringify({ v }), p = wv._wvBkPendingPath();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkNotifyRestore"), orig = wv._wvBkNotifyRestore, said = [];
        wv._wvBkNotifyRestore = (r) => { said.push(r); };
        try {
            for (const late of [true, false]) {   // readable a moment later, or never
                await resetBackups();
                await write(FIX, text("in the backup"));
                const b1 = await wv._wvBackupNow("manual", { quiet: true });
                await write(FIX, text("after it"));
                assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
                said.length = 0;
                await IOUtils.setPermissions(p, 0o000);
                const b = await boot(1);
                if (late) await IOUtils.setPermissions(p, 0o644);
                await b.done();
                assert.lengthOf(said, 1, "said, once");
                assert.isFalse(said[0].ok);
                if (late) assert.strictEqual(said[0].name, b1.name, "which backup");
                assert.isNull(await wv._wvBkPendingRead(), "none waiting");
                await write(FIX, text("done since"));
                await (await boot(1)).done();
                assert.strictEqual(await readText(FIX), text("done since"), "the next start leaves the work done since");
                assert.lengthOf(said, 1, "and has nothing to say");
            }
        }
        finally {
            if (own) wv._wvBkNotifyRestore = orig; else delete wv._wvBkNotifyRestore;
            await resetBackups();
        }
    });

    // Refused the read, it answered "empty", and the next record was written over all the others (2026-12-26).
    // Not on Windows: no permission there makes a file its owner cannot read.
    it("state.json that cannot be read now is not written over, but for the end of a restore", async function () {
        if (Zotero.isWin) this.skip();
        await resetBackups();
        const path = PathUtils.join(bk, "state.json");
        await wv._wvBkStateWrite({ lastVersion: "1.0", hiddenDone: 5 });
        try {
            await IOUtils.setPermissions(path, 0o000);
            await wv._wvBkStatePatch({ lastError: { at: 1 } });
            await IOUtils.setPermissions(path, 0o644);
            const s = await wv._wvBkStateRead();
            assert.deepEqual([s.lastVersion, s.hiddenDone, s.lastError], ["1.0", 5, undefined], "what it held is there");
            await IOUtils.setPermissions(path, 0o000);
            await wv._wvBkStatePatch({ pendingDone: 7 });
            assert.strictEqual((await wv._wvBkStateRead()).pendingDone, 7, "a restore that is over is recorded all the same");
            await IOUtils.setPermissions(path, 0o000);
            await wv._wvBkStatePatch({ pendingOffBefore: 9 });
            assert.strictEqual((await wv._wvBkStateRead()).pendingOffBefore, 9, "and one called off without being read");
            // Read at the second try: nothing lost.
            await wv._wvBkStateWrite({ lastVersion: "1.0" });
            await IOUtils.setPermissions(path, 0o000);
            const later = wv._wvBkStatePatch({ hiddenDone: 6 });
            await IOUtils.setPermissions(path, 0o644);
            await later;
            const t = await wv._wvBkStateRead();
            assert.deepEqual([t.lastVersion, t.hiddenDone], ["1.0", 6], "read again, then written");
            // Damaged: started afresh, as before.
            await IOUtils.writeUTF8(path, "{ cut");
            await wv._wvBkStatePatch({ hiddenDone: 8 });
            assert.strictEqual((await wv._wvBkStateRead()).hiddenDone, 8);
        }
        finally { await resetBackups(); }
    });

    // 24 December 2026: the staged restore's file is what makes a start restore. Not removable, it said nothing: the
    // restore ran again at every start, over what was done since, and one the user had cancelled ran all the same.
    describe("a staged restore whose file cannot be removed", () => {
        const text = (v) => JSON.stringify({ v });
        let b1, own, dir, free = null;
        beforeEach(async () => {
            await resetBackups();
            await write(FIX, text("in the backup"));
            b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b1.ok);
            await write(FIX, text("after it"));
            // In a folder of its own: the backups' folder itself stays writable.
            dir = PathUtils.join(PathUtils.tempDir, "wv-test-bk-staged-" + Date.now());
            await IOUtils.makeDirectory(dir);
            const path = PathUtils.join(dir, "restore.json");
            own = Object.prototype.hasOwnProperty.call(wv, "_wvBkPendingPath") ? wv._wvBkPendingPath : null;
            wv._wvBkPendingPath = () => path;
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
            free = await holdFiles([path]);
        });
        afterEach(async () => {
            if (free) await free();
            free = null;
            if (own) wv._wvBkPendingPath = own; else delete wv._wvBkPendingPath;
            await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
        });
        const start = async () => { const b = await boot(1); await b.done(); };

        it("done once: the next start leaves what was changed since", async function () {
            await start();
            await assertRestoredData("in the backup");
            assert.isTrue(await IOUtils.exists(wv._wvBkPendingPath()), "fixture: its file is still there");
            await write(FIX, text("changed after the restore"));
            await start();
            await assertRestoredData("changed after the restore");
            await free(); free = null;
            await start();
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()), "removed once it can be");
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
            await start();
            await assertRestoredData("in the backup");   // the same backup, asked for again
        });

        // Not on Windows: no permission there makes a file its owner cannot read.
        it("nor read, at the start: called off for good, and the same backup asked for again comes back", async function () {
            if (Zotero.isWin) this.skip();
            const p = wv._wvBkPendingPath(), had = Object.prototype.hasOwnProperty.call(wv, "_wvBkNotifyRestore"), orig = wv._wvBkNotifyRestore, said = [];
            wv._wvBkNotifyRestore = (r) => { said.push(r.ok); };
            try {
                await IOUtils.setPermissions(p, 0o000);
                await start();
                assert.isTrue(await IOUtils.exists(p), "fixture: its file is still there");
                assert.deepEqual(said, [false], "said: not restored");
                await IOUtils.setPermissions(p, 0o644);
                assert.isNull(await wv._wvBkPendingRead(), "Settings shows none waiting");
                await write(FIX, text("done since"));
                await start();
                await assertRestoredData("done since");
                assert.deepEqual(said, [false], "the next start has nothing to say");
                await free(); free = null;
                // The computer's clock set back since: what is asked for now is not taken for the one called off.
                await wv._wvBkStatePatch({ pendingOffBefore: Date.now() + 3600000 });
                assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
                assert.isNotNull(await wv._wvBkPendingRead(), "waiting for the next start");
                await start();
                await assertRestoredData("in the backup");
                assert.deepEqual(said, [false, true]);
            }
            finally { if (had) wv._wvBkNotifyRestore = orig; else delete wv._wvBkNotifyRestore; }
        });

        // Asked for at noon, the computer's clock set back an hour, then the start that cannot read it.
        it("nor read, at the start, the clock set back since it was asked for: called off for good too", async function () {
            if (Zotero.isWin) this.skip();
            const p = wv._wvBkPendingPath(), later = Date.now() + 3600000, d = JSON.parse(await IOUtils.readUTF8(p));
            await IOUtils.writeUTF8(p, JSON.stringify(Object.assign(d, { stagedAt: later })));
            await IOUtils.setModificationTime(p, later);
            await IOUtils.setPermissions(p, 0o000);
            await start();
            await start();   // and once more: the mark of the first is not taken back
            await IOUtils.setPermissions(p, 0o644);
            assert.strictEqual(JSON.parse(await IOUtils.readUTF8(p)).stagedAt, later, "fixture: its file is still there");
            assert.isNull(await wv._wvBkPendingRead(), "none waiting");
            await write(FIX, text("done since"));
            await start();
            await assertRestoredData("done since");
        });

        it("cancelled: it does not run at the next start", async function () {
            const said = await wv._wvBkCancelPending();
            assert.isTrue(await IOUtils.exists(wv._wvBkPendingPath()), "fixture: its file is still there");
            const shown = await wv._wvBkPendingRead();
            await start();
            await assertRestoredData("after it");
            assert.isNull(shown, "Settings showed none waiting");
            assert.isTrue(said, "answered: cancelled");
        });

        const assertRestoredData = async (v) => assert.strictEqual(await readText(FIX), text(v));
    });

    // Review of 30 Dec 2026: the start had read the staged restore already, and went on with it.
    describe("Settings used while a start is restoring", () => {
        const C = JSON.stringify({ v: "C" });
        /** `ask` while a start restores the backup it answers with, held before its first write. */
        const meanwhile = async (ask) => {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            await write(FIX, C);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkCreateNow"), orig = wv._wvBkCreateNow;
            let go = () => {};
            const held = new Promise((r) => { go = () => r(undefined); });
            wv._wvBkCreateNow = async function (why, o) { if (why === "pre-restore") await held; return orig.call(this, why, o); };
            try {
                const b = await boot(1), asked = ask(b1);
                await Promise.race([asked, wvT.sleep(500)]);   // fixed-wait: an answer given before the restore's end is the fault
                assert.strictEqual(await readText(FIX), C, "fixture: not written yet");
                go();
                const said = await asked;
                await b.done();
                await wv._wvBkSerial(async () => {});
                return { b1, said };
            }
            finally { go(); if (own) wv._wvBkCreateNow = orig; else delete wv._wvBkCreateNow; }
        };
        it("Cancel Restore: not said cancelled when it came back all the same", async () => {
            const { b1, said } = await meanwhile(() => wv._wvBkCancelPending());
            assert.notStrictEqual(await readText(FIX), C, "restored");
            await assertRestored(b1.name, "the restore");
            assert.deepEqual(said, { restored: b1.name });
        });
        it("Cancel Restore, and that start does not end: still to come, its file left", async () => {
            let there = false;
            const { said } = await meanwhile(async () => {
                const r = await wv._wvBkCancelPending(100);
                there = await IOUtils.exists(wv._wvBkPendingPath());
                return r;
            });
            assert.deepEqual([said, there], ["starting", true]);
        });
        it("Cancel Restore, and that start could not restore it: cancelled", async () => {
            const { said } = await meanwhile(async (b1) => {
                const r = wv._wvBkCancelPending();
                await IOUtils.writeUTF8(PathUtils.join(b1.dir, "data", FIX), JSON.stringify({ v: "A", list: [1, 2, 4] }));   // read again as it is written
                return r;
            });
            assert.strictEqual(await readText(FIX), C, "as it was");
            assert.isTrue(said);
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()));
        });
        it("another backup chosen: it waits for the next start, not taken away with the first one", async () => {
            const { b1, said } = await meanwhile((b) => wv._wvBkStageRestore(b.name, { data: true, settings: false }));
            try {
                assert.isTrue(said.ok);
                assert.strictEqual((await wv._wvBkPendingRead() || {}).name, b1.name, "staged");
            }
            finally { await wv._wvBkCancelPending(); }
        });
        // The same loss, at a start that could not read the staged restore: it calls it off, and takes its file away.
        /** `ask` while a start calls off a restore it could not read, held before it does. */
        const unread = async (ask) => {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            await write(FIX, C);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            const orig = wv._wvBkPendingUnread;
            let go = () => {};
            const held = new Promise((r) => { go = () => r(undefined); });
            wv._wvBkPendingReadSync = () => { throw new Error("refused"); };
            wv._wvBkPendingUnread = async function (...a) { await held; return orig.apply(this, a); };
            try {
                const b = await boot(1), asked = ask(b1);
                await Promise.race([asked, wvT.sleep(500)]);   // fixed-wait: an answer given before the start's end is the fault
                go();
                const said = await asked;
                await b.done();
                await wv._wvBkSerial(async () => {});
                assert.strictEqual(await readText(FIX), C, "fixture: nothing restored");
                return { b1, said };
            }
            finally { go(); delete wv._wvBkPendingUnread; delete wv._wvBkPendingReadSync; }
        };
        it("a start that could not read the restore, and a backup chosen meanwhile: it waits for the next start", async () => {
            const { b1, said } = await unread((b) => wv._wvBkStageRestore(b.name, { data: true, settings: false }));
            try {
                assert.isTrue(said.ok);
                assert.strictEqual((await wv._wvBkPendingRead() || {}).name, b1.name, "staged");
            }
            finally { await wv._wvBkCancelPending(); }
        });
        it("a start that could not read the restore, and Cancel Restore meanwhile: cancelled; past its limit, not", async () => {
            assert.isTrue((await unread(() => wv._wvBkCancelPending())).said);
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()));
            assert.strictEqual((await unread(() => wv._wvBkCancelPending(100))).said, "starting");
        });
        it("in Settings opened meanwhile: drawn again when that start ends", async function () {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
            assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
            let over = () => {};
            wv._wvBkBootRestoring = { work: new Promise((r) => { over = () => r(undefined); }), pending: { name: b1.name } };
            const pw = Zotero.Utilities.Internal.openPreferences("general");
            try {
                const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
                assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
                await pw.Zotero_Preferences.navigateToPane(paneID());
                const el = (id) => pw.document.getElementById(id);
                assert.ok(await wvT.waitFor(() => el("wv-bk-block") && el("wv-bk-block").getAttribute("data-wv-bound") === "true", 15000, 50), "bound");
                assert.isFalse(/** @type {any} */ (el("wv-bk-pending")).hidden, "fixture: shown as waiting");
                await IOUtils.remove(wv._wvBkPendingPath());   // as that start does at its end
                wv._wvBkBootRestoring = null;
                over();
                assert.ok(await wvT.waitFor(() => /** @type {any} */ (el("wv-bk-pending")).hidden, 5000, 50), "no more");
            }
            finally {
                wv._wvBkBootRestoring = null;
                over();
                try { pw.close(); } catch (e) {}
                await wvT.waitFor(() => !prefsOpen(), 8000, 50);
                await wv._wvBkCancelPending();
            }
        });
        it("in Settings: the button waits for the answer, and what came back is said", async function () {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
            assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkCancelPending"), orig = wv._wvBkCancelPending;
            let answer = (_v) => {};
            wv._wvBkCancelPending = () => new Promise((r) => { answer = r; });
            const pw = Zotero.Utilities.Internal.openPreferences("general");
            try {
                const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
                assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
                await pw.Zotero_Preferences.navigateToPane(paneID());
                const el = (id) => pw.document.getElementById(id);
                assert.ok(await wvT.waitFor(() => el("wv-bk-block") && el("wv-bk-block").getAttribute("data-wv-bound") === "true", 15000, 50), "bound");
                const btn = /** @type {any} */ (el("wv-bk-pending-cancel")), said = () => plain(el("wv-bk-status").textContent || "");
                btn.click();
                assert.ok(await wvT.waitFor(() => btn.disabled, 5000, 50), "busy");
                answer("starting");
                assert.ok(await wvT.waitFor(() => !btn.disabled, 5000, 50), "free again");
                assert.strictEqual(said(), plain(lib.wvStr("weavero-pref-backups-cancel-starting", null, null)), "the start has not ended");
                btn.click();
                assert.ok(await wvT.waitFor(() => btn.disabled, 5000, 50), "busy, asked again");
                answer({ restored: b1.name });
                assert.ok(await wvT.waitFor(() => !btn.disabled, 5000, 50), "free again");
                assert.strictEqual(said(), plain(lib.wvStr("weavero-backups-restored", { date: wv._wvBkDateText(lib.wvBkParseName(b1.name).at) }, null)));
            }
            finally {
                if (own) wv._wvBkCancelPending = orig; else delete wv._wvBkCancelPending;
                try { pw.close(); } catch (e) {}
                await wvT.waitFor(() => !prefsOpen(), 8000, 50);
                await wv._wvBkCancelPending();
            }
        });
    });

    // Real restores, 2026-12-23: the session current at the backup was current again, over the windows of another one,
    // and the next switch recorded those into it (23 of 27 tabs lost on Zotero 10, 27 of 27 on Zotero 11).
    it("restored sessions come back with none current, and undoing it too; a restore of the settings alone leaves them", async () => {
        await resetBackups();
        const SESS = "tab-sessions.json";
        const s = (id, key) => ({ id, name: id, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [{ type: "reader", title: key, libraryID: 1, itemKey: key, location: null, selected: true }] }] });
        const then = { version: 1, activeSessionId: "a", zpin: 1, sessions: [s("a", "AAAAAAAA"), s("b", "BBBBBBBB")] };
        const now = { version: 1, activeSessionId: "b", switchingTo: "b", zpin: 1, sessions: [s("a", "AAAAAAAA"), s("b", "CCCCCCCC")] };
        const none = (d) => { const c = Object.assign({}, d, { activeSessionId: null }); delete c.switchingTo; return c; };
        const inFile = async () => JSON.parse(await readText(SESS));
        const restore = async (name, o) => {
            assert.isTrue((await wv._wvBkStageRestore(name, o)).ok, "staged");
            await (await boot(1)).done();
            await assertRestored(name, "the restore");
            return (await wv._wvBkStateRead()).lastRestore;
        };
        await write(SESS, JSON.stringify(then));
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        await write(SESS, JSON.stringify(now));
        await restore(b1.name, { data: false, settings: true });
        assert.deepEqual(await inFile(), now, "the settings alone: the sessions as they were");
        assert.isTrue((await restore(b1.name, { data: true, settings: false })).sessions, "there are sessions to choose from");
        assert.deepEqual(await inFile(), none(then), "both sessions whole, none current");
        const pre = (await listOf("pre-restore")).find((e) => e.name !== b1.name);
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(pre.dir, "data", SESS))), now, "the copy made before holds what was current");
        await restore(pre.name, { data: true, settings: false });
        assert.deepEqual(await inFile(), none(now), "undone, by the same rule");
    });

    // Review b4read D1 (2026-12-27): the file can be another computer's, whose numbers are other papers' (saved-windows.ts).
    it("restored saved windows are marked as put back, all of them, and nothing else in them changes", async () => {
        await resetBackups();
        const SW = "saved-windows.json", was = (await IOUtils.exists(at(SW))) ? await readText(SW) : null;
        const w = (id) => ({ id, name: id, kind: "reader", savedAt: 5, count: 1, tabs: [{ itemID: 1, title: "WV-TEST " + id }] });
        const then = { version: 1, windows: [w("a"), w("b")] };
        try {
            await write(SW, JSON.stringify(then));
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            await write(SW, JSON.stringify({ version: 1, windows: [w("c")] }));
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            await (await boot(1)).done();
            await assertRestored(b1.name, "the restore");
            assert.deepEqual(JSON.parse(await readText(SW)), { version: 1, windows: then.windows.map((x) => Object.assign({}, x, { putBack: true })) });
        }
        finally { if (was === null) await IOUtils.remove(at(SW), { ignoreAbsent: true }); else await write(SW, was); }
    });

    // A restore that fails halfway puts back what was there, from the copy made just before. That copy unreadable, or the
    // putting back refused, the notice said all the same that data and settings were as before (the master, 2026-12-29).
    describe("a staged restore that stops halfway", () => {
        const C = JSON.stringify({ v: "C" }), D = JSON.stringify({ v: "D" });
        /** Backup b1 staged over `C` and `D`; the restore's `at`th write is refused, after `then(the undo copy's folder)`; `on`: and
         *  every one after it. What it recorded. */
        const halfway = async (atWrite, then, on = false) => {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b1.ok, "backed up: " + b1.error);
            await write(FIX, C);
            await write(FIX_NEST, D);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkWriteStore"), orig = wv._wvBkWriteStore;
            let n = 0;
            wv._wvBkWriteStore = async function (rel, bytes) {
                if (++n < atWrite || (n > atWrite && !on)) return orig.call(this, rel, bytes);
                if (then && n === atWrite) await then((await listOf("pre-restore"))[0].dir);
                throw new Error("refused");
            };
            try { const b = await boot(1); await b.done(); }
            finally { if (own) wv._wvBkWriteStore = orig; else delete wv._wvBkWriteStore; }
            const r = (await wv._wvBkStateRead()).lastRestore;
            assert.isAtLeast(n, atWrite, "fixture: a write was refused");
            assert.isFalse(r.ok, "fixture: the restore failed");
            return { r, b1 };
        };
        const spoil = (dir) => IOUtils.writeUTF8(PathUtils.join(dir, "data", FIX), "{\"damaged\":1}");
        const now = async () => [await readText(FIX), await readText(FIX_NEST)];
        /** The lines of the notice about `r`, told from any other by its line `with_`; without it, by the notice's id. */
        const toast = async (r, with_ = "") => {
            const said = [], own = Object.prototype.hasOwnProperty.call(wv, "_wvToast") ? wv._wvToast : null;
            wv._wvToast = (_title, l, o) => { if (with_ ? l.map(plain).includes(plain(with_)) : o && o.id === "wv-bk-toast") said.push(l.map(plain)); };
            try {
                notices.filter(([k]) => k === "_wvBkNotifyRestore")[0][2].call(wv, r);   // the plugin's, which the other cases hold back
                assert.isOk(await wvT.waitFor(() => said.length > 0, 8000), "said");
            }
            finally { if (own) wv._wvToast = own; else delete wv._wvToast; }
            return said[0];
        };
        const lines = async (r) => (await toast(r, r.problem)).slice(0, -1);
        const str = (id, args) => plain(lib.wvStr(id, args, null));
        const dateOf = (b) => wv._wvBkDateText(lib.wvBkParseName(b.name).at);

        const kept = (dir) => IOUtils.exists(PathUtils.join(dir, "keep"));

        it("put back from the copy made just before: as it was, and said so; that copy is marked to stay before the first write, and only while it is needed", async function () {
            let marked = false;
            const { r, b1 } = await halfway(2, async (dir) => { marked = await kept(dir); });
            assert.isTrue(marked, "marked while the restore writes");
            assert.isFalse(await kept(PathUtils.join(bk, r.pre)), "put back: like the other backups again");
            assert.deepEqual(await now(), [C, D]);
            assert.isNotOk(r.half);
            assert.deepEqual(await lines(r), [str("weavero-backups-restore-failed", { date: dateOf(b1) })]);
        });
        it("that copy damaged: said as it is, its folder named and kept", async function () {
            const { r, b1 } = await halfway(2, spoil);
            assert.notDeepEqual(await now(), [C, D], "fixture: half of the backup is there");
            assert.isTrue(r.half, "recorded");
            assert.isOk(r.pre);
            const said = await lines(r);
            assert.deepEqual(said, [str("weavero-backups-restore-half", { date: dateOf(b1) }), str("weavero-backups-restore-half-kept", { folder: r.pre })]);
            assert.include(said[1], r.pre);
            const dir = PathUtils.join(bk, r.pre);
            assert.strictEqual((await wv._wvBkStageRestore(r.pre, {})).problem, "damaged-kept");
            assert.strictEqual((await wv._wvBkSourceOf(r.pre)).problem, "damaged-kept");
            // A file short: the list's quick check sees it too, and removes any other such backup.
            await IOUtils.remove(PathUtils.join(dir, "data", FIX));
            await wv._wvBkPrune();
            assert.strictEqual(await IOUtils.readUTF8(PathUtils.join(dir, "data", ...FIX_NEST.split("/"))), D, "what was there is still in it");
        });
        it("nothing written yet: as it was, that copy damaged or not", async function () {
            const { r } = await halfway(1, spoil);
            assert.deepEqual(await now(), [C, D]);
            assert.isNotOk(r.half);
        });
        it("nothing was there before, so no copy: what was written is taken out, and nothing else", async function () {
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkCreateNow"), orig = wv._wvBkCreateNow;
            wv._wvBkCreateNow = function (why, o) { return why === "pre-restore" ? Promise.resolve({ ok: true, dir: null, name: null, empty: true }) : orig.call(this, why, o); };
            try {
                const { r } = await halfway(2, null);
                assert.deepEqual(await now(), [C, null], "the one written first is gone (by name: the nested one), the other untouched");
                assert.isNotOk(r.half);
            }
            finally { if (own) wv._wvBkCreateNow = orig; else delete wv._wvBkCreateNow; }
        });
        it("every write refused from the second on (a full disk): that copy stays through the clean-up, and once it is restored it is like the others", async function () {
            const { r } = await halfway(2, null, true);
            assert.isTrue(r.half);
            const dir = PathUtils.join(bk, r.pre);
            assert.isTrue(await kept(dir), "kept");
            assert.isTrue((await wv._wvBkStageRestore(r.pre, { data: true, settings: false })).ok, "staged");
            const b = await boot(1); await b.done();
            await assertRestored(r.pre, "the copy named in the notice");
            assert.deepEqual(await now(), [C, D]);
            assert.isFalse(await kept(dir), "not needed any more");
        });
        it("that copy cannot be marked to stay: nothing is restored", async function () {
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkKeep"), orig = wv._wvBkKeep;
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            await write(FIX, C);
            await write(FIX_NEST, D);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
            wv._wvBkKeep = () => Promise.reject(new Error("refused"));
            try { const b = await boot(1); await b.done(); }
            finally { if (own) wv._wvBkKeep = orig; else delete wv._wvBkKeep; }
            const r = (await wv._wvBkStateRead()).lastRestore;
            assert.deepEqual([r.ok, !!r.half, ...await now()], [false, false, C, D]);
            assert.include(r.problem, "backup first");
        });
        // Zotero ended in the middle of the restore: its first file is the backup's, and the copy of before is there, marked.
        const ended = async (settings = false, noDefault = "") => {
            const prefs = Services.prefs.getBranch("extensions.zotero.weavero.");
            await resetBackups();
            await fixtures();
            if (settings) setKeep(5);
            if (noDefault) prefs.setStringPref(noDefault, "x");   // in the backup alone
            const A = await readText(FIX), b1 = await wv._wvBackupNow("manual", { quiet: true });
            await write(FIX, C);
            await write(FIX_NEST, D);
            if (settings) setKeep(12);
            if (noDefault) prefs.clearUserPref(noDefault);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings })).ok, "staged");
            if (settings) {
                wv._wvBkBootAsync = async () => {};   // ended there: the settings are the backup's already
                try { wv._wvBkBoot(wv._version, 1); await wv._wvBkBootPromise; } finally { delete wv._wvBkBootAsync; wv._wvBkDestroy(); }
                assert.strictEqual(keepDaily(), 5, "fixture: applied");
            }
            const pre = await wv._wvBkCreateNow("pre-restore", { skipEmpty: true });
            assert.isTrue(pre.ok, "fixture: the copy of before");
            await IOUtils.writeUTF8(PathUtils.join(pre.dir, "keep"), String(JSON.parse(await IOUtils.readUTF8(wv._wvBkPendingPath())).stagedAt));
            await write(FIX, A);
            return { b1, pre };
        };
        it("Zotero ended while it was restoring: the next start goes on, and the undo copy is the one from before", async function () {
            const { b1, pre } = await ended();
            const b = await boot(1); await b.done();
            await assertRestored(b1.name, "done at the second start");
            const r = (await wv._wvBkStateRead()).lastRestore;
            assert.strictEqual(r.pre, pre.name, "not a copy of the half restored files");
            assert.strictEqual((await listOf("pre-restore")).length, 1);
            assert.strictEqual(await IOUtils.readUTF8(PathUtils.join(pre.dir, "data", FIX)), C);
            assert.isFalse(await kept(pre.dir), "done: like the others");
        });
        it("Zotero ended while it was restoring, and the next start cannot go on: as before the restore, and said so", async function () {
            const { b1, pre } = await ended();
            await IOUtils.writeUTF8(PathUtils.join(b1.dir, "data", FIX), "{\"damaged\":1}");
            const b = await boot(1); await b.done();
            const r = (await wv._wvBkStateRead()).lastRestore;
            assert.deepEqual([r.ok, !!r.half, r.pre, ...await now()], [false, false, pre.name, C, D]);
        });
        it("the same with settings, and the backup's cannot be read any more: the user's own are back too", async function () {
            try {
                const { b1, pre } = await ended(true);
                await IOUtils.writeUTF8(PathUtils.join(b1.dir, "settings.json"), "{\"damaged\":1}");
                const b = await boot(1); await b.done();
                const r = (await wv._wvBkStateRead()).lastRestore;
                assert.deepEqual([r.ok, !!r.half, r.pre, ...await now()], [false, false, pre.name, C, D]);
                assert.strictEqual(keepDaily(), 12, "as before the restore");
            }
            finally { clearKeep(); }
        });
        // The second start: b1 damaged, so it cannot go on. What it recorded, and the settings then.
        const failed = async (b1) => {
            await spoil(b1.dir);
            const b = await boot(1); await b.done();
            const r = (await wv._wvBkStateRead()).lastRestore;
            return [r.ok, !!r.half, keepDaily()];
        };
        const BEFORE = () => PathUtils.join(bk, "restore-before.json");
        it("the settings of before held for a moment as the next start begins: read again, and put back", async function () {
            const orig = Zotero.File.getContents;
            try {
                const { b1 } = await ended(true);
                let n = 0;
                Zotero.File.getContents = function (/** @type {any} */ f, ...a) { if (String(f && f.path || f).endsWith("restore-before.json")) { n++; throw new Error("held"); } return orig.call(this, f, ...a); };
                assert.deepEqual(await failed(b1), [false, false, 12]);
                assert.strictEqual(n, 1, "fixture: refused once");
                assert.isFalse(await IOUtils.exists(BEFORE()), "not needed any more");
            }
            finally { Zotero.File.getContents = orig; clearKeep(); }
        });
        it("the settings of before refused for good: said half done, and their file stays", async function () {
            try {
                const { b1 } = await ended(true);
                // Windows takes no reading away by a file's permissions: a folder of its name, which no reading gets through.
                if (Zotero.isWin) { await IOUtils.remove(BEFORE()); await IOUtils.makeDirectory(BEFORE()); }
                else await IOUtils.setPermissions(BEFORE(), 0, false);
                assert.deepEqual((await failed(b1)).slice(0, 2), [false, true]);
                assert.isTrue(await IOUtils.exists(BEFORE()), "kept");
            }
            finally { await IOUtils.remove(BEFORE(), { ignoreAbsent: true, recursive: true }); clearKeep(); }
        });
        it("a text setting without a default that only the backup had: emptied when the settings are put back, so it can be saved again", async function () {
            const K = "wvTestBkBefore" + Date.now(), prefs = Services.prefs.getBranch("extensions.zotero.weavero.");
            try {
                const { b1 } = await ended(true, K);
                assert.strictEqual(prefs.getStringPref(K, "-"), "x", "fixture: brought by the first start");
                assert.deepEqual(await failed(b1), [false, false, 12]);
                assert.strictEqual(prefs.getStringPref(K, "-"), "");
            }
            finally { prefs.clearUserPref(K); clearKeep(); }
        });
        /** Two starts of one restore: what `wv[name]` finds at the second, before it answers. */
        const during = async (name, look) => {
            const own = Object.prototype.hasOwnProperty.call(wv, name), orig = wv[name];
            wv[name] = async function (...a) { await look(...a); return orig.apply(this, a); };
            try { const b = await boot(1); await b.done(); }
            finally { if (own) wv[name] = orig; else delete wv[name]; }
        };
        it("Zotero ended while it was restoring: the stores wait from the moment the copy of before is found, however long its reading takes", async function () {
            const { pre } = await ended();
            const putting = [];
            await during("_wvBkValidate", (dir, full) => { if (dir === pre.dir && full) putting.push(wv._wvBkBootPutting); });
            assert.isAtLeast(putting.length, 1, "fixture: read again");
            assert.isTrue(putting.every((x) => x === true), JSON.stringify(putting));
        });
        it("the copy of before stays marked, and the settings of before stay, until the staged restore's file is gone", async function () {
            try {
                const { pre } = await ended(true), before = PathUtils.join(bk, "restore-before.json");
                let then = null;
                await during("_wvBkPendingGone", async () => { then = [await kept(pre.dir), await IOUtils.exists(before)]; });
                assert.deepEqual(then, [true, true], "before");
                assert.deepEqual([await kept(pre.dir), await IOUtils.exists(before)], [false, false], "after");
            }
            finally { clearKeep(); }
        });
        it("Zotero ended while it was restoring, and the copy of before is not whole: the restore goes on, and that copy stays and is the one named", async function () {
            const { b1, pre } = await ended();
            await spoil(pre.dir);
            const b = await boot(1); await b.done();
            await assertRestored(b1.name, "done at the second start");
            await wv._wvBkPrune();
            assert.deepEqual([(await wv._wvBkStateRead()).lastRestore.pre, await kept(pre.dir)], [pre.name, true]);
        });
        it("the same, and the restore cannot go on: said half done, with that copy's name", async function () {
            const { b1, pre } = await ended();
            await spoil(pre.dir);
            await spoil(b1.dir);
            const b = await boot(1); await b.done();
            const r = (await wv._wvBkStateRead()).lastRestore;
            assert.deepEqual([r.ok, !!r.half, r.pre, await kept(pre.dir)], [false, true, pre.name, true]);
        });
        it("Zotero ended while it was restoring, and the staged restore cannot be read at the next start: said half done, with the copy's name", async function () {
            const { pre } = await ended(true);
            wv._wvBkPendingReadSync = () => { throw new Error("refused"); };
            try {
                const b = await boot(1); await b.done();
                const r = (await wv._wvBkStateRead()).lastRestore;
                assert.deepEqual([r.ok, !!r.half, r.pre, await kept(pre.dir)], [false, true, pre.name, true]);
                assert.strictEqual(keepDaily(), 12, "the user's own settings are back");
                assert.isFalse(await IOUtils.exists(BEFORE()), "not needed any more");
            }
            finally { delete wv._wvBkPendingReadSync; clearKeep(); }
        });
        it("a file too large for a backup, so in no copy, is never written over", async function () {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true }), size = lib.WV_BK_FILE_CAP + 1;
            await IOUtils.write(at(FIX), new Uint8Array(size));
            await write(FIX_NEST, D);
            try {
                // The list before it: the file is here, and stops it; the settings alone can be restored.
                const src = await wv._wvBkSourceOf(b1.name), list = await wv._wvBkPreview(src), row = list.lines.map(plain).filter((l) => l.startsWith(FIX + ":"));
                assert.lengthOf(row, 1);
                assert.notInclude(row[0], str("weavero-backups-diff-file-added"), "it is here now");
                assert.include(row[0], str("weavero-backups-diff-file-not-copied"));
                assert.deepEqual([list.blocked, (await wv._wvBkPreview(src, { data: false })).blocked], [true, false]);
                assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
                const b = await boot(1); await b.done();
                const r = (await wv._wvBkStateRead()).lastRestore;
                assert.deepEqual([r.ok, !!r.half, (await IOUtils.stat(at(FIX))).size, await readText(FIX_NEST)], [false, false, size, D]);
                assert.include(r.problem, FIX);
                const notice = await toast(r);
                assert.isFalse(notice.some((l) => l.includes("not in the copy")), "none of the code's own words: " + notice.join(" | "));
                const one = str("weavero-backups-restore-too-large", { date: dateOf(b1), file: FIX });
                assert.deepEqual(notice, [one], "the notice is one sentence");
                assert.deepEqual(wv._wvBkNotDoneText(r, dateOf(b1)).map(plain), [one], "the same for Settings");
                assert.include(one, FIX);
            }
            finally { await IOUtils.remove(at(FIX), { ignoreAbsent: true }); }
        });
        it("the copy made before a restore goes back over a file that is too large to copy now; a restore does not", async function () {
            await resetBackups();
            await fixtures();
            const had = await readText(FIX), size = lib.WV_BK_FILE_CAP + 1;
            const pre = await wv._wvBackupNow("pre-restore", { quiet: true }), v = await wv._wvBkValidate(pre.dir, true);
            assert.isTrue(v.ok, "fixture: a whole copy");
            await IOUtils.write(at(FIX), new Uint8Array(size));
            try {
                let said = "";
                try { await wv._wvBkPutData(pre.dir, v.manifest, false); } catch (e) { said = String(e); }
                assert.include(said, FIX, "a restore stops at it");
                assert.strictEqual((await IOUtils.stat(at(FIX))).size, size, "and leaves it");
                await wv._wvBkPutData(pre.dir, v.manifest, true);
                assert.strictEqual(await readText(FIX), had, "put back: the file of before");
            }
            finally { await IOUtils.remove(at(FIX), { ignoreAbsent: true }); }
        });
        it("a backup damaged after it was chosen: the notice names its file in plain words", async function () {
            for (const word of ["size", "hash"]) {   // another length, and the same
                await resetBackups();   // a copy of its own: a start removes a damaged one
                await fixtures();
                const b1 = await wv._wvBackupNow("manual", { quiet: true }), file = PathUtils.join(b1.dir, "data", FIX);
                assert.deepEqual(await wv._wvBkStageRestore(b1.name, { data: true, settings: false }), { ok: true }, "staged, " + word);
                await IOUtils.writeUTF8(file, word === "size" ? "{\"damaged\":1}" : (await IOUtils.readUTF8(file)).slice(0, -1) + " ");
                const b = await boot(1); await b.done();
                const r = (await wv._wvBkStateRead()).lastRestore, notice = await toast(r);
                assert.strictEqual(r.problem, word + " " + FIX, "fixture");
                assert.isFalse(notice.some((l) => l.includes(word + " ")), "none of the code's own words: " + notice.join(" | "));
                assert.deepEqual(notice, [str("weavero-backups-restore-failed", { date: dateOf(b1) }), str("weavero-backups-restore-file", { file: FIX })]);
            }
        });
        it("a backup that cannot be read, or not removed, is not said removed", async function () {
            await resetBackups();
            await fixtures();
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            /** @type {Array<[string, any]>} */ const refused = [["_wvBkValidate", { ok: false, problem: "read x", damaged: false }], ["_wvBkDropDamaged", "held"]];
            for (const [name, answer] of refused) {
                if (name === "_wvBkDropDamaged") await IOUtils.writeUTF8(PathUtils.join(b1.dir, "data", FIX), "{\"damaged\":1}");
                const own = Object.prototype.hasOwnProperty.call(wv, name), orig = wv[name];
                wv[name] = () => Promise.resolve(answer);
                try {
                    assert.strictEqual((await wv._wvBkStageRestore(b1.name, {})).problem, "unreadable", name);
                    assert.strictEqual((await wv._wvBkSourceOf(b1.name)).problem, "unreadable", name);
                }
                finally { if (own) wv[name] = orig; else delete wv[name]; }
                assert.isTrue(await IOUtils.exists(b1.dir));
            }
            assert.strictEqual(plain(wv._wvBkProblemText("unreadable")), str("weavero-backups-unreadable"));
        });
    });

    it("the restore's notice says to choose a session only when sessions came back", async () => {
        const said = [], own = Object.prototype.hasOwnProperty.call(wv, "_wvToast") ? wv._wvToast : null, on = wv._wvGetEnableTabSessions;
        const name = "2026-12-01_101112_manual";
        const tell = notices.filter(([k]) => k === "_wvBkNotifyRestore")[0][2];   // the plugin's, which the other cases hold back
        const mine = plain(lib.wvStr("weavero-backups-restored", { date: wv._wvBkDateText(lib.wvBkParseName(name).at) }, null));
        wv._wvToast = (_title, lines, opts) => { const l = lines.map(plain); if (l[0] === mine) said.push({ lines: l, stays: !opts.autoCloseMs }); };
        try {
            for (const [sessions, enabled] of [[true, true], [false, true], [true, false]]) {
                wv._wvGetEnableTabSessions = () => enabled;
                const n = said.length;
                tell.call(wv, { ok: true, name, sessions });
                assert.isOk(await wvT.waitFor(() => said.length > n, 8000), "said");
            }
        }
        finally {
            if (own) wv._wvToast = own; else delete wv._wvToast;
            delete wv._wvGetEnableTabSessions;
            if (wv._wvGetEnableTabSessions !== on) wv._wvGetEnableTabSessions = on;
        }
        const line = plain(lib.wvStr("weavero-backups-restored-sessions", null, null));
        assert.deepEqual(said.map((t) => [t.lines.length, t.lines.includes(line), t.stays]), [[2, true, true], [1, false, false], [1, false, false]]);
    });

    // Review of 1.4.0, 2026-12-18. init's migration phase is played by hand after boot(), as index.ts runs it.
    // safe141 (2026-12-23): the 20 s limit, reached while the files were being put back, opened the stores: they read
    // the old files, and the next edit wrote those over the restored ones.
    it("a staged restore that is putting the files back is waited for past the startup's limit", async function () {
        this.timeout(60000);
        await resetBackups();
        await fixtures();
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        await write(FIX, JSON.stringify({ v: "C" }));
        assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkPutData") ? wv._wvBkPutData : null, put = wv._wvBkPutData;
        let go, started;
        const hold = new Promise((r) => { go = r; }), atPut = new Promise((r) => { started = r; });
        wv._wvBkPutData = async function (...a) { started(); await hold; return put.apply(this, a); };
        /** @type {any[]} */
        const reads = [];
        try {
            const b = await boot(1);
            lib.wvStoreRead(at(FIX)).then((r) => { reads.push(r); });
            await atPut;
            await wvT.sleep(21000); // fixed-wait: past the startup's 20 s
            assert.equal(reads.length, 0, "no store is read while the files are put back");
            go();
            await b.done();
        }
        finally {
            go();
            if (own) wv._wvBkPutData = own;
            else delete wv._wvBkPutData;
        }
        await assertRestored(b1.name, "the restore");
        assert.ok(await wvT.waitFor(() => reads.length > 0, 5000, 20), "then it is");
        assert.deepEqual(reads[0].doc, { v: "A", list: [1, 2, 3] }, "with what was restored");
    });

    describe("a staged restore that fails, across the G5 Settings", () => {
        const B = "extensions.zotero.weavero.";
        const SW = "enableItemsTreeFilter";
        let KEYS = [], saved = {};
        // All switches but settingsG5SectionsOff, a string.
        const getB = (k) => (!Services.prefs.prefHasUserValue(B + k) ? undefined
            : Services.prefs.getPrefType(B + k) === Services.prefs.PREF_STRING ? Services.prefs.getStringPref(B + k) : Services.prefs.getBoolPref(B + k));
        const put = (o) => {
            for (const k of KEYS) {
                try { Services.prefs.clearUserPref(B + k); } catch (e) {}
                if (typeof o[k] === "string") Services.prefs.setStringPref(B + k, o[k]);
                else if (o[k] !== undefined) Services.prefs.setBoolPref(B + k, o[k]);
            }
        };
        before(function () {
            for (const m of ["_wvSettingsG5Pending", "_wvSettingsG5Migrate", "_wvSettingsG5Done"]) wvT.method(m);
            KEYS = ["settingsG5Migrated", "settingsG5", "settingsG5Own", "settingsG5SectionsOff", "enableFilters", ...lib.WV_G5_SECTION_SWITCHES.enableFilters];
            assert.include(KEYS, SW);
            for (const k of KEYS) saved[k] = getB(k);
        });
        after(() => put(saved));
        /** A backup of the settings `old`, then `now` in place, the backup staged and its data damaged; the next start. */
        const failing = async (old, now) => {
            await resetBackups();
            await fixtures();
            put(old);
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b1.ok);
            put(now);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: true })).ok, "staged");
            await IOUtils.writeUTF8(PathUtils.join(b1.dir, "data", FIX), "{\"damaged\":1}");
            const b = await boot(1);
            const mig = wv._wvSettingsG5Pending() ? wv._wvSettingsG5Migrate() : null;
            await b.done();
            const rep = mig && await mig;
            assert.isFalse((await wv._wvBkStateRead()).lastRestore.ok, "fixture: the restore failed");
            return rep;
        };

        it("settings from 1.3.x restored over G5 ones: the features stay on", async function () {
            await failing({ enableFilters: false }, { settingsG5Migrated: true, settingsG5: true });
            assert.isUndefined(getB("enableFilters"), "the user's settings are back");
            assert.isUndefined(getB(SW), "Sort and Filters' features untouched");
            assert.isTrue(wv._wvSettingsG5Done(), "migrated, as before the restore");
        });

        it("G5 settings restored over 1.3.x ones: those are migrated all the same", async function () {
            await failing({ settingsG5Migrated: true, settingsG5: true }, { enableFilters: false });
            assert.isFalse(getB("enableFilters"), "the user's settings are back");
            assert.isOk(await wvT.waitFor(() => getB(SW) === false && wv._wvSettingsG5Done(), 10000, 50), "Sort and Filters' features off, as under 1.3.x");
        });
    });

    // At a start of Zotero the settings are restored before init registers the defaults
    // (index.ts _wvInitEarly): Gecko then holds the user's values alone. Seen by hand
    // 2026-12-23: a setting at its default in the backup and changed since kept the later
    // value, as if it were one Gecko could not create again. A plugin reload does not show it
    // (the session keeps the defaults): cold() makes that start here.
    describe("a restore at a start of Zotero, before the defaults are registered", () => {
        const B = "extensions.zotero.weavero.";
        const user = Services.prefs.getBranch(B);
        /** @type {Record<string, any>} */ const was = {};
        // One of each kind, all with an observer that only logs or none that matters here:
        // a switch, a switch 1.3.x has not, a number, a text, a pre-release feature's switch.
        const SAMPLE = { enableAnnPaneFilter: null, expandScroll: null, titleLinesCount: 6, "listSort.references": "year:desc", collectionsSearchFolders: null };
        const SET = "backup.keepDaily";
        let G5 = [];
        const get = (k) => {
            if (!user.prefHasUserValue(k)) return undefined;
            const t = user.getPrefType(k);
            return t === user.PREF_BOOL ? user.getBoolPref(k) : t === user.PREF_INT ? user.getIntPref(k) : user.getStringPref(k);
        };
        const set = (k, v) => {
            if (v === undefined) { if (user.prefHasUserValue(k)) user.clearUserPref(k); }
            else if (typeof v === "boolean") user.setBoolPref(k, v);
            else if (typeof v === "number") user.setIntPref(k, v);
            else user.setStringPref(k, v);
        };
        /** The defaults as init registered them, read before any cold(). */
        /** @type {Record<string, any>} */ const DEF = {};
        const registered = (k) => {
            const d = Services.prefs.getDefaultBranch(B);
            for (const f of ["getBoolPref", "getIntPref", "getStringPref"]) { try { return d[f](k); } catch (e) {} }
            return undefined;
        };
        const KEYS = () => [...Object.keys(SAMPLE), SET, ...G5];
        /** The user's values alone, as prefs.js gives them: no default until someone registers it. */
        const cold = () => {
            const now = KEYS().map((k) => [k, get(k)]);
            for (const [k] of now) Services.prefs.deleteBranch(B + k);
            for (const [k, v] of now) set(k, v);
        };
        const start = async (name, opts) => {
            assert.isTrue((await wv._wvBkStageRestore(name, opts || { data: true, settings: true })).ok, "staged");
            cold();
            for (const k of Object.keys(SAMPLE)) assert.isUndefined(registered(k), "fixture: no default yet, " + k);
            const b = await boot(1);
            const mig = wv._wvSettingsG5Pending() ? wv._wvSettingsG5Migrate() : null;
            wv._wvRegisterDefaultPrefs();   // init
            await b.done();
            await mig;
            return (await wv._wvBkStateRead()).lastRestore;
        };
        before(function () {
            for (const m of ["_wvRegisterDefaultPrefs", "_wvPrefDefault", "_wvSettingsG5Pending", "_wvSettingsG5Migrate"]) wvT.method(m);
            G5 = ["settingsG5Migrated", "settingsG5", "settingsG5Own", "settingsG5SectionsOff", "enableFilters", ...lib.WV_G5_SECTION_SWITCHES.enableFilters];
            for (const k of Object.keys(SAMPLE)) if (SAMPLE[k] === null) SAMPLE[k] = !wv._wvPrefDefault(k);
            for (const k of KEYS()) was[k] = get(k);
            for (const k of Object.keys(SAMPLE)) {
                DEF[k] = registered(k);
                assert.isDefined(DEF[k], "fixture: a default, " + k);
                assert.notStrictEqual(SAMPLE[k], DEF[k], "fixture: another value, " + k);
            }
        });
        beforeEach(async () => { await resetBackups(); await fixtures(); for (const k of KEYS()) set(k, undefined); });
        after(() => { wv._wvRegisterDefaultPrefs(); for (const k of KEYS()) set(k, was[k]); });

        // Review j7-upgrade 4 (2026-12-24): the second start took the restored settings for the user's own.
        it("killed while it is applied: the undo copy of the next start holds the settings of before the restore", async function () {
            set(SET, 5);
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            set(SET, 12);
            assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: true })).ok, "staged");
            wv._wvBkBootAsync = async () => {};   // killed there: the settings are applied, nothing else is done
            try { wv._wvBkBoot(wv._version, 1); await wv._wvBkBootPromise; } finally { delete wv._wvBkBootAsync; wv._wvBkDestroy(); }
            assert.strictEqual(get(SET), 5, "fixture: applied");
            const b = await boot(1);
            await b.done();
            const r = (await wv._wvBkStateRead()).lastRestore;
            assert.deepInclude(r, { ok: true, name: b1.name });
            const kept = JSON.parse(await IOUtils.readUTF8(PathUtils.join(wv._wvBkDir(), r.pre, "settings.json"))).prefs;
            assert.strictEqual(kept[SET], 12, "the user's own");
            assert.deepEqual((await IOUtils.getChildren(wv._wvBkDir())).filter((p) => /restore-/.test(p)), [], "nothing of the staged restore left");
        });

        it("a setting at its default in the backup goes back to its default, one set there to its value; the undo copy brings the later ones back", async function () {
            set("settingsG5Migrated", true); set("settingsG5", true);
            set(SET, 5);
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            assert.isTrue(b1.ok);
            for (const k of Object.keys(SAMPLE)) set(k, SAMPLE[k]);
            set(SET, 12);
            const r = await start(b1.name);
            assert.deepInclude(r, { ok: true, name: b1.name });
            for (const k of Object.keys(SAMPLE)) {
                assert.isUndefined(get(k), k + ": no value of the user's left");
                assert.strictEqual(Zotero.Prefs.get("weavero." + k), DEF[k], k + ": its default");
            }
            assert.strictEqual(get(SET), 5, "the backup's value");
            assert.isTrue(get("settingsG5"), "the mark, in the backup, stays");
            const r2 = await start(r.pre);
            assert.deepInclude(r2, { ok: true, name: r.pre });
            for (const k of Object.keys(SAMPLE)) assert.strictEqual(get(k), SAMPLE[k], k + ": back from the undo copy");
            assert.strictEqual(get(SET), 12);
        });

        it("a restore that fails leaves every setting as it was", async function () {
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            for (const k of Object.keys(SAMPLE)) set(k, SAMPLE[k]);
            await IOUtils.writeUTF8(PathUtils.join(b1.dir, "data", FIX), "{\"damaged\":1}");
            // Staged by hand: a damaged backup is refused before the restart.
            await IOUtils.writeUTF8(wv._wvBkPendingPath(), JSON.stringify({ v: 1, name: b1.name, kind: "restore", data: true, settings: true, stagedAt: Date.now() }));
            cold();
            const b = await boot(1);
            wv._wvRegisterDefaultPrefs();
            await b.done();
            assert.isFalse((await wv._wvBkStateRead()).lastRestore.ok, "fixture: the restore failed");
            for (const k of Object.keys(SAMPLE)) assert.strictEqual(get(k), SAMPLE[k], k);
        });

        // The switches the Settings migration wrote off are not the user's choice: a backup of
        // 1.3.x says by its section switch alone whether these features were on.
        it("a backup of 1.3.x with the section on: the switches the migration had written off are on again", async function () {
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            set("enableFilters", false);
            await wv._wvSettingsG5Migrate(true);
            assert.isFalse(get("enableItemsTreeFilter"), "fixture: written off");
            assert.deepInclude(await start(b1.name), { ok: true });
            assert.isUndefined(get("enableFilters"), "the section on, as in the backup");
            for (const k of lib.WV_G5_SECTION_SWITCHES.enableFilters) assert.isUndefined(get(k), k + ": at its default");
            assert.isTrue(wv._wvSettingsG5Done(), "migrated");
            assert.strictEqual(get("settingsG5SectionsOff"), "", "the record: no section off");
        });

        it("a backup of 1.3.x with the section off: its switches are off again, and the record names it", async function () {
            set("enableFilters", false);
            const b1 = await wv._wvBackupNow("manual", { quiet: true });
            await wv._wvSettingsG5Migrate(true);
            set("enableItemsTreeFilter", undefined);   // turned on again since
            set("settingsG5SectionsOff", "");
            assert.deepInclude(await start(b1.name), { ok: true });
            assert.isFalse(get("enableFilters"));
            for (const k of lib.WV_G5_SECTION_SWITCHES.enableFilters) {
                if (wv._wvPrefDefault(k)) assert.isFalse(get(k), k + ": off, as under 1.3.x");
            }
            assert.strictEqual(get("settingsG5SectionsOff"), "enableFilters");
        });
    });

    // The start's record waits its turn among the backup operations, and the stores wait for the start: an operation that
    // waited for the stores would wait for ever. None does.
    it("Back Up Now during a slow restore at the start: both end, and the restore is recorded once", async function () {
        this.timeout(60000);
        await resetBackups();
        await fixtures();
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        await write(FIX, JSON.stringify({ v: "C" }));
        assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok, "staged");
        const mine = { put: wv._wvBkPutData, patch: wv._wvBkStatePatch, notify: wv._wvBkNotifyRestore }, records = [], told = [];
        const own = ["_wvBkPutData", "_wvBkStatePatch", "_wvBkNotifyRestore"].map((k) => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]);
        const inTime = (p) => Promise.race([p.then((v) => v || true), wvT.sleep(15000).then(() => null)]);   // fixed-wait: the limit, null when it is reached
        let go, started;
        const hold = new Promise((r) => { go = r; }), atPut = new Promise((r) => { started = r; });
        wv._wvBkPutData = async function (...a) { started(); await hold; return mine.put.apply(this, a); };
        wv._wvBkStatePatch = function (patch) { if ("lastRestore" in patch) records.push(patch.lastRestore.name); return mine.patch.apply(this, arguments); };
        wv._wvBkNotifyRestore = (r) => { told.push(r.name); };
        let read = false, during, after;
        try {
            const b = await boot(1);
            const reading = lib.wvStoreRead(at(FIX)).then(() => { read = true; });
            await atPut;
            during = await inTime(wv._wvBackupNow("manual", { quiet: true }));
            assert.isOk(during, "the backup ends while the files are still being put back");
            assert.isTrue(during.ok);
            assert.isFalse(read, "fixture: the stores still wait");
            const next = wv._wvBackupNow("manual", { quiet: true });   // before the start's record on the chain
            go();
            assert.isOk(await inTime(b.done()), "the start ends");
            after = await inTime(next);
            assert.isTrue(!!after && after.ok, "and the backup asked before its record");
            assert.isOk(await inTime(reading), "and the stores");
        }
        finally {
            go();
            for (const [k, had, was] of own) { if (had) wv[k] = was; else delete wv[k]; }
        }
        await assertRestored(b1.name, "the restore");
        assert.deepEqual([records, told], [[b1.name], [b1.name]], "recorded and said once");
        assert.strictEqual((await wv._wvBkStateRead()).lastBackup.name, after.name, "the backup's own record is kept");
        assert.isNull(await wv._wvBkPendingRead(), "none waiting");
    });

    it("a store write queued during the startup restore lands after it, never under it", async function () {
        await resetBackups();
        await fixtures();
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        await write(FIX, JSON.stringify({ v: "stale in memory" }));
        assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
        const b = await boot(1);
        const w = lib.wvStoreWrite(at(FIX), { v: "written after the restore" });
        await b.done();
        await w;
        assert.deepEqual(JSON.parse(await readText(FIX)), { v: "written after the restore" }, "the write waited for the gate, then landed");
        const pre = await listOf("pre-restore");
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(pre[0].dir, "data", FIX))), { v: "stale in memory" });
    });

    // A file another process held for a moment -- an antivirus scan or an
    // indexer reading a file just written -- refused one file operation of a
    // startup restore, and the restore (the undo above) was undone and used up:
    // Zotero 11 full run, 2026-11-28. Three operations need delete access there:
    // the write of a store (its tmp file renamed over it), the removal of a
    // store the backup lacks, and the rename of the new undo point's .partial-
    // folder (refused while a file in it is held). Each held here for 250 ms
    // through kernel32, from the restore's first try.
    it("a staged restore lands when another process holds the store it replaces for a moment (Windows)", async function () {
        if (!Zotero.isWin) this.skip();   // platform: the replace is refused on Windows only
        await resetBackups();
        await fixtures();
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        assert.isTrue(b1.ok, "backed up: " + b1.error);
        await write(FIX, JSON.stringify({ v: "C" }));
        assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
        const k = kernel32();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkWriteStore"), orig = wv._wvBkWriteStore;
        let h = null, released = null;
        try {
            // Readable meanwhile: the undo point copies the store first.
            h = k.hold(at(FIX));
            assert.isOk(h, "fixture: the store is held");
            // Released 250 ms after the restore's first write of it: that first
            // attempt always meets the hold.
            wv._wvBkWriteStore = function (rel, bytes) {
                if (rel === FIX && !released) released = new Promise((r) => setTimeout(() => { if (h) { k.release(h); h = null; } r(undefined); }, 250));
                return orig.call(this, rel, bytes);
            };
            const b = await boot(1);
            await b.done();
            assert.isOk(released, "fixture: the restore wrote the held store");
        }
        finally {
            if (own) wv._wvBkWriteStore = orig; else delete wv._wvBkWriteStore;
            if (released) await released;
            if (h) { k.release(h); h = null; }
            k.close();
        }
        await assertRestored(b1.name, "the restore");
        assert.deepEqual(JSON.parse(await readText(FIX)), { v: "A", list: [1, 2, 3] }, "the held store restored");
    });

    // The removal had no retry after the two above got theirs (review,
    // 2026-11-28): "... restoring that copy undoes it" removes FIX_EXTRA twice,
    // each time moments after it was written.
    it("a staged restore lands when another process holds a store the backup lacks, which it removes, for a moment (Windows)", async function () {
        if (!Zotero.isWin) this.skip();   // platform: the removal is refused on Windows only
        await resetBackups();
        await fixtures();
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        assert.isTrue(b1.ok, "backed up: " + b1.error);
        await write(FIX, JSON.stringify({ v: "C" }));
        await write(FIX_EXTRA, JSON.stringify({ extra: 1 }));
        assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
        const k = kernel32();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkWriteStore"), orig = wv._wvBkWriteStore;
        let h = null, released = null;
        try {
            // Readable meanwhile: the undo point copies the store first.
            h = k.hold(at(FIX_EXTRA));
            assert.isOk(h, "fixture: the store is held");
            // The restore writes the stores that differ, then removes the ones
            // the backup lacks, with no I/O between the last write and the first
            // removal: released 250 ms after the write of FIX LANDED, that
            // removal's first attempt always meets the hold.
            wv._wvBkWriteStore = async function (rel, bytes) {
                await orig.call(this, rel, bytes);
                if (rel === FIX && !released) released = new Promise((r) => setTimeout(() => { if (h) { k.release(h); h = null; } r(undefined); }, 250));
            };
            const b = await boot(1);
            await b.done();
            assert.isOk(released, "fixture: the restore wrote the changed store first");
        }
        finally {
            if (own) wv._wvBkWriteStore = orig; else delete wv._wvBkWriteStore;
            if (released) await released;
            if (h) { k.release(h); h = null; }
            k.close();
        }
        await assertRestored(b1.name, "the restore");
        assert.isNull(await readText(FIX_EXTRA), "the held store the backup lacks is removed");
        assert.deepEqual(JSON.parse(await readText(FIX)), { v: "A", list: [1, 2, 3] });
    });

    it("a staged restore lands when another process holds a file of its new undo point for a moment, which refuses that folder's rename (Windows)", async function () {
        if (!Zotero.isWin) this.skip();   // platform: a folder's rename is refused while a file in it is held on Windows only
        await resetBackups();
        await fixtures();
        const b1 = await wv._wvBackupNow("manual", { quiet: true });
        assert.isTrue(b1.ok, "backed up: " + b1.error);
        await write(FIX, JSON.stringify({ v: "C" }));
        assert.isTrue((await wv._wvBkStageRestore(b1.name, { data: true, settings: false })).ok);
        const k = kernel32();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkPlatform"), orig = wv._wvBkPlatform;
        let h = null, released = null, fixture = "";
        try {
            // The .partial- folder's name is the second it is written in, so it
            // is found, not predicted: _wvBkWrite asks for the platform once the
            // copy's files are in that folder, right before the manifest, the
            // marker and the rename. A file in it is held there, released 250 ms
            // later -- and the precondition checked: the folder cannot be renamed.
            wv._wvBkPlatform = function () {
                if (!released) {
                    const partial = partialIn(bk);
                    h = partial ? k.hold(PathUtils.join(partial, "settings.json")) : null;
                    if (!h) fixture = "nothing to hold in " + partial;
                    else if (k.rename(partial, partial + "-wvprobe")) {
                        k.rename(partial + "-wvprobe", partial);
                        fixture = "Windows renamed the folder while a file in it was held";
                    }
                    released = new Promise((r) => setTimeout(() => { if (h) { k.release(h); h = null; } r(undefined); }, 250));
                }
                return orig.apply(this, arguments);
            };
            const b = await boot(1);
            await b.done();
            assert.isOk(released, "fixture: the restore wrote an undo point");
        }
        finally {
            if (own) wv._wvBkPlatform = orig; else delete wv._wvBkPlatform;
            if (released) await released;
            if (h) { k.release(h); h = null; }
            k.close();
        }
        assert.strictEqual(fixture, "", "fixture: the folder's rename is refused while the file is held");
        await assertRestored(b1.name, "the restore");
        assert.deepEqual(JSON.parse(await readText(FIX)), { v: "A", list: [1, 2, 3] });
        // One undo point, whole: a retried move onto a folder the refused one
        // left would have nested the copy inside it.
        const pre = await listOf("pre-restore");
        assert.strictEqual(pre.length, 1, "one undo point: " + pre.map((e) => e.name + (e.valid ? "" : " (damaged)")).join(", "));
        assert.isTrue(pre[0].valid, "complete");
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(PathUtils.join(pre[0].dir, "data", FIX))), { v: "C" }, "it holds what the restore replaced");
        assert.isNull(partialIn(bk), "no .partial- folder left");
    });

    it("Export -> Import: the same data and settings come back; the import is a backup of its own, with a pre-import copy", async function () {
        await resetBackups();
        await fixtures();
        setKeep(5);
        const file = PathUtils.join(PathUtils.tempDir, "wv-test-bk-export-" + Date.now() + ".json");
        try {
            const exported = await dataFiles();
            const prefsAtExport = lib.wvBkPrefsSnapshot();
            const ex = await wv._wvBkExport(file);
            assert.isTrue(ex.ok, "exported: " + ex.error);
            const doc = JSON.parse(await IOUtils.readUTF8(file));
            assert.deepInclude(doc, { format: "weavero-export", schema: 1 });
            assert.isOk(doc.files[FIX_BIN] && doc.files[FIX_BIN].base64, "a binary file travels as base64");
            assert.notOk(doc.files["windows.json"], "no session state in an export");
            // Changed since.
            await write(FIX, JSON.stringify({ v: "changed after the export" }));
            await IOUtils.remove(at(FIX_NEST));
            await write(FIX_EXTRA, "{}");
            setKeep(12);
            const r = await wv._wvBkImportRead(file);
            assert.isTrue(r.ok, "read: " + r.problem + " " + r.detail);
            assert.deepEqual([...r.source.files.keys()].sort(), [...exported.keys()].sort(), "every data file");
            const st = await wv._wvBkStageImport(r.source, { data: true, settings: true });
            assert.isTrue(st.ok, "staged: " + st.problem);
            const imp = await listOf("import");
            assert.strictEqual(imp.length, 1, "the import is a backup");
            assert.strictEqual(imp[0].note, PathUtils.filename(file));
            const b = await boot(1);
            await b.done();
            const now = await dataFiles();
            assert.deepEqual([...now.keys()].sort(), [...exported.keys()].sort(), "the same stores");
            for (const [rel, bytes] of exported) assert.deepEqual([...now.get(rel)], [...bytes], rel + ": the same bytes");
            const p = lib.wvBkPrefsSnapshot();
            assert.strictEqual(p["backup.keepDaily"], 5);
            assert.deepEqual(Object.keys(p).sort(), Object.keys(prefsAtExport).sort(), "the same settings set");
            assert.strictEqual((await listOf("pre-import")).length, 1, "the state it replaced, backed up");
        }
        finally { clearKeep(); await IOUtils.remove(file, { ignoreAbsent: true }); }
    });

    it("Import does not bring update settings, app links, the skipped question or links to files; a backup of this profile brings all of its own back", async function () {
        await resetBackups();
        await fixtures();
        const B = Services.prefs.getBranch("extensions.zotero.weavero.");
        // Keys with a default only: another could not be written again after a clear.
        const HELD = ["updates.beta", "enableAppLinks", "enableAppLinksSkipConfirm", "remoteFileLinks"];
        const OWN = "enableMailtoScheme";
        const was = {};
        for (const k of [...HELD, OWN]) was[k] = B.prefHasUserValue(k) ? B.getBoolPref(k) : null;
        const put = (o) => { for (const k of [...HELD, OWN]) { if (o[k] == null) B.clearUserPref(k); else B.setBoolPref(k, o[k]); } };
        const theirs = {}, mine = { [OWN]: true };
        for (const k of HELD) theirs[k] = true;
        const check = (what) => {
            for (const k of HELD) assert.isFalse(B.prefHasUserValue(k), what + ": " + k + " is not taken");
            assert.isTrue(B.prefHasUserValue(OWN) && B.getBoolPref(OWN), what + ": " + OWN + " of this profile stays");
            assert.strictEqual(keepDaily(), 5, what + ": an ordinary setting is taken");
        };
        const file = PathUtils.join(PathUtils.tempDir, "wv-test-bk-held-" + Date.now() + ".json");
        try {
            put(theirs);
            setKeep(5);
            assert.isTrue((await wv._wvBkExport(file)).ok);
            const whole = await wv._wvBackupNow("manual", { quiet: true });
            put(mine);
            setKeep(12);
            const r = await wv._wvBkImportRead(file);
            assert.isTrue(r.ok, "read: " + r.problem);
            const lines = (await wv._wvBkPreview(r.source)).lines.map(plain);
            const said = lines.find((t) => t.startsWith("Not taken from the file: ")) || "";
            for (const s of ["update settings", "app links and their schemes", "Open without confirmation dialog", "links to files"]) assert.include(said, s, JSON.stringify(lines));
            assert.notInclude((await wv._wvBkPreview(r.source, { settings: false })).lines.map(plain).join(), "Not taken", "data only: nothing to say");
            assert.isTrue((await wv._wvBkStageImport(r.source, { data: true, settings: true })).ok);
            await (await boot(1)).done();
            check("the import");
            // The import's own entry in the Restore… list is held to the same rule.
            const imp = (await listOf("import"))[0];
            setKeep(12);
            assert.isTrue((await wv._wvBkStageRestore(imp.name, { data: true, settings: true })).ok);
            await (await boot(1)).done();
            check("the imported file's backup, restored");
            // A backup this profile made: whole, both ways.
            assert.isTrue((await wv._wvBkStageRestore(whole.name, { data: true, settings: true })).ok);
            await (await boot(1)).done();
            for (const k of HELD) assert.isTrue(B.prefHasUserValue(k) && B.getBoolPref(k), "its own backup brings " + k + " back");
            assert.isFalse(B.prefHasUserValue(OWN), "and clears what it did not have");
        }
        finally { put(was); clearKeep(); await IOUtils.remove(file, { ignoreAbsent: true }); }
    });

    it("Import refuses a tampered, oversized, newer or foreign file -- sizes checked before anything is decoded -- and writes nothing", async function () {
        await resetBackups();
        await fixtures();
        const file = PathUtils.join(PathUtils.tempDir, "wv-test-bk-import-" + Date.now() + ".json");
        const variant = PathUtils.join(PathUtils.tempDir, "wv-test-bk-variant-" + Date.now() + ".json");
        try {
            assert.isTrue((await wv._wvBkExport(file)).ok);
            const base = JSON.parse(await IOUtils.readUTF8(file));
            const sha = async (s) => lib.wvBkSha256(lib.wvBkUtf8(s));
            const remanifest = async (doc, edit) => {
                const m = JSON.parse(doc.manifest);
                edit(m);
                doc.manifest = JSON.stringify(m);
                doc.complete = await sha(doc.manifest);
                return doc;
            };
            const tryDoc = async (doc) => { await IOUtils.writeUTF8(variant, typeof doc === "string" ? doc : JSON.stringify(doc)); return wv._wvBkImportRead(variant); };
            const clone = () => JSON.parse(JSON.stringify(base));
            const tampered = clone();
            tampered.files[FIX].utf8 = tampered.files[FIX].utf8.replace("A", "B");
            assert.deepInclude(await tryDoc(tampered), { ok: false, problem: "damaged" }, "tampered content");
            const marker = clone();
            marker.complete = "0".repeat(64);
            assert.deepInclude(await tryDoc(marker), { ok: false, problem: "damaged" }, "a manifest that is not the one hashed");
            const newer = clone();
            newer.schema = 2;
            assert.deepInclude(await tryDoc(newer), { ok: false, problem: "newer" }, "a newer export format");
            const newerM = await remanifest(clone(), (m) => { m.schema = 2; });
            assert.deepInclude(await tryDoc(newerM), { ok: false, problem: "newer" }, "a newer backup format");
            const big = await remanifest(clone(), (m) => { m.files.push({ path: "huge.json", size: lib.WV_BK_TOTAL_CAP + 1, sha256: "0".repeat(64), kind: "data" }); });
            assert.deepInclude(await tryDoc(big), { ok: false, problem: "too-large" }, "declared over the cap: refused before decoding");
            const long = clone();
            const m0 = JSON.parse(long.manifest).files.find((f) => f.path === FIX);
            long.files[FIX].utf8 = "x".repeat(m0.size + 1);
            assert.deepInclude(await tryDoc(long), { ok: false, problem: "damaged" }, "an entry longer than its size: refused before decoding");
            const escape = await remanifest(clone(), (m) => { m.files.push({ path: "../outside.json", size: 2, sha256: "0".repeat(64), kind: "data" }); });
            assert.deepInclude(await tryDoc(escape), { ok: false, problem: "damaged" }, "a path out of weavero/");
            assert.deepInclude(await tryDoc({ hello: 1 }), { ok: false, problem: "not-weavero" });
            assert.deepInclude(await tryDoc("not json at all"), { ok: false, problem: "not-weavero" });
            assert.deepEqual(await listOf(), [], "no backup written for a refused file");
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()), "nothing staged");
        }
        finally { await IOUtils.remove(file, { ignoreAbsent: true }); await IOUtils.remove(variant, { ignoreAbsent: true }); }
    });

    it("settings: this installation's state is never copied; a restore sets and clears, and keeps a pref Gecko could not create again", () => {
        for (const k of ["_prefsCollapsed", "_reopenOnInit", "nextWindowId", "windowsTransferred", "windowTitlesMigrated", "defaultChildMigrated", "defaultChildLegacyPending", "appLinkPromptsSkipped", "appLinkHandlersSkipped"]) {
            assert.isTrue(lib.wvBkPrefExcluded(k), k);
        }
        for (const k of ["tabGroups", "pinnedTabs", "backup.keepDaily", "enableFeeds", "defaultChildLegacyChoice"]) assert.isFalse(lib.wvBkPrefExcluded(k), k);
        const NODEF = "wvTestBkNoDefault" + Date.now();
        const B = Services.prefs.getBranch("extensions.zotero.weavero.");
        try {
            B.setStringPref(NODEF, "x");
            setKeep(13);
            const target = Object.assign({}, lib.wvBkPrefsSnapshot());
            delete target[NODEF];
            delete target["backup.keepDaily"];
            // A sample pref the apply sets: its observer only logs (prefs-observer.spec.js).
            // weavero.debug until citetab.15, gone since (debug-zotero.spec.js).
            const SAMPLE = "enableAnnPaneFilter";
            target[SAMPLE] = !Zotero.Prefs.get("weavero." + SAMPLE);
            const wasSample = B.prefHasUserValue(SAMPLE) ? Zotero.Prefs.get("weavero." + SAMPLE) : undefined;
            try {
                // Present at "startup": kept, not cleared.
                // A backup made before 2026-12-31 holds the lists of the app links Weavero itself set: read without them.
                const lists = ["appLinkPromptsSkipped", "appLinkHandlersSkipped"], now = () => lists.map((k) => Zotero.Prefs.get("weavero." + k)), had = now();
                for (const k of lists) target[k] = "wv-test-scheme";
                const r1 = lib.wvBkPrefsApply(target, lib.wvBkPrefsSnapshot());
                assert.deepEqual(now(), had, "this profile's own lists stay");
                assert.include(r1.kept, NODEF);
                assert.strictEqual(B.getStringPref(NODEF), "x");
                assert.isFalse(B.prefHasUserValue("backup.keepDaily"), "a pref with a default goes back to it");
                assert.strictEqual(Zotero.Prefs.get("weavero." + SAMPLE), target[SAMPLE], "set");
                // Created after startup: cleared.
                const r2 = lib.wvBkPrefsApply(target, {});
                assert.notInclude(r2.kept, NODEF);
                assert.isFalse(B.prefHasUserValue(NODEF));
            }
            finally {
                if (wasSample === undefined) { try { Zotero.Prefs.clear("weavero." + SAMPLE); } catch (e) {} } else Zotero.Prefs.set("weavero." + SAMPLE, wasSample);
            }
        }
        finally { try { B.clearUserPref(NODEF); } catch (e) {} clearKeep(); }
    });

    /** With WV_TEST_OUT: `el` in light and in dark, in <WV_TEST_OUT>/saves/. */
    const shot = async (w, el, name) => {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "saves"), r = el.getBoundingClientRect();
        await IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
            await wvT.sleep(400);   // fixed-wait: the theme's repaint has no signal
            const bmp = await wvT.picture(w, new w.DOMRect(r.left, r.top, r.width, r.height));
            const c = w.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height; c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((ok) => c.toBlob(ok));
            await IOUtils.write(PathUtils.join(dir, name + (dark ? "-dark" : "-light") + "-z" + parseInt(Zotero.version, 10) + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref("ui.systemUsesDarkTheme");
    };

    it("Settings -> Weavero -> Backups: Back Up Now, Restore… (list, preview, staged for later), Cancel Restore, Export…, Import…, Open Folder", async function () {
        await resetBackups();
        await fixtures();
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        const file = PathUtils.join(PathUtils.tempDir, "wv-test-bk-pane-" + Date.now() + ".json");
        const stubs = {};
        const stub = (name, fn) => { stubs[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined; wv[name] = fn; };
        const asked = [], opened = [];
        let restarted = 0;
        stub("_wvBkPick", async (_w, mode) => (mode === "save" ? file : file));
        stub("_wvBkAsk", (_w, text) => { asked.push(text); return 1; });
        stub("_wvBkRestartNow", () => { restarted++; });
        stub("_wvBkOpenFolder", async () => { opened.push(1); });
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const doc = pw.document;
            const block = await wvT.waitFor(() => doc.getElementById("wv-bk-block"), 15000, 50);
            assert.ok(block, "the Backups block");
            assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "bound");
            assert.ok(doc.getElementById("wv-sec-backups"), "its section");
            assert.ok(doc.querySelector('checkbox[preference="extensions.zotero.weavero.backup.auto"]'), "the automatic backups box");
            assert.include(doc.getElementById("wv-bk-where").textContent, bk, "where the backups live");
            const click = (id) => doc.getElementById(id).click();
            const status = () => String(doc.getElementById("wv-bk-status").textContent || "");
            // Back Up Now.
            click("wv-bk-now");
            assert.ok(await wvT.waitFor(() => /Backed up/.test(status()), 15000, 50), "status: " + status());
            assert.strictEqual((await listOf("manual")).length, 1);
            assert.ok(await wvT.waitFor(() => /Last backup/.test(doc.getElementById("wv-bk-last").textContent), 5000, 50), "the last backup shown");
            // Restore…: the list, the preview.
            await write(FIX, JSON.stringify({ v: "changed in the pane test" }));
            click("wv-bk-restore");
            const panel = doc.getElementById("wv-bk-panel");
            assert.ok(await wvT.waitFor(() => !panel.hidden && /** @type {any} */ (doc.getElementById("wv-bk-list")).options.length >= 1, 10000, 50), "the list");
            assert.ok(await wvT.waitFor(() => doc.querySelectorAll("#wv-bk-preview li").length >= 1, 10000, 50), "a preview");
            const lines = [...doc.querySelectorAll("#wv-bk-preview li")].map((li) => plain(li.textContent));
            assert.ok(lines.some((t) => t.startsWith(FIX + ":")), "the changed store is named: " + JSON.stringify(lines));
            // A file too large to be copied first: it cannot be started, but for the settings alone.
            const goes = /** @type {any} */ (doc.getElementById("wv-bk-go"));
            const opt = (id, on) => { const c = /** @type {any} */ (doc.getElementById(id)); c.checked = on; c.dispatchEvent(new pw.Event("command", { bubbles: true })); };
            await wvT.waitFor(() => !goes.disabled, 5000, 50);
            assert.isFalse(goes.disabled);
            await IOUtils.write(at(FIX), new Uint8Array(lib.WV_BK_FILE_CAP + 1));
            try {
                opt("wv-bk-opt-data", true);
                assert.ok(await wvT.waitFor(() => goes.disabled && doc.getElementById("wv-bk-preview").textContent.includes("cannot be replaced"), 15000, 50), "stopped before it is asked");
                opt("wv-bk-opt-data", false);
                assert.ok(await wvT.waitFor(() => !goes.disabled, 15000, 50), "the settings alone");
                opt("wv-bk-opt-data", true);
                assert.ok(await wvT.waitFor(() => goes.disabled && doc.getElementById("wv-bk-preview").textContent.includes("cannot be replaced"), 15000, 50), "stopped again");
            }
            finally { await write(FIX, JSON.stringify({ v: "changed in the pane test" })); }
            // The file taken away in another window: the list is made again when this one has the focus back.
            const back = () => pw.dispatchEvent(new pw.Event("focus"));
            back();
            assert.ok(await wvT.waitFor(() => !goes.disabled && doc.querySelectorAll("#wv-bk-preview li").length >= 1, 15000, 50), "as before");
            // A file of here held by another program: said, and the list comes back too.
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvBkPreview"), makes = wv._wvBkPreview;
            const made = () => { if (own) wv._wvBkPreview = makes; else delete wv._wvBkPreview; };
            let asks = 0;
            wv._wvBkPreview = async () => { asks++; throw { kind: "locked", error: "x" }; };
            try {
                opt("wv-bk-opt-data", true);
                assert.ok(await wvT.waitFor(() => /cannot be shown now/.test(status()) && goes.disabled, 15000, 50), "said: " + status());
            }
            finally { made(); }
            back();
            assert.ok(await wvT.waitFor(() => !goes.disabled && !status(), 15000, 50), "shown, and nothing more said: " + status());
            // What another step said meanwhile stays, whether the list fails again at the focus or is made.
            wv._wvBkPreview = async () => { asks++; throw { kind: "locked", error: "x" }; };
            try {
                opt("wv-bk-opt-data", true);
                assert.ok(await wvT.waitFor(() => /cannot be shown now/.test(status()), 15000, 50), "said again");
                doc.getElementById("wv-bk-status").textContent = "another step's word";
                const n = asks;
                back();
                assert.ok(await wvT.waitFor(() => asks > n, 5000, 50), "tried at the focus");
                await wvT.sleep(100);   // fixed-wait: that nothing is said has no signal.
                assert.strictEqual(status(), "another step's word", "not written over");
            }
            finally { made(); }
            back();
            assert.ok(await wvT.waitFor(() => !goes.disabled, 15000, 50), "made");
            assert.strictEqual(status(), "another step's word", "not wiped");
            doc.getElementById("wv-bk-status").textContent = "";
            click("wv-bk-go");
            assert.ok(await wvT.waitFor(() => asked.length === 1, 5000, 50), "asked once");
            const pending = doc.getElementById("wv-bk-pending");
            assert.ok(await wvT.waitFor(() => !pending.hidden, 5000, 50), "the waiting restore is shown");
            assert.isTrue(await IOUtils.exists(wv._wvBkPendingPath()), "staged");
            assert.strictEqual(restarted, 0, "Later: no restart");
            // Neither its file nor the state can be written: it is still to come, and that is said.
            const letGo = await holdFiles([wv._wvBkPendingPath(), PathUtils.join(bk, "state.json")]);
            try {
                click("wv-bk-pending-cancel");
                assert.ok(await wvT.waitFor(() => /was not cancelled/.test(status()), 15000, 50), "said: " + status());
                assert.isFalse(pending.hidden, "still shown as waiting");
                await shot(pw, block, "cancel-failed");
            }
            finally { await letGo(); }
            click("wv-bk-pending-cancel");
            assert.ok(await wvT.waitFor(() => pending.hidden, 5000, 50), "cancelled");
            assert.strictEqual(status(), "", "the message is gone");
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()));
            // Export… / Import….
            click("wv-bk-export");
            assert.ok(await wvT.waitFor(() => /Written/.test(status()), 15000, 50), "exported: " + status());
            assert.isTrue(await IOUtils.exists(file));
            click("wv-bk-import");
            assert.ok(await wvT.waitFor(() => !panel.hidden && doc.getElementById("wv-bk-list").hidden && doc.querySelectorAll("#wv-bk-preview li").length >= 1, 10000, 50), "the import's preview");
            assert.include(doc.getElementById("wv-bk-panel-head").textContent, PathUtils.filename(file));
            // What the file does not bring is named in the preview and in the question.
            click("wv-bk-cancel");
            Zotero.Prefs.set("weavero.updates.beta", true);
            await IOUtils.remove(file);
            click("wv-bk-export");
            assert.ok(await wvT.waitFor(() => Zotero.File.pathToFile(file).exists(), 15000, 50), "exported again");
            Zotero.Prefs.clear("weavero.updates.beta");
            click("wv-bk-import");
            assert.ok(await wvT.waitFor(() => !panel.hidden && [...doc.querySelectorAll("#wv-bk-preview li")].some((li) => plain(li.textContent).startsWith("Not taken from the file: update settings.")), 10000, 50), "named in the preview");
            asked.length = 0;
            click("wv-bk-go");
            assert.ok(await wvT.waitFor(() => asked.length === 1, 5000, 50), "asked");
            assert.include(plain(asked[0].body), "Not taken from the file: update settings.", "named in the question");
            assert.ok(await wvT.waitFor(() => !pending.hidden, 5000, 50), "staged");
            click("wv-bk-pending-cancel");
            assert.ok(await wvT.waitFor(() => pending.hidden, 5000, 50), "cancelled");
            click("wv-bk-import");
            assert.ok(await wvT.waitFor(() => !panel.hidden && doc.querySelectorAll("#wv-bk-preview li").length >= 1, 10000, 50), "the preview again");
            click("wv-bk-cancel");
            assert.ok(await wvT.waitFor(() => panel.hidden, 5000, 50), "closed");
            assert.isFalse(await IOUtils.exists(wv._wvBkPendingPath()), "nothing staged by a cancelled import");
            click("wv-bk-open");
            assert.ok(await wvT.waitFor(() => opened.length === 1, 5000, 50), "Open Folder");
        }
        finally {
            try { pw.close(); } catch (e) {}
            await wvT.waitFor(() => !prefsOpen(), 8000, 50);
            for (const k of Object.keys(stubs)) { if (stubs[k] === undefined) delete wv[k]; else wv[k] = stubs[k]; }
            try { Zotero.Prefs.clear("weavero.updates.beta"); } catch (e) {}
            await IOUtils.remove(file, { ignoreAbsent: true });
            await wv._wvBkCancelPending();
        }
    });

    // C8 (station check 2026-12-13): Escape did nothing on the inline Restore… / Import… panel,
    // while its Cancel button closed it. Zotero's dialogs take Escape as Cancel (<dialog>,
    // librariesToSync.xhtml); Weavero's panel is inline in Settings, so Escape closes it only
    // when the key comes from the Backups block, and the panel takes the focus when it opens
    // (a click does not focus a button on macOS).
    it("Settings -> Weavero -> Backups: Escape closes the Restore… panel as Cancel does, only from the Backups block", async function () {
        await resetBackups();
        await fixtures();
        await wv._wvBackupNow("manual", { quiet: true });
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const doc = pw.document;
            const block = await wvT.waitFor(() => doc.getElementById("wv-bk-block"), 15000, 50);
            assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "bound");
            const panel = doc.getElementById("wv-bk-panel");
            const status = () => String(doc.getElementById("wv-bk-status").textContent || "");
            const esc = (el) => {
                const ev = new pw.KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true, cancelable: true });
                el.dispatchEvent(ev);
                return ev.defaultPrevented;
            };
            const open = async () => {
                doc.getElementById("wv-bk-restore").click();
                assert.ok(await wvT.waitFor(() => !panel.hidden && doc.querySelectorAll("#wv-bk-preview li").length >= 1, 10000, 50), "the panel and its preview");
            };
            // From inside the panel: closed, as Cancel, and the key is taken.
            await open();
            assert.ok(await wvT.waitFor(() => panel.contains(doc.activeElement), 5000, 50), "the open panel takes the focus: " + (doc.activeElement && doc.activeElement.id));
            assert.isTrue(esc(doc.getElementById("wv-bk-list")), "Escape is taken");
            assert.isTrue(panel.hidden, "Escape in the panel closes it");
            assert.strictEqual(doc.querySelectorAll("#wv-bk-preview li").length, 0, "its preview cleared, as Cancel does");
            assert.strictEqual(status(), "", "no status line left");
            // From the Restore… button itself (the focus a click leaves on Linux and Windows).
            await open();
            assert.isTrue(esc(doc.getElementById("wv-bk-restore")), "Escape on Restore… is taken");
            assert.isTrue(panel.hidden, "Escape on the block's buttons closes it");
            // Panel closed: Escape is left alone.
            assert.isFalse(esc(doc.getElementById("wv-bk-restore")), "no panel: Escape left to Zotero");
            // Panel open, the key from elsewhere in Settings: left alone, the panel stays.
            await open();
            const other = doc.getElementById("wv-pr-reset");
            assert.ok(other && !block.contains(other), "a control outside the Backups block");
            assert.isFalse(esc(other), "Escape outside the block is not taken");
            assert.isFalse(panel.hidden, "the panel stays open");
            doc.getElementById("wv-bk-cancel").click();
            assert.ok(await wvT.waitFor(() => panel.hidden, 5000, 50), "closed by Cancel");
        }
        finally {
            try { pw.close(); } catch (e) {}
            await wvT.waitFor(() => !prefsOpen(), 8000, 50);
            await wv._wvBkCancelPending();
        }
    });
});
