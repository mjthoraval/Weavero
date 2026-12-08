/* global describe, it, before, after, assert, Zotero, IOUtils, PathUtils, ChromeUtils */

// src/lib/store.ts (survey 2026-10-06 §3.4): one persistence writer/reader
// for the JSON files under <data dir>/weavero. Contracts: atomic writes on a
// per-path chain that survives a reload (last write wins, in order), a read
// that waits for pending writes, and three distinct read failures -- missing,
// corrupt (moved aside), unreadable (kept; the caller runs read-only).

describe("Weavero — lib/store: one writer, three read answers", () => {
    let lib, path;
    const cleanup = async () => {
        for (const p of [path, path + ".tmp", path + ".bak"]) {
            try { await IOUtils.remove(p, { ignoreAbsent: true }); } catch (_) {}
        }
        try {
            const dir = lib.wvStoreDir();
            for (const child of await IOUtils.getChildren(dir)) {
                if (child.indexOf("_wv-test-store.json.corrupt-") !== -1) { try { await IOUtils.remove(child); } catch (_) {} }
            }
        } catch (_) {}
    };

    before(async function () {
        lib = Zotero.Weavero && Zotero.Weavero.lib;
        if (!lib || typeof lib.wvStoreWrite !== "function") this.skip();
        path = lib.wvStorePath("_wv-test-store.json");
        await cleanup();
    });

    after(async () => { if (lib) await cleanup(); });

    it("a missing file reads as missing, never as an error", async () => {
        const r = await lib.wvStoreRead(path);
        assert.strictEqual(r.status, "missing");
        assert.isNull(r.doc);
    });

    it("writes are atomic and serialised per path; a read waits for them", async function () {
        this.timeout(10000);
        // Three writes without awaiting: the chain keeps their order.
        lib.wvStoreWrite(path, { n: 1 });
        lib.wvStoreWrite(path, { n: 2 });
        const last = lib.wvStoreWrite(path, { n: 3, nested: { a: [1, 2] } });
        const r = await lib.wvStoreRead(path);   // waits for the chain
        assert.strictEqual(r.status, "ok");
        assert.deepEqual(r.doc, { n: 3, nested: { a: [1, 2] } }, "the last write wins, in order");
        await last;
        assert.isFalse(await IOUtils.exists(path + ".tmp"), "no temp file left (atomic rename)");
        assert.include(await IOUtils.readUTF8(path), "\n  \"n\": 3", "pretty-printed by default");
        await lib.wvStoreWrite(path, { c: 1 }, { pretty: null });
        assert.strictEqual(await IOUtils.readUTF8(path), '{"c":1}', "compact on request");
        await lib.wvStoreChain(path);
    });

    it("the snapshot is taken at the call, not when the I/O runs", async () => {
        const doc = { v: "before" };
        const p = lib.wvStoreWrite(path, doc);
        doc.v = "after";
        await p;
        assert.deepEqual((await lib.wvStoreRead(path)).doc, { v: "before" });
    });

    // safety-4 (review 2026-12-02): a failed write was logged and the promise
    // resolved as if written -- Export said "Written: <path>" with no file there.
    it("a write that cannot land resolves; with report: true it says so and why, and the next write of the path still goes", async function () {
        this.timeout(20000);
        // Its folder is a FILE: the directory cannot be made, nothing can be written.
        const blocker = path + ".blocker";
        const bad = PathUtils.join(blocker, "x.json");
        await IOUtils.writeUTF8(blocker, "not a folder");
        try {
            assert.isUndefined(await lib.wvStoreWrite(bad, { a: 1 }), "a caller that does not ask: resolved, nothing more (as before)");
            const out = await lib.wvStoreWrite(bad, { a: 2 }, { report: true });
            assert.isFalse(out.ok, "report: not written");
            assert.ok(out.error, "with the error that refused it");
            assert.isFalse(await IOUtils.exists(bad));
            const good = await lib.wvStoreWrite(path, { b: 1 }, { report: true });
            assert.deepEqual(good, { ok: true }, "report: written");
            assert.deepEqual((await lib.wvStoreRead(path)).doc, { b: 1 });
        }
        finally {
            try { await IOUtils.remove(blocker, { ignoreAbsent: true }); } catch (_) {}
        }
    });

    it("a corrupt file is moved aside and reported as parse-error; 'keep' leaves it in place", async () => {
        await lib.wvStoreChain(path);
        await IOUtils.writeUTF8(path, "{ not json", { tmpPath: path + ".tmp" });
        const kept = await lib.wvStoreRead(path, { onParseError: "keep" });
        assert.strictEqual(kept.status, "parse-error");
        assert.isTrue(await IOUtils.exists(path), "'keep' does not touch the file");
        const r = await lib.wvStoreRead(path);
        assert.strictEqual(r.status, "parse-error");
        assert.isOk(r.movedTo, "backed up");
        assert.isFalse(await IOUtils.exists(path), "the corrupt file is gone from its path");
        assert.isTrue(await IOUtils.exists(r.movedTo), "and sits at the backup path");
        try { await IOUtils.remove(r.movedTo); } catch (_) {}
    });

    // Cited by's entries store (citations.1, work/citations-log-2026-11-21.md M1):
    // one compressed file a PDF, as Firefox's session store writes its .jsonlz4.
    it("a compressed document (mozlz4) reads back with decompress; a file that is not one, or cut short, is a parse error", async () => {
        await lib.wvStoreChain(path);
        const doc = { v: 1, x: Array.from({ length: 200 }, (_, i) => "Adams, J. 2016 Drop impact on a heated plate, part " + i + ". J. Test Mech. 812, 101-120.") };
        await lib.wvStoreWrite(path, doc, { pretty: null, compress: true });
        const bytes = await IOUtils.read(path);
        assert.strictEqual(String.fromCharCode(...bytes.slice(0, 8)), "mozLz40\0", "mozlz4's magic number");
        assert.isBelow(bytes.length, JSON.stringify(doc).length / 2, "compressed (" + bytes.length + " of " + JSON.stringify(doc).length + " bytes)");
        const r = await lib.wvStoreRead(path, { decompress: true });
        assert.strictEqual(r.status, "ok");
        assert.deepEqual(r.doc, doc, "the same document back");
        assert.isFalse(await IOUtils.exists(path + ".tmp"), "atomic: no temp file left");
        // Not mozlz4 (another program's, a plain JSON file): its bytes read, it does not decompress.
        await IOUtils.writeUTF8(path, JSON.stringify(doc), { tmpPath: path + ".tmp" });
        const plain = await lib.wvStoreRead(path, { decompress: true, onParseError: "keep" });
        assert.strictEqual(plain.status, "parse-error", "not mozlz4: " + plain.status);
        assert.isTrue(await IOUtils.exists(path), "'keep' leaves it");
        // Cut short (a write the system lost half of).
        await lib.wvStoreWrite(path, doc, { pretty: null, compress: true });
        await IOUtils.write(path, bytes.slice(0, Math.floor(bytes.length / 2)));
        const cut = await lib.wvStoreRead(path, { decompress: true });
        assert.strictEqual(cut.status, "parse-error", "cut short: " + cut.status);
        assert.isOk(cut.movedTo, "moved aside by default");
        assert.isFalse(await IOUtils.exists(path));
        try { await IOUtils.remove(cut.movedTo); } catch (_) {}
    });

    it("an unreadable file is KEPT and reported as io-error (after one retry)", async function () {
        this.timeout(10000);
        await lib.wvStoreWrite(path, { keep: "me" });
        const origGet = Zotero.File.getContentsAsync;
        let calls = 0;
        /** @type {any} */ (Zotero.File).getContentsAsync = async function (p, ...rest) {
            if (String(p) === String(path)) { calls++; throw new Error("EBUSY (simulated transient read failure)"); }
            return origGet.call(this, p, ...rest);
        };
        let r;
        try { r = await lib.wvStoreRead(path, { retryDelay: 10 }); }
        finally { Zotero.File.getContentsAsync = origGet; }
        assert.strictEqual(r.status, "io-error");
        assert.strictEqual(calls, 2, "one retry");
        assert.isTrue(await IOUtils.exists(path), "the file was not moved");
        assert.deepEqual((await lib.wvStoreRead(path)).doc, { keep: "me" }, "and is intact");
    });

    // On Windows the atomic replace (the tmp file renamed over the store) needs
    // delete access to the target: a process holding the file open without
    // sharing it -- an antivirus scan or an indexer reading the file just
    // written -- refuses it for a moment. The write was logged and dropped,
    // the awaited persist resolved, and the file kept the previous document
    // (bookmark-page-numbers.spec.js read outlines.json back without the
    // settings just written, Zotero 10 full run, 2026-11-20; a 250 ms hold
    // reproduced it). Held here through kernel32 for 250 ms.
    it("a write refused while another process holds the file lands once it is released (Windows)", async function () {
        if (!Zotero.isWin) this.skip();   // platform: the replace is refused on Windows only
        this.timeout(10000);
        await lib.wvStoreWrite(path, { held: 1 });
        const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
        const k32 = ctypes.open("kernel32.dll");
        try {
            const CreateFileW = k32.declare("CreateFileW", ctypes.winapi_abi, ctypes.voidptr_t, ctypes.char16_t.ptr,
                ctypes.uint32_t, ctypes.uint32_t, ctypes.voidptr_t, ctypes.uint32_t, ctypes.uint32_t, ctypes.voidptr_t);
            const CloseHandle = k32.declare("CloseHandle", ctypes.winapi_abi, ctypes.int32_t, ctypes.voidptr_t);
            // GENERIC_READ, FILE_SHARE_READ only (no delete sharing), OPEN_EXISTING.
            const h = CreateFileW(path, 0x80000000, 1, null, 3, 0x80, null);
            assert.notStrictEqual(String(h), String(ctypes.voidptr_t(-1)), "fixture: the file is held");
            const released = /** @type {Promise<void>} */ (new Promise(r => setTimeout(() => { CloseHandle(h); r(undefined); }, 250)));
            await lib.wvStoreWrite(path, { held: 2 });
            await released;
            assert.deepEqual(JSON.parse(await IOUtils.readUTF8(path)), { held: 2 }, "the awaited write is on disk");
        }
        finally { k32.close(); }
    });

    it("rotateBak copies the previous file to .bak only when the caller says the new document loses something", async () => {
        await lib.wvStoreWrite(path, { groups: [{ id: "a" }, { id: "b" }] });
        const keeps = (ids) => (prev) => ((prev && prev.groups) || []).some(g => !ids.includes(g.id));
        await lib.wvStoreWrite(path, { groups: [{ id: "a" }, { id: "b" }, { id: "c" }] }, { rotateBak: keeps(["a", "b", "c"]) });
        assert.isFalse(await IOUtils.exists(path + ".bak"), "nothing lost: no rotation");
        await lib.wvStoreWrite(path, { groups: [{ id: "a" }] }, { rotateBak: keeps(["a"]) });
        assert.isTrue(await IOUtils.exists(path + ".bak"), "b and c vanished: the previous generation is kept");
        const bak = JSON.parse(await IOUtils.readUTF8(path + ".bak"));
        assert.deepEqual(bak.groups.map(g => g.id), ["a", "b", "c"]);
    });

    it("wvStoreRemove removes after pending writes; absent is fine", async () => {
        lib.wvStoreWrite(path, { x: 1 });
        await lib.wvStoreRemove(path);
        assert.isFalse(await IOUtils.exists(path));
        await lib.wvStoreRemove(path);
        assert.strictEqual((await lib.wvStoreRead(path)).status, "missing");
    });

    it("every store persists through the helper and no module keeps its own chain", () => {
        const wv = Zotero.Weavero.plugin;
        for (const name of ["_bmPersist", "_wvOutlinePersist", "_wvOePersist", "_wvTabSessionPersist", "_wvSavedWindowsPersist",
            "_wvWindowStoreWrite", "_wvColStoreSet", "_wvTabGroupsBackupWrite", "_wvTraceFlush"]) {
            const s = String(wv[name]);
            assert.include(s, "wvStoreWrite", name + " writes through lib/store");
            assert.notInclude(s, "IOUtils.writeUTF8", name + " has no private writer");
        }
        for (const name of ["_bmInit", "_wvOutlineInit", "_wvOeInit", "_wvTabSessionInit", "_wvSavedWindowsInit", "_wvColStoreLoad"]) {
            assert.include(String(wv[name]), "wvStoreRead", name + " reads through lib/store");
        }
    });
});
