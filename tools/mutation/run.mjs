// Mutation testing of Weavero's pure logic (src/lib) with its unit tests. What it is and how to read it: README.md here.
//
//   node tools/mutation/run.mjs --files src/lib/links.ts[,src/lib/text.ts]
//   node tools/mutation/run.mjs --since <commit>        the src/lib files changed since, uncommitted ones included
//   node tools/mutation/run.mjs --all
//
//   --out <dir>        where the reports go (default tools/mutation/out)
//   --workers <n>      test processes at once, 1 to 4 (default 2)
//   --batch <n>        files per Stryker run (default 6): a stop loses the current batch only
//   --minutes <n>      stop after n minutes; what was not done is listed
//   --fresh            do again what the output folder already holds for the same code and specs
//   --all-faults       every kind of fault Stryker knows, not only a removed rule (long lists, mostly noise)
//   --reread           write the reports again from the kept results (after a change of mutation-lib.mjs)
//   --new-only         the summary lists only the places that the file's previous result did not have (the weekly run)
//   --plain            no isolation from the network, even where bwrap is there
//   --list             print what would run, and stop
//
//   node tools/mutation/run.mjs --judge src/lib/links.ts:120 --verdict "no difference" --why "line 124 refuses the same input"
//                      remembers in judged.json that this place, of the last result, is harmless ("dead code" is the other verdict)
//
// It reads the working tree and writes in <out> only (Stryker also makes .stryker-tmp here and removes it).
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VERDICTS, failedAtStart, holeLine, holesOf, moduleReport, newPlaces, placesOf, setAside, specsOf, zoteroSpecs } from "./mutation-lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../..");
process.chdir(root);
const args = process.argv.slice(2);
const opt = (/** @type {string} */ n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const has = (/** @type {string} */ n) => args.includes(n);
const stop = (/** @type {string} */ why) => { console.error("[mutation] " + why); process.exit(2); };

const read = (/** @type {string} */ p) => { try { return fs.readFileSync(p, "utf8"); } catch { return null; } };
const stem = (/** @type {string} */ f) => path.basename(f, ".ts");
const out = path.resolve(opt("--out") || path.join(here, "out"));
const judgedFile = path.join(here, "judged.json");
/** @type {import("./mutation-lib.mjs").Judged[]} */
const judged = JSON.parse(read(judgedFile) || "[]");
if (has("--judge")) {
    const [f, line] = String(opt("--judge")).replace(/\\/g, "/").split(/:(?=\d+$)/), verdict = String(opt("--verdict")), why = (opt("--why") || "").trim();
    if (!VERDICTS.includes(verdict) || !why) stop(`say --verdict "${VERDICTS.join('" or "')}" and --why "<the reason>"`);
    const res = JSON.parse(read(path.join(out, stem(f) + ".json")) || "null");
    if (!res || res.file !== f) stop(`no result for ${f} in ${out}: run it first`);
    const h = setAside(f, res.holes, judged).open.find((/** @type {any} */ x) => x.line === Number(line));
    if (!h) stop(`the last result has no open place at ${f}:${line}`);
    if (!(read(f) || "").includes(h.code)) stop(`${f} changed since that result: run it again first`);
    judged.push({ file: f, in: h.def, code: h.code, fault: h.fault, verdict, why, date: new Date().toLocaleString("sv-SE").slice(0, 16) });
    judged.sort((p, q) => p.file.localeCompare(q.file) || p.in.localeCompare(q.in));
    fs.writeFileSync(judgedFile, JSON.stringify(judged, null, 4) + "\n");
    console.log(`[mutation] remembered: ${f}, ${h.def}, ${h.code}: ${verdict}`);
    process.exit(0);
}

const stryker = path.join(here, "node_modules/@stryker-mutator/core/bin/stryker.js");
if (!has("--list") && !fs.existsSync(stryker)) stop("the tool is not installed, and npm ci does not install it. Run once:\n  npm ci --ignore-scripts --prefix tools/mutation\nWhat it is: tools/mutation/README.md");
if (!fs.existsSync("node_modules/tsx")) stop("Weavero's own packages are missing: run npm ci first.");

// ---------------------------------------------------------------- which files

const git = (/** @type {string[]} */ ...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const lib = fs.readdirSync("src/lib").filter((f) => f.endsWith(".ts")).map((f) => "src/lib/" + f).sort();
/** @type {string[]} */
let want;
if (opt("--files")) want = String(opt("--files")).split(",").map((f) => f.trim().replace(/\\/g, "/")).filter(Boolean);
else if (opt("--since")) {
    const changed = git("diff", "--name-only", String(opt("--since")), "--", "src/lib").split("\n").concat(git("ls-files", "--others", "--exclude-standard", "--", "src/lib").split("\n"));
    want = lib.filter((f) => changed.includes(f));
}
else if (has("--all")) want = lib;
else stop("say which files: --files <list>, --since <commit> or --all (the header of tools/mutation/run.mjs has the options)");
for (const f of want) if (!lib.includes(f)) stop(`${f} is not a file of src/lib`);

const units = fs.readdirSync("test/unit").filter((f) => f.endsWith(".unit.ts")).map((f) => "test/unit/" + f).sort();
const specs = specsOf(want, units, read);
const files = want.filter((f) => specs.get(f)?.direct.length), without = want.filter((f) => !specs.get(f)?.direct.length);
if (without.length) console.log(`[mutation] left out, no unit spec imports them: ${without.join(", ")}`);
if (has("--list")) { for (const f of files) console.log(`${f}: ${specs.get(f)?.all.length} unit specs reach it`); process.exit(0); }

fs.mkdirSync(path.join(out, "raw"), { recursive: true });
const workers = Math.min(4, Math.max(1, Number(opt("--workers")) || 2)), size = Math.max(1, Number(opt("--batch")) || 6);
let until = opt("--minutes") ? Date.now() + Number(opt("--minutes")) * 60000 : Infinity;
const sha = git("rev-parse", "--short=10", "HEAD") + (git("status", "--porcelain", "--", "src", "test/unit") ? " with uncommitted changes" : "");
const now = () => new Date().toLocaleString("sv-SE").slice(0, 16);

/** The same code, specs and tool give the same answer: such a file is not done twice. */
const toolText = ["mocha-hooks.mjs", "stryker.config.mjs", "package-lock.json"].map((f) => read(path.join(here, f))).join("\n");
const keyOf = (/** @type {string} */ f) => createHash("sha256").update([toolText, has("--all-faults"), read(f), ...(specs.get(f)?.all || []).map(read)].join("\0")).digest("hex");
const jsonOf = (/** @type {string} */ f) => path.join(out, stem(f) + ".json");
const done = (/** @type {string} */ f) => { const j = read(jsonOf(f)); return !!j && !has("--fresh") && JSON.parse(j).key === keyOf(f); };
const todo = has("--reread") ? [] : files.filter((f) => !done(f));
console.log(`[mutation] ${files.length} files, ${files.length - todo.length} already done, ${todo.length} to do; reports in ${out}`);

// ---------------------------------------------------------------- without network where the system lets us

const HIDE = [".ssh", ".gnupg", ".aws", ".config", ".claude", ".codex", ".gemini", ".netrc", ".npmrc", ".git-credentials"];
/** bwrap (Linux): no network but its own loopback, the disk read-only except this checkout and <out>, no keys. */
function box() {
    if (has("--plain") || process.platform !== "linux") return null;
    const home = os.homedir();
    const a = ["--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp", "--bind", root, root, "--bind", out, out];
    for (const h of HIDE) {
        const p = path.join(home, h);
        if (!fs.existsSync(p) || root.startsWith(p + path.sep) || out.startsWith(p + path.sep)) continue;
        if (fs.statSync(p).isDirectory()) a.push("--tmpfs", p); else a.push("--ro-bind", "/dev/null", p);
    }
    a.push("--unshare-net", "--unshare-pid", "--unshare-ipc", "--die-with-parent", "--chdir", root);
    return spawnSync("bwrap", [...a, process.execPath, "-e", ""], { stdio: "ignore" }).status === 0 ? a : null;
}
const boxed = box();
if (!boxed) console.log("[mutation] no isolation from the network on this system: while it runs, Stryker listens on a random port, open to your local network unless your firewall refuses it (README.md, \"The open port\").");
try { os.setPriority(19); } catch { /* not allowed here: normal priority */ }

/** Ends the Stryker run going on, if any. */
let endRun = () => {};
// Asked to stop: end like at the time limit, with a summary that says what was not done.
process.on("SIGTERM", () => { until = 0; endRun(); });

/** One Stryker run over some files. @param {string[]} batch @param {string} json @param {string} skip @param {string} skiplog */
function stryk(batch, json, skip, skiplog) {
    const all = [...new Set(batch.flatMap((f) => specs.get(f)?.all || []))].sort();
    const env = { ...(boxed ? { PATH: process.env.PATH, HOME: os.homedir(), LANG: "C.UTF-8" } : process.env), WV_MUT_FILES: batch.join(","), WV_MUT_SPECS: all.join(","),
        WV_MUT_JSON: json, WV_MUT_WORKERS: String(workers), WV_MUT_SKIP: skip, WV_MUT_SKIPLOG: skiplog, WV_MUT_ALL: has("--all-faults") ? "1" : "" };
    const cmd = [process.execPath, stryker, "run", path.join(here, "stryker.config.mjs")];
    const [exe, ...rest] = boxed ? ["bwrap", ...boxed, ...cmd] : cmd;
    return new Promise((/** @type {(r: { ok: boolean, late: boolean, log: string }) => void} */ res) => {
        let log = "", late = false;
        const p = spawn(exe, rest, { env, detached: process.platform !== "win32", windowsHide: true });
        const end = () => { late = true; try { if (process.platform === "win32") p.kill(); else process.kill(-Number(p.pid), "SIGTERM"); } catch { /* already gone */ } };
        endRun = end;
        const timer = until === Infinity ? null : setTimeout(end, Math.max(0, until - Date.now()));
        p.stdout.on("data", (d) => { log += d; });
        p.stderr.on("data", (d) => { log += d; });
        p.on("error", (e) => { log += e; });
        p.on("close", (code) => { endRun = () => {}; if (timer) clearTimeout(timer); res({ ok: code === 0 && fs.existsSync(json), late, log }); });
    });
}

// ---------------------------------------------------------------- the runs

/** @type {Map<string, string>} */
const src = new Map();
const walk = (/** @type {string} */ d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = d + "/" + e.name; if (e.isDirectory()) walk(p); else if (p.endsWith(".ts")) src.set(p, String(read(p))); } };
walk("src");
const inZotero = zoteroSpecs(src, new Map(fs.readdirSync("test").filter((f) => f.endsWith(".spec.js") && !f.startsWith("000-")).map((f) => [f, String(read("test/" + f))])));

/** @type {Array<[string, string]>} */
const failed = [];
/** @type {string[]} */
const notDone = [];
const skipFile = path.join(out, "raw", "skip.json"), skipLog = path.join(out, "raw", "skipped.jsonl");
/** @type {Set<string>} */
const skip = new Set(JSON.parse(read(skipFile) || "[]"));
fs.writeFileSync(skipFile, JSON.stringify([...skip]));

/** The files this run did itself. @type {Set<string>} */
const doneNow = new Set();
/** @type {Map<string, any>} */
const kept = new Map();
/** One file's result, from Stryker's. `before`: the places of the result it replaces.
 *  @param {string} f @param {string} json @param {{ key: string, sha: string, date: string, batchSeconds: number, batchFiles: number, before: Record<string, number> | null, leftOut: Array<{ title: string, file: string }> }} was */
function write(f, json, was) {
    if (!kept.has(json)) { kept.clear(); kept.set(json, JSON.parse(String(read(json)))); }
    const rep = kept.get(json);
    /** @type {Map<string, string>} */
    const testFile = new Map(Object.entries(rep.testFiles || {}).flatMap(([p, v]) => /** @type {any} */ (v).tests.map((/** @type {any} */ t) => [t.id, p.replace(/\\/g, "/").replace(/^.*?(?=test\/unit\/)/, "")])));
    const got = rep.files[f] || { source: String(read(f)), mutants: [] };
    const count = (/** @type {string[]} */ ...s) => got.mutants.filter((/** @type {any} */ m) => s.includes(m.status)).length;
    const holes = holesOf(got.source, got.mutants, testFile).map((h) => ({ ...h, zotero: inZotero(f, h.def) }));
    const info = { ...was, tried: count("Killed", "Timeout", "Survived", "NoCoverage"), caught: count("Killed", "Timeout") };
    fs.writeFileSync(jsonOf(f), JSON.stringify({ file: f, ...info, raw: path.basename(json), specs: specs.get(f), holes }, null, 1));
}

/** @param {string[]} batch @returns {Promise<void>} */
async function runBatch(batch) {
    if (Date.now() >= until) { notDone.push(...batch); return; }
    const name = stem(batch[0]) + (batch.length > 1 ? "+" + (batch.length - 1) : ""), json = path.join(out, "raw", name + ".json"), t0 = Date.now();
    for (let turn = 0; ; turn++) {
        fs.rmSync(json, { force: true });
        fs.rmSync(skipLog, { force: true });
        console.log(`[mutation] ${now()} ${batch.map(stem).join(", ")}${turn ? ` (again, ${skip.size} tests left out)` : ""}`);
        const r = await stryk(batch, json, skipFile, skipLog);
        fs.writeFileSync(path.join(out, "raw", name + ".log"), r.log);
        // Stopped halfway, Stryker leaves its copy behind.
        if (r.late) { fs.rmSync(".stryker-tmp", { recursive: true, force: true }); notDone.push(...batch); return; }
        if (r.ok) break;
        // Tests that fail on the copy before any fault is in it (they read a source file, or count its lines): leave them out, and say so.
        const bad = failedAtStart(r.log).filter((t) => !skip.has(t));
        if (bad.length && turn < 12) { for (const t of bad) skip.add(t); fs.writeFileSync(skipFile, JSON.stringify([...skip])); continue; }
        if (batch.length > 1) { for (const f of batch) await runBatch([f]); return; }
        failed.push([batch[0], (r.log.replace(/\x1b\[[0-9;]*m/g, "").match(/^.*(?:ERROR|Error).*$/m) || ["no result, see raw/" + name + ".log"])[0].slice(0, 300)]);
        return;
    }
    const seconds = Math.round((Date.now() - t0) / 1000);
    // Each test process wrote its own lines.
    const leftOut = [...new Map((read(skipLog) || "").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((t) => [t.title, t])).values()];
    for (const f of batch) {
        const old = JSON.parse(read(jsonOf(f)) || "null");
        write(f, json, { key: keyOf(f), sha, date: now(), batchSeconds: seconds, batchFiles: batch.length, before: old && placesOf(old.holes), leftOut: leftOut.filter((t) => specs.get(f)?.all.includes(t.file)) });
        doneNow.add(f);
    }
    console.log(`[mutation]   ${seconds} s${leftOut.length ? `; ${leftOut.length} tests left out, they fail before any fault: ${leftOut.map((t) => t.title).join("; ")}` : ""}`);
}

if (has("--reread")) for (const f of files) { const j = read(jsonOf(f)); if (j) { const o = JSON.parse(j); write(f, path.join(out, "raw", o.raw), { key: o.key, sha: o.sha, date: o.date, batchSeconds: o.batchSeconds, batchFiles: o.batchFiles, before: o.before || null, leftOut: o.leftOut || [] }); } }
for (let i = 0; i < todo.length; i += size) await runBatch(todo.slice(i, i + size));

// ---------------------------------------------------------------- the summary

const worth = (/** @type {any} */ h) => h.score >= 2;
const results = files.filter((f) => read(jsonOf(f))).map((f) => {
    const r = JSON.parse(String(read(jsonOf(f)))), { open, aside, gone } = setAside(f, r.holes, judged);
    fs.writeFileSync(path.join(out, stem(f) + ".md"), moduleReport(f, open, r, aside, r.leftOut));
    // A place that a former run gave is known, also when that run is the one that made this result.
    const fresh = has("--new-only") ? (doneNow.has(f) ? newPlaces(r.holes, r.before) : []) : open;
    return { file: f, places: open.filter(worth), listed: open.filter((h) => worth(h) && fresh.includes(h)), aside, gone, leftOut: r.leftOut || [] };
});
const every = results.flatMap((r) => r.listed.map((/** @type {any} */ h) => ({ f: r.file, h }))).sort((p, q) => q.h.score - p.h.score);
const known = results.reduce((n, r) => n + r.places.length - r.listed.length, 0), aside = results.reduce((n, r) => n + r.aside.length, 0), gone = results.flatMap((r) => r.gone);
const leftOut = [...new Map(results.flatMap((r) => r.leftOut).map((t) => [t.title, t])).values()];
// The first ones: not all from one file.
/** @type {Map<string, number>} */
const seen = new Map();
const first = every.map((x) => { const n = seen.get(x.f) || 0; seen.set(x.f, n + 1); return { ...x, n }; }).sort((p, q) => q.h.score - p.h.score || p.n - q.n).slice(0, has("--new-only") ? 40 : 10);
const missing = notDone.length + failed.length, count = `${every.length} ${has("--new-only") ? "new places" : "places"} to look at`;
fs.writeFileSync(path.join(out, "SUMMARY.md"), [
    `${results.length} files read, ${count}${missing ? `, ${missing} files NOT done` : ""} (${now()}, commit ${sha}).`, "",
    ...(has("--new-only") ? [`Known places that stay: ${known}.`, ""] : []),
    ...(aside ? [`Judged harmless and not listed: ${aside} (tools/mutation/judged.json).`, ""] : []),
    ...(gone.length ? [`Entries of judged.json that match nothing any more, to remove: ${gone.map((j) => `${j.file} ${j.in} \`\` ${j.code} \`\``).join("; ")}`, ""] : []),
    ...(leftOut.length ? [`Unit tests left out: ${leftOut.length} (the end of this page).`, ""] : []),
    has("--new-only") ? "## New places" : "## The first ten", "", ...(first.length ? first.map((x) => holeLine(x.f, x.h)) : ["None."]),
    ...(has("--new-only") && every.length > first.length ? [`- and ${every.length - first.length} more, in the reports of the files`] : []), "",
    ...(failed.length ? ["## Failed", "", ...failed.map(([f, why]) => `- ${f}: ${why}`), ""] : []),
    ...(notDone.length ? ["## Not done, out of time", "", ...notDone.map((f) => `- ${f}`), ""] : []),
    "## All files", "", ...results.map((r) => `- [${stem(r.file)}](${stem(r.file)}.md): ${r.places.length} places`), "",
    `## Unit tests left out (${leftOut.length})`, "", "They fail on Stryker's copy before any fault is in it.", "", ...leftOut.map((t) => `- ${t.file}: ${t.title}`), ""].join("\n"));
console.log(`[mutation] ${path.join(out, "SUMMARY.md")}: ${count}, ${leftOut.length} unit tests left out${missing ? `, ${missing} files NOT done` : ""}`);
process.exitCode = missing ? 1 : 0;
