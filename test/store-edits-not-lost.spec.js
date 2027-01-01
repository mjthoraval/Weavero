/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, IOUtils, PathUtils */

// Bookmarks and outlines that would go without a word (review of 2026-12-23,
// r3-bookmarks 5 and 6), for bookmarks.json and for outlines.json:
//  - the file cannot be READ at start: the store is empty and read-only, and
//    each edit was dropped with a debug line only. The first edit now says so,
//    once per file; the file stays byte for byte (search-folders.json and
//    ann-order.json too, upgrev141); the same when the memory runs out over its text;
//  - the file reads and parses but has no usable list: it was taken as empty
//    and the next write replaced it. It is copied aside first (a dated name
//    that never overwrites an earlier copy), and what it does hold is kept. Saved
//    windows, annotation orders and saved-search folders too (noterev141c).
//  - the file cannot be WRITTEN (bookmarks, outlines, saved windows): a debug line only, and the edits were
//    gone at the close. Said once now, until a write succeeds and carries them (noterev141b); annotation
//    orders, tab sessions and the addresses kept as plain text too (noterev141d); the researchers (notsame142).
//  - the file is CHANGED by another hand while Zotero runs (a copy put back, a folder shared between two computers):
//    the next save, an automatic one too, wrote over it. It is copied aside first (sesskeep150, 27 December 2026).
// The runner's own files, put back at the end.

describe("Weavero — bookmarks and outlines: an edit that is not saved says so, an odd file is copied aside", function () {
    this.timeout(30000);
    /** @type {any} */
    let wv;
    const SEEDED = "weavero.bmToolbar.seeded";
    let seededHad;
    let edits = 0;
    const aside = async (path) => (await IOUtils.getChildren(PathUtils.parent(path)))
        .filter(p => p.startsWith(path + ".corrupt-")).sort();
    const replaced = async (path) => (await IOUtils.getChildren(PathUtils.parent(path)))
        .filter(p => p.startsWith(path + ".replaced-")).sort();
    const bytes = async (path) => Array.from(await IOUtils.read(path)).join(",");

    const STORES = [
        {
            name: "bookmarks.json", toast: "wv-bm-unsaved-toast", title: "Bookmarks", outside: true,
            path: () => wv._bmFilePath(),
            reset: () => { wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false; },
            load: () => wv._bmInit(),
            edit: () => wv._bmReaderAdd(1, "WVEDITSX", { type: "url", url: "https://example.org/", label: "é 日本" }),   // more bytes than letters
            silent: () => wv._bmPersistSilent(),
            readOnly: () => wv._bmReadOnly,
            // No `bookmarks` list; a document's bookmarks intact.
            odd: { version: 2, readerBookmarks: { "1:WVODDDOC": { local: [], global: [{ id: "wv-odd", type: "url", url: "https://example.org/", label: "odd" }] } } },
            kept: () => (((wv._bmDoc.readerBookmarks || {})["1:WVODDDOC"] || {}).global || []).map(n => n.label),
            want: ["odd"],
            writeSaid: true,
        },
        {
            name: "outlines.json", toast: "wv-ol-unsaved-toast", title: "Outline", outside: true,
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
            writeSaid: true,
        },
        {
            // Every write is the user's edit: no automatic one to keep quiet.
            name: "search-folders.json", toast: "wv-sf-unsaved-toast", outside: true,
            path: () => wv._wvSfPath(),
            reset: () => { wv._wvSfLoading = null; wv._wvSfDoc = null; wv._wvSfReadOnly = false; wv._wvSfUnsavedBox = null; },
            load: async () => { await wv._wvSfLoad(); wv._wvSfRefreshAll(); },
            edit: () => { wv._wvSfNewFolder(Zotero.Libraries.userLibraryID, "WV-TEST-EDITS", null); return wv._wvSfPersist(); },
            settle: () => wv._wvSfPersist(),
            readOnly: () => wv._wvSfReadOnly,
            // No `libs` map: nothing in it that the trees can show.
            odd: { version: 1, folders: { fx: { name: "odd" } } },
            kept: () => Object.values(wv._wvSfDoc.libs).flatMap((/** @type {any} */ l) => Object.values(l.folders || {})).map(f => f.name).filter(n => n !== "WV-TEST-EDITS"),
            want: [],
        },
        {
            // Automatic: a converted annotation taking the place of the one it replaces.
            name: "ann-order.json", toast: "wv-ann-unsaved-toast", title: "Annotation order", outside: true,
            path: () => wv._wvAnnOrderPath(),
            reset: () => { wv._wvAnnOrderDoc = null; wv._wvAnnOrderLoading = false; wv._wvAnnOrderReadOnly = false; },
            load: () => wv._wvAnnOrderReady(),
            edit: () => wv._wvAnnOrderWrite(1, "WVEDITSX", { mode: "dateAdded", dir: "desc", keys: [] }),
            silent: async () => {
                wv._wvAnnOrderDoc.orders["1:WVEDITSY"] = { mode: "manual", dir: "asc", keys: ["A"] };
                wv._wvAnnOrderRekey({ libraryID: 1, key: "WVEDITSY" }, "A", "B");
                assert.deepEqual(wv._wvAnnOrderDoc.orders["1:WVEDITSY"].keys, ["B"], "fixture: written");
                await wvT.lib().wvStoreChain(wv._wvAnnOrderPath());
            },
            readOnly: () => wv._wvAnnOrderReadOnly,
            // A list where the map goes: JSON would drop every order put in it.
            odd: { version: 1, orders: [] },
            kept: () => Object.keys(wv._wvAnnOrderDoc.orders).filter(k => !k.startsWith("1:WVEDITS")),
            want: [],
            writeSaid: true,
        },
        {
            name: "tab-sessions.json", toast: "wv-sessions-unsaved-toast", title: "Tab sessions", outside: true,
            path: () => wv._wvTabSessionPath(),
            reset: () => { wv._wvTabSessionInitPromise = null; wv._wvTabSessionDoc = null; wv._wvTabSessionReadOnly = false; },
            load: () => wv._wvTabSessionInit(),
            edit: () => {
                const l = wv._wvTabSessionDoc.sessions;
                if (!l.some((/** @type {any} */ s) => s.id === "wvts-wvedits")) l.push({ id: "wvts-wvedits", name: "x", created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [] }] });
                return wv._wvTabSessionRename("wvts-wvedits", "x" + (++edits));
            },
            silent: () => wv._wvTabSessionPersist(true),
            readOnly: () => wv._wvTabSessionReadOnly,
            odd: { version: 1, saved: [{ id: "wvts-odd" }] },
            kept: () => wv._wvTabSessionList().map((/** @type {any} */ e) => e.id).filter((/** @type {string} */ id) => id !== "wvts-wvedits"),
            want: [],
            writeSaid: true,
        },
        {
            // Its title is the command's own name. Automatic: a note erased for good leaves the list.
            name: "plain-addresses.json", toast: "wv-pa-unsaved-toast", title: "Keep as Plain Text", outside: true,
            path: () => wvT.lib().wvStorePath("plain-addresses.json"),
            reset: () => { wv._wvPa = null; wv._wvPaLoading = null; wv._wvPaReadOnly = false; wv._wvPaNewer = false; },
            load: () => wv._wvPaLoad(),
            edit: () => {
                assert.strictEqual(wv._wvPaSet({ key: "WVEDITSX", libraryID: Zotero.Libraries.userLibraryID }, ["https://example.org/" + (++edits)], true, "menu"), 1, "fixture: taken");
                return wv._wvPaFlush();
            },
            silent: () => {
                wv._wvPa.notes["u:WVEDITSY"] = [{ a: "https://example.org/", t: "", by: "menu" }];
                wv._wvPaOnDelete([1], { 1: { key: "WVEDITSY", libraryID: Zotero.Libraries.userLibraryID } });
                assert.notProperty(wv._wvPa.notes, "u:WVEDITSY", "fixture: left the list");
                return wv._wvPaFlush();
            },
            readOnly: () => wv._wvPaReadOnly,
            writeSaid: true,
        },
        {
            // Every change in Researchers goes through one save. Automatic: what a look-up kept already says, taken over.
            name: "people.json", toast: "wv-people-unsaved-toast", title: "Researchers", outside: true,
            path: () => wv._wvPeoplePath(),
            reset: () => { wv._wvPeopleDB = null; wv._wvPeopleLoading = null; },
            load: () => wv._wvPeopleLoad(),
            edit: () => wv._wvPeopleCreate("Wvedits", "X" + (++edits)),
            silent: () => wv._wvPeopleSave([]),
            readOnly: () => wv._wvPeopleDB.readOnly,
            writeSaid: true,
        },
        {
            name: "saved-windows.json", toast: "wv-swin-unsaved-toast", title: "Saved Windows", outside: true,
            path: () => wv._wvSavedWindowsPath(),
            reset: () => { wv._wvSavedWinInitPromise = null; wv._wvSavedWinDoc = null; wv._wvSavedWinReadOnly = false; },
            load: () => wv._wvSavedWindowsInit(),
            // As a rename does: the entry changed, then the write.
            edit: () => { wv._wvSavedWinDoc.windows.push({ id: "swin-wvedits", name: "x", kind: "reader", tabs: [], count: 0, sessionId: null }); return wv._wvSavedWindowsPersist(); },
            silent: () => wv._wvSavedWindowsPersist(true),
            readOnly: () => wv._wvSavedWinReadOnly,
            odd: { version: 1, saved: [{ id: "swin-odd" }] },
            kept: () => wv._wvSavedWindowsList().map((/** @type {any} */ e) => e.id).filter((/** @type {string} */ id) => id !== "swin-wvedits"),
            want: [],
            writeSaid: true,
        },
        {
            // Not written, a window removed from the list came back at the next start and one just closed was nowhere (24 December 2026).
            name: "recently-closed.json", toast: "wv-closed-unsaved-toast", title: "Recently Closed",
            path: () => wv._wvRcPath(),
            reset: () => { wv._wvRcInitP = null; wv._wvRcDoc = null; wv._wvRcLoaded = false; wv._wvRcReadOnly = ""; },
            load: () => wv._wvRcLoad(),
            edit: () => { wv._wvRcAdd("main", "wvedits", [{ itemID: 999999991, title: "x", isNote: false }], { saved: {} }); },
            silent: () => wv._wvRcPersist(true),
            readOnly: () => !!wv._wvRcReadOnly,
            writeSaid: true,
        },
    ];

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        for (const m of ["_bmInit", "_bmPersist", "_bmPersistSilent", "_wvOutlineInit", "_wvOutlinePersist", "_wvOutlinePersistSilent", "_wvTbPinSeed", "_wvSfLoad", "_wvSfPersist", "_wvAnnOrderReady", "_wvAnnOrderRekey", "_wvTabSessionInit", "_wvTabSessionPersist", "_wvPaLoad", "_wvPaFlush", "_wvRcLoad", "_wvRcAdd"]) wvT.method(m);
        seededHad = Zotero.Prefs.get(SEEDED);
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
            /** @type {string[]} */ let replacedBefore;

            beforeEach(async () => {
                const left = toast(); if (left) left.click();   // another spec's edit on a read-only store
                await s.load();
                await (s.settle || s.silent)();   // the file exists, its writes are done
                original = await IOUtils.readUTF8(s.path());
                asideBefore = await aside(s.path());
                replacedBefore = await replaced(s.path());
                wv._wvUnsavedTold = null;
            });

            afterEach(async () => {
                await wvT.lib().wvStoreChain(s.path());   // a load that found an odd file writes the usable form
                const t = toast(); if (t) t.click();
                for (const p of await aside(s.path())) if (!asideBefore.includes(p)) await IOUtils.remove(p);
                for (const p of await replaced(s.path())) if (!replacedBefore.includes(p)) await IOUtils.remove(p);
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
                if (s.silent) {
                    await s.silent();
                    assert.isNull(toast(), "an automatic write says nothing");
                }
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

            // The text is read and is right, and JSON.parse has no memory left for it: Gecko throws the plain string
            // "out of memory", no SyntaxError. The file was taken for a damaged one, moved aside, and an empty one begun.
            it("no memory left to parse it at start: the file stays in its place, byte for byte, and nothing is written to it", async function () {
                // Zotero 11 freezes JSON in the sandbox of a plugin: its parse cannot be made to fail from here.
                if (Zotero.platformMajorVersion > 140) this.skip();
                const had = await bytes(s.path()), J = Components.utils.getGlobalForObject(wv._wvWireTag).JSON, parse = J.parse;
                let threw = 0;
                J.parse = function (/** @type {any[]} */ ...a) {
                    if (a[0] === original) { threw++; throw "out of memory"; }   // eslint-disable-line no-throw-literal
                    return parse.apply(J, a);
                };
                s.reset();
                try { await s.load(); } finally { J.parse = parse; }
                assert.isAbove(threw, 0, "fixture: the parse of this file failed");
                const same = async (/** @type {string} */ when) => {
                    assert.isTrue(await IOUtils.exists(s.path()), "in its place, " + when);
                    assert.strictEqual(await bytes(s.path()), had, "byte for byte the same, " + when);
                    assert.deepEqual([await aside(s.path()), await replaced(s.path())], [asideBefore, replacedBefore], "no copy made of it, " + when);
                };
                await same("after the start");
                assert.isTrue(!!s.readOnly(), "read-only");
                if (s.silent) { await s.silent(); await wvT.lib().wvStoreChain(s.path()); await same("after an automatic write"); }
                await s.edit(); await wvT.lib().wvStoreChain(s.path());
                assert.ok(toast(), "the edit is answered");
                await same("after an edit");
                // The next start has the memory: the file is read as it was.
                s.reset(); await s.load();
                assert.isFalse(!!s.readOnly(), "read again");
                assert.strictEqual(await bytes(s.path()), had);
            });

            if (s.odd) it("a readable file without its list is copied aside before any write, and what it holds is kept", async () => {
                const text = JSON.stringify(s.odd);
                await IOUtils.writeUTF8(s.path(), text);
                s.reset(); await s.load();
                const first = (await aside(s.path())).filter(p => !asideBefore.includes(p));
                assert.lengthOf(first, 1, "one copy");
                assert.match(first[0], /\.corrupt-\d{13}$/, "with the time in its name");
                assert.strictEqual(await IOUtils.readUTF8(first[0]), text, "the file as it was");
                assert.deepEqual(s.kept(), s.want, "the rest of the file is kept");
                await wvT.lib().wvStoreChain(s.path());
                s.reset(); await s.load();
                assert.lengthOf((await aside(s.path())).filter(p => !asideBefore.includes(p)), 1, "the next start makes no other copy");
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

            if (s.outside) it("a file changed from outside is copied aside before a save goes over it, once; the same bytes written again are no change", async () => {
                const copies = () => replaced(s.path());
                const had = await copies();
                const save = () => (s.settle || s.silent)();
                const chain = () => wvT.lib().wvStoreChain(s.path());
                await IOUtils.writeUTF8(s.path(), original);
                await save(); await chain();
                assert.deepEqual(await copies(), had, "the same bytes: no copy");
                const put = JSON.stringify(Object.assign(JSON.parse(original), { wvOutside: "put back by hand" }));
                await IOUtils.writeUTF8(s.path(), put);
                await save(); await chain();
                const made = (await copies()).filter(p => !had.includes(p));
                assert.lengthOf(made, 1, "one copy");
                assert.match(made[0], /\.replaced-\d{13}$/);
                assert.strictEqual(await IOUtils.readUTF8(made[0]), put, "the file as it was put there");
                await s.edit(); await chain();
                await save(); await chain();
                assert.lengthOf(await copies(), had.length + 1, "Weavero's own saves make none");
                assert.isNull(toast(), "saved");
                await IOUtils.writeUTF8(s.path(), put);
                await save(); await chain();
                assert.lengthOf(await copies(), had.length + 1, "the same content again: the copy is there already");
                assert.notInclude(await IOUtils.readUTF8(s.path()), "wvOutside", "and what is open in Zotero is saved");
            });

            if (s.odd) it("when the copy cannot be made, nothing is written over the odd file", async () => {
                const text = JSON.stringify(s.odd);
                await IOUtils.writeUTF8(s.path(), text);
                wv._bmSetAside = async () => false;   // no room, no right to write: an own property over the method
                try { s.reset(); await s.load(); } finally { delete wv._bmSetAside; }
                await s.edit();
                assert.strictEqual(await IOUtils.readUTF8(s.path()), text);
                assert.ok(toast(), "and the edit is answered");
            });

            if (s.writeSaid) it("a file that cannot be written: the edits are said not to be saved, once; the write that saves them closes the notice, a later failure is said again", async () => {
                const tmp = s.path() + ".tmp";
                const block = () => IOUtils.makeDirectory(tmp, { ignoreExisting: true });   // the write's own temporary file cannot be made
                const free = () => IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
                const done = async (/** @type {any} */ p) => { await p; await wvT.lib().wvStoreChain(s.path()); await wvT.sleep(50); };   // fixed-wait: a notice that must NOT come has no signal
                const had = await bytes(s.path());
                try {
                    await block();
                    await done(s.silent());
                    assert.isNull(toast(), "an automatic write says nothing");
                    await done(s.edit());
                    const t = toast();
                    assert.ok(t, "the edit is answered");
                    assert.include(t.textContent, "could not save");
                    assert.include(t.textContent, s.title, "it names what is not saved");
                    assert.strictEqual(await bytes(s.path()), had, "fixture: not written");
                    t.click();
                    await done(s.edit());
                    assert.isNull(toast(), "said once");
                    await free();
                    await done(s.edit());
                    assert.notStrictEqual(await bytes(s.path()), had, "on disk, with the edits before");
                    await block();
                    await done(s.edit());
                    assert.ok(toast(), "a failure after that is said");
                    await free();
                    await done(s.silent());
                    assert.isNull(toast(), "on disk again: the notice is gone");
                }
                finally { await free(); }
            });

            it("an ordinary file makes no copy", async () => {
                s.reset(); await s.load();
                assert.deepEqual(await aside(s.path()), asideBefore);
            });
        });
    }

    it("search-folders.json that cannot be written: the edit says so; the next write that succeeds carries it and closes the notice", async () => {
        const path = wv._wvSfPath(), away = path + ".wvtest-aside", L = Zotero.Libraries.userLibraryID;
        const toast = () => { const t = Zotero.getMainWindow().document.getElementById("wv-sf-unsaved-toast"); return t ? String(t.textContent) : ""; };
        const names = (/** @type {any} */ doc) => Object.values((doc.libs.u || { folders: {} }).folders).map((/** @type {any} */ f) => f.name);
        await wv._wvSfLoad();
        await wv._wvSfPersist();
        // A folder with a file in it holds the file's name: the write is refused.
        await IOUtils.move(path, away);
        await IOUtils.makeDirectory(path);
        await IOUtils.writeUTF8(PathUtils.join(path, "x"), "x");
        const made = [];
        try {
            made.push(wv._wvSfNewFolder(L, "WV-TEST-REFUSED", null));
            assert.ok(await wvT.waitFor(() => toast().includes("could not save"), 8000, 30), "said: " + toast());
            await IOUtils.remove(path, { recursive: true });
            await IOUtils.move(away, path);
            made.push(wv._wvSfNewFolder(L, "WV-TEST-WRITTEN", null));
            assert.ok(await wvT.waitFor(() => !toast(), 8000, 30), "closed");
            assert.includeMembers(names(JSON.parse(await IOUtils.readUTF8(path))), ["WV-TEST-REFUSED", "WV-TEST-WRITTEN"]);
        }
        finally {
            if (await IOUtils.exists(away)) { await IOUtils.remove(path, { recursive: true, ignoreAbsent: true }); await IOUtils.move(away, path); }
            for (const f of made) wv._wvSfDeleteFolder(L, f);
            await wv._wvSfPersist();
        }
    });

    for (const [file, load, save] of [["relations.json", "_wvTrStoreGet", "_wvTrSave"], ["nondup.json", "_wvNdStoreGet", "_wvNdSave"], ["ref-choices.json", "_wvRcStoreGet", "_wvRcSave"]])
        it(file + " changed from outside: copied aside before a save goes over it, once", async () => {
            for (const m of [load, save]) wvT.method(m);
            const path = wvT.lib().wvStorePath(file);
            await wv[load](); await wv[save]();
            const original = await IOUtils.readUTF8(path), had = await replaced(path);
            const made = async () => (await replaced(path)).filter(p => !had.includes(p));
            const put = JSON.stringify(Object.assign(JSON.parse(original), { wvOutside: "put back by hand" }));
            try {
                await IOUtils.writeUTF8(path, put);
                await wv[save]();
                const copies = await made();
                assert.lengthOf(copies, 1, "one copy");
                assert.strictEqual(await IOUtils.readUTF8(copies[0]), put, "the file as it was put there");
                assert.notInclude(await IOUtils.readUTF8(path), "wvOutside", "and what is open in Zotero is saved");
                await wv[save]();
                assert.lengthOf(await made(), 1, "Weavero's own saves make none");
            }
            finally { for (const p of await made()) await IOUtils.remove(p); }
        });

    // Review j7-upgrade 7 (2026-12-24). The page says a read-only file itself (people-tab.spec.js): no notice here.
    it("people.json without its list: copied aside before any write; not copied, never written over", async () => {
        for (const m of ["_wvPeopleLoad", "_wvPeopleSave", "_wvPeoplePath"]) wvT.method(m);
        const path = wv._wvPeoplePath(), odd = JSON.stringify({ v: 1, persons: [{ id: "wv-odd" }] });
        await wv._wvPeopleLoad(); await wv._wvPeopleSave();
        const original = await IOUtils.readUTF8(path), before = await aside(path);
        const load = async () => { await IOUtils.writeUTF8(path, odd); wv._wvPeopleDB = null; await wv._wvPeopleLoad(); await wv._wvPeopleSave(); await wvT.lib().wvStoreChain(path); };
        try {
            wv._bmSetAside = async () => false;
            try { await load(); } finally { delete wv._bmSetAside; }
            assert.strictEqual(await IOUtils.readUTF8(path), odd, "no copy: kept as it is");
            await load();
            const copies = (await aside(path)).filter(p => !before.includes(p));
            assert.lengthOf(copies, 1, "one copy");
            assert.strictEqual(await IOUtils.readUTF8(copies[0]), odd);
            assert.isArray(JSON.parse(await IOUtils.readUTF8(path)).people, "and a usable file in its place");
            wv._wvPeopleDB = null; await wv._wvPeopleLoad(); await wvT.lib().wvStoreChain(path);
            assert.lengthOf((await aside(path)).filter(p => !before.includes(p)), 1, "the next start makes no other copy");
        }
        finally {
            for (const p of await aside(path)) if (!before.includes(p)) await IOUtils.remove(p);
            await IOUtils.writeUTF8(path, original);
            wv._wvPeopleDB = null; await wv._wvPeopleLoad();
        }
    });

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
