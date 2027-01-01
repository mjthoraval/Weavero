/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Citing my work, its store (src/modules/citing.ts; plan
// work/my-citations-mvp-plan-2026-12-06.md §3.5, MJT's Q6 2026-12-06: "Keep and back it
// up"): <data dir>/weavero/citing/<recordId>.json holds the seen state -- a DATA store:
// in every backup, NOT removed by Remove Built Data (wiping it would make every citer
// new again); removed with its record.

describe("Weavero — Citing my work: the store", function () {
    this.timeout(120000);
    let wv, lib, you;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const citingDir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "citing");

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvCitingStorePath", "_wvCitingStoreWrite", "_wvCitingStoreRead", "_wvSbCleanRun", "_wvSbCleanStores"]) wvT.method(m);
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        you = await wv._wvPeopleCreate("Storetest", "Wv");
        await wv._wvPeopleSetFlag(you.id, "self", true);
    });

    after(async function () {
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(citingDir(), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
    });

    it("citing/<recordId>.json, plain JSON, read back as written", async function () {
        const t = new Date().toISOString();
        await wv._wvCitingStoreWrite(you.id, { v: 1, base: t, cited: [5], diffs: [{ date: t, added: 1, seq: 3 }], citers: { "L1/ABCD2345": { first: t, seen: false, dois: ["10.1/x"] } } });
        const p = wv._wvCitingStorePath(you.id);
        assert.strictEqual(p, PathUtils.join(citingDir(), you.id + ".json"));
        const doc = JSON.parse(await IOUtils.readUTF8(p));
        assert.strictEqual(doc.v, 1);
        assert.strictEqual(doc.citers["L1/ABCD2345"].seen, false);
        // Read from disk, not memory.
        wv._wvCitingMem = null;
        const st = await wv._wvCitingStoreRead(you.id);
        assert.deepEqual(st.citers["L1/ABCD2345"].dois, ["10.1/x"]);
    });

    // safe140 (review140 3.5, 2026-12-22): a file another program held at its first read was taken for an empty store, and the
    // next pass or mark wrote that over it: which citing papers were seen, and since when, gone.
    it("the file unreadable, or a newer Weavero's: never written over; read again once it can be", async function () {
        const p = wv._wvCitingStorePath(you.id), text = await IOUtils.readUTF8(p);
        const real = Zotero.File.getContentsAsync;
        let held = true;
        /** @type {any} */ (Zotero.File).getContentsAsync = function (path, ...a) { return held && String(path) === p ? Promise.reject(new Error("WV-TEST held by another program")) : real.call(this, path, ...a); };
        try {
            wv._wvCitingMem = null;
            assert.deepEqual((await wv._wvCitingStoreRead(you.id)).citers, {}, "fixture: not read");
            await wv._wvCitingMarkSeen(["L1/ABCD2345"], true);
            await wv._wvCitingStoreWrite(you.id, { v: 1, base: new Date().toISOString(), cited: [5], diffs: [], citers: {} });
            assert.strictEqual(await IOUtils.readUTF8(p), text, "the file as it was");
            held = false;
            const st = await wv._wvCitingStoreRead(you.id);
            assert.strictEqual(st.citers["L1/ABCD2345"].seen, false, "read again, nothing lost");
            await wv._wvCitingMarkSeen(["L1/ABCD2345"], true);
            assert.isTrue(JSON.parse(await IOUtils.readUTF8(p)).citers["L1/ABCD2345"].seen, "and written again");
            const newer = JSON.stringify({ v: 2, later: true });
            await IOUtils.writeUTF8(p, newer);
            wv._wvCitingMem = null;
            await wv._wvCitingMarkSeen(["L1/ABCD2345"], false);
            assert.strictEqual(await IOUtils.readUTF8(p), newer, "a newer format left alone");
        }
        finally {
            Zotero.File.getContentsAsync = real;
            await IOUtils.writeUTF8(p, text);
            wv._wvCitingMem = null;
            await wv._wvCitingStoreRead(you.id);
        }
    });

    // Found in review, 2026-12-29: read again into memory after the removal, and a pass still under way wrote the file anew.
    it("a researcher removed while their store is read: not back in memory, and what still wants to write it makes no file", async function () {
        const rec = await wv._wvPeopleCreate("Removedtest", "Wv"), p = wv._wvCitingStorePath(rec.id), t = new Date().toISOString();
        const doc = { v: 1, base: t, cited: [5], diffs: [], citers: { "L1/ABCD2345": { first: t, seen: true, dois: [] } } };
        assert.isTrue(await wv._wvCitingStoreWrite(rec.id, doc), "fixture: written");
        const real = Zotero.File.getContentsAsync;
        let free = () => {}, asked = false;
        const held = new Promise((r) => { free = () => r(undefined); });
        /** @type {any} */ (Zotero.File).getContentsAsync = async function (path, ...a) { if (String(path) !== p) return real.call(this, path, ...a); const text = await real.call(this, path, ...a); asked = true; await held; return text; };
        try {
            wv._wvCitingMem = null;
            const read = wv._wvCitingStoreRead(rec.id);
            assert.isOk(await wvT.waitFor(() => (asked ? true : null), 8000), "fixture: being read");
            const gone = wv._wvPeopleRemove(rec.id);
            assert.isOk(await wvT.waitFor(() => (wv._wvPeopleGetRec(rec.id) ? null : true), 8000), "fixture: removed");
            await wvT.sleep(300);   // fixed-wait: the removal goes on to the store, unless it waits for the read.
            free();
            await read;
            assert.isTrue(await gone);
            assert.isFalse(wv._wvCitingMemMap().has(rec.id), "not in memory");
            assert.isFalse(await wv._wvCitingStoreWrite(rec.id, doc), "not written");
            assert.isFalse(await IOUtils.exists(p), "no file");
            assert.isFalse(wv._wvCitingMemMap().has(rec.id), "nor in memory by it");
        }
        finally { free(); Zotero.File.getContentsAsync = real; await wv._wvPeopleRemove(rec.id); }
    });

    it("changed from outside while Zotero runs: copied aside before a mark goes over it, once", async function () {
        const p = wv._wvCitingStorePath(you.id), text = await IOUtils.readUTF8(p);
        const made = async () => (await IOUtils.getChildren(citingDir())).filter((x) => x.startsWith(p + ".replaced-"));
        try {
            // The case before put the file back by hand: that change is copied by the first save, rightly. From there it is Weavero's own.
            await wv._wvCitingMarkSeen(["L1/ABCD2345"], false);
            for (const x of await made()) await IOUtils.remove(x);
            await wv._wvCitingMarkSeen(["L1/ABCD2345"], true);
            assert.lengthOf(await made(), 0, "Weavero's own save makes none");
            const put = JSON.stringify(Object.assign(JSON.parse(text), { wvOutside: "put back by hand" }));
            await IOUtils.writeUTF8(p, put);
            for (const on of [false, true]) await wv._wvCitingMarkSeen(["L1/ABCD2345"], on);
            const copies = await made();
            assert.lengthOf(copies, 1, "one copy");
            assert.strictEqual(await IOUtils.readUTF8(copies[0]), put, "the file as it was put there");
            assert.isTrue(JSON.parse(await IOUtils.readUTF8(p)).citers["L1/ABCD2345"].seen, "and the mark is saved");
            assert.strictEqual(lib.wvBkClassify("citing/" + PathUtils.filename(copies[0])), "transient", "in no backup");
        }
        finally {
            for (const x of await made()) await IOUtils.remove(x);
            await IOUtils.writeUTF8(p, text);
            wv._wvCitingMem = null;
            await wv._wvCitingStoreRead(you.id);
        }
    });

    it("asked for again while the first read ends, the file changed from outside between the two: the change is copied aside by the next save", async function () {
        const p = wv._wvCitingStorePath(you.id), text = await IOUtils.readUTF8(p), real = Zotero.File.getContentsAsync;
        const made = async () => (await IOUtils.getChildren(citingDir())).filter((x) => x.startsWith(p + ".replaced-"));
        const put = JSON.stringify(Object.assign(JSON.parse(text), { wvOutside: "between the two" }));
        let second = null;
        /** @type {any} */ (Zotero.File).getContentsAsync = async function (path, ...a) {
            const got = await real.call(this, path, ...a);
            if (String(path) === p && !second) {
                await IOUtils.writeUTF8(p, put);
                second = wv._wvCitingStoreRead(you.id);
            }
            return got;
        };
        try {
            wv._wvCitingMem = null;
            await wv._wvCitingStoreRead(you.id);
            await second;
            await wv._wvCitingMarkSeen(["L1/ABCD2345"], true);
            assert.deepEqual(await Promise.all((await made()).map((x) => IOUtils.readUTF8(x))), [put]);
        }
        finally {
            Zotero.File.getContentsAsync = real;
            for (const x of await made()) await IOUtils.remove(x);
            await IOUtils.writeUTF8(p, text);
            wv._wvCitingMem = null;
            await wv._wvCitingStoreRead(you.id);
        }
    });

    it("read twice at once, and only the first can: the marks made after it are kept", async function () {
        const p = wv._wvCitingStorePath(you.id), text = await IOUtils.readUTF8(p), t = new Date().toISOString(), key = "L1/ABCD2345";
        const real = Zotero.File.getContentsAsync;
        let asked = 0;
        try {
            await wv._wvCitingStoreWrite(you.id, { v: 1, base: t, cited: [5], diffs: [], citers: { [key]: { first: t, seen: false, dois: [] } } });
            wv._wvCitingMem = null;
            /** @type {any} */ (Zotero.File).getContentsAsync = function (path, ...a) { return String(path) === p && ++asked > 1 ? Promise.reject(new Error("WV-TEST held by another program")) : real.call(this, path, ...a); };
            const both = await Promise.all([wv._wvCitingStoreRead(you.id), wv._wvCitingStoreRead(you.id)]);
            assert.isAbove(asked, 1, "fixture: read twice");
            Zotero.File.getContentsAsync = real;
            assert.deepEqual(both.map((s) => Object.keys(s.citers)), [[key], [key]], "both have what the first read");
            await wv._wvCitingMarkSeen([key], true);
            assert.isTrue(JSON.parse(await IOUtils.readUTF8(p)).citers[key].seen, "the mark is written");
        }
        finally {
            Zotero.File.getContentsAsync = real;
            if (wv._wvCitingHeld) wv._wvCitingHeld.delete(you.id);
            await IOUtils.writeUTF8(p, text);
            wv._wvCitingMem = null;
            await wv._wvCitingStoreRead(you.id);
        }
    });

    it("two papers marked at the same moment, the store in memory or not yet read: both marks are kept", async function () {
        const p = wv._wvCitingStorePath(you.id), text = await IOUtils.readUTF8(p), t = new Date().toISOString();
        const keys = ["L1/ABCD2345", "L1/BCDE3456"];
        try {
            for (const cold of [false, true]) {
                await wv._wvCitingStoreWrite(you.id, { v: 1, base: t, cited: [5], diffs: [], citers: Object.fromEntries(keys.map((k) => [k, { first: t, seen: false, dois: [] }])) });
                if (cold) wv._wvCitingMem = null;
                await Promise.all(keys.map((k) => wv._wvCitingMarkSeen([k], true)));
                const got = JSON.parse(await IOUtils.readUTF8(p)).citers;
                assert.deepEqual(keys.map((k) => got[k].seen), [true, true], cold ? "not yet read" : "in memory");
            }
        }
        finally {
            await IOUtils.writeUTF8(p, text);
            wv._wvCitingMem = null;
            await wv._wvCitingStoreRead(you.id);
        }
    });

    it("a DATA store in the backups' table; not among Remove Built Data's stores", function () {
        assert.strictEqual(lib.wvBkClassify("citing/" + you.id + ".json"), "data");
        const stores = wv._wvSbCleanStores().map((s) => s.rel);
        assert.notInclude(stores, "citing");
    });

    it("Remove Built Data keeps citing/", async function () {
        const p = wv._wvCitingStorePath(you.id);
        assert.isTrue(await IOUtils.exists(p));
        await wv._wvSbCleanRun();
        assert.isTrue(await IOUtils.exists(p), "kept");
    });

    it("removing the You record removes its file", async function () {
        const p = wv._wvCitingStorePath(you.id);
        await wv._wvPeopleRemove(you.id);
        assert.isFalse(await IOUtils.exists(p));
    });
});
