/* global describe, it, before, after, assert, Zotero, IOUtils, PathUtils, wvT */

// Survey 2026-10-06: ONE catch around read + parse treated a file that could
// not be READ (a transient lock, antivirus, sync) like a corrupt one: it was
// moved aside and the next persist wrote an empty store in its place. A read
// error now keeps the file and runs the session read-only; only a parse
// failure backs the file up.

describe("Weavero — an unreadable bookmarks.json is kept, never replaced", () => {
    let wv, path, origGet = null;
    const notice = () => Zotero.getMainWindow().document.getElementById("wv-bm-unsaved-toast");

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
        assert.isFunction(wv._bmInit, "_bmInit");
        await wv._bmInit();
        path = wv._bmFilePath();
        await wv._bmPersist();   // make sure the file exists on disk
    });

    after(async () => {
        if (!wv) return;
        if (origGet) { Zotero.File.getContentsAsync = origGet; origGet = null; }
        wv._bmReadOnly = false;
        wv._bmInitPromise = null;
        wv._bmDoc = null;
        await wv._bmInit();   // reload the real document for later specs
        // The edit on the read-only store left its notice, which stays until clicked: over the item pane of a later spec
        // (macOS, 1.3.13's CI of 2026-12-28).
        const t = notice();
        if (t) t.click();
        assert.isNull(notice(), "no notice left for later specs");
    });

    it("an I/O error at load leaves the file in place and makes the session read-only", async function () {
        this.timeout(10000);
        const before = await IOUtils.readUTF8(path);
        origGet = Zotero.File.getContentsAsync;
        Zotero.File.getContentsAsync = async function (p, ...rest) {
            if (String(p) === String(path)) throw new Error("EBUSY (simulated transient read failure)");
            return origGet.call(this, p, ...rest);
        };
        wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false;
        try { await wv._bmInit(); }
        finally { Zotero.File.getContentsAsync = origGet; origGet = null; }
        assert.isTrue(await IOUtils.exists(path), "the file was not moved aside");
        assert.equal(await IOUtils.readUTF8(path), before, "and not rewritten");
        assert.isTrue(wv._bmReadOnly, "the store is read-only for the session");
        await wv._bmPersist();
        assert.equal(await IOUtils.readUTF8(path), before, "a persist in read-only mode writes nothing");
    });

    // The other failure of the same load (6c76d6fd7): the file reads and parses, Weavero cannot use it, and it cannot be moved aside.
    // It is still the only copy of the user's bookmarks. The move fails here as it can on a disk: the name it would get is too long.
    it("a file Weavero cannot use and cannot move aside keeps every byte, whatever is bookmarked after", async function () {
        this.timeout(20000);
        const dir = PathUtils.parent(path), text = JSON.stringify({ version: 2, bookmarks: [{ id: "wv-TestKeep", type: "library", libraryID: 1, label: "WV-TEST the only copy", created: "t" }] });
        // 255 signs a name; on a Windows without long paths, 260 the whole path.
        let own = "";
        for (const length of [244, 250 - dir.length - 1]) {
            const at = PathUtils.join(dir, "wv-test-bm-".padEnd(length - 5, "x") + ".json");
            try { await IOUtils.writeUTF8(at, text); own = at; break; } catch (e) {}
        }
        assert.isOk(own, "fixture: a file with a long name");
        let moved = true;
        const aside = own + ".corrupt-" + Date.now();
        try { await IOUtils.move(own, aside); } catch (e) { moved = false; }
        if (moved) await IOUtils.remove(aside, { ignoreAbsent: true });
        const had = ["_bmFilePath", "_bmNormalize"].map((m) => ({ m, d: Object.getOwnPropertyDescriptor(wv, m) }));
        try {
            assert.isFalse(moved, "fixture: it cannot be moved aside");
            wv._bmFilePath = () => own;
            wv._bmNormalize = () => { throw new Error("WV-TEST a file Weavero cannot use"); };
            wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false;
            await wv._bmInit();
            assert.equal(await IOUtils.readUTF8(own), text, "after the start");
            wv._bmDoc.bookmarks.push({ id: "wv-TestNew", type: "library", libraryID: 1, label: "WV-TEST made after", created: "t" });
            await wv._bmPersist();
            await (wv._bmWriteChain || Promise.resolve());
            assert.equal(await IOUtils.readUTF8(own), text, "after a bookmark is made");
            assert.isOk(await wvT.waitFor(notice, 5000, 50), "and the user is told that it is not saved");
        }
        finally {
            for (const { m, d } of had) { if (d) Object.defineProperty(wv, m, d); else delete wv[m]; }
            await IOUtils.remove(own, { ignoreAbsent: true });
        }
    });
});
