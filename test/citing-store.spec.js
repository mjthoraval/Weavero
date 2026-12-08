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
