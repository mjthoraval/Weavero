// The unreadable files Weavero set aside (`<file>.corrupt-<time>`), on the disk: a cache's go once the file is
// good again and 7 days have passed, the user's stay for good; Remove Built Data takes the caches' and counts
// them. Rules: lib/store-aside.ts (test/unit/store-aside.unit.ts). Found 2026-12-26: 95 of them, 23.6 MB.
/* global describe, it, before, after, afterEach, assert, wvT, Zotero, IOUtils, PathUtils */
describe("Weavero — the unreadable copies of its caches", function () {
    this.timeout(60000);
    const DAY = 86400000;
    let wv, L, made = [];
    const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    const put = async (rel, text, compress) => {
        const path = PathUtils.join(dir(), ...rel.split("/"));
        await IOUtils.makeDirectory(PathUtils.parent(path), { createAncestors: true, ignoreExisting: true });
        await IOUtils.writeUTF8(path, text, compress ? { compress: true } : {});
        made.push(path);
        return path;
    };
    const there = (p) => IOUtils.exists(p);
    const old = Date.now() - 8 * DAY, young = Date.now() - DAY;
    const own = (k) => Object.prototype.hasOwnProperty.call(wv, k);

    before(() => {
        wv = wvT.plugin(); L = wvT.lib();
        for (const m of ["_wvSbIdleMs", "_wvSbCleanStores", "_wvSbCleanStoreFiles"]) wvT.method(m);
        if (typeof L.wvAsideTick !== "function") wvT.absent("lib.wvAsideTick");
        assert.isFalse(own("_wvSbIdleMs"), "no stand-in left by another file");
    });
    afterEach(async () => {
        delete wv._wvSbIdleMs;
        for (const p of made.splice(0)) await IOUtils.remove(p, { ignoreAbsent: true });
    });

    it("a cache's old copy goes when its file reads well, plain and compressed; a young one, one whose file is broken, and the user's data stay", async () => {
        await put("cited-by/wv-aside-a.json", "{\"v\":1}");
        await put("people-cache/wvaside.jsonlz4", "{\"v\":1}", true);
        await put("cited-by/entries/99/wv-aside-z.jsonlz4", "\0\0\0\0\0\0\0\0\0\0");
        const go = [await put("cited-by/wv-aside-a.json.corrupt-" + old, "\0\0\0"), await put("people-cache/wvaside.jsonlz4.corrupt-" + old, "\0\0\0")];
        const stay = [await put("cited-by/wv-aside-a.json.corrupt-" + young, "\0"), await put("cited-by/entries/99/wv-aside-z.jsonlz4.corrupt-" + old, "\0")];
        const long = Date.now() - 900 * DAY;
        for (const f of ["bookmarks.json", "outlines.json", "tab-sessions.json", "people.json", "colstore.json", "feeds/settings.json"]) stay.push(await put(f + ".corrupt-" + long, "{ \"theirs\": "));

        wv._wvSbIdleMs = () => 0;
        assert.deepEqual(await L.wvAsideTick(wv), { removed: 0, failed: 0, ended: false }, "the user is there: nothing");
        for (const p of go) assert.isTrue(await there(p), p);

        wv._wvSbIdleMs = () => 10 * 60000;
        const rep = await L.wvAsideTick(wv);
        assert.isTrue(rep.ended);
        assert.equal(rep.failed, 0);
        for (const p of go) assert.isFalse(await there(p), "gone: " + p);
        for (const p of stay) assert.isTrue(await there(p), "stays: " + p);
        assert.equal(await IOUtils.readUTF8(PathUtils.join(dir(), "cited-by", "wv-aside-a.json")), "{\"v\":1}", "the file itself, untouched");
        assert.isTrue(await there(PathUtils.join(dir(), "cited-by", "entries", "99", "wv-aside-z.jsonlz4")), "a broken file is left where it is");
    });

    it("Remove Built Data counts and takes the copies of its stores, in a folder or beside a file; the user's are not among them", async () => {
        const inDir = await put("cited-by/wv-aside-b.json.corrupt-" + young, "\0\0\0"), beside = await put("sdt-build.json.corrupt-" + young, "\0\0\0\0\0");
        await put("bookmarks.json.corrupt-" + old, "{");
        const files = [];
        for (const s of wv._wvSbCleanStores()) files.push(...(await wv._wvSbCleanStoreFiles(s)).files);
        const size = (p) => (files.find((f) => f.path === p) || { size: "not taken" }).size;
        assert.equal(size(inDir), 3);
        assert.equal(size(beside), 5);
        assert.isUndefined(files.find((f) => /bookmarks/.test(f.path)));
    });
});
