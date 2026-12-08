/* global describe, it, before, after, beforeEach, afterEach, assert, Services, PathUtils, IOUtils */

// Guard of the suite's load machinery (test/000-helpers.spec.js, "a loaded machine"; MJT 2026-11-30, after
// the dev.118 Zotero 11 leg ended at test 392 of ~2,835 on a root hook's 10-s timeout while the machine
// was loaded): a synthetic stall -- the main thread kept busy for seconds, as a loaded machine stalls the
// runner's Zotero -- and the run goes on. Budgets stretch by the measured lag (Mocha's timer and its end
// check, waitFor, sleep), a slow cleanup is waited for, a failing root each-hook does not end the run, a
// failure carries its lag, a test reruns alone with its hooks, the pause flag holds the run.
//
// It stalls Zotero for ~20 s in all, on purpose, so it runs only when asked: named in WV_TEST_ENTRIES (a
// targeted run) or with WV_TEST_LOAD_GUARD set. The full suite, the merge tier (scripts/fast-specs.mjs
// leaves out a spec that reads WV_TEST_ENTRIES) and CI leave it pending (PENDING_ALLOWLIST, 000-helpers).
//   WV_TEST_ENTRIES=test/zz-load-guard.spec.js npm test -- --exit-on-finish

/** Keep the main thread busy for `ms`: what a loaded machine does to the runner. */
const busy = (ms) => {
    const end = performance.now() + ms;
    while (performance.now() < end) { /* stall on purpose */ }
};

describe("Weavero — test harness under load", function () {
    /** @type {any} */
    let L = null;
    const MochaNS = /** @type {any} */ (globalThis).Mocha;

    before(function () {
        let asked = false;
        try {
            asked = Services.env.exists("WV_TEST_LOAD_GUARD") || /zz-load-guard/.test(Services.env.get("WV_TEST_ENTRIES") || "");
        } catch (e) {}
        // A guard run on purpose: the full suite and CI leave it pending (PENDING_ALLOWLIST, 000-helpers).
        if (!asked) this.skip();
        L = wvT.load;
        if (!L || !L.lag || typeof L.rerunAlone !== "function") wvT.absent("wvT.load (000-helpers)");
    });

    describe("budgets count healthy time", function () {
        it("the heartbeat measures a synchronous stall", function () {
            const l0 = L.lag.total(), t0 = L.lag.now();
            busy(1500);
            assert.isAtLeast(L.lag.total() - l0, 1000, "lag seen during a 1.5 s stall");
            assert.isAtLeast(L.lag.maxStall(t0), 1000, "the stall is the longest one since it began");
        });

        it("a synchronous test that stalls 5 s passes its 2 s budget", function () {
            this.timeout(2000);
            busy(5000);
        });

        it("the stretch is on record, with its lag", function () {
            const rec = L.stats.stretched.find((s) => /stalls 5 s passes its 2 s budget/.test(s.title));
            assert.ok(rec, "logged and counted: " + JSON.stringify(L.stats.stretched.map((s) => s.title)));
            assert.isAtLeast(rec.took, 4500);
            assert.isAtLeast(rec.lag, 2500);
        });

        it("an async test that stalls 5 s mid-way passes its 2 s budget (the timer re-arms)", async function () {
            this.timeout(2000);
            await wvT.sleep(20);
            busy(5000);
            await wvT.sleep(20);
        });

        it("waitFor: a 1 s wait that loses 3 s to a stall still gets its own second", async function () {
            this.timeout(20000);
            const t0 = L.lag.now();
            const p = wvT.waitFor(() => false, 1000, 50);
            busy(3000);
            const v = await p;
            const took = L.lag.now() - t0;
            assert.isNull(v);
            assert.isAtLeast(took, 3500, "the stalled 3 s did not count against the 1 s budget");
            assert.isBelow(took, 9000, "capped: at most 4 x the budget");
        });

        it("sleep: a 1 s sleep that loses 2 s to a stall still sleeps its own second", async function () {
            this.timeout(20000);
            const t0 = L.lag.now();
            const p = wvT.sleep(1000);
            busy(2000);
            await p;
            assert.isAtLeast(L.lag.now() - t0, 2500);
        });
    });

    describe("a slow cleanup on a loaded machine is waited for", function () {
        it("a test with a slow cleanup after it", function () {});
        after(async function () {
            this.timeout(1000);
            await wvT.sleep(10);
            busy(3000);   // the machine loses 3 s: the budget stretches to ~3.75 s, and the grace opens
            // fixed-wait: 3 s more of real time, past the stretched budget -- the case under test.
            await new Promise((r) => setTimeout(r, 3000));
        });
    });

    describe("a slow cleanup: the record", function () {
        it("the cleanup finished after its stretched budget, is on record, and failed nothing", function () {
            const rec = L.stats.slowCleanups.find((s) => /a slow cleanup on a loaded machine is waited for/.test(s.title));
            assert.ok(rec, "logged and counted: " + JSON.stringify(L.stats.slowCleanups.map((s) => s.title)));
            assert.isAtLeast(rec.took, 5500);
            assert.isAtLeast(rec.lag, L.LOAD_LAG_MS);
        });

        it("on a calm machine a slow cleanup still fails at its budget (no grace)", async function () {
            this.timeout(10000);
            const suite = new MochaNS.Suite("wv-load-guard calm", new MochaNS.Context(), false);
            // fixed-wait: 800 ms of real time, no stall, past the hook's 300 ms budget -- the case under test.
            const h = new MochaNS.Hook("\"after all\" hook: wv-load-guard calm", () => new Promise((r) => setTimeout(r, 800)));
            h.parent = suite;
            h.ctx = suite.ctx;
            h.timeout(300);
            assert.isTrue(L.isCleanupHook(h));
            const t0 = L.lag.now();
            const err = /** @type {any} */ (await new Promise((res) => h.run((e) => res(e))));
            assert.ok(err, "it failed");
            assert.match(String(err.message), /Timeout of 300ms exceeded/);
            assert.isBelow(L.lag.now() - t0, 700, "at its budget, not after a grace");
        });
    });

    describe("Mocha's own timer rules kept", function () {
        it("this.timeout(0) still leaves a timer armed, so a later this.timeout(N) re-arms", async function () {
            // Async on purpose: Mocha arms a test's timer (resetTimeout) only for an async test, once its
            // function has returned its promise -- a synchronous test never has one (Mocha 12 callFn).
            this.timeout(0);
            await null;
            assert.ok(/** @type {any} */ (this.test).timer, "a timer is armed with timeouts off");
            this.timeout(5000);
            assert.ok(/** @type {any} */ (this.test).timer, "and re-armed with a budget");
        });
    });

    describe("a root each-hook never ends the run", function () {
        /** A hook as Mocha builds a root one: parent = a root suite. */
        const rootHook = (title, fn, ms) => {
            const root = new MochaNS.Suite("", new MochaNS.Context(), true);
            const h = new MochaNS.Hook(title, fn);
            h.parent = root;
            h.ctx = root.ctx;
            h.timeout(ms);
            return h;
        };
        const runHook = (h) => new Promise((res) => h.run((err) => res(err)));
        let dirty0 = null, n0 = 0;
        beforeEach(function () { dirty0 = L.stats.dirtyNext; n0 = L.stats.rootHookFailures.length; });
        afterEach(function () {
            // The guard's own records out of the run's figures: they are not the run's hooks.
            L.stats.rootHookFailures.splice(n0);
            L.stats.dirtyNext = dirty0;
        });

        it("one that throws: no error reaches Mocha, the failure is counted and the next file marked dirty", async function () {
            const h = rootHook("\"after each\" hook: wv-load-guard", function () { throw new Error("wv-load-guard: a root hook's own failure"); }, 2000);
            assert.isTrue(L.isRootEachHook(h));
            const err = await runHook(h);
            assert.notOk(err, "the error stops at the root hook");
            assert.lengthOf(L.stats.rootHookFailures, n0 + 1);
            assert.match(L.stats.rootHookFailures[n0].error, /a root hook's own failure/);
            assert.match(String(L.stats.dirtyNext || ""), /a root hook's own failure|wv-load-guard/);
        });

        it("one that times out: no error reaches Mocha either", async function () {
            this.timeout(10000);
            const h = rootHook("\"before each\" hook: wv-load-guard", function () { return new Promise(() => {}); }, 300);
            const err = await runHook(h);
            assert.notOk(err);
            assert.match(L.stats.rootHookFailures[n0].error, /Timeout of 300ms exceeded/);
        });

        it("a spec file's own hook still fails as before", async function () {
            // A suite of a spec file: not the root.
            const suite = new MochaNS.Suite("wv-load-guard", new MochaNS.Context(), false);
            const h = new MochaNS.Hook("\"before each\" hook: wv-load-guard", function () { throw new Error("wv-load-guard: a spec hook"); });
            h.parent = suite;
            h.ctx = suite.ctx;
            assert.isFalse(L.isRootEachHook(h));
            const err = /** @type {any} */ (await runHook(h));
            assert.ok(err, "a spec file's hook keeps Mocha's rule");
            assert.match(String(err.message), /a spec hook/);
        });
    });

    describe("a failure says its lag", function () {
        it("a test that failed after a 3 s stall is UNDER LOAD; one with no stall is not", function () {
            const now = L.lag.now(), total = L.lag.total();
            const fake = (title, lagMs) => ({ type: "test", title, fullTitle: () => title, _wvBeginT: now - 4000, _wvBeginL: total - lagMs });
            const n = L.stats.failures.length;
            try {
                const a = L.recordFailure(fake("wv-load-guard loaded", 3000));
                const b = L.recordFailure(fake("wv-load-guard calm", 100));
                assert.isTrue(a.underLoad);
                assert.isAtLeast(a.lag, 3000);
                assert.isFalse(b.underLoad);
                assert.strictEqual(a.kind, "test");
            }
            finally {
                // Not the run's failures: out of the rerun list and the closing line.
                L.stats.failures.splice(n);
            }
        });
    });

    describe("rerun alone", function () {
        const order = [];
        let failAlone = false;
        /** @type {any} */
        let target = null, failing = null;
        describe("the suite of the tests to rerun", function () {
            before(function () { order.push("before"); });
            beforeEach(function () { order.push("beforeEach"); });
            afterEach(function () { order.push("afterEach"); });
            after(function () { order.push("after"); });
            target = it("the test to rerun", function () { order.push("test"); });
            failing = it("a test that passes in the run and fails alone", function () {
                if (failAlone) throw new Error("wv-load-guard: fails alone too");
            });
        });

        it("runs its suite's before, beforeEach, the test, afterEach, after -- and passes", async function () {
            this.timeout(60000);
            order.length = 0;
            const res = await L.rerunAlone(target);
            assert.isTrue(res.passed, String(res.error));
            assert.deepEqual(order, ["before", "beforeEach", "test", "afterEach", "after"]);
        });

        it("a test that fails alone too: failed, with the step, and its hooks still run", async function () {
            this.timeout(60000);
            order.length = 0;
            failAlone = true;
            try {
                const res = await L.rerunAlone(failing);
                assert.isFalse(res.passed);
                assert.strictEqual(res.step, "the test");
                assert.match(String(res.error && res.error.message), /fails alone too/);
                assert.deepEqual(order, ["before", "beforeEach", "afterEach", "after"]);
            }
            finally { failAlone = false; }
        });

        it("a rerun that passes takes ONE failure off the reporter's count (the exit code), even reported twice", async function () {
            this.timeout(60000);
            const c0 = L.reporterCounts();
            if (!c0) wvT.absent("the scaffold reporter's counters (mocha-setup.js `passed` / `failed`)");
            const reruns0 = L.stats.reruns.length;
            // As if the run had counted this test failed under load -- and Mocha had reported it twice.
            L.reporterCounts({ failed: 1 });
            const rec = { title: target.fullTitle(), kind: "test", lag: 3000, stall: 3000, underLoad: true, runnable: target };
            try {
                await L.rerunFailures([rec, Object.assign({}, rec)]);
                const c1 = L.reporterCounts();
                assert.strictEqual(c1.failed, c0.failed, "the one failure taken off, once");
                assert.strictEqual(c1.passed, c0.passed + 1, "counted as passed");
                assert.lengthOf(L.stats.reruns, reruns0 + 1, "rerun once");
                assert.strictEqual(L.stats.reruns[reruns0].verdict, "passed alone");
            }
            finally {
                // The guard's own bump out of the run's counts and figures.
                const c = L.reporterCounts();
                L.reporterCounts({ failed: c0.failed - c.failed, passed: c0.passed - c.passed });
                L.stats.reruns.splice(reruns0);
            }
        });
    });

    describe("the pause flag", function () {
        it("a fresh flag holds the run until it is gone; a stale one (a dead gate) does not", async function () {
            this.timeout(60000);
            const flag = PathUtils.join(PathUtils.tempDir, "wv-load-guard-" + Date.now() + ".pause");
            await IOUtils.writeUTF8(flag, "guard");
            const paused0 = L.stats.pausedMs, pauses0 = L.stats.pauses;
            try {
                setTimeout(() => { IOUtils.remove(flag).catch(() => {}); }, 1500);
                const ms = await L.pauseWhileFlagged("the guard", flag);
                assert.isAtLeast(ms, 1400, "held while the flag was up");
                await IOUtils.writeUTF8(flag, "guard");
                await /** @type {any} */ (IOUtils).setModificationTime(flag, Date.now() - L.PAUSE_STALE_MS - 60000);
                assert.strictEqual(await L.pauseWhileFlagged("the guard", flag), 0, "a stale flag is ignored");
            }
            finally {
                await IOUtils.remove(flag).catch(() => {});
                // Not the run's pauses.
                L.stats.pausedMs = paused0;
                L.stats.pauses = pauses0;
            }
        });
    });
});
