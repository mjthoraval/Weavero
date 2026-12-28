// Node-tier tests for scripts/test-diff-lib.mjs -- the parser behind `npm run test:diff`, which lists
// removed or weakened tests in a merge report (`npm run test:unit`, no Zotero).
import { expect } from "chai";
import { parseDiff, findings, report, blockOf, timeoutsOf } from "../../scripts/test-diff-lib.mjs";

/** A `git diff --unified=0` of one file, from hunks given as [oldStart, newStart, lines]. */
function diff(path: string, hunks: [number, number, string[]][], mode = ""): string {
    const out = [`diff --git a/${path} b/${path}`];
    if (mode) out.push(mode);
    out.push(`--- a/${path}`, `+++ b/${path}`);
    for (const [o, n, lines] of hunks) out.push(`@@ -${o},1 +${n},1 @@`, ...lines);
    return out.join("\n");
}

const kinds = (text: string) => findings(parseDiff(text)).map((x: { kind: string }) => x.kind);

describe("test-diff — blockOf() / timeoutsOf()", () => {
    it("reads the kind and title of a test or suite line", () => {
        expect(blockOf(`  it("opens a tab", async function () {`)).to.deep.equal({ kind: "it", title: "opens a tab" });
        expect(blockOf(`describe.only('Filter', () => {`)).to.deep.equal({ kind: "describe", title: "Filter" });
        expect(blockOf(`  // it("commented out")`)).to.equal(null);
        expect(blockOf(`  const it = 3;`)).to.equal(null);
    });

    it("reads mocha timeouts, underscores allowed", () => {
        expect(timeoutsOf(`this.timeout(60_000);`)).to.deep.equal([{ ms: 60000, expr: "60_000" }]);
        expect(timeoutsOf(`await wvT.waitFor(f, { timeout: 5000 })`)).to.deep.equal([{ ms: 5000, expr: "5000" }]);
        expect(timeoutsOf(`// this.timeout(1)`)).to.deep.equal([]);
    });

    it("reads 0 as no timeout at all, and keeps an expression argument as such", () => {
        expect(timeoutsOf(`this.timeout(0);`)).to.deep.equal([{ ms: Infinity, expr: "0" }]);
        expect(timeoutsOf(`this.timeout(10 * 90000);`)).to.deep.equal([{ ms: null, expr: "10 * 90000" }]);
        expect(timeoutsOf(`const t = this.timeout();`)).to.deep.equal([]);
        expect(timeoutsOf("expect(timeoutsOf(`this.timeout(0);`)).to.equal(1);")).to.deep.equal([]);
    });

    it("reads xit/xdescribe as the test they disable", () => {
        expect(blockOf(`  xit("opens a tab", () => {`)).to.deep.equal({ kind: "it", title: "opens a tab" });
        expect(blockOf(`xdescribe("Filter", () => {`)).to.deep.equal({ kind: "describe", title: "Filter" });
    });
});

describe("test-diff — findings()", () => {
    it("lists a removed test, a removed assertion, an added skip and a raised timeout", () => {
        const text = diff("test/a.spec.js", [
            [10, 10, [`-  it("keeps the pin", async function () {`]],
            [20, 19, [`-    assert.strictEqual(n, 3, "three rows");`]],
            [30, 28, [`+  it.skip("flaky", () => {});`]],
            [40, 40, [`-    this.timeout(20000);`, `+    this.timeout(90000);`]],
        ]);
        expect(kinds(text)).to.deep.equal(["test removed", "assert removed/changed", "skip/only added", "timeout raised"]);
    });

    it("does not list a move: same title or same assertion added back elsewhere, even in another file", () => {
        const text = [
            diff("test/a.spec.js", [[10, 10, [`-  it("keeps the pin", () => {`, `-    assert.isTrue(ok);`]]]),
            diff("test/b.spec.js", [[5, 5, [`+    it("keeps the pin", () => {`, `+        assert.isTrue(ok);`]]]),
        ].join("\n");
        expect(kinds(text)).to.deep.equal([]);
    });

    it("lists a changed assertion (the old text is not added back)", () => {
        const text = diff("test/a.spec.js", [[7, 7, [`-  assert.strictEqual(a, b);`, `+  assert.ok(a);`]]]);
        expect(kinds(text)).to.deep.equal(["assert removed/changed"]);
    });

    it("sums a deleted test file into one row", () => {
        const text = diff("test/gone.spec.js", [[1, 0, [`-describe("Gone", () => {`, `-  it("one", () => {`, `-    expect(1).to.equal(1);`, `-  });`, `-});`]]], "deleted file mode 100644");
        const list = findings(parseDiff(text));
        expect(list).to.have.length(1);
        expect(list[0]).to.include({ kind: "file removed", file: "test/gone.spec.js", detail: "1 tests, 1 assertion lines" });
    });

    it("ignores files outside test/ and comment lines", () => {
        const text = [
            diff("src/lib/a.ts", [[3, 3, [`-  it("not a test", () => {`]]]),
            diff("test/a.spec.js", [[3, 3, [`-  // assert.isTrue(old)`, `+  // it.skip("noted")`]]]),
        ].join("\n");
        expect(kinds(text)).to.deep.equal([]);
    });

    it("ignores .skip/.only and assertions inside string literals (messages, fixtures)", () => {
        const text = diff("test/a.spec.js", [[3, 3, [`-  log("assert.ok(x) was here");`, `+  const fixture = "it.skip('x')";`, `+  if (old) this.skip();`]]]);
        expect(kinds(text)).to.deep.equal(["skip/only added"]);
    });

    it("lists a timeout switched off with 0, and one changed to an expression", () => {
        const text = diff("test/a.spec.js", [
            [10, 10, [`-    this.timeout(120000);`, `+    this.timeout(0);`]],
            [20, 20, [`-    this.timeout(90000);`, `+    this.timeout(10 * 90000);`]],
            [30, 30, [`+    this.timeout(LONG);`]],
        ]);
        const list = findings(parseDiff(text));
        expect(list.map((x: { kind: string; detail: string }) => [x.kind, x.detail])).to.deep.equal([
            ["timeout raised", "120000 ms -> 0 (no timeout)"],
            ["timeout changed (expression)", "90000 ms -> .timeout(10 * 90000)"],
            ["timeout changed (expression)", ".timeout(LONG)"],
        ]);
    });

    it("does not let a common assertion added in an unrelated file hide its removal", () => {
        const text = [
            diff("test/backups.spec.js", [[10, 10, [`-    assert.deepEqual(bad, []);`]]]),
            diff("test/bookmarks-pane.spec.js", [[5, 5, [`+    assert.deepEqual(bad, []);`]]]),
        ].join("\n");
        expect(kinds(text)).to.deep.equal(["assert removed/changed"]);
    });

    it("counts occurrences: two removals, one added back, is one row", () => {
        const text = diff("test/a.spec.js", [[10, 10, [`-    assert.isTrue(ok);`, `-    assert.isTrue(ok);`, `+    assert.isTrue(ok);`]]]);
        expect(kinds(text)).to.deep.equal(["assert removed/changed"]);
    });

    it("reports it -> xit once, as a skip", () => {
        const text = diff("test/a.spec.js", [[10, 10, [`-  it("keeps the pin", () => {`, `+  xit("keeps the pin", () => {`]]]);
        expect(kinds(text)).to.deep.equal(["skip/only added"]);
    });

    it("lists an early return added to an existing test file, not a moved one", () => {
        expect(kinds(diff("test/a.spec.js", [[10, 10, [`+    if (!wv) return;`]]]))).to.deep.equal(["early return added"]);
        expect(kinds(diff("test/a.spec.js", [[10, 12, [`-    if (!wv) return;`, `+      if (!wv) return;`]]]))).to.deep.equal([]);
        expect(kinds(diff("test/n.spec.js", [[0, 1, [`+    if (!wv) return;`]]], "new file mode 100644"))).to.deep.equal([]);
    });

    it("does not call a timeout in a new file 'added'", () => {
        const text = diff("test/new.spec.js", [[0, 1, [`+  this.timeout(30000);`]]], "new file mode 100644");
        expect(kinds(text)).to.deep.equal([]);
    });
});

describe("test-diff — a weakened test that hides from a line-by-line reading", () => {
    const one = (...lines: string[]) => kinds(diff("test/a.spec.js", [[10, 10, lines]]));

    it("sees a skip behind a closed comment, a lone CR or U+2028, or a line that starts with ++", () => {
        expect(one(`+  /* flaky */ it.skip("a", () => {`)).to.deep.equal(["skip/only added"]);
        expect(one(`+   */ it.skip("a", () => {`)).to.deep.equal(["comment opened/closed", "skip/only added"]);
        expect(one(`+  // a note\r  it.skip("a", () => {`)).to.deep.equal(["skip/only added"]);
        expect(one(`+  // a note\u2028  it.skip("a", () => {`)).to.deep.equal(["skip/only added"]);
        expect(one(`+++ n; it.skip("a", () => {`)).to.deep.equal(["skip/only added"]);
    });

    it("sees the other spellings of a skip, and an early return of undefined", () => {
        for (const l of [`describe["skip"]("a", () => {`, `const t = it.skip;`, `it . only("a", () => {`, `ctx.skip();`, `if (false) {`]) {
            expect(one("+" + l), l).to.deep.equal(["skip/only added"]);
        }
        expect(one(`+    return undefined;`)).to.deep.equal(["early return added"]);
        expect(one(`+    log("a // b"); return;`)).to.deep.equal(["early return added"]);
    });

    it("sees a skip that a quote in a regex hides, by the test it switches off", () => {
        expect(one(`-  it("keeps the pin", () => {`, `+  /"/.test(x); it.skip("keeps the pin", () => {`)).to.contain("skip/only added");
    });

    it("lists an opener that no longer opens the test's body, not one made async", () => {
        for (const l of [`it("a"); (() => {`, `it("a", () => {}); (() => {`, `it("a", null && (() => {`]) {
            expect(one(`-  it("a", () => {`, "+  " + l), l).to.deep.equal(["test opener changed"]);
        }
        expect(one(`-  it("a", () => {`, `+  it("a", async function () {`)).to.deep.equal([]);
        expect(one(`-  it("a", () => { expect(1).to.equal(1); });`, `+  it("a", () => { expect(1).to.equal(1); }); // one`)).to.deep.equal([]);
    });

    it("lists a comment opened or closed around lines that stay, not an edited comment", () => {
        expect(one(`+  /*`)).to.deep.equal(["comment opened/closed"]);
        expect(one(`-   */`)).to.deep.equal(["comment opened/closed"]);
        expect(one(`-  /** The pin,`, `+  /** The pin (kept),`)).to.deep.equal([]);
        expect(one(`+  /* a note`, `+   * in two lines */`)).to.deep.equal([]);
        expect(one(`+  const g = "test/**";`)).to.deep.equal([]);
    });

    it("lists a test file that ends the whole run: mocha then reports a success", () => {
        const text = (path: string) => diff(path, [[0, 1, [`+process.exit(0);`]]], "new file mode 100644");
        expect(kinds(text("test/unit/a.unit.ts"))).to.deep.equal(["ends the run"]);
        expect(kinds(text("test/upgrade/run.mjs"))).to.deep.equal([]);
    });

    it("lists a test moved to a file that no run picks up", () => {
        const text = (to: string) => [
            diff("test/a.spec.js", [[10, 10, [`-  it("keeps the pin", () => {`]]]),
            diff(to, [[5, 5, [`+    it("keeps the pin", () => {`]]]),
        ].join("\n");
        expect(kinds(text("test/live/a.js"))).to.deep.equal(["test removed"]);
        expect(kinds(text("test/unit/a.unit.ts"))).to.deep.equal([]);
    });
});

describe("test-diff — report()", () => {
    it("says so when nothing is listed", () => {
        expect(report("devline...HEAD", [], 2)).to.equal("test-diff devline...HEAD: 2 test files touched; no removed or weakened tests.");
    });

    it("orders the heaviest kinds first and caps the rows", () => {
        const list = [
            { kind: "assert removed/changed", file: "test/a.spec.js", line: 3, detail: "assert.ok(x)" },
            { kind: "test removed", file: "test/b.spec.js", line: 9, detail: `it("b")` },
            { kind: "file removed", file: "test/c.spec.js", line: 0, detail: "2 tests, 4 assertion lines" },
        ];
        const lines = report("r", list, 3, 2).split("\n");
        expect(lines[4]).to.match(/^\| file removed \| test\/c\.spec\.js \|/);
        expect(lines[5]).to.match(/^\| test removed \| test\/b\.spec\.js:9 \|/);
        expect(lines[lines.length - 1]).to.equal("(3 - 2 = 1 more rows: --all lists them)");
    });
});
