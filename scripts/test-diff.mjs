// Removed or weakened tests in a git range, as a compact table for merge reports.
//
//   npm run test:diff                       (range <base>...HEAD, base = the first of devline, main,
//                                            origin/devline, origin/main that exists: what this branch
//                                            changed since it forked)
//   node scripts/test-diff.mjs <range>      (any git range: main...HEAD, v1.2.5..devline, <sha>..<sha>)
//   node scripts/test-diff.mjs <range> --fail   (exit 1 when anything is listed, for a gate)
//   node scripts/test-diff.mjs <range> --all    (every row; by default the table stops at 40, heaviest first)
//
// Reads `git diff --unified=0 -M <range> -- test/` (files under test/ ending .js/.cjs/.mjs/.ts) and lists:
//   - file removed          a deleted test file, with its count of tests and assertion lines;
//   - test/suite removed    a removed it()/specify()/test() or describe()/context() line whose title is
//                           not added back (a move to another file or a rename of the file is no finding;
//                           a retitled test is listed, as it should be looked at; it -> xit is one
//                           skip row, not a removal as well);
//   - assert removed/changed  a removed assert/expect/should line whose text is not added back in the same
//                           file, or in a file a moved test went to (a reindent or a move is no finding;
//                           a changed assertion is listed);
//   - skip/only added       an added .skip/.only, xit/xdescribe, or this.skip();
//   - early return added    an added bare `return;` (also `if (x) return;`) in an existing test file: a
//                           test that returns early passes without running its checks;
//   - timeout raised/added  a mocha timeout (`this.timeout(N)`, `timeout: N`) higher than the one the same
//                           hunk removed, or a new one in an existing file; 0 counts as no timeout at all
//                           (mocha switches it off), so 120000 -> 0 is a raise;
//   - timeout changed (expression)  an added or changed `.timeout(...)` whose argument is not a plain
//                           number (`10 * 90000`, a variable): it cannot be compared, so it is shown.
//   - content hidden        a changed file under test/ whose content git does not print (a NUL byte in it);
//   - ends the run          `process.exit` and its like in a test file: the run would stop there as a success;
//   - no longer runs        a test file renamed, or a test moved, to a name that no run picks up;
//   - test opener changed   `it("x", () => {` that no longer opens the test's body (`it("x"); (() => {`);
//   - comment opened/closed added or removed lines that start or end a block comment around existing ones.
// Matching is counted, one added line for one removed line, same file first: a line that occurs 9 times
// in the suite does not hide a removal by being added once in an unrelated file.
// Heuristic, line-based: it does not parse the code. Its job is to make a weakened test VISIBLE in the
// merge report (the 2026-11-29 coding-practices review, proposal 3); a human or agent judges each row.
// The parser is scripts/test-diff-lib.mjs (unit test: test/unit/test-diff.unit.ts).

import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDiff, findings, hiddenTests, report, isTestFile } from "./test-diff-lib.mjs";
import { changes } from "./git-changes.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
/** The default base: the maintainer's `devline` when this clone has it, else `main`, else their
 *  remote-tracking twins (a fresh clone or a CI checkout has no local branch but the current one). */
function defaultRange() {
    for (const base of ["devline", "main", "origin/devline", "origin/main"]) {
        const has = spawnSync("git", ["rev-parse", "--verify", "--quiet", base + "^{commit}"], { cwd: ROOT, encoding: "utf8" });
        if (has.status === 0) return base + "...HEAD";
    }
    console.error("test-diff: no devline, main, origin/devline or origin/main here: give the range, e.g. node scripts/test-diff.mjs <base>...HEAD");
    process.exit(2);
}
const range = args.find((a) => !a.startsWith("--")) || defaultRange();

let c;
try { c = changes(ROOT, range.split("..")[0] || "HEAD", [range], ["test/"]); }
catch (e) { console.error("test-diff: " + e.message); process.exit(2); }
const files = parseDiff(c.patch, c.entries);
const touched = files.filter((f) => isTestFile(f.path) || isTestFile(f.oldPath)).length;
const list = [...hiddenTests(c.hidden), ...findings(files)];
console.log(report(range, list, touched, args.includes("--all") ? Infinity : 40));
if (args.includes("--fail") && list.length) process.exit(1);
