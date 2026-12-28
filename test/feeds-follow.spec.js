/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Feeds and the followed researchers, DEC-48 (MJT 2026-12-11 14:46, "A"; Q2, Q3, Q9): ONE Follow list = the ★
// Researchers records. The names typed in Settings -> Feeds move over once, with a Review and an Undo, and they
// are never cleared from feeds/settings.json (a previous Weavero still reads them). The pure rules are
// test/unit/feeds-follow.unit.ts; this file checks the stores in a real Zotero: what the move writes to
// people.json and settings.json, its Undo, a read-only people.json, keys another build wrote. Written before the
// module code (feeds48, slice 1).

describe("Weavero — Feeds: the followed researchers move to Researchers (DEC-48)", function () {
    this.timeout(60000);
    let wv;
    let origPeople = null, origSettings = null;
    const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    const peoplePath = () => PathUtils.join(dir(), "people.json");
    const settingsPath = () => PathUtils.join(dir(), "feeds", "settings.json");
    const readJSON = async (p) => JSON.parse(await IOUtils.readUTF8(p));
    const reloadPeople = async () => { wv._wvPeopleDB = null; await wv._wvPeopleLoad(); };
    const reloadSettings = () => { wv._wvFdSettings = null; };
    const byName = (last, first) => (wv._wvPeopleAllSync() || []).filter((r) => r.last === last && r.first === first);
    const TYPED = { myNames: ["Wvfmine, Ann", "Wvfmine, A. B."], followed: ["Wvfone, Bea", "Wvftwin, Cy", "Wvfnew, Dan"], alerts: ["wvf alert"], watched: [], citedPersons: [] };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdSettingsGet", "_wvFdSettingsSet", "_wvFdFollowState", "_wvFdMovePlan", "_wvFdMoveApply", "_wvFdMoveUndo",
            "_wvFdPeopleChanged", "_wvPeopleLoad", "_wvPeopleSave", "_wvPeopleCreate", "_wvPeopleSetFlag"]) wvT.method(m);
        try { origPeople = await IOUtils.readUTF8(peoplePath()); } catch (e) { origPeople = null; }
        try { origSettings = await IOUtils.readUTF8(settingsPath()); } catch (e) { origSettings = null; }
        try { await IOUtils.remove(peoplePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(settingsPath(), { ignoreAbsent: true }); } catch (e) {}
        // The mark's copy too (an earlier ranking pass of the run may have written an empty one).
        try { await IOUtils.remove(PathUtils.join(dir(), "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        reloadSettings();
        // The typed lists first: with none, a ranking pass would switch over at once (the empty mark).
        await wv._wvFdSettingsSet(TYPED);
        await reloadPeople();
        // One record per typed name, two for the twin, This Is Me, and a ★ record never typed.
        await wv._wvPeopleCreate("Wvfone", "Bea");
        await wv._wvPeopleCreate("Wvftwin", "Cy");
        await wv._wvPeopleCreate("Wvftwin", "Cy");
        const me = await wv._wvPeopleCreate("Wvfmine", "Ann");
        await wv._wvPeopleSetFlag(me.id, "self", true);
        const joiner = await wv._wvPeopleCreate("Wvfjoin", "Eve");
        await wv._wvPeopleSetFlag(joiner.id, "followed", true);
    });

    after(async function () {
        // The switch-over mark's copy goes too: _wvFdSettingsGet reads it when settings.json has no mark, and a later
        // feeds spec in the same profile would run "switched over" (review of c59cfad9, Minor 6).
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        try {
            if (origPeople == null) await IOUtils.remove(peoplePath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(peoplePath(), origPeople);
        } catch (e) {}
        try {
            if (origSettings == null) await IOUtils.remove(settingsPath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(settingsPath(), origSettings);
        } catch (e) {}
        wv._wvPeopleDB = null;
        reloadSettings();
    });

    it("before the move the ranking reads the typed names, as before (the ★ record never typed does not count yet)", async function () {
        const st = await wv._wvFdFollowState();
        assert.isFalse(st.moved);
        assert.deepEqual(st.follows.map((f) => f.name), TYPED.followed);
        assert.deepEqual(st.mine, TYPED.myNames);
    });

    it("the Review sorts each typed name and is due", async function () {
        const p = await wv._wvFdMovePlan();
        assert.isTrue(p.due, "due");
        assert.equal(p.blocked, "", "people.json writable");
        assert.deepEqual(p.follow.map((x) => x.name), ["Wvfone, Bea"]);
        assert.deepEqual(p.ask.map((x) => [x.name, x.ids.length]), [["Wvftwin, Cy", 2]]);
        assert.deepEqual(p.create, ["Wvfnew, Dan"]);
        assert.deepEqual(p.joins.map((id) => wv._wvPeopleGetRec(id).last), ["Wvfjoin"]);
        assert.deepEqual(p.forms, ["Wvfmine, A. B."], "the typed Your name This Is Me lacks");
    });

    it("the move writes people.json and the mark, and leaves the typed lists as they were", async function () {
        const move = await wv._wvFdMoveApply();
        assert.equal(move.v, 1);
        await reloadPeople();
        assert.isTrue(byName("Wvfone", "Bea")[0].followed, "one match: ★");
        assert.isTrue(byName("Wvftwin", "Cy").every((r) => !r.followed), "several: no ★ (Q3)");
        const dan = byName("Wvfnew", "Dan");
        assert.lengthOf(dan, 1, "a record made for a name with none");
        assert.isTrue(dan[0].followed && dan[0].check, "★ and To check");
        const me = byName("Wvfmine", "Ann")[0];
        assert.isOk((me.lines || []).find((l) => l.fact === "name.other" && l.value === "Wvfmine, A. B." && l.source === "me"), "the form added to This Is Me");
        const raw = await readJSON(settingsPath());
        assert.deepEqual(raw.followed, TYPED.followed, "typed followed kept");
        assert.deepEqual(raw.myNames, TYPED.myNames, "typed Your names kept");
        assert.isOk(raw.move && raw.move.v === 1, "the mark");
        const ppl = await readJSON(peoplePath());
        assert.equal(ppl.v, 1, "people.json written by the one serializer");
    });

    it("after the move the ranking reads the ★ records, the twin as a plain name, and This Is Me", async function () {
        reloadSettings();
        const st = await wv._wvFdFollowState();
        assert.isTrue(st.moved);
        const names = st.follows.map((f) => [f.id ? "rec" : "name", f.name]);
        for (const want of [["rec", "Wvfone, Bea"], ["rec", "Wvfnew, Dan"], ["rec", "Wvfjoin, Eve"], ["name", "Wvftwin, Cy"]]) {
            assert.deepInclude(names, want, JSON.stringify(names));
        }
        assert.deepEqual(st.mine, ["Wvfmine, Ann", "Wvfmine, A. B."]);
        // The move is not due again.
        assert.isFalse((await wv._wvFdMovePlan()).due);
    });

    it("a name typed after the move (an import, an older Weavero) is offered and counts as a plain name", async function () {
        await wv._wvFdSettingsSet({ followed: TYPED.followed.concat(["Wvflate, Fay"]) });
        const p = await wv._wvFdMovePlan();
        assert.isTrue(p.due);
        assert.deepEqual(p.create, ["Wvflate, Fay"]);
        const st = await wv._wvFdFollowState();
        assert.deepInclude(st.follows.map((f) => [f.id, f.name]), [null, "Wvflate, Fay"]);
        await wv._wvFdSettingsSet({ followed: TYPED.followed });
    });

    it("keys of feeds/settings.json this build does not know are written back", async function () {
        const raw = await readJSON(settingsPath());
        raw.fromTheFuture = { kept: 1 };
        await IOUtils.writeUTF8(settingsPath(), JSON.stringify(raw));
        reloadSettings();
        await wv._wvFdSettingsSet({ alerts: ["wvf alert", "wvf other"] });
        const back = await readJSON(settingsPath());
        assert.deepEqual(back.fromTheFuture, { kept: 1 });
        assert.isOk(back.move, "the mark kept by a list edit");
        await wv._wvFdSettingsSet({ alerts: TYPED.alerts });
    });

    it("feeds/settings.json changed from outside while Zotero runs: copied aside before a save goes over it, once", async function () {
        const made = async () => (await IOUtils.getChildren(PathUtils.parent(settingsPath()))).filter((x) => x.startsWith(settingsPath() + ".replaced-"));
        const had = await made(), added = async () => (await made()).filter((x) => !had.includes(x));
        try {
            await wv._wvFdSettingsSet({ alerts: TYPED.alerts });
            assert.lengthOf(await added(), 0, "Weavero's own save makes none");
            const put = JSON.stringify(Object.assign(await readJSON(settingsPath()), { alerts: ["wvf put back by hand"] }));
            await IOUtils.writeUTF8(settingsPath(), put);
            for (const alerts of [["wvf alert", "wvf other"], TYPED.alerts]) await wv._wvFdSettingsSet({ alerts });
            const copies = await added();
            assert.lengthOf(copies, 1, "one copy");
            assert.strictEqual(await IOUtils.readUTF8(copies[0]), put, "the file as it was put there");
            assert.deepEqual((await readJSON(settingsPath())).alerts, TYPED.alerts, "and the lists open in Zotero are saved");
        }
        finally { for (const x of await added()) await IOUtils.remove(x); }
    });

    it("a read-only people.json (a newer Weavero's) is never written: the move and its Undo refuse", async function () {
        const db = wv._wvPeopleDB;
        const before = await IOUtils.readUTF8(peoplePath());
        db.readOnly = true; db.roWhy = "newer";
        try {
            let err = null;
            try { await wv._wvFdMoveUndo(); } catch (e) { err = e; }
            assert.isOk(err && err.wvFdPeopleReadOnly === "newer", "Undo refused: " + err);
            err = null;
            try { await wv._wvFdMoveApply(); } catch (e) { err = e; }
            assert.isOk(err && err.wvFdPeopleReadOnly === "newer", "move refused: " + err);
            assert.equal((await wv._wvFdMovePlan()).blocked, "newer", "the Review says why");
            assert.equal(await IOUtils.readUTF8(peoplePath()), before, "people.json untouched");
            assert.isOk((await readJSON(settingsPath())).move, "the mark untouched");
        }
        finally { db.readOnly = false; db.roWhy = ""; }
    });

    it("Undo gives back only the move's own steps; the typed lists rank again", async function () {
        const res = await wv._wvFdMoveUndo();
        assert.deepEqual(res, { unstarred: 1, removed: 1, forms: 1, unchecked: 0 }, "no Which one? name: no To check mark to take off");
        await reloadPeople();
        assert.isFalse(byName("Wvfone", "Bea")[0].followed, "un-starred");
        assert.lengthOf(byName("Wvfnew", "Dan"), 0, "the record it made, removed");
        assert.isTrue(byName("Wvfjoin", "Eve")[0].followed, "a ★ it did not set stays");
        const me = byName("Wvfmine", "Ann")[0];
        assert.isNotOk((me.lines || []).find((l) => l.value === "Wvfmine, A. B."), "its form taken off");
        assert.isTrue(me.self === true, "This Is Me stays");
        const raw = await readJSON(settingsPath());
        assert.notProperty(raw, "move", "the mark cleared");
        assert.deepEqual(raw.followed, TYPED.followed);
        reloadSettings();
        const st = await wv._wvFdFollowState();
        assert.isFalse(st.moved);
        assert.deepEqual(st.follows.map((f) => f.name), TYPED.followed);
    });
});

// The master's review of slice 1 (2026-12-16 03:03): (1) once this version has ranked by the ★ records they never
// stop counting -- an import or a 1.3.x edit that brings typed names back makes them plain names and the Review
// due, never the only follow list; the mark keeps a copy in feeds/move.json, a file 1.3.x never writes, so a mark
// 1.3.x dropped comes back, with its Undo. (2) A write that fails during the move or its Undo leaves nothing moved,
// in memory or on disk, and no mark. A store file turned into a folder makes the write fail for real.
describe("Weavero — Feeds: the switch-over survives an import, a 1.3.x edit and a failed write (DEC-48)", function () {
    this.timeout(60000);
    let wv;
    let orig = {};
    const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero");
    const peoplePath = () => PathUtils.join(dir(), "people.json");
    const settingsPath = () => PathUtils.join(dir(), "feeds", "settings.json");
    const markPath = () => PathUtils.join(dir(), "feeds", "move.json");
    const readJSON = async (p) => JSON.parse(await IOUtils.readUTF8(p));
    /** The mark held by the copy, null when none (no file, or `move: null` once undone). */
    const copyMark = async () => { try { return (await readJSON(markPath())).move || null; } catch (e) { return null; } };
    const reloadPeople = async () => { wv._wvPeopleDB = null; await wv._wvPeopleLoad(); };
    const reloadSettings = () => { wv._wvFdSettings = null; };
    const byName = (last, first) => (wv._wvPeopleAllSync() || []).filter((r) => r.last === last && r.first === first);
    const memo = () => JSON.stringify(wv._wvPeopleAllSync().map((r) => [r.id, r.last, r.first, r.followed, (r.lines || []).length, r.modified]));
    const onDisk = async () => JSON.stringify((await readJSON(peoplePath())).people.map((r) => [r.id, !!r.followed]));
    /** The 1.3.x write: its _wvFdSettingsSet knows the five lists only. */
    const oldWrite = async (lists) => {
        await IOUtils.writeUTF8(settingsPath(), JSON.stringify(Object.assign({ v: 1, myNames: [], followed: [], alerts: [], watched: [], citedPersons: [] }, lists)));
        reloadSettings();
    };
    /** A store file turned into a folder: every write to it fails (after the store's retries). */
    const breakFile = async (p) => { await IOUtils.remove(p, { ignoreAbsent: true }); await IOUtils.makeDirectory(p); };
    const mendFile = async (p) => { await IOUtils.remove(p, { recursive: true, ignoreAbsent: true }); await IOUtils.remove(p + ".tmp", { ignoreAbsent: true }); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdSettingsGet", "_wvFdSettingsSet", "_wvFdFollowState", "_wvFdMovePlan", "_wvFdMoveApply", "_wvFdMoveUndo",
            "_wvFdImportDoc", "_wvPeopleLoad", "_wvPeopleSave", "_wvPeopleCreate", "_wvPeopleSetFlag", "_wvPeopleRemove"]) wvT.method(m);
        for (const [k, p] of [["people", peoplePath()], ["settings", settingsPath()], ["mark", markPath()]]) {
            try { orig[k] = await IOUtils.readUTF8(p); } catch (e) { orig[k] = null; }
            try { await IOUtils.remove(p, { ignoreAbsent: true }); } catch (e) {}
        }
        reloadSettings();
        await reloadPeople();
        const star = await wv._wvPeopleCreate("Wvgstar", "Gil");
        await wv._wvPeopleSetFlag(star.id, "followed", true);
    });

    after(async function () {
        // The switch-over mark's copy goes too: _wvFdSettingsGet reads it when settings.json has no mark, and a later
        // feeds spec in the same profile would run "switched over" (review of c59cfad9, Minor 6).
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        for (const [k, p] of [["people", peoplePath()], ["settings", settingsPath()], ["mark", markPath()]]) {
            try { await mendFile(p); } catch (e) {}
            try { if (orig[k] != null) await IOUtils.writeUTF8(p, orig[k]); } catch (e) {}
        }
        wv._wvPeopleDB = null;
        reloadSettings();
    });

    it("★ records and no typed name: switched over at once, and the (empty) mark written with its copy", async function () {
        const st = await wv._wvFdFollowState();
        assert.isTrue(st.moved);
        assert.deepEqual(st.follows.map((f) => f.name), ["Wvgstar, Gil"]);
        // The scoring that runs by itself may have been first: the mark is then in memory while its write goes on.
        assert.isOk(await wvT.waitFor(() => Zotero.File.pathToFile(settingsPath()).exists(), 10000), "settings.json written");
        const raw = await readJSON(settingsPath());
        assert.include(raw.move, { v: 1 });
        assert.deepEqual([raw.move.starred, raw.move.created, raw.move.forms, raw.move.seen], [[], [], [], []], "nothing done, nothing to undo");
        assert.deepEqual((await readJSON(markPath())).move, raw.move, "the copy in move.json");
    });

    it("then an import: the ★ still count, the imported name is a plain name, the Review is offered", async function () {
        const n = await wv._wvFdImportDoc({ alerts: [{ name: "Wvgimp, Ida", target: "author", type: "new articles" }] });
        assert.equal(n, 1);
        const st = await wv._wvFdFollowState();
        assert.isTrue(st.moved, "still switched over");
        assert.deepEqual(st.follows.map((f) => [f.id ? "rec" : "name", f.name]), [["rec", "Wvgstar, Gil"], ["name", "Wvgimp, Ida"]]);
        const p = await wv._wvFdMovePlan();
        assert.isTrue(p.due, "the Review offered");
        assert.deepEqual(p.create, ["Wvgimp, Ida"]);
    });

    it("the same after a 1.3.x edit (the mark dropped from settings.json): the mark comes back from move.json", async function () {
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo"] });
        const st = await wv._wvFdFollowState();
        assert.isTrue(st.moved, "still switched over");
        assert.deepEqual(st.follows.map((f) => [f.id ? "rec" : "name", f.name]), [["rec", "Wvgstar, Gil"], ["name", "Wvgimp, Ida"], ["name", "Wvgold, Jo"]]);
        assert.isTrue((await wv._wvFdMovePlan()).due);
    });

    it("a real move whose mark 1.3.x dropped: its Undo still gives back what it did", async function () {
        const move = await wv._wvFdMoveApply();
        assert.lengthOf(move.created, 2, "a record for each typed name");
        await reloadPeople();
        assert.lengthOf(byName("Wvgold", "Jo"), 1);
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo"] });
        const res = await wv._wvFdMoveUndo();
        assert.equal(res.removed, 2, "both records it made, removed");
        await reloadPeople();
        assert.lengthOf(byName("Wvgold", "Jo"), 0);
        assert.isTrue(byName("Wvgstar", "Gil")[0].followed, "a ★ it did not set stays");
        assert.notProperty(await readJSON(settingsPath()), "move", "the mark cleared");
        assert.isNull(await copyMark(), "its copy says undone");
        // The master's 03:11 point 3a: an undone move never comes back from the copy.
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo"] });
        const st = await wv._wvFdFollowState();
        assert.isFalse(st.moved, "a 1.3.x write after the Undo: the typed names rank, the undone move stays undone");
        assert.deepEqual(st.follows.map((f) => f.name), ["Wvgimp, Ida", "Wvgold, Jo"]);
    });

    it("a people.json write that fails: the move changes nothing, in memory or on disk, and writes no mark", async function () {
        this.timeout(30000);
        await wv._wvPeopleSave();
        const mem = memo(), disk = await onDisk(), text = await IOUtils.readUTF8(peoplePath());
        // A folder where the write's temporary file goes: the write fails, people.json itself can still be read.
        await IOUtils.makeDirectory(peoplePath() + ".tmp");
        let err = null;
        try {
            try { await wv._wvFdMoveApply(); } catch (e) { err = e; }
            assert.isOk(err && err.wvFdWriteFailed, "the move rejects: " + err);
            assert.equal(memo(), mem, "the records in memory as before");
            reloadSettings();
            assert.notProperty(await readJSON(settingsPath()), "move", "no mark");
            assert.isNull(await copyMark(), "no mark in the copy");
            assert.equal(await IOUtils.readUTF8(peoplePath()), text, "people.json untouched, before any other save");
        }
        finally { await IOUtils.remove(peoplePath() + ".tmp", { recursive: true, ignoreAbsent: true }); }
        await wv._wvPeopleSave();
        assert.equal(await onDisk(), disk, "people.json as before");
    });

    it("a mark write that fails: the records go back, in memory and on disk", async function () {
        this.timeout(30000);
        const mem = memo(), disk = await onDisk();
        await wv._wvFdSettingsGet();   // read before the file breaks: the write fails, not the read
        await breakFile(settingsPath());
        let err = null;
        try {
            try { await wv._wvFdMoveApply(); } catch (e) { err = e; }
            assert.isOk(err && err.wvFdWriteFailed, "the move rejects: " + err);
            assert.equal(memo(), mem, "the records in memory as before");
            assert.equal(await onDisk(), disk, "people.json written back as it was");
            assert.isNull(await copyMark(), "the copy put back: no mark");
            assert.isNotOk((await wv._wvFdSettingsGet()).move, "no mark in memory");
        }
        finally { await mendFile(settingsPath()); }
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo"] });
    });

    // The master's 03:14 point 2: the put-back covers the records the move touched or made, nothing else.
    it("a failed write puts back only what the move did: a record the user edits meanwhile keeps the edit", async function () {
        this.timeout(30000);
        const lu = await wv._wvPeopleCreate("Wvgside", "Lu");
        const before = byName("Wvgimp", "Ida").length + byName("Wvgold", "Jo").length;
        await wv._wvFdSettingsGet();
        await breakFile(settingsPath());
        // The user's edit lands while the mark write is under way (the store retries up to 1.4 s).
        wv._wvFdSettingsSet = async function (patch, strict) {
            wv._wvPeopleAllSync().find((r) => r.id === lu.id).notes = "edited meanwhile";
            return Object.getPrototypeOf(wv)._wvFdSettingsSet.call(this, patch, strict);
        };
        let err = null;
        try {
            try { await wv._wvFdMoveApply(); } catch (e) { err = e; }
            assert.isOk(err && err.wvFdWriteFailed, "the move rejects: " + err);
            assert.equal(byName("Wvgimp", "Ida").length + byName("Wvgold", "Jo").length, before, "the records it made are gone");
            assert.equal(byName("Wvgside", "Lu")[0].notes, "edited meanwhile", "the user's edit kept");
        }
        finally {
            delete wv._wvFdSettingsSet;
            await mendFile(settingsPath());
        }
        await wv._wvPeopleRemove(lu.id);
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo"] });
    });

    it("an Undo whose people.json write fails undoes nothing and keeps the mark", async function () {
        this.timeout(30000);
        await wv._wvFdMoveApply();
        const mem = memo();
        await breakFile(peoplePath());
        let err = null;
        try {
            try { await wv._wvFdMoveUndo(); } catch (e) { err = e; }
            assert.isOk(err && err.wvFdWriteFailed, "Undo rejects: " + err);
            assert.equal(memo(), mem, "the records in memory as before");
            reloadSettings();
            assert.isOk((await readJSON(settingsPath())).move, "the mark kept");
            assert.isOk(await copyMark(), "and its copy");
        }
        finally { await mendFile(peoplePath()); }
        await wv._wvPeopleSave();
        await wv._wvFdMoveUndo();
    });

    // The master's 03:11 point 3b: the copy brings back the MARK only. It never stars or creates anything,
    // so what the user changed in people.json after the move stays as the user left it.
    it("a mark brought back from the copy never undoes the user's later edits (a record removed, a ★ taken off)", async function () {
        const kim = await wv._wvPeopleCreate("Wvgpre", "Kim");
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo", "Wvgpre, Kim"] });
        const move = await wv._wvFdMoveApply();
        assert.deepEqual(move.starred, [kim.id], "Kim starred by the move");
        const jo = byName("Wvgold", "Jo")[0];
        assert.isOk(jo && move.created.includes(jo.id), "Jo made by the move");
        // The user, afterwards: Jo removed, Kim's ★ taken off.
        await wv._wvPeopleRemove(jo.id);
        await wv._wvPeopleSetFlag(kim.id, "followed", false);
        // Back to 1.3.x and up again: the mark is read from the copy.
        await oldWrite({ followed: ["Wvgimp, Ida", "Wvgold, Jo", "Wvgpre, Kim"] });
        const disk = await IOUtils.readUTF8(peoplePath());
        const st = await wv._wvFdFollowState();
        assert.isTrue(st.moved, "the mark came back");
        assert.deepEqual(st.follows.map((f) => f.name).sort(), ["Wvgstar, Gil", "Wvgimp, Ida"].sort(), "Jo stays removed, Kim stays off");
        assert.lengthOf(byName("Wvgold", "Jo"), 0, "no record brought back");
        assert.isFalse(byName("Wvgpre", "Kim")[0].followed, "no ★ put back");
        assert.equal(await IOUtils.readUTF8(peoplePath()), disk, "reading the copy wrote nothing to people.json");
        await wv._wvFdMoveUndo();
    });
});
