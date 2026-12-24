/* global describe, it, before, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils */

// What Researchers does by itself when the library changes (speedrev141, 2026-12-23; review r3-speed.md). Measured on an
// invented library of 20,000 items and 300 researchers: one item edited with the Researchers tab open, also behind another
// tab, was more than a second of work for the window, 0.3 s of it in one block. Now: only the changed items are read
// again; nothing is done for a tab that is not on screen until it is; the search's strip does not wait for the list's
// counts; a publications list is read again only when something under its works changed. Made-up names; the items go.

describe("Weavero — Researchers: the work done in the background", function () {
    this.timeout(90000);
    let wv, win, rec, proto;
    const made = [], asked = [];
    let builds = 0, counts = 0;
    const item = async (title, doi, who = "Backwater") => {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title); it.setField("DOI", doi); it.setField("date", "2021");
        it.setCreators([{ creatorType: "author", lastName: who, firstName: "Berta" }]);
        await it.saveTx();
        made.push(it);
        return it;
    };
    const until = async (f, what, ms = 8000) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), ms, 20), what);
    const quiet = () => until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending && !wv._wvPaT, "nothing under way");
    const select = (id) => { win.Zotero_Tabs.select(id); return until(() => win.Zotero_Tabs.selectedID === id, "the tab selected"); };
    const own = ["_wvPpLibIdentsRead", "_wvPeopleLibIndexBuild", "_wvPaCount", "_wvPpLibCountAll", "_wvPsQuery", "_wvPsViewAllowed", "_wvTabSplitVisible"];
    let A, B, C, noteA, noteC;

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow(); proto = Object.getPrototypeOf(wv);
        for (const m of [...own, "_wvPeopleTabOpen", "_wvPeopleCacheWrite", "_wvPsUpdate", "_wvPaChanged"]) wvT.method(m);
        A = await item("WV-TEST bg one", "10.5555/wv-bg-1");
        B = await item("WV-TEST bg two", "10.5555/wv-bg-2");
        C = await item("WV-TEST bg another's", "10.5555/wv-bg-3", "Elsewhere");
        const note = async (p) => { const n = new Zotero.Item("note"); n.parentID = p.id; n.setNote("<p>WV-TEST</p>"); await n.saveTx(); made.unshift(n); return n; };
        noteA = await note(A); noteC = await note(C);
        rec = await wv._wvPeopleCreate("Backwater", "Berta");
        rec.followed = true;
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T15:00:00.000Z", raw: {}, worksCount: 2,
            works: [[1, "one"], [2, "two"]].map(([i, t]) => ({ id: "W889900000" + i, doi: "10.5555/wv-bg-" + i, title: "WV-TEST bg " + t, year: 2021, venue: "", authors: ["Berta Backwater"], nAuthors: 1, type: "journalArticle" })) });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => { const r = wv._wvPeopleRootOf(win); return r && r.querySelector(".wv-pp-wtable .row[data-wv-pp-work='W8899000001']"); }, "the publications", 20000);
        await quiet();
        await wv._wvPeopleLibIndexBuild();
        await quiet();
    });
    afterEach(async function () {
        for (const m of own) delete wv[m];
        await quiet();
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
    });

    const watch = () => {
        asked.length = 0; builds = 0; counts = 0;
        wv._wvPpLibIdentsRead = function (ids, into) { asked.push(...ids); return proto._wvPpLibIdentsRead.call(this, ids, into); };
        wv._wvPeopleLibIndexBuild = function () { builds++; return proto._wvPeopleLibIndexBuild.call(this); };
        wv._wvPaCount = function (rows) { counts++; return proto._wvPaCount.call(this, rows); };
    };

    it("an item changed: that item's title and DOI are read again, the other papers' are kept, and the counts are right", async function () {
        const people = win.Zotero_Tabs.selectedID;
        assert.strictEqual(people, wv._wvPeopleTabOf(win).id, "the tab on screen");
        assert.strictEqual(wv._wvPeopleLibStats().get(rec.id).n, 2);
        watch();
        A.setField("DOI", "10.5555/wv-bg-2");
        await A.saveTx();
        await until(() => asked.length, "read again");
        await quiet();
        assert.deepEqual([...new Set(asked)], [A.id], "the changed item alone");
        assert.strictEqual(wv._wvPeopleLibStats().get(rec.id).n, 1, "two copies of one paper now");
        A.setField("DOI", "10.5555/wv-bg-1");
        await A.saveTx();
        await until(() => wv._wvPeopleLibStats().get(rec.id).n === 2, "and back");
    });

    it("an item changed while the library is being read is read at the next time", async function () {
        watch();
        let go = () => {}, inside = false;
        const gate = new Promise((r) => { go = () => r(null); });
        wv._wvPpLibCountAll = async function (...a) { await proto._wvPpLibCountAll.apply(this, a); inside = true; await gate; };
        try {
            const first = wv._wvPeopleLibIndexBuild();
            await until(() => inside, "being read");
            delete wv._wvPpLibCountAll;
            B.setField("title", "WV-TEST bg two, changed");
            await B.saveTx();
            await until(() => wv._wvPpLibStale, "marked");
            asked.length = 0;
            go();
            await first;
            await until(() => asked.includes(B.id), "read again");
            assert.deepEqual([...new Set(asked)], [B.id]);
        }
        finally { go(); }
    });

    it("an item changed during the very first read is not missed", async function () {
        await quiet();
        Zotero.Notifier.unregisterObserver(wv._wvPpItemObsID);
        wv._wvPpItemObsID = null; wv._wvPpLibIx = null; wv._wvPpLibMemo = null; wv._wvPpLibStale = false;
        let go = () => {}, inside = false;
        const gate = new Promise((r) => { go = () => r(null); });
        wv._wvPpLibCountAll = async function (...a) { await proto._wvPpLibCountAll.apply(this, a); inside = true; await gate; };
        try {
            const first = wv._wvPeopleLibIndexBuild();
            await until(() => inside, "being read");
            delete wv._wvPpLibCountAll;
            B.setField("title", "WV-TEST bg two");
            await B.saveTx();
            await wvT.sleep(50);   // fixed-wait: the notifier's queue
            assert.isTrue(!!wv._wvPpLibStale, "marked");
            go();
            await first;
        }
        finally { go(); delete wv._wvPpLibCountAll; await wv._wvPeopleLibIndexBuild(); }
    });

    it("the tab behind another one: the library is not read until the tab is on screen, then once", async function () {
        const people = wv._wvPeopleTabOf(win).id;
        await select("zotero-pane");
        await wvT.sleep(300);   // fixed-wait: what a tab's selection itself starts
        watch();
        try {
            B.setField("title", "WV-TEST bg two, again");
            await B.saveTx();
            await until(() => wv._wvPpLibT, "the wait after the last change");
            await until(() => !wv._wvPpLibT, "over");
            await wvT.sleep(400);   // fixed-wait: an absence
            assert.strictEqual(builds, 0, "nothing read");
            assert.isTrue(!!wv._wvPpLibStale, "known to be old");
            await select(people);
            await until(() => builds > 0 && !wv._wvPpLibBuilding, "read");
            await wvT.sleep(400);   // fixed-wait: an absence
            assert.strictEqual(builds, 1, "once");
            assert.isFalse(!!wv._wvPpLibStale);
        }
        finally { await select(people); }
    });

    // pplrev141d: the mark was taken away before the read; the read failed, and the old index passed for the present one.
    it("a library that could not be read is still known to be old, and is read when the tab is on screen", async function () {
        const people = wv._wvPeopleTabOf(win).id, orig = Zotero.DB.queryAsync;
        await select("zotero-pane");
        await wvT.sleep(300);   // fixed-wait: what a tab's selection itself starts
        watch();
        let refused = 0;
        try {
            B.setField("title", "WV-TEST bg two, unread");
            await B.saveTx();
            await until(() => wv._wvPpLibStale && !wv._wvPpLibT, "marked, the wait over");
            Zotero.DB.queryAsync = function (sql) { if (/wv-people-lib/.test(String(sql))) { refused++; return Promise.reject(new Error("WV-TEST database error")); } return orig.apply(this, /** @type {any} */ (arguments)); };
            const ix = await wv._wvPeopleLibIndexBuild();
            Zotero.DB.queryAsync = orig;
            assert.isNull(ix, "not read");
            assert.strictEqual(refused, 1);
            assert.isTrue(!!wv._wvPpLibStale, "still known to be old");
            asked.length = 0;
            await select(people);
            await until(() => asked.includes(B.id) && !wv._wvPpLibBuilding, "read, the changed item too");
            assert.isFalse(!!wv._wvPpLibStale);
        }
        finally { Zotero.DB.queryAsync = orig; await select(people); }
    });

    it("beside the selected tab in a split it is on screen: read as when selected", async function () {
        const people = wv._wvPeopleTabOf(win).id;
        await select("zotero-pane");
        await wvT.sleep(300);   // fixed-wait: what a tab's selection itself starts
        watch();
        wv._wvTabSplitVisible = (_w, id) => id === people;
        try {
            B.setField("title", "WV-TEST bg two");
            await B.saveTx();
            await until(() => builds > 0, "read");
        }
        finally { delete wv._wvTabSplitVisible; await select(people); }
    });

    it("the strip over a library search does not wait for the list's counts", async function () {
        const people = wv._wvPeopleTabOf(win).id;
        await select("zotero-pane");
        const strip = () => win.document.getElementById("wv-pp-strip");
        let go = () => {};
        const gate = new Promise((r) => { go = () => r(null); });
        wv._wvPpLibCountAll = async function (...a) { await gate; return proto._wvPpLibCountAll.apply(this, a); };
        wv._wvPsQuery = () => "Backwater";
        wv._wvPsViewAllowed = () => true;
        try {
            wv._wvPpLibStale = true;
            const done = wv._wvPsUpdate(win);
            await until(() => strip(), "the strip", 5000);
            go();
            await done;
        }
        finally {
            go();
            wv._wvPsQuery = () => "";
            await wv._wvPsUpdate(win);
            await select(people);
        }
    });

    it("a publications list is read again for a change under its works, not for another paper's", async function () {
        watch();
        await Zotero.Notifier.trigger("modify", "item", [noteC.id]);
        await until(() => !wv._wvPaT, "the wait over");
        await wvT.sleep(150);   // fixed-wait: an absence
        assert.strictEqual(counts, 0, "another paper's note");
        await Zotero.Notifier.trigger("modify", "item", [noteA.id]);
        await until(() => counts === 1, "its own");
    });

    it("behind another tab the list waits, and is read when it is on screen again", async function () {
        const people = wv._wvPeopleTabOf(win).id;
        await select("zotero-pane");
        await wvT.sleep(300);   // fixed-wait: what a tab's selection itself starts
        watch();
        try {
            await Zotero.Notifier.trigger("modify", "item", [noteA.id]);
            await Zotero.Notifier.trigger("modify", "item", [noteA.id]);
            await until(() => !wv._wvPaT, "the wait over");
            await wvT.sleep(150);   // fixed-wait: an absence
            assert.strictEqual(counts, 0, "not on screen");
            await select(people);
            await until(() => counts === 1, "read");
        }
        finally { await select(people); }
    });

    it("back on screen after changes made behind it, the page is right: the paper's new title, the counts and the marks", async function () {
        const people = wv._wvPeopleTabOf(win).id;
        const root = () => wv._wvPeopleRootOf(win);
        const row = (id) => root().querySelector(".wv-pp-wtable .row[data-wv-pp-work='" + id + "']");
        const titles = () => Array.from(root().querySelectorAll(".wv-pp-wtable .row .wv-pp-wtitle")).map((x) => x.textContent);
        const nIn = () => { const e = root().querySelector("[data-wv-pp-sec='works'][data-wv-pp-inlib]"); return e ? e.getAttribute("data-wv-pp-inlib") : null; };
        // A paper of theirs OpenAlex does not list: its row is written from the item itself.
        const D = await item("WV-TEST bg own copy", "10.5555/wv-bg-9");
        try {
            await until(() => titles().includes("WV-TEST bg own copy"), "its row");
            await quiet();
            const n0 = wv._wvPeopleLibStats().get(rec.id).n, in0 = Number(nIn());
            assert.strictEqual(row("W8899000002").getAttribute("data-in"), "true", "marked as in the library");
            await select("zotero-pane");
            D.setField("title", "WV-TEST bg own copy, renamed");
            await D.saveTx();
            B.deleted = true;
            await B.saveTx();
            await until(() => wv._wvPpLibStale && !wv._wvPpLibT, "the wait after the last change over");
            await select(people);
            await until(() => titles().includes("WV-TEST bg own copy, renamed"), "the new title");
            assert.notInclude(titles(), "WV-TEST bg own copy", "the old one gone");
            await until(() => row("W8899000002").getAttribute("data-in") === "false", "no longer marked");
            assert.strictEqual(row("W8899000001").getAttribute("data-in"), "true", "the other still is");
            await quiet();
            assert.strictEqual(wv._wvPeopleLibStats().get(rec.id).n, n0 - 1, "the list's count");
            assert.strictEqual(Number(nIn()), in0 - 1, "the page's count");
        }
        finally {
            await select(people);
            B.deleted = false;
            await B.saveTx();
        }
    });
});
