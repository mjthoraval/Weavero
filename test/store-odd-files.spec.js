/* global describe, it, before, beforeEach, afterEach, assert, wvT, Zotero, IOUtils, PathUtils */

// A file of the user's own work that reads and parses but has no usable list in it was taken as
// empty, and the next write replaced it. It is copied aside first, as the bookmarks and the outlines
// are (store-edits-not-lost.spec.js); when no copy can be made, nothing is written over it.
// The runner's own files, put back at the end.

describe("Weavero — saved windows, sessions, researchers, annotation orders, search folders: a file without its list is copied aside", function () {
    this.timeout(30000);
    /** @type {any} */
    let wv;
    const aside = async (path) => (await IOUtils.getChildren(PathUtils.parent(path))).filter(p => p.startsWith(path + ".corrupt-")).sort();
    const settled = (path) => wvT.lib().wvStoreChain(path);

    const STORES = [
        {
            name: "saved-windows.json", path: () => wv._wvSavedWindowsPath(),
            reset: () => { wv._wvSavedWinInitPromise = null; wv._wvSavedWinDoc = null; wv._wvSavedWinReadOnly = false; },
            load: () => wv._wvSavedWindowsInit(), save: () => wv._wvSavedWindowsPersist(),
            odd: { version: 1, saved: [{ id: "swin-odd" }] }, list: "windows",
        },
        {
            name: "tab-sessions.json", path: () => wv._wvTabSessionPath(),
            reset: () => { wv._wvTabSessionInitPromise = null; wv._wvTabSessionDoc = null; wv._wvTabSessionReadOnly = false; },
            load: () => wv._wvTabSessionInit(), save: () => wv._wvTabSessionPersist(),
            odd: { version: 1, saved: [{ id: "wvts-odd" }] }, list: "sessions",
        },
        {
            name: "people.json", path: () => wv._wvPeoplePath(),
            reset: () => { wv._wvPeopleDB = null; },
            load: () => wv._wvPeopleLoad(), save: () => wv._wvPeopleSave(),
            odd: { v: 1, persons: [{ id: "wv-odd" }] }, list: "people",
        },
        {
            name: "ann-order.json", path: () => wv._wvAnnOrderPath(),
            reset: () => { wv._wvAnnOrderDoc = null; wv._wvAnnOrderLoading = false; wv._wvAnnOrderReadOnly = false; },
            load: async () => { wv._wvAnnOrderEnsureLoaded(); await wv._wvAnnOrderLoadP; },
            save: () => wv._wvAnnOrderWrite(1, "WVEDITSX", { mode: "manual", keys: ["A"] }),
            // A list where the map goes: JSON would drop every order put in it.
            odd: { version: 1, orders: [], old: { "1:WVODDDOC": ["A", "B"] } }, list: "orders",
        },
        {
            name: "search-folders.json", path: () => wv._wvSfPath(),
            reset: () => { wv._wvSfLoading = null; wv._wvSfDoc = null; wv._wvSfReadOnly = false; },
            load: () => wv._wvSfLoad(), save: () => wv._wvSfPersist(),
            odd: { version: 1, folders: { fx: { name: "odd" } } }, list: "libs",
        },
    ];

    before(function () {
        wv = wvT.plugin();
        for (const m of ["_wvSavedWindowsInit", "_wvSavedWindowsPersist", "_wvTabSessionInit", "_wvTabSessionPersist", "_wvPeopleLoad", "_wvPeopleSave",
            "_wvAnnOrderEnsureLoaded", "_wvAnnOrderWrite", "_wvSfLoad", "_wvSfPersist", "_bmSetAside"]) wvT.method(m);
    });

    for (const s of STORES) {
        describe(s.name, () => {
            /** @type {string} */ let original;
            /** @type {string[]} */ let before0;
            // The line end: Weavero writes none, so a file written again with the same content is seen too.
            const text = JSON.stringify(s.odd) + "\n";
            const read = () => IOUtils.readUTF8(s.path());

            beforeEach(async () => {
                await s.load(); await s.save(); await settled(s.path());
                original = await read();
                before0 = await aside(s.path());
            });
            afterEach(async () => {
                await settled(s.path());
                for (const p of await aside(s.path())) if (!before0.includes(p)) await IOUtils.remove(p);
                await IOUtils.writeUTF8(s.path(), original);
                s.reset(); await s.load(); await settled(s.path());
            });

            it("copied aside, once, before a usable file takes its place", async () => {
                await IOUtils.writeUTF8(s.path(), text);
                s.reset(); await s.load(); await s.save(); await settled(s.path());
                const copies = (await aside(s.path())).filter(p => !before0.includes(p));
                assert.lengthOf(copies, 1, "one copy");
                assert.strictEqual(await IOUtils.readUTF8(copies[0]), text, "the file as it was");
                assert.property(JSON.parse(await read()), s.list, "a usable file in its place");
                s.reset(); await s.load(); await settled(s.path());
                assert.lengthOf((await aside(s.path())).filter(p => !before0.includes(p)), 1, "the next start makes no other copy");
            });

            it("no copy possible: nothing is written over it", async () => {
                await IOUtils.writeUTF8(s.path(), text);
                wv._bmSetAside = async () => false;   // no room, no right to write: an own property over the method
                try { s.reset(); await s.load(); } finally { delete wv._bmSetAside; }
                await s.save(); await settled(s.path());
                assert.strictEqual(await read(), text);
            });
        });
    }
});
