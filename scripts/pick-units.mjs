// The unit tests (test/unit) a change can affect, instead of all of them.
//
//   node scripts/pick-units.mjs [--base <ref>] [--head <ref>] [--green <file>] [--list]      (npm run test:pick:unit -- --list)
//   node scripts/pick-units.mjs --record <file> [--head <ref>] [--ran a.unit.ts,b.unit.ts]   after a GREEN run of them
//
// Prints the picked files, comma separated (nothing when none is needed); with --list, each with its reason on stderr.
// The change is the working tree against its merge base with <base>, or `git diff <base>...<head>` read at <head>, as in
// scripts/pick-specs.mjs. What a test depends on: scripts/pick-units-lib.mjs.
//
// --green <file>: also leaves out a test whose inputs are, to the letter, those of a green run written in <file>:
// what it imports, what it reads, the packages, the version of Node. Without --base every other test is then picked.
// --record <file>: writes those inputs, as a hash, for the tests that have just passed (all of them without --ran). Only
// a run that ended without a failure may be recorded: a failed or stopped one records nothing.
//
// For the steps BETWEEN: the whole `npm run test:unit` stays compulsory before a beta or a release.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { inputLines, pickUnits, unitInputs, withoutVersion } from "./pick-units-lib.mjs";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const git = (a, input) => execFileSync("git", a, { input, maxBuffer: 1 << 30 });
const lines = (b) => b.toString("utf8").split(/\r?\n/).filter(Boolean);
const head = opt("--head"), green = opt("--green"), record = opt("--record");
/** How many green runs of one test are remembered: two branches in turn do not make each other forget. */
const KEEP = 8;

process.chdir(git(["rev-parse", "--show-toplevel"]).toString("utf8").trim());

/** Every file of the tree: path -> git's hash of its content (worked out only when asked for on disk). */
function tree() {
  const out = new Map();
  if (head) for (const l of lines(git(["-c", "core.quotepath=off", "ls-tree", "-r", head]))) { const [m, p] = l.split("\t"); out.set(p, m.split(" ")[2]); }
  else for (const p of lines(git(["-c", "core.quotepath=off", "ls-files", "--cached", "--others", "--exclude-standard"]))) if (existsSync(p)) out.set(p, null);
  return out;
}
const files = tree(), paths = new Set(files.keys());

/** The texts of the code files, read at once at a commit. */
const texts = new Map();
if (head) {
  const code = [...files].filter(([p]) => /^(?:src|test|scripts|tools)\/.*\.[cm]?[jt]s$/.test(p) && !/^test\/[^/]+\.spec\.js$/.test(p));
  const buf = git(["cat-file", "--batch"], code.map(([, h]) => h).join("\n") + "\n");
  let at = 0;
  for (const [p] of code) {
    const nl = buf.indexOf(10, at), size = Number(buf.toString("utf8", at, nl).split(" ")[2]);
    texts.set(p, buf.toString("utf8", nl + 1, nl + 1 + size));
    at = nl + 1 + size + 1;
  }
}
const textOf = (p) => { let t = texts.get(p); if (t === undefined) { t = head ? git(["show", `${head}:${p}`]).toString("utf8") : readFileSync(p, "utf8"); texts.set(p, t); } return t; };
const sha = (b) => createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");
/** The hash git gives the file with line feeds only, as it stores it: the same on every computer. */
const hashOf = (p, plain) => {
  if (plain && /^package(-lock)?\.json$/.test(p)) return sha(Buffer.from(withoutVersion(p, textOf(p).replace(/\r\n/g, "\n"))));
  let h = files.get(p);
  if (!h) {
    const b = Buffer.from(readFileSync(p).toString("latin1").replace(/\r\n/g, "\n"), "latin1");
    files.set(p, h = sha(b));
  }
  return h;
};

const inputs = unitInputs({ paths, textOf });
const keyOf = (unit) => createHash("sha256").update(["node " + process.version, ...inputLines(inputs.get(unit), paths, hashOf)].join("\n")).digest("hex");
const read = (f) => { try { const r = JSON.parse(readFileSync(f, "utf8")); return r && r.v === 1 && r.units ? r : null; } catch { return null; } };

if (record) {
  const rec = read(record) || { v: 1, units: {} };
  const ran = opt("--ran") ? opt("--ran").split(",").filter(Boolean).map((f) => (f.includes("/") ? f : "test/unit/" + f)) : [...inputs.keys()];
  for (const u of ran) {
    if (!inputs.has(u)) { console.error(`[pick-units] no unit test ${u}`); process.exit(2); }
    const key = keyOf(u);
    rec.units[u] = [key, ...(rec.units[u] || []).filter((k) => k !== key)].slice(0, KEEP);
  }
  writeFileSync(record, JSON.stringify(rec, null, 1) + "\n");
  console.error(`[pick-units] ${ran.length} green, written in ${record}`);
  process.exit(0);
}

let picked;
if (green && !opt("--base")) picked = new Map([...inputs.keys()].map((u) => [u, "no green run of these inputs"]));
else {
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).toString("utf8").trim(), base = opt("--base") || (branch === "main" ? "origin/main" : "main");
  const names = (...a) => lines(git(["-c", "core.quotepath=off", "diff", "--name-only", "--no-renames", ...a]));
  const changed = head ? names(`${base}...${head}`)
    : [...new Set([...names(git(["merge-base", base, "HEAD"]).toString("utf8").trim()), ...lines(git(["-c", "core.quotepath=off", "ls-files", "--others", "--exclude-standard"]))])];
  const at = head ? git(["merge-base", base, head]) : git(["merge-base", base, "HEAD"]);
  const was = (p) => { try { return git(["show", `${at.toString("utf8").trim()}:${p}`]).toString("utf8"); } catch { return ""; } };
  const bumped = new Set(changed.filter((p) => /^package(-lock)?\.json$/.test(p) && paths.has(p) && withoutVersion(p, was(p)) === withoutVersion(p, textOf(p).replace(/\r\n/g, "\n"))));
  picked = pickUnits(inputs, changed, bumped);
}
const all = picked.size;
if (green) {
  const rec = read(green);
  if (!rec) console.error(`[pick-units] ${green}: no record there yet`);
  else for (const u of [...picked.keys()]) if ((rec.units[u] || []).includes(keyOf(u))) picked.delete(u);
}
if (args.includes("--list")) for (const [u, why] of picked) console.error(`  ${u}  -- ${why}`);
console.error(`[pick-units] ${picked.size} of ${inputs.size} unit test files${green ? `; ${all - picked.size} left out, green on these very inputs` : ""}`);
console.log([...picked.keys()].join(","));
