// The harness's "rerun alone" (test/000-helpers.spec.js) runs in the root's "after all" hook, when every
// suite has ended -- and Mocha deletes each hook's and test's function when its suite ends
// (cleanReferencesAfterRun, on by default: mocha/lib/suite.js cleanReferences). Every rerun failed at its
// first hook, "can't access property "call", fn is undefined" (family 7, 8 Dec: cited-by, list-filter,
// hidden-collections), so no failure under load was ever rerun. zz-load-guard.spec.js reruns a suite that
// has not run yet (Mocha runs a suite's own tests before its child suites), so it never met the case.
// Here the rerun comes after the suite ended, as in a run.
describe("Weavero — test harness: rerun alone after its suite ended", function () {
    /** @type {string[]} */
    const order = [];
    /** @type {any} */
    let target = null;
    /** @type {any} */
    let target2 = null;
    const L = () => /** @type {any} */ (wvT).load;

    describe("a suite that ends first", function () {
        before(function () { order.push("before"); });
        beforeEach(function () { order.push("beforeEach"); });
        afterEach(function () { order.push("afterEach"); });
        after(function () { order.push("after"); });
        target = it("the test to rerun", function () { order.push("test"); });
        it("its failure under load would keep its functions for the rerun", function () {
            // What recordFailure does for a test that fails under load (the last test below checks it does).
            if (typeof L().keepForRerun === "function") L().keepForRerun(target);
        });
    });

    describe("later, the suite over", function () {
        it("Mocha has cleaned the ended suite's references -- the case every rerun meets", function () {
            assert.isUndefined(target.parent._beforeAll[0].fn, "the ended suite's before-all function deleted");
        });

        it("rerun alone runs its before, beforeEach, the test, afterEach, after -- and passes", async function () {
            this.timeout(60000);
            order.length = 0;
            const res = await L().rerunAlone(target);
            assert.isTrue(res.passed, "rerun: " + res.step + " :: " + String(res.error && (res.error.message || res.error)));
            assert.deepEqual(order, ["before", "beforeEach", "test", "afterEach", "after"]);
        });

        it("a test that fails under load keeps its functions: recordFailure calls keepForRerun", function () {
            assert.include(String(L().recordFailure), "keepForRerun(", "recordFailure keeps the failed test's functions");
        });
    });

    // The weekly second pass (WV_TEST_SECOND_PASS=1): a spec that keeps something of its first pass is red in it.
    describe("a suite whose list is never emptied", function () {
        /** @type {number[]} */
        const kept = [];
        /** @type {any[]} */
        const cases = [];
        before(function () { kept.push(1); });
        cases.push(it("its first case sees what the first pass left", function () { assert.lengthOf(kept, 1); }));
        cases.push(it("its second case does not look", function () {}));
        after(function () { for (const t of cases) L().keepForRerun(t); target2 = cases; });
    });

    describe("the second pass", function () {
        it("lists the case that keeps something, not the other, and leaves the run's counts", async function () {
            this.timeout(60000);
            const was = L().reporterCounts();
            const r = await L().secondPass([target2[0].parent], (t) => target2.includes(t));
            assert.strictEqual(r.cases, 2);
            assert.deepEqual(r.reds.map((x) => [x.title.split(" ").slice(-9).join(" "), x.step]), [["its first case sees what the first pass left", "the test"]]);
            assert.deepEqual(L().reporterCounts(), was, "the counts of the run");
        });
    });
});
