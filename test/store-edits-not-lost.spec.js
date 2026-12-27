/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, IOUtils, PathUtils */

// Bookmarks and outlines that would go without a word (review of 2026-12-23,
// r3-bookmarks 5 and 6), for bookmarks.json and for outlines.json:
//  - the file cannot be READ at start: the store is empty and read-only, and
//    each edit was dropped with a debug line only. The first edit now says so,
//    once per file; the file stays byte for byte;
//  - the file reads and parses but has no usable list: it was taken as empty
//    and the next write replaced it. It is copied aside first (a dated name
//    that never overwrites an earlier copy), and what it does hold is kept.
// The runner's own files, put back at the end.

describe("Weavero — bookmarks and outlines: an edit that is not saved says so, an odd file is copied aside", function () {
    this.timeout(30000);
    /** @type {any} */
    let wv;
    const SEEDED = "weavero.bmToolbar.seeded";
    let seededHad;
    const aside = async (path) => (await IOUtils.getChildren(PathUtils.parent(path)))
        .filter(p => p.startsWith(path + ".corrupt-")).sort();
    const bytes = async (path) => Array.from(await IOUtils.read(path)).join(",");

    const STORES = [
        {
            name: "bookmarks.json", toast: "wv-bm-unsaved-toast",
            path: () => wv._bmFilePath(),
            reset: () => { wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false; },
            load: () => wv._bmInit(),
            edit: () => wv._bmReaderAdd(1, "WVEDITSX", { type: "url", url: "https://example.org/", label: "x" }),
            silent: () => wv._bmPersistSilent(),
            readOnly: () => wv._bmReadOnly,
            // No `bookmarks` list; a document's bookmarks intact.
            odd: { version: 2, readerBookmarks: { "1:WVODDDOC": { local: [], global: [{ id: "wv-odd", type: "url", url: "https://example.org/", label: "odd" }] } } },
            kept: () => (((wv._bmDoc.readerBookmarks || {})["1:WVODDDOC"] || {}).global || []).map(n => n.label),
            want: ["odd"],
        },
        {
            name: "outlines.json", toast: "wv-ol-unsaved-toast",
            path: () => wv._wvOutlineFilePath(),
            reset: () => { wv._wvOutlineInitPromise = null; wv._wvOutlineRoot = null; wv._wvOutlineReadOnly = false; },
            load: () => wv._wvOutlineInit(),
            edit: () => { wv._wvOutlineRoot.outlines["1:WVEDITSX"] = { entries: [{ id: "wv-e", title: "x", indentLevel: 0 }] }; return wv._wvOutlinePersist(); },
            silent: () => wv._wvOutlinePersistSilent(),
            readOnly: () => wv._wvOutlineReadOnly,
            // No `outlines` map; the display settings intact.
            odd: { producer: "weavero", schemaVersion: 1, settings: { "1:WVODDDOC": { pages: false } } },
            kept: () => Object.keys(wv._wvOutlineRoot.settings || {}),
            want: ["1:WVODDDOC"],
        },
    ];

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        for (const m of ["_bmInit", "_bmPersist", "_bmPersistSilent", "_wvOutlineInit", "_wvOutlinePersist", "_wvOutlinePersistSilent", "_wvTbPinSeed"]) wvT.method(m);
        seededHad = Zotero.Prefs.get(SEEDED);
        // Unset, a draw of the pins makes them and saves bookmarks.json by itself, now and then over the odd file a case has
        // just placed (red once in five runs, 2026-12-26).
        Zotero.Prefs.set(SEEDED, true);
    });

    after(() => {
        if (seededHad === undefined) Zotero.Prefs.clear(SEEDED); else Zotero.Prefs.set(SEEDED, seededHad);
    });

    for (const s of STORES) {
        describe(s.name, () => {
            const doc = () => Zotero.getMainWindow().document;
            const toast = () => doc().getElementById(s.toast);
            /** @type {string} */ let original;
            /** @type {string[]} */ let asideBefore;

            beforeEach(async () => {
                const left = toast(); if (left) left.click();   // another spec's edit on a read-only store
                await s.load();
                await s.silent();   // the file exists, its writes are done
                original = await IOUtils.readUTF8(s.path());
                asideBefore = await aside(s.path());
                wv._wvUnsavedTold = null;
            });

            afterEach(async () => {
                const t = toast(); if (t) t.click();
                for (const p of await aside(s.path())) if (!asideBefore.includes(p)) await IOUtils.remove(p);
                await IOUtils.writeUTF8(s.path(), original);
                s.reset(); wv._wvUnsavedTold = null;
                await s.load();
            });

            /** Load the store while its file refuses every read. */
            const loadUnreadable = async () => {
                const F = /** @type {any} */ (Zotero.File), orig = F.getContentsAsync;
                F.getContentsAsync = async (/** @type {any[]} */ ...a) => {
                    if (String(a[0]) === s.path()) throw new Error("EBUSY (simulated)");
                    return orig.apply(F, a);
                };
                s.reset();
                try { await s.load(); } finally { F.getContentsAsync = orig; }
                assert.isTrue(s.readOnly(), "fixture: read-only");
            };

            it("unreadable at start: the first edit says it is not saved, once, and the file stays byte for byte", async () => {
                const had = await bytes(s.path());
                await loadUnreadable();
                await s.silent();
                assert.isNull(toast(), "an automatic write says nothing");
                await s.edit();
                const t = toast();
                assert.ok(t, "the edit is answered");
                assert.include(t.textContent, "not saved");
                assert.strictEqual(await bytes(s.path()), had, "not written: the file is byte for byte the same");
                t.click();
                await s.edit();
                assert.isNull(toast(), "said once");
                assert.strictEqual(await bytes(s.path()), had);
                // What the message promises: the next start reads the file as it was.
                s.reset(); await s.load();
                assert.isFalse(!!s.readOnly());
                assert.strictEqual(await bytes(s.path()), had);
            });

            it("a readable file without its list is copied aside before any write, and what it holds is kept", async () => {
                const text = JSON.stringify(s.odd);
                await IOUtils.writeUTF8(s.path(), text);
                s.reset(); await s.load();
                const first = (await aside(s.path())).filter(p => !asideBefore.includes(p));
                assert.lengthOf(first, 1, "one copy");
                assert.match(first[0], /\.corrupt-\d{13}$/, "with the time in its name");
                assert.strictEqual(await IOUtils.readUTF8(first[0]), text, "the file as it was");
                assert.deepEqual(s.kept(), s.want, "the rest of the file is kept");
                await s.edit();
                assert.isNull(toast(), "a normal, saved edit");
                assert.deepEqual(s.kept(), s.want);

                // The same again at a second start: its own copy, the first untouched.
                const text2 = JSON.stringify(Object.assign({}, s.odd, { again: true }));
                await IOUtils.writeUTF8(s.path(), text2);
                s.reset(); await s.load();
                const both = (await aside(s.path())).filter(p => !asideBefore.includes(p));
                assert.lengthOf(both, 2);
                assert.strictEqual(await IOUtils.readUTF8(first[0]), text, "the first copy is not overwritten");
                assert.strictEqual(await IOUtils.readUTF8(both.filter(p => p !== first[0])[0]), text2);
            });

            it("when the copy cannot be made, nothing is written over the odd file", async () => {
                const text = JSON.stringify(s.odd);
                await IOUtils.writeUTF8(s.path(), text);
                wv._bmSetAside = async () => false;   // no room, no right to write: an own property over the method
                try { s.reset(); await s.load(); } finally { delete wv._bmSetAside; }
                await s.edit();
                assert.strictEqual(await IOUtils.readUTF8(s.path()), text);
                assert.ok(toast(), "and the edit is answered");
            });

            it("an ordinary file makes no copy", async () => {
                s.reset(); await s.load();
                assert.deepEqual(await aside(s.path()), asideBefore);
            });
        });
    }

    it("the default pins are not marked as made while the bookmarks file could not be read", async () => {
        await wv._bmInit();
        Zotero.Prefs.clear(SEEDED);
        const had = wv._bmReadOnly;
        wv._bmReadOnly = true;
        try {
            assert.isFalse(await wv._wvTbPinSeed());
            assert.notStrictEqual(Zotero.Prefs.get(SEEDED), true, "the next start makes them");
        }
        finally {
            wv._bmReadOnly = had;
            // Left cleared, the next draw of the pins made them and wrote bookmarks.json, now and then over the odd file of a case below.
            Zotero.Prefs.set(SEEDED, true);
        }
    });
});
