// The merge tier of the suite (verify skill section 5, "The merge tier, then one full run a day"): every spec file
// whose last known run time is at most --max seconds (default 30), plus the specs `npm run test:pick` picks for the
// change however long they take. The full suite then runs once a day on the day's merged tree, on an idle machine.
//
// Why: the full suite grew from 6 min (1,129 tests, 2026-10-21) to 46 min on Zotero 11 and 63 on Zotero 10
// (2,835 tests, 2026-11-29); run at every merge, on both versions, it held the maintainer's machine for about two
// hours per dev build, six times a day. On that run's times, the 14 spec files over 30 s take 22.7 of the suite's
// 45.5 minutes; the other 363 take 22.8.
//
//   node scripts/fast-specs.mjs --base <the dev line before the merge> [--head <ref>] [--max <s>] [--major <10|11>]
//                               [--times <file>] [--list]          (npm run test:fast -- ...)
//
// Times: a run's own record (`WV_TEST_TIMES`, {zotero, suites: [{file, ms}]}) given with --times -- the newest full
// run's, when it is newer than the table -- else test/spec-times.json (`files[name][major]`). A spec file with no
// known time is IN the tier (a new spec is usually the change's own).
// A spec that runs only when WV_TEST_ENTRIES names it (an audit run on purpose, test/l10n-fit.spec.js: it reads
// WV_TEST_ENTRIES itself) is OUT of the tier unless pick-specs picks it: naming it here would run it at every merge.
// --base / --head go to pick-specs.mjs as they are. Prints the WV_TEST_ENTRIES value ("test/x.spec.js", comma
// separated) on stdout; with --list, what was left out and why on stderr. Passes pick-specs' "run the full suite"
// verdicts on (stderr). FAILS CLOSED (exit 2, nothing on stdout): pick-specs failing, or an empty diff (a --base
// that is already the merged tree: the merge's own specs would be silently left to the daily run).
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const LIST = args.includes("--list");
const MAX_MS = Number(opt("--max") || 30) * 1000;
const MAJOR = opt("--major") || "11";

function fail(why) {
  console.error("[fast-specs] run the full suite: " + why);
  process.exit(2);
}

/** Each spec file's run time in ms (summed over its suites), from a run's record or the committed table. */
function readTimes() {
  const file = opt("--times");
  const times = new Map();
  if (file) {
    const rec = JSON.parse(readFileSync(file, "utf8"));
    if (rec.zotero && !String(rec.zotero).startsWith(MAJOR + ".")) console.error(`[fast-specs] note: ${file} is a Zotero ${rec.zotero} run, the tier is for Zotero ${MAJOR}`);
    // A suite with no file (an older record) is left out: its spec then has no time and is in the tier.
    for (const s of rec.suites || []) if (s && s.file) times.set(s.file, (times.get(s.file) || 0) + (Number(s.ms) || 0));
    return { times, source: file };
  }
  const table = JSON.parse(readFileSync(join(ROOT, "test", "spec-times.json"), "utf8"));
  for (const [name, per] of Object.entries(table.files || {})) {
    const ms = per && per[MAJOR];
    if (typeof ms === "number") times.set(name, ms);
  }
  return { times, source: "test/spec-times.json (Zotero " + MAJOR + ")" };
}

/** The tier: specs of known time <= maxMs or of no known time; `onPurpose` (run only when named) never. */
function fastTier(specs, times, maxMs, onPurpose) {
  const tier = [], slow = [], unknown = [], skipped = [];
  for (const s of specs) {
    if (onPurpose.has(s)) { skipped.push(s); continue; }
    const ms = times.get(s);
    if (ms === undefined) { unknown.push(s); tier.push(s); }
    else if (ms <= maxMs) tier.push(s);
    else slow.push([s, ms]);
  }
  return { tier, slow, unknown, skipped };
}

const specs = readdirSync(join(ROOT, "test")).filter((f) => /\.spec\.js$/.test(f) && !/^000-/.test(f)).sort();
const onPurpose = new Set(specs.filter((s) => readFileSync(join(ROOT, "test", s), "utf8").includes("WV_TEST_ENTRIES")));
const { times, source } = readTimes();
const { tier, slow, unknown, skipped } = fastTier(specs, times, MAX_MS, onPurpose);

const pickArgs = [join(ROOT, "scripts", "pick-specs.mjs"), "--list"];
for (const k of ["--base", "--head"]) if (opt(k)) pickArgs.push(k, opt(k));
const pk = spawnSync(process.execPath, pickArgs, { cwd: ROOT, encoding: "utf8" });
const pkErr = String(pk.stderr || pk.error || "");
if (pk.status !== 0) fail("pick-specs failed (" + (pkErr.trim().split("\n").find((l) => /fatal:|Error:/.test(l)) || pkErr.trim().split("\n")[0] || "no message").trim() + ")");
const nChanged = /: (\d+) changed files/.exec(pkErr);
if (nChanged && Number(nChanged[1]) === 0) fail("the diff is empty -- --base must be the dev line BEFORE the merge (right after `git merge`: ORIG_HEAD)");
// pick-specs names them "test/x.spec.js"; the tier and the times, "x.spec.js".
const picked = String(pk.stdout).trim().split(",").filter(Boolean).map((s) => s.replace(/^test\//, ""));
// Its own "run the full suite" verdicts, passed on.
for (const l of pkErr.split("\n")) if (l.includes("run the full suite")) console.error(l);

const out = new Set(tier);
const slowPicked = picked.filter((s) => !out.has(s));
for (const s of picked) out.add(s);

const sum = (list) => list.reduce((a, s) => a + (times.get(s) || 0), 0);
const minutes = (ms) => (ms / 60000).toFixed(1);
if (LIST) {
  console.error(`[fast-specs] times: ${source}; tier: spec files of at most ${MAX_MS / 1000} s`);
  console.error(`[fast-specs] tier ${tier.length} files (${minutes(sum(tier))} min known; ${unknown.length} with no time yet, included)`);
  console.error(`[fast-specs] picked for the change, over the limit: ${slowPicked.length ? slowPicked.join(", ") : "none"} (${minutes(sum(slowPicked))} min)`);
  const notRun = skipped.filter((s) => !out.has(s));
  if (notRun.length) console.error(`[fast-specs] run only when named, left out: ${notRun.join(", ")}`);
  const left = slow.filter(([s]) => !out.has(s));
  console.error(`[fast-specs] left for the daily full run: ${left.length} files, ${minutes(left.reduce((a, [, ms]) => a + ms, 0))} min`);
  for (const [s, ms] of left.sort((a, b) => b[1] - a[1])) console.error(`  ${(ms / 1000).toFixed(1).padStart(6)} s  ${s}`);
}
// The same form as pick-specs' output (WV_TEST_ENTRIES takes it as it is).
console.log([...out].map((s) => "test/" + s).join(","));
