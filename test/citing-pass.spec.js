/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Citing my work beside Cited by (src/modules/citing.ts, cited-by.ts `_wvCbPass`; plan
// work/my-citations-mvp-plan-2026-12-06.md §3.4, M-g, approved by MJT 2026-12-06):
// "new" is stamped at the end of Cited by's own pass -- no pass of its own (DEC-14
// gentle pacing kept):
//  - the pass end calls the diff once, never awaited, and an error there never stops
//    Cited by's scheduling;
//  - a citer found by a pass gets its first sighting once; an unchanged index writes nothing;
//  - no diff before the first full pass (a half-built index would make the rest "new" later);
//  - a reset (Remove Built Data) during the diff writes nothing;
//  - the diff schedules no pass;
//  - 2,000 citers: the diff's slices stay under Cited by's budget (8 ms, a step may
//    run 7 over: cited-by.ts _wvCbPace).

describe("Weavero — Citing my work: the diff at the end of Cited by's pass", function () {
    this.timeout(180000);
    let wv, lib, you, M, C1, C2, ixSaved, passedSaved, rixSaved, ix, realPass;
    const made = [];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const citingDir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "citing");
    const keyOf = (it) => "L" + it.libraryID + "/" + it.key;

    async function mk(type, title, date) {
        const it = new Zotero.Item(type);
        it.setField("title", title);
        if (date) it.setField("date", date);
        it.setCreators([{ firstName: "A.", lastName: "Citer", creatorType: "author" }]);
        await it.saveTx();
        made.push(it);
        return it;
    }

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvCitingAfterPass", "_wvCitingStoreRead", "_wvCbPass"]) wvT.method(m);
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(citingDir(), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        M = await mk("journalArticle", "WV-CTP my paper", "2012-03-01");
        C1 = await mk("journalArticle", "WV-CTP citer one", "2020-05-01");
        C2 = await mk("journalArticle", "WV-CTP citer two", "2021-05-01");
        // This Is Me starts a Citing diff it does not await (people.ts _wvPeopleSetFlag), and
        // the saves above schedule a real Cited by pass: settled before the seeding, as in
        // citing-section.spec.js (tests.md, "A spec that SEEDS the Cited by index"). The 1.3.8
        // CI's Windows runner failed "C1 known" on all three attempts (2026-12-19).
        const inflight = new Set();
        const afterPass = wv._wvCitingAfterPass;
        wv._wvCitingAfterPass = function () {
            const p = afterPass.apply(this, arguments);
            inflight.add(p);
            p.then(() => inflight.delete(p), () => inflight.delete(p));
            return p;
        };
        you = await wv._wvPeopleCreate("Passtest", "Wv");
        await wv._wvPeopleSetFlag(you.id, "self", true);
        you.own = { add: ["item:" + M.libraryID + "/" + M.key], drop: [] };
        await wv._wvPeopleSave([you]);
        // No pass but the first test's over the seeded index: a pass drops every record whose
        // attachment does not exist. The stub is the instance's own, deleted after; the first
        // test runs the real one from the prototype.
        await wvT.waitFor(() => !wv._wvCbRunning, 60000, 50);
        if (wv._wvCbLoading) { try { await wv._wvCbLoading; } catch (e) {} }
        realPass = wv._wvCbPass;
        wv._wvCbPass = function () { return Promise.resolve(); };
        // A diff still under way ends at its next epoch check and writes nothing; what one
        // wrote before goes with the record's store.
        wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1;
        await Promise.allSettled([...inflight]);
        delete wv._wvCitingAfterPass;
        await wv._wvCitingStoreRemove(you.id);
        // What an earlier spec erased leaves the index before it is set aside: spent on this spec's own, it would stay in it for good.
        await wv._wvRefsFlush();
        ixSaved = wv._wvCbIx; passedSaved = wv._wvCbPassedGen; rixSaved = wv._wvRefsIx;
        ix = lib.wvCbIndexNew();
        lib.wvCbPut(ix, 980001, { s: "ft:1:1", src: "ft", p: C1.id, l: C1.libraryID, g: 1, c: [[0, M.id]] });
        wv._wvCbIx = ix;
        wv._wvCbPassedGen = ix.gen;
        // No memo of the real index left over (its key names the index since 1.3.9: the
        // test "an index put in another's place" below).
        wv._wvCitingAgg = null; wv._wvCitingAggRun = null;
    });

    after(async function () {
        delete wv._wvCbPass;
        wv._wvCbIx = ixSaved; wv._wvCbPassedGen = passedSaved; wv._wvRefsIx = rixSaved;
        // This file's memo, taken on the seeded index, is never served for the real one.
        wv._wvCitingAgg = null; wv._wvCitingAggRun = null;
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(citingDir(), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
    });

    it("the pass end calls the diff once, not awaited; an error in it leaves Cited by's schedule alone", async function () {
        const orig = wv._wvCitingAfterPass;
        const origSched = wv._wvCbSchedule;
        let calls = 0, scheds = 0;
        wv._wvCitingAfterPass = function () { calls++; return Promise.reject(new Error("citing spec: a failing diff")); };
        // Counted, not armed: a real pass scheduled from here would run over the
        // seeded index during the next tests.
        wv._wvCbSchedule = function () { scheds++; };
        // A real pass over the seeded index (the runner's PDFs: few), past the file's stub.
        try { await realPass.call(wv, "citing spec"); }
        finally { wv._wvCitingAfterPass = orig; wv._wvCbSchedule = origSched; }
        assert.strictEqual(calls, 1, "called once at the pass end");
        assert.isAtLeast(scheds, 1, "the next pass still scheduled after the failing diff");
        // The pass worked on the seeded index itself (_wvCbLoad hands it over) and
        // dropped C1's record, whose attachment does not exist (green1, 2026-12-06):
        // seed it back.
        wv._wvCbIx = ix; wv._wvCbPassedGen = ix.gen;
        lib.wvCbPut(ix, 980001, { s: "ft:1:1", src: "ft", p: C1.id, l: C1.libraryID, g: 1, c: [[0, M.id]] });
    });

    // Until 1.3.9 the aggregate was kept on the two indexes' change counts alone: an index put in
    // another's place at the same count got the other's citers (1.3.8 CI, Windows, 2026-12-19).
    it("an index put in another's place, as often changed: its own citers, for Cited by's index and for References'", async function () {
        const oneCiter = (att, p) => {
            const x = lib.wvCbIndexNew();
            lib.wvCbPut(x, att, { s: "ft:1:1", src: "ft", p: p.id, l: p.libraryID, g: 1, c: [[0, M.id]] });
            return x;
        };
        const refs = (doi) => ({ seq: 7, items: new Map([C1, C2, M].map(i => [i.id, { id: i.id, lib: i.libraryID, title: i.getField("title"), ct: "", dois: [doi + i.id], first: "", year: "2020" }])) });
        const rixWas = wv._wvRefsIx;
        const a = oneCiter(980011, C1), b = oneCiter(980012, C2);
        assert.strictEqual(a.seq, b.seq, "the two indexes changed as often");
        const r1 = refs("10.1/a"), r2 = refs("10.1/b");
        const keys = (agg) => Array.from(agg.list, c => c.key);
        try {
            wv._wvRefsIx = r1;
            wv._wvCbIx = a;
            const first = await wv._wvCitingAggregate(you);
            assert.deepEqual(keys(first), [keyOf(C1)], "the first index's citer");
            assert.strictEqual(await wv._wvCitingAggregate(you), first, "the same indexes: kept, not computed again");
            wv._wvCbIx = b;
            assert.deepEqual(keys(await wv._wvCitingAggregate(you)), [keyOf(C2)], "the other index's citer");
            wv._wvRefsIx = r2;
            const other = await wv._wvCitingAggregate(you);
            assert.deepEqual(Array.from(other.list[0].dois), ["10.1/b" + C2.id], "the other References index's DOI");
            // Two asked at once, the index changed between them: each its own.
            wv._wvCbIx = a;
            const pa = wv._wvCitingAggregate(you);
            wv._wvCbIx = b;
            const pb = wv._wvCitingAggregate(you);
            assert.deepEqual([keys(await pa), keys(await pb)], [[keyOf(C1)], [keyOf(C2)]], "two at once");
        }
        finally { wv._wvCbIx = ix; wv._wvRefsIx = rixWas; }
    });

    it("a citer found: its first sighting stamped once; an unchanged index writes nothing", async function () {
        await wv._wvCitingAfterPass();
        let st = await wv._wvCitingStoreRead(you.id);
        assert.isOk(st.citers[keyOf(C1)], "C1 known");
        const first1 = st.citers[keyOf(C1)].first;
        const nDiffs = st.diffs.length;
        await wv._wvCitingAfterPass();
        st = await wv._wvCitingStoreRead(you.id);
        assert.strictEqual(st.diffs.length, nDiffs, "the same index: no diff");
        lib.wvCbPut(ix, 980002, { s: "ft:1:1", src: "ft", p: C2.id, l: C2.libraryID, g: 1, c: [[0, M.id]] });
        await wv._wvCitingAfterPass();
        st = await wv._wvCitingStoreRead(you.id);
        assert.isOk(st.citers[keyOf(C2)], "C2 found");
        assert.strictEqual(st.citers[keyOf(C2)].seen, false, "after the baseline: new, whatever its date");
        assert.strictEqual(st.citers[keyOf(C1)].first, first1, "C1's first sighting kept");
        assert.strictEqual(st.diffs.length, nDiffs + 1);
    });

    it("no diff before the first full pass", async function () {
        lib.wvCbDrop(ix, 980002);
        wv._wvCbPassedGen = 0;
        try {
            const before = JSON.stringify(await wv._wvCitingStoreRead(you.id));
            await wv._wvCitingAfterPass();
            assert.strictEqual(JSON.stringify(await wv._wvCitingStoreRead(you.id)), before, "nothing written");
        }
        finally { wv._wvCbPassedGen = ix.gen; }
    });

    it("a reset (Remove Built Data) during the diff writes nothing", async function () {
        const before = JSON.stringify(await wv._wvCitingStoreRead(you.id));
        const p = wv._wvCitingAfterPass();
        wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1;
        await p;
        assert.strictEqual(JSON.stringify(await wv._wvCitingStoreRead(you.id)), before, "nothing written after the reset");
    });

    it("the diff schedules no pass", async function () {
        const orig = wv._wvCbSchedule, origPass = wv._wvCbPass;
        let n = 0;
        wv._wvCbSchedule = function () { n++; };
        wv._wvCbPass = function () { n++; return Promise.resolve(); };
        try {
            lib.wvCbPut(ix, 980002, { s: "ft:1:1", src: "ft", p: C2.id, l: C2.libraryID, g: 1, c: [[0, M.id]] });
            await wv._wvCitingAfterPass();
        }
        finally { wv._wvCbSchedule = orig; wv._wvCbPass = origPass; }
        assert.strictEqual(n, 0);
    });

    it("2,000 citers: in slices under Cited by's budget", async function () {
        // Skipped on macOS in 1.3.0, entry M1 of the maintainer's list for 1.3.1: the longest slice reached 17 ms on
        // Linux Z10 under load and on macOS CI (all three attempts); accepted for 1.3.0, fix in 1.3.1 (a smaller
        // slice or a re-measured budget, not a looser check here). Every other system keeps the 8 + 7 ms budget.
        if (Zotero.isMac) this.skip();   // platform: macOS, M1 (allowlisted, test/000-helpers.spec.js)
        // Synthetic citers known to a stand-in References index (no 2,000 items saved).
        const big = lib.wvCbIndexNew();
        const items = new Map();
        for (let i = 0; i < 2000; i++) {
            const id = 5000000 + i;
            items.set(id, { id, lib: 1, title: "WV-CTP synthetic citer " + i, ct: "wvctpsyntheticciter" + i, dois: ["10.9999/wv-ctp-" + i], first: "citer", year: String(1990 + (i % 35)) });
            lib.wvCbPut(big, 6000000 + i, { s: "ft:1:1", src: "ft", p: id, l: 1, g: 1, c: [[0, M.id]] });
        }
        const rix = wv._wvRefsIx || (await wv._wvRefsIndexEnsure());
        wv._wvRefsIx = Object.assign(Object.create(Object.getPrototypeOf(rix)), rix, { items: new Map([...rix.items, ...items]), seq: (rix.seq || 0) + 1 });
        wv._wvCbIx = big; wv._wvCbPassedGen = big.gen;
        // Each attempt measures its own run. Until 1.3.9 the aggregate's memo was keyed on the two indexes' change counts
        // alone, and every attempt makes them the same (the same 2,000 puts, the same References seq + 1): a retry was served
        // the first attempt's aggregate and read that attempt's `_wvCitingStat` again, one dates slice added --
        // the 1.3.8 CI's Ubuntu retries ran ~5 ms each and repeated one 44-ms slice (run 50490825867, 2026-12-19).
        wv._wvCitingAgg = null; wv._wvCitingAggRun = null; wv._wvCitingStat = null;
        try {
            await wv._wvCitingAfterPass();
            const st = wv._wvCitingStat;
            assert.isOk(st, "the diff's own measure");
            assert.strictEqual(st.citers, 2000);
            assert.isAtLeast(st.slices, 2, "more than one slice");
            assert.isAtMost(st.maxSliceMs, 8 + 7, "no slice over the budget: " + JSON.stringify(st));
        }
        finally { wv._wvRefsIx = rixSaved; wv._wvCbIx = ix; wv._wvCbPassedGen = ix.gen; wv._wvCitingAgg = null; wv._wvCitingAggRun = null; }
    });
});
