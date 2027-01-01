// The fixes of a git range that say nothing of their guard.
//
//   npm run check:fixes                      (<base>..HEAD, base = the first of devline, main, origin/devline,
//                                             origin/main that exists)
//   npm run check:fixes -- <base>..<head>    (any range: devline..my-branch, v1.3.13..HEAD)
//   npm run check:fixes -- <range> --all     (the fixes from before this check fail it too)
//   npm run check:fixes -- <range> --list    (every fix with what guards it, then the report)
//
// Reads each non-merge `fix:` commit. One that changes code (src/ but its translations, scripts/) must have a test
// file in it, or name its guard in its message ("Guard: <spec or manual protocol>"; a spec's name alone passes,
// and is counted); an exemption gives its reason
// ("Guard: none, <reason>"). Exit 1 when one has neither, 2 when git fails. Also printed, never failing: the fixes
// that name nothing but have a `test:` commit close by (to read: it may be another fix's), how many fixes explain
// nothing in their message, and the test files a message names that are not in the tree.
// It sees that a guard is NAMED, not that it is a good one: the red run and the reviewer show that
// (.claude/skills/bugfix, Step 6). It runs at each merge and release; the reason: the hand audit no longer kept
// up in December 2026, when more than 1,800 fixes were made in nine days.
// The rules are in scripts/check-fixes-lib.mjs (unit test: test/unit/check-fixes.unit.ts).

import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { judge, nearTests, parseLog, report } from "./check-fixes-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SELF = "scripts/check-fixes.mjs";

function git(...argv) {
    const r = spawnSync("git", argv, { cwd: ROOT, encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
    if (r.error || r.status !== 0) {
        console.error(`check-fixes: git ${argv.join(" ")} failed: ${(r.stderr || "").trim() || (r.error ? r.error.message : `exit ${r.status}`)}`);
        process.exit(2);
    }
    return r.stdout;
}

const args = process.argv.slice(2);
const refs = args.filter((a) => !a.startsWith("-"));
if (args.some((a) => a.startsWith("-") && a !== "--all" && a !== "--list") || refs.length > 1 || (refs[0] && refs[0].split(/\.{2,3}/).length !== 2)) {
    console.error("check-fixes: usage: npm run check:fixes -- [<base>..<head>] [--all] [--list]");
    process.exit(2);
}
let range = refs[0];
if (!range) {
    const base = ["devline", "main", "origin/devline", "origin/main"].find((b) =>
        spawnSync("git", ["rev-parse", "--verify", "--quiet", b + "^{commit}"], { cwd: ROOT }).status === 0);
    if (!base) {
        console.error("check-fixes: no devline, main, origin/devline or origin/main here: give the range, <base>..<head>");
        process.exit(2);
    }
    range = base + "..HEAD";
}
// "a...b" is for `git diff`; `git log` would add the base's own commits to it.
range = range.replace("...", "..");
const [base, head] = range.split("..").map((r) => r || "HEAD");
range = `${base}..${head}`;

const commits = parseLog(git("log", "--no-merges", "-z", "-M", "--name-status", "--format=%x01%H%x02%P%x02%s%x02%b%x03", range));
const fixes = commits.map(judge).filter(Boolean);

// Older than the commit that added this check: by date, not by ancestry, for a branch that forked before it has
// older fixes too, also once merged. (A rebase or a cherry-pick renews the date: such a fix is checked as new.)
const old = new Set();
if (!args.includes("--all")) {
    const added = git("log", "--diff-filter=A", "--format=%ct", head, "HEAD", "--", SELF).trim().split("\n").filter(Boolean).map(Number);
    const at = new Map(git("log", "--no-merges", "--format=%H %ct", range).split("\n").map((l) => l.split(" ")));
    if (added.length) for (const f of fixes) if (Number(at.get(f.hash)) < Math.min(...added)) old.add(f.hash);
}
const tree = new Set(git("ls-tree", "-r", "-z", "--name-only", head, "--", "test/").split("\0"));
if (args.includes("--list")) for (const f of fixes) console.log(`  ${f.hash.slice(0, 9)}  ${f.tests.join(", ") || f.guard || (f.specOnly ? "(a spec's name)" : "-")}`);
const { text, failed } = report(range, fixes, old, (p) => tree.has(p), nearTests(commits));
console.log(text);
if (failed) process.exit(1);
