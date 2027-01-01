// Pick the spec files a change needs, instead of the full suite.
//
//   node scripts/pick-specs.mjs [--base <ref>] [--head <ref>] [--cut] [--list]   (npm run test:pick -- --list)
//
// Prints a WV_TEST_ENTRIES value (comma-separated spec paths) for
// `WV_TEST_ENTRIES=<value> npm test -- --exit-on-finish`; with --list, one
// line per picked spec with the reason -- which changed file led to it -- on
// stderr.
//
// The change is the working tree against its merge base with <base> (commits,
// uncommitted and untracked files), or with --head, `git diff <base>...<head>`
// read at <head> (to try the picker on a branch or a past range).
// --base defaults to `main` on a branch and to `origin/main` on main.
//
// A spec is picked when (scripts/pick-specs-lib.mjs):
//   - it is itself changed or new;
//   - it names an identifier that a changed src/ line adds or removes
//     (`_wvSomething`, `wv-something`, `weavero.somePref`, a Fluent id);
//   - it names a definition the change reaches through the IMPORT GRAPH: the
//     function or method each changed line sits in, then every function and
//     method that uses one of those -- in the same file and, through named
//     imports, in the files importing it, transitively -- up to the plugin's
//     methods (a class or a module's method bundle). A src/lib/ change picks
//     the specs of the methods that call it (2026-11-20; before, any src/lib/
//     change meant the full suite);
//   - a FILE RULE matches a changed file or a file the change reaches
//     (strings, Settings, wiring, split view, tab groups, filter);
//   - it is named after a changed source file (people-table.ts: people-table*.spec.js), or belongs to a feature of
//     src/features.ts that names the file: a spec that works the page as a user does names nothing of the code;
//   - it holds words that a changed string no longer says;
//   - a changed line wires a window or gives it a style sheet: the window-wiring specs;
//   - it is in the BASE set (always run);
//   - with --cut, it is in scripts/cut-specs.txt: the stores, sessions, notes,
//     restarts and reloads that every build runs before it is installed.
// A name in more than COMMON spec files (a shared helper such as `_wvWireTag`)
// picks nothing and is listed as too common.
// It says "run the full suite" -- with the reason -- when the start or the stop in
// src/index.ts, a helper of every spec, the packages or the scaffold config changed, when a changed file is imported by no file and is no
// entry point, or imported in a form it does not follow, when a changed source
// file's change reaches no spec it can name, or when more than half of the
// suite is picked.
//
// How far to trust it (2026-12-31, 394 past repairs, each spec as it was before its commit): of the 460 spec files changed
// with them, 25 were not named; read one by one, two of those would have been red (an icon's colours; a filter chip's
// words, shared with another list). On average 24 of the suite's 166 minutes. The full suite stays the judge.
//
// What was green and has not changed since (2026-12-31):
//   node scripts/pick-specs.mjs --record <file> --times <the run's WV_TEST_TIMES file> [--head <the commit it ran>] [--as <what ran beside>]
//   node scripts/pick-specs.mjs --green <file> --zotero <version> [--head <ref>] [--as <what ran beside>] [--list]
// --record adds a run to <file>: its commit, its Zotero, and its spec files without a failure. --green then picks, of ALL
// the spec files, those without a green run on that very Zotero (and with the same companions, `--as`) since which nothing
// changed that this picker leads to them: each is asked against its own last green runs, so that a long evening of small
// steps runs each file once, not at every step. The base set is asked for by any change of the add-on itself.
// A change of what shapes every run (FULL_FILES) leaves nothing green.
//
// This is for DAY-TO-DAY work. A merge into the dev line runs the merge tier
// (scripts/fast-specs.mjs, which adds these picks), the full suite runs once a
// day on the day's dev-line tree and at every release (verify skill §5).

import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { COMMON, greenRun, notGreen, parseCutList, parseDiff, pickSpecs, sameRun } from "./pick-specs-lib.mjs";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const LIST = args.includes("--list");
const CUT = args.includes("--cut");

const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 256 << 20 }).trim();
const lines = (s) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const branch = git("rev-parse", "--abbrev-ref", "HEAD");
const base = opt("--base") || (branch === "main" ? "origin/main" : "main");
const head = opt("--head");

/** path -> text for every file under the given roots: at a commit, or on disk. */
function readTree(roots) {
  const out = new Map();
  if (head) {
    const paths = lines(git("ls-tree", "-r", "--name-only", head, "--", ...roots));
    const buf = execFileSync("git", ["cat-file", "--batch"], { input: paths.map((p) => `${head}:${p}`).join("\n") + "\n", maxBuffer: 256 << 20 });
    let at = 0;
    for (const p of paths) {
      const nl = buf.indexOf(10, at);
      const size = Number(buf.toString("utf8", at, nl).split(" ")[2]);
      out.set(p, buf.toString("utf8", nl + 1, nl + 1 + size));
      at = nl + 1 + size + 1;
    }
    return out;
  }
  const walk = (p) => {
    if (!existsSync(p)) return;
    if (!statSync(p).isDirectory()) { out.set(p, readFileSync(p, "utf8")); return; }
    for (const f of readdirSync(p)) walk(p + "/" + f);
  };
  for (const r of roots) walk(r);
  return out;
}

/** What differs between the commit `was` and the tree being tested: { changed, diff }. */
function since(was) {
  let changed, diffText;
  if (head) {
    changed = lines(git("diff", "--name-only", "--no-renames", was, head));
    diffText = git("diff", "--unified=0", "--no-renames", was, head, "--", "src");
  } else {
    const untracked = lines(git("ls-files", "--others", "--exclude-standard"));
    changed = [...new Set([...lines(git("diff", "--name-only", "--no-renames", was)), ...untracked])];
    diffText = git("diff", "--unified=0", "--no-renames", was, "--", "src");
    // An untracked source file: every line is new.
    for (const f of untracked.filter((p) => p.startsWith("src/"))) {
      const t = readFileSync(f, "utf8").split(/\r?\n/);
      diffText += `\n+++ b/${f}\n@@ -0,0 +1,${t.length} @@\n` + t.map((l) => "+" + l).join("\n");
    }
  }
  // The add-on's own version and the npm scripts change no run.
  const before = (p) => { try { return git("show", `${was}:${p}`); } catch { return ""; } };
  const now = (p) => (head ? git("show", `${head}:${p}`) : readFileSync(p, "utf8").replace(/\r\n/g, "\n").trim());
  changed = changed.filter((p) => !(/^package(-lock)?\.json$/.test(p) && sameRun(p, before(p), now(p))));
  return { changed, diff: parseDiff(diffText) };
}

if (opt("--record")) {
  const file = opt("--record"), commit = git("rev-parse", "--verify", `${head || "HEAD"}^{commit}`);
  if (!head && git("status", "--porcelain")) { console.error("[pick-specs] files are changed here: what ran is no commit, nothing recorded"); process.exit(2); }
  const run = greenRun(JSON.parse(readFileSync(opt("--times"), "utf8")), commit, opt("--as") || "");
  if (!run) { console.error(`[pick-specs] ${opt("--times")} does not say which files failed (a run of an older tree): nothing recorded`); process.exit(2); }
  const runs = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).runs : [];
  writeFileSync(file, JSON.stringify({ v: 1, runs: [run, ...runs].slice(0, 60) }, null, 1) + "\n");
  console.error(`[pick-specs] ${run.green.length} spec files green on Zotero ${run.zotero}, ${commit.slice(0, 9)}: written in ${file}`);
  process.exit(0);
}

const tree = readTree(["src", "test", "zotero-plugin.config.ts"]);
const src = new Map([...tree].filter(([p]) => p.startsWith("src/")));
const specs = new Map([...tree].filter(([p]) => /^test\/[^/]+\.spec\.js$/.test(p) && !/^test\/000-/.test(p)).map(([p, t]) => [p.slice(5), t]));
const config = tree.get("zotero-plugin.config.ts") || "";
const entries = [...config.matchAll(/entryPoints:\s*\[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]));

if (opt("--green")) {
  if (!opt("--zotero")) { console.error("[pick-specs] --green needs --zotero <version>, as the run's record has it"); process.exit(2); }
  const there = (c) => { try { git("cat-file", "-e", `${c}^{commit}`); return true; } catch { return false; } };
  const runs = JSON.parse(readFileSync(opt("--green"), "utf8")).runs.filter((r) => r.zotero === opt("--zotero") && (r.as || "") === (opt("--as") || "") && there(r.commit));
  const run = notGreen([...specs.keys()].sort(), runs, (c) => pickSpecs({ ...since(c), src, specs, entries }));
  if (LIST) for (const [s, why] of run) console.error(`  test/${s}  -- ${why}`);
  console.error(`[pick-specs] ${run.size} of ${specs.size} spec files to run on Zotero ${opt("--zotero")}; the others were green there and nothing that leads to them changed since`);
  console.log([...run.keys()].map((s) => "test/" + s).join(","));
  process.exit(0);
}

const { changed, diff } = since(head ? git("merge-base", base, head) : git("merge-base", base, "HEAD"));
const { picked, full, common, graph } = pickSpecs({ changed, diff, src, specs, entries });

if (CUT) {
  for (const s of parseCutList(readFileSync(new URL("./cut-specs.txt", import.meta.url), "utf8"))) {
    if (!specs.has(s)) { console.error(`[pick-specs] scripts/cut-specs.txt names ${s}, which is not in test/`); process.exit(1); }
    if (!picked.has("test/" + s)) picked.set("test/" + s, "every build (scripts/cut-specs.txt)");
  }
}

if (LIST) {
  console.error(`[pick-specs] ${base}...${head || "the working tree"}: ${changed.length} changed files`);
  for (const g of graph) console.error(`  graph: ${g}`);
  for (const [s, why] of picked) console.error(`  ${s}  -- ${why}`);
  if (common.length) console.error(`[pick-specs] too common to pick by (more than ${COMMON} specs): ${common.join(", ")}`);
  console.error(`[pick-specs] ${picked.size} of ${specs.size} spec files`);
}
for (const why of full) console.error(`[pick-specs] run the full suite: ${why}`);
console.log([...picked.keys()].join(","));
