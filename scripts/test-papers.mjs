// Reads a private set of papers with this checkout and says which solved cases came back.
//
//   npm run test:papers                              (node scripts/test-papers.mjs)
//   node scripts/test-papers.mjs --tree <folder>     (the code of another folder that holds src/lib: an older commit)
//   node scripts/test-papers.mjs --papers p001,p002  (only these)
//   node scripts/test-papers.mjs --output <file>     (also write what is read as "testset-output/1", for testset.py compare)
//   node scripts/test-papers.mjs --keep              (write what is read now as the kept reading)
//
// The papers are not in this repository: they may not be given away. The set is a folder, named by --set or by
// WV_PAPERS_SET (the environment, else .env). It runs in Node, without Zotero, on the structure files Zotero makes:
//   set.json       { format: "weavero-papers/1", edition, opener }     opener = Zotero's reader of its structure files
//   papers.jsonl   { id, title, first, creators, structure, form: "pack" | "json", sha256 }; creators = all authors as Zotero gives them, [{ lastName, firstName }]:
//                  the outline leaves their lines out (without it only the first author, `first`, is known)
//                  and, for the links on the pages: reader (what Zotero's reader itself linked, .json.gz), readerSha256;
//                  for the matches: library (records to find the references in, "testset-library/1"), librarySha256, record (the paper's own there)
//   answers.jsonl  what the page prints, one line an answer (format "testset-answers/1"), corrected only from the page
//   cases.jsonl    { case, paper, feature, what, need, state: "guard" | "open", seenRed, damage } (test-papers-lib.mjs, judge)
//   pictures/      <paper>-p<page>.png, the page an answer was read from: named when a guard proved by damage only stops
//   today.jsonl    the kept reading, UNCHECKED: a difference is something to look at, never a fault
//
// Exit code: 0 = every guard is right. 1 = a solved case is wrong again, or could not be read. 2 = the set is broken
// or an option is wrong. No set: it says so and ends with 0, as most checkouts have none; a gate passes --required,
// and then it ends with 3, NOT RUN, which is never a pass.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { changed, exitCode, judge, publicOutput, reasons } from "./test-papers-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; i++) {
    const k = args[i].replace(/^--/, "");
    if (["required", "keep"].includes(k)) opt[k] = true;
    else if (["set", "tree", "papers", "jobs", "out", "output"].includes(k) && args[i + 1] && args[i].startsWith("--")) opt[k] = args[++i];
    else { console.error("test-papers: unknown option " + args[i]); process.exit(2); }
}

function settingOfEnvFile() {
    const f = join(ROOT, ".env");
    const m = existsSync(f) && /^WV_PAPERS_SET\s*=\s*["']?(.+?)["']?\s*$/m.exec(readFileSync(f, "utf-8"));
    return m ? m[1] : "";
}

const set = opt.set || process.env.WV_PAPERS_SET || settingOfEnvFile();
if (!set || !existsSync(join(set, "set.json"))) {
    console.log("test-papers: set not found" + (set ? " in " + set : " (WV_PAPERS_SET names no folder)") + ". NOT RUN: no case was tested.");
    process.exit(opt.required ? 3 : 0);
}

const lines = (name) => (existsSync(join(set, name)) ? readFileSync(join(set, name), "utf-8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)) : []);

/** The reader, in a process of its own: an older tree's modules never mix with this one's. */
function read(tree, papers, out) {
    return new Promise((done) => {
        const p = spawn(process.execPath, ["--import", "tsx", join(ROOT, "scripts", "test-papers-read.mts"), tree, set, out, papers.join(",")], { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"] });
        p.on("error", (e) => { console.error(String(e)); done(1); });
        p.on("exit", (code) => done(code ?? 1));
    });
}

/** The page of the answer a fault begins with ("<id>: ..."), and its picture. */
function pictureOf(fault) {
    const a = answers.find((x) => x.id && fault.startsWith(x.id + ":"));
    if (!a) return "";
    const f = join(set, "pictures", a.paper + "-p" + a.page + ".png");
    return "\n         " + (a.label ? "entry " + a.label + ", " : "") + "page " + a.page + ": " + (existsSync(f) ? f : "no picture in the set");
}

const t0 = Date.now();
let papers, answers, cases, kept;
try { papers = lines("papers.jsonl"); answers = lines("answers.jsonl"); cases = lines("cases.jsonl"); kept = lines("today.jsonl"); } catch (e) { console.error("test-papers: the set cannot be read: " + e.message); process.exit(2); }
if (opt.papers) { const w = new Set(opt.papers.split(",")); papers = papers.filter((p) => w.has(p.id)); cases = cases.filter((c) => w.has(c.paper)); }
if (!papers.length) { console.error("test-papers: no paper to read"); process.exit(2); }
for (const p of papers) {
    for (const [file, sum, what] of [[p.structure, p.sha256, "structure"], ...(p.reader ? [[p.reader, p.readerSha256, "reader's record"]] : []), ...(p.library ? [[p.library, p.librarySha256, "library"]] : [])]) {
        const f = join(set, file);
        if (!existsSync(f) || createHash("sha256").update(readFileSync(f)).digest("hex") !== sum) { console.error("test-papers: the " + what + " of " + p.id + " is absent or was changed"); process.exit(2); }
    }
}

const tree = resolve(opt.tree || ROOT), tmp = mkdtempSync(join(tmpdir(), "wv-papers-"));
const jobs = Math.max(1, Math.min(Number(opt.jobs) || 4, papers.length));
const parts = Array.from({ length: jobs }, (_, i) => papers.filter((_p, k) => k % jobs === i).map((p) => p.id));
let rows;
try {
    const codes = await Promise.all(parts.map((ids, i) => read(tree, ids, join(tmp, i + ".jsonl"))));
    rows = parts.flatMap((_, i) => (existsSync(join(tmp, i + ".jsonl")) ? readFileSync(join(tmp, i + ".jsonl"), "utf-8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []));
    if (codes.some(Boolean)) console.log("test-papers: a reader stopped early (exit " + codes.join(", ") + "): the papers it did not reach count as not read");
} finally { rmSync(tmp, { recursive: true, force: true }); }

const verdicts = judge(cases, answers, rows), n = (v) => verdicts.filter((x) => x.verdict === v).length;
for (const v of ["RED", "not read", "warning", "now right"]) for (const c of verdicts.filter((x) => x.verdict === v)) {
    console.log(v + "  " + c.case + " in " + c.paper + " (" + c.feature + "): " + c.what);
    const look = v === "RED" && c.proof === "damage";
    if (look) console.log("      Proved by damage, never seen red, and its answers were read by agents only: LOOK at the page first, the answer may be the wrong side.");
    for (const w of c.wrong.slice(0, 5)) console.log("      " + w + (look ? pictureOf(w) : ""));
    if (c.wrong.length > 5) console.log("      and " + (c.wrong.length - 5) + " more");
}
for (const r of reasons(rows)) console.log("this code could not be loaded, nothing was read with it: " + r);
const failed = rows.filter((r) => r.status !== "ok");
for (const r of failed) console.log("could not be read: " + r.paper + ": " + String(r.message || "").split("\n")[0]);
const diff = changed(kept, rows);
if (diff.length) console.log("read otherwise than in the kept reading (unchecked, to look at): " + diff.map((d) => d.paper + " " + d.part + " -" + d.gone + " +" + d.new).join("; "));
if (opt.out) writeFileSync(opt.out, JSON.stringify({ tree, verdicts, diff }, null, 1));
if (opt.output) writeFileSync(opt.output, publicOutput(rows, JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8")).version + " (" + tree.split(/[\\/]/).pop() + ")", answers.find((a) => a.type === "header")?.edition || "0").map((r) => JSON.stringify(r) + "\n").join(""));
if (opt.keep) {
    const all = new Map(kept.map((r) => [r.paper, r]));
    for (const r of rows) if (r.status === "ok") all.set(r.paper, r);
    writeFileSync(join(set, "today.jsonl.new"), [...all.values()].map((r) => JSON.stringify(r) + "\n").join(""));
    renameSync(join(set, "today.jsonl.new"), join(set, "today.jsonl"));
}
const code = exitCode(verdicts);
console.log("test-papers: " + papers.length + " papers, " + verdicts.length + " cases: " + n("right") + " right, " + n("RED") + " RED, " + n("not read") + " not read, " + n("warning") + " warning, " + n("open") + " still open, " + n("now right") + " now right; " + ((Date.now() - t0) / 1000).toFixed(1) + " s. " + (code ? "STOP" : "Pass"));
process.exit(code);
