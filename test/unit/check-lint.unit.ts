// Node-tier tests for scripts/check-lint-lib.mjs -- the per-file, per-rule ratchet behind
// `npm run check:lint` (`npm run test:unit`, no Zotero).
import { expect } from "chai";
import { tally, compare, raisedRules, raisedFiles, updateDecision, countDirectives, countFixedWaits, DIRECTIVE_RULE, UNUSED_DIRECTIVE_RULE, FIXED_WAIT_RULE } from "../../scripts/check-lint-lib.mjs";

const D = (filename: string, code: string) => ({ filename, code });

describe("check-lint — tally()", () => {
    it("counts per file and rule, posix paths", () => {
        const t = tally([D("src\\a.ts", "eslint(no-debugger)"), D("src/a.ts", "eslint(no-debugger)"), D("./src/b.ts", "typescript(no-floating-promises)")]);
        expect(t.total).to.equal(3);
        expect(t.files).to.deep.equal({ "src/a.ts": { "eslint(no-debugger)": 2 }, "src/b.ts": { "typescript(no-floating-promises)": 1 } });
        expect(t.rules).to.deep.equal({ "eslint(no-debugger)": 2, "typescript(no-floating-promises)": 1 });
    });
});

describe("check-lint — compare()", () => {
    const base = tally([D("src/a.ts", "typescript(no-floating-promises)"), D("src/a.ts", "eslint(no-unused-vars)")]);

    it("flags a file whose count for a rule went up, even when the total stayed", () => {
        const now = tally([D("src/a.ts", "typescript(no-floating-promises)"), D("src/a.ts", "typescript(no-floating-promises)")]);
        const c = compare(base, now);
        expect(c.up).to.have.length(1);
        expect(c.up[0]).to.contain("src/a.ts  typescript(no-floating-promises): 1 -> 2 (+1)");
        expect(c.down[0]).to.contain("eslint(no-unused-vars): 1 -> 0 (-1)");
    });

    it("counts a new file from 0", () => {
        const now = tally([D("src/a.ts", "typescript(no-floating-promises)"), D("src/a.ts", "eslint(no-unused-vars)"), D("src/new.ts", "eslint(no-debugger)")]);
        expect(compare(base, now).up).to.deep.equal(["  src/new.ts  eslint(no-debugger): 0 -> 1 (+1)"]);
    });

    it("says the type-aware backend did not run when its findings vanish all at once", () => {
        expect(compare(base, tally([D("src/a.ts", "eslint(no-unused-vars)")])).backendMissing).to.equal(true);
        expect(compare(base, base).backendMissing).to.equal(false);
    });
});

describe("check-lint — raisedRules()", () => {
    it("refuses a raise of a known rule, accepts a rule new to the baseline", () => {
        const base = tally([D("src/a.ts", "eslint(no-debugger)")]);
        const now = tally([D("src/a.ts", "eslint(no-debugger)"), D("src/b.ts", "eslint(no-debugger)"), D("src/b.ts", "typescript(await-thenable)")]);
        expect(raisedRules(base, now)).to.deep.equal(["eslint(no-debugger): 1 -> 2"]);
    });
});

describe("check-lint — disable directives", () => {
    it("counts oxlint/eslint disable comments, not enables or prose", () => {
        const text = [
            "// oxlint-disable-next-line typescript/no-floating-promises",
            "p.then(() => {}); // eslint-disable-line no-debugger",
            "/* eslint-disable */",
            "/* eslint-enable */",
            "const s = \"oxlint-disable\";",
            "// oxlint-disabled is not a directive",
        ].join("\n");
        expect(countDirectives(text)).to.equal(3);
    });

    it("tallies directives per file as a pseudo-rule, and Oxlint's unused-directive report as another", () => {
        const t = tally([{ filename: "src/a.ts", message: "Unused oxlint-disable directive (no problems were reported)." }], { "src/a.ts": 2, "src/b.ts": 0 });
        expect(t.files).to.deep.equal({ "src/a.ts": { [DIRECTIVE_RULE]: 2, [UNUSED_DIRECTIVE_RULE]: 1 } });
        expect(t.total).to.equal(3);
    });

    it("makes an added directive an increase, like a new finding", () => {
        const base = tally([], { "src/a.ts": 1 });
        const now = tally([], { "src/a.ts": 1, "src/b.ts": 1 });
        expect(compare(base, now).up).to.deep.equal([`  src/b.ts  ${DIRECTIVE_RULE}: 0 -> 1 (+1)`]);
        expect(updateDecision(base, now).action).to.equal("refuse-raise");
    });
});

describe("check-lint — fixed waits in test/ (countFixedWaits)", () => {
    // [source line(s), count]: one row per case.
    const cases: Array<[string, number]> = [
        ["await wvT.sleep(300);", 1],
        ["await sleep(100);", 1],
        ["await sleep(99);", 0],                                   // under 100 ms: a yield, not a wait
        ["await Zotero.Promise.delay(1_500);", 1],
        ["await new Promise((r) => setTimeout(r, 400));", 1],
        ["await new Promise(resolve => win.setTimeout(resolve, 2000));", 1],
        ["setTimeout(() => done(), 500);", 0],                     // a scheduled callback, not a wait
        ["await wvT.sleep(ms);", 0],                               // not a literal: unknown
        ["await wvT.sleep(300); // fixed-wait: the debounce under test is 250 ms", 0],
        ["// fixed-wait: the case under test is the time itself\nawait wvT.sleep(3000);", 0],
        ["// fixed-wait: one line above only\n\nawait wvT.sleep(3000);", 1],
        ["await wvT.sleep(300); // fixed-wait: about this line\nawait wvT.sleep(400);", 1],   // a trailing comment above justifies its own line only
        ["  /* fixed-wait: a block comment above */\n  await wvT.sleep(400);", 0],
        ["// a comment that says sleep(500) is prose", 0],
        [" * wvT.sleep(500) in a JSDoc line", 0],
        ["await wvT.sleep(200); await wvT.sleep(300);", 2],
    ];
    for (const [src, n] of cases) {
        it(`${JSON.stringify(src)} -> ${n}`, () => expect(countFixedWaits(src)).to.equal(n));
    }

    it("tallies them per test file as a pseudo-rule, so a new one is an increase", () => {
        const base = tally([], {}, { "test/a.spec.js": 2 });
        expect(base.files).to.deep.equal({ "test/a.spec.js": { [FIXED_WAIT_RULE]: 2 } });
        const now = tally([], {}, { "test/a.spec.js": 2, "test/b.spec.js": 1 });
        expect(compare(base, now).up).to.deep.equal([`  test/b.spec.js  ${FIXED_WAIT_RULE}: 0 -> 1 (+1)`]);
        expect(updateDecision(base, now).action).to.equal("refuse-raise");
    });
});

describe("check-lint — updateDecision()", () => {
    const FP = "typescript(no-floating-promises)";
    const base = tally([D("src/a.ts", FP), D("src/b.ts", "eslint(no-debugger)")]);
    const moved = tally([D("src/b.ts", FP), D("src/b.ts", "eslint(no-debugger)")]);

    it("refuses a per-file rise with every total unchanged (a fix here paying for a finding there)", () => {
        expect(raisedFiles(base, moved)).to.deep.equal([`  src/b.ts  ${FP}: 0 -> 1 (+1)`]);
        expect(updateDecision(base, moved).action).to.equal("refuse-move");
    });

    it("accepts it with --allow-move, not with --allow-raise (no raise to record)", () => {
        expect(updateDecision(base, moved, { allowMove: true }).action).to.equal("write");
        expect(updateDecision(base, moved, { allowRaise: true }).action).to.equal("refuse-move");
    });

    it("refuses a total rise even with --allow-move; --allow-raise turns it into a recorded raise", () => {
        const now = tally([D("src/a.ts", FP), D("src/b.ts", FP), D("src/b.ts", "eslint(no-debugger)")]);
        expect(updateDecision(base, now, { allowMove: true }).action).to.equal("refuse-raise");
        const d = updateDecision(base, now, { allowRaise: true });
        expect(d.action).to.equal("raise");
        expect(d.rules).to.deep.equal([`${FP}: 1 -> 2`]);
    });

    it("with --allow-raise, records a rule new to the baseline as a raise (its first count, with the reason)", () => {
        const now = tally([D("src/a.ts", FP), D("src/b.ts", "eslint(no-debugger)")], {}, { "test/x.spec.js": 3 });
        const d = updateDecision(base, now, { allowRaise: true });
        expect(d.action).to.equal("raise");
        expect(d.rules).to.deep.equal([`${FIXED_WAIT_RULE}: 0 -> 3`]);
        expect(updateDecision(base, now).action).to.equal("write");
    });

    it("writes a lowered baseline and a rule new to the baseline without any flag", () => {
        expect(updateDecision(base, tally([D("src/b.ts", "eslint(no-debugger)")])).action).to.equal("write");
        expect(updateDecision(base, tally([D("src/a.ts", FP), D("src/b.ts", "eslint(no-debugger)"), D("src/c.ts", "typescript(await-thenable)")])).action).to.equal("write");
    });
});
