// Settings' "Your Libraries" counts (sdt-build.ts _wvSbStats), run for real in Node with
// the listing stubbed: a count still under way when Remove Built Data runs, or when a
// run publishes its own tally, must never publish its older figures; and the cleaning
// counts again when it ends (code review of trial1202, 2026-12-04: the count put back
// "with structure data: 18,807" after every pack was removed, and the block vanished
// while it stayed on screen).
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const saved: Record<string, any> = {};
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
let sdtBuildMethods: any;

const cand = (id: number, has: boolean) => ({ id, lib: 1, key: "K" + id, added: "2026-01-01 00:00:0" + id, bytes: 100, pages: 1, has, stamp: "100:" + id, cache: has ? 1000 : undefined });
const BEFORE = [cand(1, true), cand(2, true), cand(3, true)];
const AFTER = [cand(1, false), cand(2, false), cand(3, false)];
const flush = () => new Promise((r) => setTimeout(r, 20));

/** A plugin with the sdt-build bundle; the first listing waits for `release`, the
 *  later ones answer AFTER (every pack removed) at once. */
function mk(): { p: any; release: () => void; calls: () => number } {
    class P {}
    Object.defineProperties(P.prototype, sdtBuildMethods);
    const p: any = new (P as any)();
    G.Zotero.Weavero = { plugin: p };
    let n = 0;
    let release: () => void = () => {};
    p._wvSbList = () => {
        n++;
        if (n === 1) return new Promise((r) => { release = () => r(BEFORE); });
        return Promise.resolve(AFTER);
    };
    // Kept, as the module's own load keeps a read made outside a cleaning (a run
    // refuses a memo the flush would not write).
    p._wvSbMemoLoad = async () => p._wvSbMemo || (p._wvSbMemo = { v: 1, failed: {}, slow: {} });
    p._wvSbSkipLibs = () => [];
    // What the cleaning calls besides the counts: nothing to remove here.
    for (const k of ["_wvSbTurnOff", "_wvSbWakeAll", "_wvSbWorkerEnd", "_wvDlReset", "_wvRefsDropCaches", "_wvCbSecRefreshAll"]) p[k] = () => {};
    p._wvCbReset = async () => () => {};
    p._wvCbOn = () => false;
    p._wvSbCleanList = async () => [];
    p._wvSbCleanStores = () => [];
    p._wvSbCleanMeasure = async () => null;
    return { p, release: () => release(), calls: () => n };
}

describe("modules/sdt-build -- Your Libraries: an older count never published (review 2026-12-04)", function () {
    this.timeout(5000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/"), parent: (p: string) => p.replace(/\/[^/]*$/, "") };
        G.IOUtils = { stat: async () => { throw new Error("nf"); }, remove: async () => {}, getChildren: async () => [] };
        G.Zotero = {
            DataDirectory: { dir: "D" }, debug: () => {},
            DB: { queryAsync: async () => {} },
            Attachments: { LINK_MODE_LINKED_URL: 3, getStorageDirectoryByLibraryAndKey: () => ({ path: "S/x" }) },
            Prefs: { get: () => "" },
        };
        G.Components = {}; G.Services = {};
        ({ sdtBuildMethods } = await import("../../src/modules/sdt-build"));
    });

    after(() => {
        for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; }
    });

    it("a count under way when Remove Built Data runs: its figures are dropped, the count after the cleaning stays", async () => {
        const { p, release } = mk();
        const first = p._wvSbStats();
        await flush();
        await p._wvSbCleanRun();
        await flush();
        release();
        expect(await first, "the count of before the cleaning publishes nothing").to.equal(null);
        await flush();
        expect(p._wvSbTallyM, "counted again after the cleaning").to.not.equal(null);
        expect(p._wvSbTallyM.tally.have, "no PDF has structure data any more").to.equal(0);
    });

    it("Remove Built Data with the block on screen: counted again when it ends (the block does not vanish)", async () => {
        const { p, release, calls } = mk();
        const shown = p._wvSbStats();
        release();
        await shown;
        expect(p._wvSbTallyM.tally.have).to.equal(3);
        await p._wvSbCleanRun();
        await flush();
        expect(calls(), "a count started by the cleaning's end").to.equal(2);
        expect(p._wvSbTallyM, "the counts are there again").to.not.equal(null);
        expect(p._wvSbTallyM.tally.have).to.equal(0);
    });

    it("a run's tally published while a count is under way: the count does not overwrite it", async () => {
        const { p, release } = mk();
        const first = p._wvSbStats();
        await flush();
        // What _wvSbRun does when its tally is ready (then the run ends quickly).
        p._wvSbStatsDrop();
        const runs = { at: Date.now(), tally: { pdfs: 3, have: 3, todo: 0 }, est: { pdfs: 0 } };
        p._wvSbTallyM = runs;
        release();
        expect(await first).to.equal(null);
        expect(p._wvSbTallyM, "the run's tally kept").to.equal(runs);
        expect(p._wvSbStatting, "the next call counts afresh").to.equal(null);
    });

    // The run's own half, through _wvSbRun itself: the test above calls the drop by
    // hand and stayed green without the run's call (review of the fixes, 2026-12-04).
    it("a short run under a count: _wvSbRun's own tally is kept when the count ends after it", async () => {
        const { p, release } = mk();
        Object.assign(p, {
            _wvSbCanGo: () => true, _wvSbOn: () => true, _wvSbTurn: async () => true, _wvSbWaitWhy: () => "",
            _wvSbSkipLibs: () => new Set(), _wvCbDir: () => "S/none", _wvSbBuilt() {}, _wvDlAfterBuild: async () => {}, _wvSbSleep: async () => {},
            _wvSbSchedule() {}, _wvSbCbFlush() {}, _wvSbEnsure: async () => true,
        });
        const first = p._wvSbStats();
        await flush();
        await p._wvSbRun("test");
        const runs = p._wvSbTallyM;
        expect(runs, "the run published its tally").to.not.equal(null);
        expect(runs.tally.have, "built by the run").to.equal(3);
        expect(p._wvSbRunning, "the run is over").to.not.equal(true);
        release();
        expect(await first, "the older count publishes nothing").to.equal(null);
        expect(p._wvSbTallyM, "the run's tally kept").to.equal(runs);
    });

    // eafffc09a: destroy() during the count of a PDF just built. The old copy of the plugin made its Cited by batch and
    // its timer again after destroy() had cleared them.
    it("Weavero disabled or updated while a PDF just built is counted: the old copy starts nothing more", async () => {
        const { p } = mk();
        const built: number[] = [], after: number[] = [];
        Object.assign(p, {
            _wvSbCanGo: () => true, _wvSbOn: () => true, _wvSbTurn: async () => true, _wvSbWaitWhy: () => "",
            _wvSbSkipLibs: () => new Set(), _wvCbDir: () => "S/none", _wvSbBuilt: (id: number) => { built.push(id); }, _wvDlAfterBuild: async (id: number) => { after.push(id); },
            _wvSbSleep: async () => {}, _wvSbSchedule() {}, _wvSbCbFlush() {}, _wvSbEnsure: async () => true,
        });
        p._wvSbList = async () => AFTER;
        let n = 0;
        p._wvSbTallyHave = async () => { if (++n === 2) p._wvDestroyed = true; };
        await p._wvSbRun("test");
        expect(n, "two PDFs counted, the plugin gone during the second").to.equal(2);
        expect([built.length, after.length], "only the first went on").to.deep.equal([1, 1]);
    });

    it("a run under way that never publishes a tally: the count still publishes (the block does not stay empty)", async () => {
        const { p, release } = mk();
        p._wvSbRunning = true;   // a run Remove Built Data could not wait out, or stopped while scanning
        const first = p._wvSbStats(true);
        await flush();
        release();
        const m = await first;
        expect(m, "published").to.not.equal(null);
        expect(p._wvSbTallyM).to.equal(m);
    });

    it("the memo read during Remove Built Data is not kept: the old failures never come back", async () => {
        const { p } = mk();
        delete p._wvSbMemoLoad;   // the module's own
        let onDisk = true;
        const memoFile = JSON.stringify({ v: 1, failed: { "1/K1": "100:1" }, slow: { "1/K2": "100:2" } });
        const io = G.IOUtils, zf = G.Zotero.File;
        G.IOUtils = Object.assign({}, io, { exists: async (path: string) => onDisk && /sdt-build\.json$/.test(path) });
        G.Zotero.File = { getContentsAsync: async () => memoFile };
        let go: () => void = () => {};
        p._wvSbCleanList = () => new Promise((r) => { go = () => r([]); });
        try {
            const cleaning = p._wvSbCleanRun();
            await flush();
            // A count's memo read while the packs are being removed: the file is still there.
            const read = await p._wvSbMemoLoad();
            expect(read.failed, "what the file still says").to.deep.equal({ "1/K1": "100:1" });
            expect(p._wvSbMemo, "not kept for the session").to.equal(null);
            onDisk = false;   // step 4: the memo file removed
            go();
            await cleaning;
            await flush();
            const after = await p._wvSbMemoLoad();
            expect(after.failed, "no failure after the cleaning").to.deep.equal({});
            expect(after.slow).to.deep.equal({});
        }
        finally { G.IOUtils = io; G.Zotero.File = zf; }
    });

    // Pre-merge review 2026-12-04: a run started while Remove Built Data runs read a memo
    // the cleaning never keeps, so its time-limit skips and failures went into a memo
    // no flush ever wrote. The build cannot go on during a cleaning, and a run never
    // works on a memo the flush does not write.
    describe("the build during Remove Built Data (pre-merge review 2026-12-04)", () => {
        /** The run's collaborators, with the option on: the real _wvSbCanGo decides. */
        const runnable = (p: any, log: { ensured: number; scheduled: string[] }) => {
            Object.assign(p, {
                _wvSbOn: () => true, _wvSbPaused: () => false, _wvSbTurn: async () => true, _wvSbWaitWhy: () => "",
                _wvSbSkipLibs: () => new Set(), _wvCbDir: () => "S/none", _wvSbBuilt() {}, _wvDlAfterBuild: async () => {}, _wvSbSleep: async () => {},
                _wvSbCbFlush() {}, _wvSbList: async () => AFTER,
                _wvSbEnsure: async () => { log.ensured++; return "timeout"; },
                _wvSbSchedule: (_ms: number, why: string) => { log.scheduled.push(why); },
            });
        };

        it("a run asked for while the cleaning runs builds nothing; the cleaning's end starts it", async () => {
            const { p } = mk();
            const log = { ensured: 0, scheduled: [] as string[] };
            runnable(p, log);
            let go: () => void = () => {};
            p._wvSbCleanList = () => new Promise((r) => { go = () => r([]); });
            try {
                const cleaning = p._wvSbCleanRun();
                await flush();
                expect(p._wvSbCanGo(), "no run while the cleaning runs").to.equal(false);
                await p._wvSbRun("setting on");
                expect(log.ensured, "no PDF built during the cleaning").to.equal(0);
                go();
                await cleaning;
                await flush();
                expect(log.scheduled, "a run once the cleaning has ended").to.include("after removal");
                expect(p._wvSbCanGo(), "the build goes on after it").to.equal(true);
            }
            finally { clearTimeout(p._wvSbMemoT); }
        });

        it("a run whose memo read is not kept (overtaken by a cleaning) builds nothing and runs again", async () => {
            const { p } = mk();
            const log = { ensured: 0, scheduled: [] as string[] };
            runnable(p, log);
            p._wvSbMemoLoad = async () => ({ v: 1, failed: {}, slow: {} });   // never kept
            try {
                await p._wvSbRun("test");
                expect(log.ensured, "nothing built on a memo no flush writes").to.equal(0);
                expect(log.scheduled, "read again in a new run").to.include("again");
            }
            finally { clearTimeout(p._wvSbMemoT); }
        });

        // Review of the fixes 2026-12-04: a run already in a PDF when Remove Built Data
        // starts (Zotero's own ensure, which the cleaning cannot cut) outlives it; once the
        // option is on again it went on with the memo the cleaning dropped, and its
        // time-limit skips never reached the disk. The cleaning's swap stands in here:
        // the memo dropped and a new one kept (a count after the cleaning) during the PDF.
        const outlived = async (outcome: unknown) => {
            const { p } = mk();
            const log = { ensured: 0, scheduled: [] as string[] };
            runnable(p, log);
            const fresh = { v: 1, failed: {}, slow: {} };
            p._wvSbEnsure = async () => { log.ensured++; if (log.ensured === 1) p._wvSbMemo = fresh; return outcome; };
            try {
                await p._wvSbMemoLoad();
                const old = p._wvSbMemo;
                await p._wvSbRun("test");
                return { log, old, fresh, p };
            }
            finally { clearTimeout(p._wvSbMemoT); }
        };

        it("a run that outlived the cleaning, its PDF past the time limit: stops, writes into no dropped memo, runs again", async () => {
            const { log, old, fresh } = await outlived("timeout");
            expect(log.ensured, "no further PDF on the dropped memo").to.equal(1);
            expect(old.slow, "nothing written into the dropped memo").to.deep.equal({});
            expect(fresh.slow, "nor into the new one: the new run tries it").to.deep.equal({});
            expect(log.scheduled, "read again in a new run").to.include("again");
        });

        it("a run that outlived the cleaning, its PDF built: stops before the next PDF and runs again", async () => {
            const { log } = await outlived(true);
            expect(log.ensured, "no further PDF on the dropped memo").to.equal(1);
            expect(log.scheduled, "read again in a new run").to.include("again");
        });

        it("Settings' Build checkbox: refused while the cleaning runs, and when one starts during the warning", async () => {
            const prefs = G.Zotero.Prefs;
            const set: string[] = [];
            G.Zotero.Prefs = { get: () => "", set: (k: string, v: unknown) => { set.push(k + "=" + v); } };
            try {
                const { p } = mk();
                let go: () => void = () => {};
                p._wvSbCleanList = () => new Promise((r) => { go = () => r([]); });
                Object.assign(p, {
                    _wvSbApi: () => true, _wvSbZoteroBuilds: () => false,
                    _wvSbCount: async () => ({ at: Date.now(), cands: [], queue: [], est: {} }),
                    _wvSbWarningText: () => ({ title: "", body: "", ok: "" }),
                    _wvSbPrompt: async () => true,
                });
                const cleaning = p._wvSbCleanRun();
                await flush();
                expect(await p._wvSbAskOn(null), "refused during the cleaning").to.equal(false);
                go();
                await cleaning;
                await flush();
                expect(set, "the option left off").to.deep.equal([]);
                // The cleaning starts while the warning is up.
                const { p: q } = mk();
                let go2: () => void = () => {};
                q._wvSbCleanList = () => new Promise((r) => { go2 = () => r([]); });
                Object.assign(q, {
                    _wvSbApi: () => true, _wvSbZoteroBuilds: () => false,
                    _wvSbCount: async () => ({ at: Date.now(), cands: [], queue: [], est: {} }),
                    _wvSbWarningText: () => ({ title: "", body: "", ok: "" }),
                    _wvSbPrompt: async () => { q._wvSbCleanRun(); await flush(); return true; },
                });
                expect(await q._wvSbAskOn(null), "refused: a cleaning started during the warning").to.equal(false);
                go2();
                await q._wvSbCleaning;
                await flush();
                expect(set, "the option still off").to.deep.equal([]);
            }
            finally { G.Zotero.Prefs = prefs; }
        });
    });

    // Pre-merge round 3, 2026-12-04: a Remove Built Data that starts AND ends while
    // Settings' Build counts leaves no flag behind. The count still said "has" for the
    // packs just removed, was kept as the run's fresh count, and the run skipped those
    // PDFs and counted them built until the 6-h periodic run.
    describe("Settings' Build count across a whole Remove Built Data (pre-merge round 3)", () => {
        const asking = (p: any, shown: number[], prompt?: () => Promise<boolean>) => {
            Object.assign(p, {
                _wvSbApi: () => true, _wvSbZoteroBuilds: () => false, _wvSbSchedule() {},
                _wvSbWarningText: (est: any) => { shown.push(est.pdfs); return { title: "", body: "", ok: "" }; },
                _wvSbPrompt: prompt || (async () => true),
            });
        };

        it("a cleaning run whole during the count: counted again, the count kept is the one after it", async () => {
            const prefs = G.Zotero.Prefs;
            const set: string[] = [];
            G.Zotero.Prefs = { get: () => "", set: (k: string, v: unknown) => { set.push(k + "=" + v); } };
            try {
                const { p, release } = mk();
                const shown: number[] = [];
                asking(p, shown);
                const ask = p._wvSbAskOn(null);
                await flush();
                expect(p._wvSbAsking, "the count is under way").to.equal(true);
                await p._wvSbCleanRun();
                await flush();
                release();   // the count's listing, read before the packs were removed
                expect(await ask, "Build goes on").to.equal(true);
                const kept = p._wvSbLastCount;
                expect(kept, "a count kept for the run").to.not.equal(null);
                expect(kept.cands.filter((c: any) => c.has).length, "no PDF said built after the cleaning").to.equal(0);
                expect(kept.queue.length, "every PDF to build").to.equal(3);
                expect(shown, "the warning showed the count after the cleaning").to.deep.equal([3]);
                expect(kept.gen, "stamped with the cleaning generation").to.equal(p._wvSbCleanGen);
            }
            finally { G.Zotero.Prefs = prefs; }
        });

        it("a cleaning run whole during the warning: Build refused, no count kept", async () => {
            const prefs = G.Zotero.Prefs;
            const set: string[] = [];
            G.Zotero.Prefs = { get: () => "", set: (k: string, v: unknown) => { set.push(k + "=" + v); } };
            try {
                const { p, release } = mk();
                const shown: number[] = [];
                asking(p, shown, async () => { await p._wvSbCleanRun(); await flush(); return true; });
                const ask = p._wvSbAskOn(null);
                await flush();
                release();
                expect(await ask, "refused: the costs shown are not the run's").to.equal(false);
                expect(p._wvSbLastCount || null, "no count kept").to.equal(null);
                expect(set, "the option left off").to.deep.equal([]);
            }
            finally { G.Zotero.Prefs = prefs; }
        });

        const runWith = async (count: any, gen: number) => {
            const { p } = mk();
            const log = { ensured: 0 };
            Object.assign(p, {
                _wvSbOn: () => true, _wvSbPaused: () => false, _wvSbTurn: async () => true, _wvSbWaitWhy: () => "",
                _wvSbSkipLibs: () => new Set(), _wvCbDir: () => "S/none", _wvSbBuilt() {}, _wvDlAfterBuild: async () => {}, _wvSbSleep: async () => {},
                _wvSbCbFlush() {}, _wvSbSchedule() {}, _wvSbList: async () => AFTER,
                _wvSbEnsure: async () => { log.ensured++; return true; },
            });
            p._wvSbCleanGen = gen;
            p._wvSbLastCount = count;
            try { await p._wvSbRun("setting on"); }
            finally { clearTimeout(p._wvSbMemoT); }
            return log;
        };

        it("_wvSbRun: a recent count of another cleaning generation is not taken as fresh", async () => {
            const log = await runWith({ at: Date.now(), cands: BEFORE, queue: [], est: {}, gen: 0 }, 2);
            expect(log.ensured, "the run listed again and built the PDFs whose packs were removed").to.equal(3);
        });

        it("_wvSbRun: a count without a generation is not taken as fresh", async () => {
            const log = await runWith({ at: Date.now(), cands: BEFORE, queue: [], est: {} }, 0);
            expect(log.ensured).to.equal(3);
        });

        it("_wvSbRun: a recent count of this generation is still the run's own", async () => {
            const log = await runWith({ at: Date.now(), cands: BEFORE, queue: [], est: {}, gen: 2 }, 2);
            expect(log.ensured, "the count says every PDF is built").to.equal(0);
        });

        it("Remove Built Data's button is busy, and its ask refused, while Build counts or warns", async () => {
            const { p } = mk();
            let measured = 0;
            p._wvSbCleanMeasure = async () => { measured++; return null; };
            expect(p._wvSbCleanL10n().busy, "free before").to.equal(false);
            p._wvSbAsking = true;
            expect(p._wvSbCleanL10n().busy, "busy during Build's count").to.equal(true);
            expect(await p._wvSbCleanAsk(null), "the cleaning is not asked for").to.equal(null);
            expect(measured, "nothing measured").to.equal(0);
            p._wvSbAsking = false;
        });
    });
});
