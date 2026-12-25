/* global describe, it, before, after, beforeEach, afterEach, assert, IOUtils, wvT */

// A researcher's kept look-up (people-cache/<id>.jsonlz4) that another program holds for a moment (review
// j7-upgrade 2, 2026-12-24): it was "nothing kept" for the rest of the session, and the next answer of one
// source, a Google Scholar profile here, replaced the whole file: the publications were gone. Invented
// people, no request leaves this file. The rule for two documents: test/unit/people-asked.unit.ts.
describe("Weavero — a researcher's cache that cannot be read is never replaced", function () {
    this.timeout(60000);
    const USER = "WVUNREADAAAJ";
    /** @type {any} */ let wv; let rec, path;
    const lib = () => wvT.lib();
    const works = Array.from({ length: 12 }, (_x, i) => ({ id: "W8824000" + (10 + i), doi: "", title: "Invented study " + i + " of slow gravel", year: 2010 + i, venue: "", authors: ["Orla Slowgravel"], nAuthors: 1, gr: [] }));
    const onDisk = async () => (await lib().wvStoreRead(path, { decompress: true, onParseError: "keep" })).doc || {};
    /** Not readable: a folder in its place (the same on every system), the file beside it. */
    const hold = async () => { await IOUtils.move(path, path + ".held"); await IOUtils.makeDirectory(path); };
    const letGo = async () => { await IOUtils.remove(path, { recursive: true }); await IOUtils.move(path + ".held", path); };

    before(async () => {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleCreate", "_wvPeopleCacheRead", "_wvPeopleCacheWrite", "_wvPeopleScholarTake"]) wvT.method(m);
        rec = await wv._wvPeopleCreate("Slowgravel", "Orla", { source: "me" });
        path = wv._wvPeopleCachePath(rec.id);
    });
    after(async () => { if (rec) await wv._wvPeopleRemove(rec.id); });
    beforeEach(async () => {
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T10:00:00.000Z", raw: {}, works, worksCount: 12, worksBy: ["A5088240001"] });
        wv._wvPpCacheMem.delete(rec.id);   // read from its file, as after a start
    });
    afterEach(async () => { if (await IOUtils.exists(path + ".held")) await letGo(); wv._wvPpCacheMem.delete(rec.id); if (wv._wvPpCacheUnread) wv._wvPpCacheUnread.delete(rec.id); if (wv._wvPpCacheHeld) wv._wvPpCacheHeld.delete(rec.id); });

    it("held while it is read: asked for again at the next look", async () => {
        await hold();
        assert.isNull(await wv._wvPeopleCacheRead(rec.id), "fixture: not readable");
        await letGo();
        assert.lengthOf((await wv._wvPeopleCacheRead(rec.id) || {}).works || [], 12);
    });

    it("an answer that comes meanwhile goes into the file, beside the publications", async () => {
        await hold();
        await wv._wvPeopleCacheRead(rec.id);
        // Still held as the answer is made, let go before it is written.
        const write = wv._wvPeopleCacheWrite, own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleCacheWrite");
        wv._wvPeopleCacheWrite = async function (...a) { await letGo(); return write.apply(this, a); };
        try { await wv._wvPeopleScholarTake(rec.id, USER, null, true); }
        finally { if (own) wv._wvPeopleCacheWrite = write; else delete wv._wvPeopleCacheWrite; }
        const d = await onDisk();
        assert.lengthOf(d.works || [], 12, "the publications are still in the file");
        assert.property(d, "scholarChecks", "and so is the answer");
        assert.lengthOf((await wv._wvPeopleCacheRead(rec.id)).works, 12, "and on the page");
    });

    it("still held as it is written: the file stays as it was, the next writing takes both", async () => {
        await hold();
        await wv._wvPeopleScholarTake(rec.id, USER, null, true);
        await letGo();
        assert.lengthOf((await onDisk()).works || [], 12);
        const cur = await wv._wvPeopleCacheRead(rec.id);
        assert.property(cur || {}, "scholarChecks", "kept in memory");
        await wv._wvPeopleCacheWrite(rec.id, Object.assign({}, cur, { asked: { hal: { date: "2026-12-24", found: false } } }));
        const d = await onDisk();
        assert.lengthOf(d.works || [], 12);
        assert.containsAllKeys(d, ["scholarChecks", "asked"]);
    });
});
