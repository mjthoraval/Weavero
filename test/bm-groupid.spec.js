/* global describe, it, before, after, assert, Zotero, IOUtils, PathUtils, wvT */

// Bookmarks of GROUP libraries keyed by group ID (DEC-1; lib/bm-groupkey.ts,
// whose rules are unit-tested in test/unit/bm-groupkey.unit.ts). Here, in a real
// Zotero, the store's two choke points: the load (`_bmInit`: the one-time move,
// its backup, a file from another computer, a group missing here) and the write
// (`_bmPersist`). Every group is made in the temp profile with a MADE-UP id
// (random, below 1,000,000) and erased at the end; no real group is ever touched.

describe("Weavero — group bookmarks keyed by group ID (DEC-1)", function () {
    this.timeout(30000);
    let wv, path, dir, saved = null;
    let g1 = null, g2 = null, coll = null;
    const made = [];

    const P = "wv-bmgid-";
    /** A made-up group id no group of this profile has. */
    const freeGroupID = () => {
        for (;;) {
            const id = Zotero.Utilities.rand(100000, 1000000);
            if (!Zotero.Groups.getLibraryIDFromGroupID(id)) return id;
        }
    };
    async function makeGroup(name) {
        const g = new Zotero.Group();
        Object.assign(g, { id: freeGroupID(), name: P + name, description: "", editable: true, filesEditable: true,
            version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await g.saveTx();
        made.push(g);
        return g;
    }
    async function backups() {
        const kids = await IOUtils.getChildren(dir);
        return kids.filter((p) => /bookmarks\.json\.groupid-\d+\.bak$/.test(p)).sort();
    }
    // A group's arrival changes the memory at once and writes the file after a copy of it: a case that waits for the first alone leaves a
    // write that could land on the next case's file (one red in the suite of 2026-12-30, "not here yet" of a bookmark that was not loaded).
    /** @type {Promise<unknown>[]} */
    const arrivals = [];
    async function load(doc) {
        await Promise.allSettled(arrivals.splice(0));
        await (wv._bmWriteChain || Promise.resolve());
        await IOUtils.writeUTF8(path, JSON.stringify(doc, null, 2));
        wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false;
        await wv._bmInit();
        await (wv._bmWriteChain || Promise.resolve());
    }
    async function onDisk() {
        return JSON.parse(await IOUtils.readUTF8(path));
    }
    const rec = (doc, id) => {
        let hit = null;
        const walk = (ns) => { for (const n of ns || []) { if (n && n.id === id) hit = n; if (n && n.type === "folder") walk(n.children); } };
        walk(doc.bookmarks);
        return hit;
    };

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        for (const m of ["_bmInit", "_bmPersist", "_bmFilePath", "_bmGroupKeysLoad", "_bmGroupResolver", "_bmTargetMissing"]) {
            if (typeof wv[m] !== "function") wvT.method("plugin." + m);
        }
        const arrived = wvT.method("_bmGroupArrived");
        wv._bmGroupArrived = function () { const p = arrived.call(this); arrivals.push(p); return p; };
        await wv._bmInit();
        await (wv._bmWriteChain || Promise.resolve());
        path = wv._bmFilePath();
        dir = PathUtils.parent(path);
        saved = (await IOUtils.exists(path)) ? await IOUtils.readUTF8(path) : null;
        for (const b of await backups()) await IOUtils.remove(b);
        g1 = await makeGroup("One");
        g2 = await makeGroup("Two");
        coll = new Zotero.Collection({ libraryID: g1.libraryID, name: P + "Coll" });
        await coll.saveTx();
        made.unshift(coll);
    });

    after(async function () {
        if (!wv) return;
        delete wv._bmGroupArrived;
        await Promise.allSettled(arrivals.splice(0));
        await (wv._bmWriteChain || Promise.resolve());
        try { for (const b of await backups()) await IOUtils.remove(b); } catch (e) {}
        if (saved != null) await IOUtils.writeUTF8(path, saved);
        else { try { await IOUtils.remove(path); } catch (e) {} }
        wv._bmInitPromise = null; wv._bmDoc = null; wv._bmReadOnly = false;
        await wv._bmInit();
        // Row 1's pins were last drawn from a fixture: draw the restored ones, or window-wiring-table.spec.js
        // sees its own init bring them back (2026-12-23, both files in one Zotero).
        wv._wvTbPinRefreshAll();
        await wvT.waitFor(() => (wv._wvPinRefreshPending ? null : true), 2000, 20);
        for (const o of made) { try { await o.eraseTx(); } catch (e) {} }
    });

    /** A bookmarks.json as 1.4.0-dev.24 wrote it: group records by local number only.
     *  @returns {any} */
    const legacy = () => ({
        version: 2,
        bookmarks: [
            { id: P + "c", type: "collection", libraryID: g1.libraryID, collectionKey: coll.key, label: "Coll", created: "t" },
            { id: P + "l", type: "library", libraryID: g2.libraryID, label: "Two", created: "t" },
            { id: P + "u", type: "treerow", rowID: "U" + g1.libraryID, libraryID: g1.libraryID, label: "Unfiled", originalLabel: "Unfiled", created: "t" },
            { id: P + "m", type: "library", libraryID: Zotero.Libraries.userLibraryID, label: "My Library", created: "t" },
        ],
        readerBookmarks: {},
        readerBmSort: {},
    });

    it("the one-time move: group records get their group ID, the file as read is copied aside first", async function () {
        const before = legacy();
        await load(before);
        const disk = await onDisk();
        assert.include(rec(disk, P + "c"), { libraryID: g1.libraryID, groupID: g1.id }, "the collection keyed by its group");
        assert.include(rec(disk, P + "l"), { libraryID: g2.libraryID, groupID: g2.id }, "the library keyed by its group");
        assert.notProperty(rec(disk, P + "m"), "groupID", "My Library has no group");
        assert.equal(disk.groupKeys, 1, "the marker");
        const baks = await backups();
        assert.lengthOf(baks, 1, "one backup");
        assert.deepEqual(JSON.parse(await IOUtils.readUTF8(baks[0])), before, "the backup is the file as read");
        assert.isFalse(wv._bmTargetMissing(rec(wv._bmDoc, P + "c")), "the collection still resolves");
    });

    it("the move run twice: nothing changes, no second backup", async function () {
        const first = await IOUtils.readUTF8(path);
        await load(JSON.parse(first));
        assert.equal(await IOUtils.readUTF8(path), first, "the file is unchanged");
        assert.lengthOf(await backups(), 1, "still one backup");
    });

    it("a file from another computer (the groups crossed there): each record finds ITS group here", async function () {
        const doc = legacy();
        // On the other computer the numbers were the other way round.
        doc.bookmarks[0] = Object.assign({}, doc.bookmarks[0], { libraryID: g2.libraryID, groupID: g1.id });
        doc.bookmarks[1] = Object.assign({}, doc.bookmarks[1], { libraryID: g1.libraryID, groupID: g2.id });
        doc.bookmarks[2] = Object.assign({}, doc.bookmarks[2], { rowID: "U" + g2.libraryID, libraryID: g2.libraryID, groupID: g1.id });
        await load(doc);
        assert.include(rec(wv._bmDoc, P + "c"), { libraryID: g1.libraryID }, "the collection's group, not the number");
        assert.include(rec(wv._bmDoc, P + "l"), { libraryID: g2.libraryID });
        assert.include(rec(wv._bmDoc, P + "u"), { rowID: "U" + g1.libraryID }, "the tree row follows");
        assert.isFalse(wv._bmTargetMissing(rec(wv._bmDoc, P + "c")), "the collection resolves");
        const disk = await onDisk();
        assert.include(rec(disk, P + "c"), { libraryID: g1.libraryID, groupID: g1.id }, "written with this computer's number");
        assert.lengthOf(await backups(), 1, "no copy for the numbers alone: two computers sharing the folder left one at each change");
    });

    it("a group missing on this computer: its bookmarks are kept, shown missing, never pointed at another group", async function () {
        const gone = freeGroupID();
        const doc = legacy();
        doc.bookmarks.push({ id: P + "gone", type: "collection", libraryID: g2.libraryID, groupID: gone, collectionKey: "AAAAAAAA", label: "Gone", created: "t" });
        doc.readerBookmarks[g2.libraryID + ":BBBBBBBB"] = { groupID: gone, local: [{ id: P + "gp", type: "page", label: "p. 1" }], global: [] };
        await load(doc);
        const r = rec(wv._bmDoc, P + "gone");
        assert.ok(r, "the record is kept");
        assert.equal(r.libraryID, -gone, "it points nowhere");
        assert.isTrue(wv._bmTargetMissing(r), "shown as missing");
        assert.notProperty(wv._bmDoc.readerBookmarks, g2.libraryID + ":BBBBBBBB", "the document is not group Two's");
        // A user write: the absent group's records go back to disk as they were read, and the user's change beside them is written.
        rec(wv._bmDoc, P + "m").label = "Mine, renamed";
        await wv._bmPersist();
        await (wv._bmWriteChain || Promise.resolve());
        const disk = await onDisk();
        assert.equal(rec(disk, P + "m").label, "Mine, renamed", "the write went out");
        assert.include(rec(disk, P + "gone"), { libraryID: g2.libraryID, groupID: gone }, "written back as read");
        assert.notProperty(rec(disk, P + "gone"), "wvLibHint", "no in-memory field on disk");
        assert.property(disk.readerBookmarks, g2.libraryID + ":BBBBBBBB", "the document's key as read");
        assert.equal(disk.readerBookmarks[g2.libraryID + ":BBBBBBBB"].groupID, gone);
        assert.notProperty(disk.readerBookmarks[g2.libraryID + ":BBBBBBBB"], "wvKeyHint");
    });

    // A special row's bookmark (Unfiled, the Trash) is a "treerow": shown as any other until noterev141d, and a click did nothing.
    it("the special rows of a group missing on this computer are shown missing, until it arrives; every other row is not", async function () {
        const id = freeGroupID(), user = Zotero.Libraries.userLibraryID, doc = legacy();
        const row = (tag, rowID, libraryID, groupID) => doc.bookmarks.push(Object.assign({ id: P + tag, type: "treerow", rowID, libraryID, label: tag, originalLabel: tag, created: "t" }, groupID ? { groupID } : {}));
        const GONE = ["U", "T", "D"];
        for (const c of GONE) row("gone" + c, c + "990003", 990003, id);
        row("goneS", "S990004", 990003, id);   // a saved search of it: its number is not the library's
        for (const c of GONE) { row("here" + c, c + g1.libraryID, g1.libraryID, g1.id); row("mine" + c, c + user, user); }
        row("feeds", "F1", null);
        row("heads", "HG", 0);
        row("bare", "U" + user, undefined);
        await load(doc);
        const win = Zotero.getMainWindow();
        const missing = () => wv._bmDoc.bookmarks.filter((b) => b.type === "treerow" && wv._bmTargetMissing(b)).map((b) => b.id).sort();
        const want = [...GONE, "S"].map((c) => P + "gone" + c).sort();
        assert.lengthOf(wv._bmDoc.bookmarks.filter((b) => b.type === "treerow"), 14, "fixture: every row is loaded");
        assert.deepEqual(missing(), want);
        const parts = (tag) => wv._bmRowParts(win.document, win, rec(wv._bmDoc, P + tag));
        assert.isOk(parts("goneU").badge, "the row has the mark");
        assert.include(parts("goneT").label.getAttribute("title"), "no longer exists");
        assert.isNull(parts("hereU").badge);
        const g = new Zotero.Group();
        Object.assign(g, { id, name: P + "Rows", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await g.saveTx();
        made.push(g);
        assert.isOk(await wvT.waitFor(() => (missing().length ? null : true), 5000, 30), "the group is here: none is missing");
        assert.include(rec(wv._bmDoc, P + "goneU"), { rowID: "U" + g.libraryID, libraryID: g.libraryID });
    });

    it("a group that arrives while Zotero runs: its bookmarks show at once, and a write keeps them beside those made since", async function () {
        const id = freeGroupID();
        // The number the group is about to get here, as Zotero counts them (safe140, review140 1.1).
        const next = 1 + Number(await Zotero.DB.valueQueryAsync("SELECT MAX(libraryID) FROM libraries"));
        const doc = legacy();
        doc.bookmarks.push({ id: P + "arr", type: "library", libraryID: next, groupID: id, label: "Three", created: "t" });
        doc.readerBookmarks[next + ":CCCCCCCC"] = { groupID: id, local: [{ id: P + "ap", type: "page", label: "p. 1" }], global: [] };
        await load(doc);
        assert.isOk(rec(wv._bmDoc, P + "arr"), "fixture: the bookmark is loaded");
        assert.isTrue(wv._bmTargetMissing(rec(wv._bmDoc, P + "arr")), "fixture: not here yet");
        const g3 = new Zotero.Group();
        Object.assign(g3, { id, name: P + "Three", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        const steps = () => JSON.stringify([...wv._wvUndoStacks()].map(([k, s]) => [k, s.undo.length]));
        const undo = steps();
        await g3.saveTx();
        made.push(g3);
        const ids = (l) => l.map((x) => x.id);
        assert.isOk(await wvT.waitFor(() => (wv._bmReaderDoc(g3.libraryID, "CCCCCCCC").local.length ? true : null), 5000, 30), "the document's bookmarks, without a restart");
        assert.isFalse(wv._bmTargetMissing(rec(wv._bmDoc, P + "arr")), "the library's bookmark finds it");
        assert.strictEqual(steps(), undo, "nothing to undo: the user did nothing");
        wv._bmReaderDoc(g3.libraryID, "CCCCCCCC").local.push({ id: P + "an", type: "page", label: "p. 2" });
        await wv._bmPersist();
        await (wv._bmWriteChain || Promise.resolve());
        const disk = await onDisk();
        assert.deepEqual(ids(disk.readerBookmarks[g3.libraryID + ":CCCCCCCC"].local), [P + "ap", P + "an"], "both in the file");
        assert.include(rec(disk, P + "arr"), { libraryID: g3.libraryID, groupID: id });
    });

    // Stores review of 2026-12-23, finding 2: a step holds the library number of its time, and the undo wrote that
    // number back over the one the group has now -- a bookmark of nothing until the next start.
    it("an undo or a redo made after the group arrived, or came back under another number, keeps the group's number", async function () {
        const make = async (id, name) => {
            const g = new Zotero.Group();
            Object.assign(g, { id, name: P + name, description: "", editable: true, filesEditable: true, version: 1, archived: false });
            await g.saveTx();
            made.push(g);
            return g;
        };
        const step = () => wv._wvUndoStacks().get("bookmarks:lib").undo.slice(-1)[0].data;
        const row = () => rec(wv._bmDoc, P + "row");
        const rename = async (label) => { row().label = label; await wv._bmPersist(); await (wv._bmWriteChain || Promise.resolve()); };
        const check = async (g, label, when) => {
            assert.include(row(), { label, libraryID: g.libraryID, rowID: "U" + g.libraryID, groupID: g.id }, when);
            await (wv._bmWriteChain || Promise.resolve());
            assert.include(rec(await onDisk(), P + "row"), { label, libraryID: g.libraryID, groupID: g.id }, when + ", in the file");
        };
        const id = freeGroupID(), doc = legacy();
        doc.bookmarks.push({ id: P + "row", type: "treerow", rowID: "U990001", libraryID: 990001, groupID: id, label: "Before", originalLabel: "Before", created: "t" });
        await load(doc);
        assert.strictEqual(row().libraryID, -id, "fixture: the group is not here");
        await rename("After");
        const first = step();
        const g = await make(id, "Late");
        assert.isOk(await wvT.waitFor(() => (row().libraryID === g.libraryID ? true : null), 5000, 30), "fixture: arrived");
        await wv._wvBmUndoApply(first.key, first.changes, "before");
        await check(g, "Before", "undone after the arrival");
        await wv._wvBmUndoApply(first.key, first.changes, "after");
        await check(g, "After", "redone");

        await rename("Again");
        const second = step();
        await g.eraseTx();
        const back = await make(id, "Back");
        assert.notEqual(back.libraryID, g.libraryID, "fixture: another number");
        assert.isOk(await wvT.waitFor(() => (row().libraryID === back.libraryID ? true : null), 5000, 30), "fixture: back");
        await wv._wvBmUndoApply(second.key, second.changes, "before");
        await check(back, "After", "undone after it came back");

        // A deletion: the record comes back whole from the step.
        const root = wv._bmDoc.bookmarks;
        root.splice(root.indexOf(row()), 1);
        await wv._bmPersist();
        const third = step();
        await back.eraseTx();
        const last = await make(id, "Last");
        await wv._wvBmUndoApply(third.key, third.changes, "before");
        await check(last, "After", "a deletion undone");
    });

    it("several groups that arrive while Zotero runs: each finds its bookmarks, one copy of the file", async function () {
        const next = 1 + Number(await Zotero.DB.valueQueryAsync("SELECT MAX(libraryID) FROM libraries"));
        const doc = legacy(), ids = [freeGroupID(), freeGroupID()];
        ids.forEach((id, i) => doc.bookmarks.push({ id: P + "many" + i, type: "library", libraryID: next + 5 + i, groupID: id, label: "Many", created: "t" }));
        await load(doc);
        wv._bmGkCopied = null;   // as in a session whose start had nothing to move
        const before = (await backups()).length;
        for (const [i, id] of ids.entries()) {
            const g = new Zotero.Group();
            Object.assign(g, { id, name: P + "Many" + i, description: "", editable: true, filesEditable: true, version: 1, archived: false });
            await g.saveTx();
            made.push(g);
            assert.isOk(await wvT.waitFor(() => (wv._bmTargetMissing(rec(wv._bmDoc, P + "many" + i)) ? null : true), 5000, 30), "found " + i);
            await wv._bmGroupArrived();
            await (wv._bmWriteChain || Promise.resolve());
            const b = wvT.budget(3000);
            while (rec(await onDisk(), P + "many" + i).libraryID !== g.libraryID && !b.over()) await wvT.sleep(30);
            assert.strictEqual(rec(await onDisk(), P + "many" + i).libraryID, g.libraryID, "in the file " + i);
        }
        assert.strictEqual((await backups()).length - before, 1);
    });

    // Review of 2026-12-23 (the same thing done twice), doubt 2: the set behind the Has Bookmarks filter is keyed by the
    // documents' keys, and was emptied only by a write of the file.
    it("Has Bookmarks finds a document of a group that arrives, also when the file cannot be copied aside and is not written", async function () {
        const id = freeGroupID(), K = "EEEEEEEE", doc = legacy();
        doc.readerBookmarks["990002:" + K] = { groupID: id, local: [{ id: P + "hb", type: "page", label: "p. 1" }], global: [] };
        await load(doc);
        wv._bmGkCopied = null;   // as in a session whose start had nothing to move
        assert.isFalse(wv._bmAttachmentHasReaderBookmarks(g1.libraryID, K), "fixture: the set is made before the group is here");
        await IOUtils.remove(path);   // no file to copy: the copy is refused, after its retries
        const g = new Zotero.Group();
        Object.assign(g, { id, name: P + "Filter", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await g.saveTx();
        made.push(g);
        assert.isOk(await wvT.waitFor(() => (wv._bmDoc.readerBookmarks[g.libraryID + ":" + K] ? true : null), 5000, 30), "fixture: arrived");
        assert.isTrue(wv._bmAttachmentHasReaderBookmarks(g.libraryID, K), "found at once");
        assert.isOk(await wvT.waitFor(() => (wv._bmGkCopied ? null : true), 10000, 30), "fixture: the copy is given up");
        assert.isFalse(await IOUtils.exists(path), "fixture: nothing written");
        assert.isTrue(wv._bmAttachmentHasReaderBookmarks(g.libraryID, K), "and still");
    });

    it("Has Bookmarks follows a bookmark made while the file is read-only", async function () {
        await load(legacy());
        const K = "FFFFFFFF";
        assert.isFalse(wv._bmAttachmentHasReaderBookmarks(g1.libraryID, K), "fixture: none yet");
        wv._bmReadOnly = true;   // as when the file could not be read at start
        try {
            wv._bmReaderDoc(g1.libraryID, K).local.push({ id: P + "ro", type: "page", label: "p. 1" });
            await wv._bmPersistSilent();
            assert.isTrue(wv._bmAttachmentHasReaderBookmarks(g1.libraryID, K));
        }
        finally { wv._bmReadOnly = false; }
    });

    it("a damaged record (a group ID that is not a number) is kept and loads without an error", async function () {
        const doc = legacy();
        doc.bookmarks.push({ id: P + "bad", type: "collection", libraryID: 999999999, groupID: "abc", collectionKey: "K", label: "Bad", created: "t" });
        await load(doc);
        const r = rec(wv._bmDoc, P + "bad");
        assert.ok(r, "kept");
        assert.equal(r.groupID, "abc", "not repaired by a guess");
        assert.include(rec(wv._bmDoc, P + "c"), { groupID: g1.id }, "the rest moved");
        rec(wv._bmDoc, P + "m").label = "Mine, renamed";
        await wv._bmPersist();
        await (wv._bmWriteChain || Promise.resolve());
        const disk = await onDisk();
        assert.equal(rec(disk, P + "m").label, "Mine, renamed", "a write went out");
        assert.include(rec(disk, P + "bad"), { groupID: "abc", libraryID: 999999999, collectionKey: "K" }, "kept in the file too");
    });

    it("a new bookmark of a group library is written with its group ID", async function () {
        await load(legacy());
        if (typeof wv._bmBookmarkLibrary !== "function") wvT.method("plugin._bmBookmarkLibrary");
        await wv._bmBookmarkLibrary(g1.libraryID);
        await (wv._bmWriteChain || Promise.resolve());
        const disk = await onDisk();
        const libs = [];
        const walk = (ns) => { for (const x of ns || []) { if (x && x.type === "library" && x.libraryID === g1.libraryID) libs.push(x); if (x && x.type === "folder") walk(x.children); } };
        walk(disk.bookmarks);
        assert.isAtLeast(libs.length, 1, "the new library bookmark is on disk");
        for (const x of libs) assert.equal(x.groupID, g1.id, "with its group ID");
    });

    it("a group left while Zotero runs: a bookmark made this session keeps its group's ID (rev-filters 5)", async function () {
        const g3 = await makeGroup("Three");
        const g3id = g3.id, g3lib = g3.libraryID;
        await load(legacy());
        await wv._bmBookmarkLibrary(g3lib);
        await (wv._bmWriteChain || Promise.resolve());
        const find = (d) => (d.bookmarks || []).find((x) => x && x.type === "library" && x.libraryID === g3lib);
        assert.equal((find(await onDisk()) || {}).groupID, g3id, "the first write has the group's ID");
        await g3.eraseTx();
        await wv._bmPersist();
        await (wv._bmWriteChain || Promise.resolve());
        assert.equal((find(await onDisk()) || {}).groupID, g3id, "the write after the group is gone keeps it");
        // Another group joined in the same session gets a number of its own (Zotero.ID counts up until a restart).
        assert.notEqual((await makeGroup("Four")).libraryID, g3lib, "a freed number is not given again in the session");
        await wv._bmPersist();
        await (wv._bmWriteChain || Promise.resolve());
        assert.equal((find(await onDisk()) || {}).groupID, g3id, "the ID stays");
    });

    it("a group left, its number given to another group after a restart, then back: each has its own bookmarks, nothing lost", async function () {
        const again = async (id, name) => {
            const g = new Zotero.Group();
            Object.assign(g, { id, name: P + name, description: "", editable: true, filesEditable: true, version: 1, archived: false });
            await g.saveTx();
            made.push(g);
            return g;
        };
        const K = "DDDDDDDD", ids = (l) => l.map((x) => x.id);
        const local = (lib) => ids(wv._bmReaderDoc(lib, K).local);
        const written = async () => { await wv._bmPersist(); await (wv._bmWriteChain || Promise.resolve()); return onDisk(); };
        const g5 = await makeGroup("Five"), five = g5.id, n = g5.libraryID;
        await load(legacy());
        wv._bmDoc.bookmarks.push({ id: P + "five", type: "library", libraryID: n, label: "Five", created: "t" });
        wv._bmReaderDoc(n, K).local.push({ id: P + "p5", type: "page", label: "p. 5" });
        await written();
        await g5.eraseTx();
        await load(await written());   // Weavero's side of a restart; Zotero's: its counter starts again from the highest number in use
        const counter = /** @type {any} */ (Zotero).ID, get = counter.get;
        let g6;
        counter.get = function (table) { return table === "libraries" ? n : get.call(this, table); };
        try { g6 = await makeGroup("Six"); }
        finally { counter.get = get; }
        const six = g6.id;
        assert.equal(g6.libraryID, n, "fixture: the second group has the freed number");
        assert.isOk(await wvT.waitFor(() => (wv._bmTargetMissing(rec(wv._bmDoc, P + "five")) ? true : null), 5000, 30), "the first group's bookmark is missing, not the second group's");
        assert.deepEqual(local(n), [], "the second group's document has none of the first's");
        wv._bmDoc.bookmarks.push({ id: P + "six", type: "library", libraryID: n, label: "Six", created: "t" });
        wv._bmReaderDoc(n, K).local.push({ id: P + "p6", type: "page", label: "p. 6" });
        let disk = await written();
        assert.equal(rec(disk, P + "five").groupID, five);
        assert.equal(rec(disk, P + "six").groupID, six);
        const back = await again(five, "Five");
        assert.notEqual(back.libraryID, n, "fixture: back under another number");
        assert.isOk(await wvT.waitFor(() => (rec(wv._bmDoc, P + "five").libraryID === back.libraryID ? true : null), 5000, 30), "found again without a restart");
        assert.deepEqual([local(back.libraryID), local(n)], [[P + "p5"], [P + "p6"]], "each document its own");
        disk = await written();
        assert.include(rec(disk, P + "five"), { libraryID: back.libraryID, groupID: five });
        assert.include(rec(disk, P + "six"), { libraryID: n, groupID: six });
        assert.deepEqual(ids(disk.readerBookmarks[back.libraryID + ":" + K].local), [P + "p5"]);
        assert.deepEqual(ids(disk.readerBookmarks[n + ":" + K].local), [P + "p6"]);
    });
});
