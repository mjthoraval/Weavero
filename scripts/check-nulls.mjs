// "May be missing", file by file: src/ is type-checked again with strictNullChecks on, and every file must pass but
// those listed in scripts/nulls-todo.json (MJT, 2026-12-26).
//
//   npm run check:nulls                                             (node scripts/check-nulls.mjs; the typecheck runs it)
//   node scripts/check-nulls.mjs --list src/x.ts                    (the errors of a file, or under a folder, listed or not)
//   node scripts/check-nulls.mjs --update                           (take the files that pass now off the list)
//   node scripts/check-nulls.mjs --update --allow-add "<reason>"    (put a file back on it, see below)
//
// Why: with the flag off, TypeScript lets `doc.querySelector(x).remove()` through, though nothing may be found.
// The list holds the files NOT ready, so it only gets shorter, and a new file has to pass from its first day.
// An error in a listed file is not counted. A file that passes may start to fail through another one (a function that
// now answers null): that is the point of the check.
//
// Repair an error for real: handle the missing case. Never `!` or `as` only to silence it; where the value cannot be
// missing, say why in a few words. src/gecko-nulls.d.ts holds the few places where the types themselves are wrong.
//
// --allow-add is for the merge of a branch made before this check: its errors are its own to repair, later. The
// reason is kept in the list's `added`. The merge script may run a plain --update at each cut.

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseTsc, judge } from "./check-nulls-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIST = join(ROOT, "scripts", "nulls-todo.json");

function fail(...lines) {
    for (const l of lines) console.error(l);
    process.exit(1);
}

function run() {
    const r = spawnSync(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.nulls.json", "--noEmit", "--pretty", "false"],
        { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (r.error) throw r.error;
    const { files, rest } = parseTsc(r.stdout);
    // An answer that is not a list of errors in files: the check did not run (a wrong option, a crash).
    if (rest.length || r.signal || (r.status !== 0 && !Object.keys(files).length)) fail(`check:nulls: tsc did not check the files (exit ${r.status}):`, ...rest.slice(0, 20), r.stderr.slice(0, 2000));
    return files;
}

function main() {
    const argv = process.argv.slice(2), t0 = Date.now();
    const update = argv.includes("--update"), at = argv.indexOf("--allow-add"), add = at >= 0, reason = add ? (argv[at + 1] || "").trim() : "";
    if (add && (!update || !reason || reason.startsWith("--"))) fail('check:nulls: --allow-add goes with --update and a reason: --update --allow-add "<why the file cannot pass yet>"');
    const files = run(), doc = JSON.parse(readFileSync(LIST, "utf8")), n = (f) => files[f].length;
    const show = (f) => files[f].flatMap((e) => e.text);

    const li = argv.indexOf("--list");
    if (li >= 0) {
        const under = (argv[li + 1] || "src").replace(/\\/g, "/").replace(/\/+$/, "");
        for (const f of Object.keys(files).sort()) if (f === under || f.startsWith(under + "/")) console.log(show(f).join("\n"));
        return;
    }

    const { bad, ready } = judge(doc.files, files);
    if (bad.length && !add) fail(...bad.flatMap(show),
        `check:nulls: a value that may be missing, in ${bad.length} file${bad.length > 1 ? "s" : ""} that must pass (${bad.map((f) => `${f} ${n(f)}`).join(", ")}). Handle the missing case; the header of scripts/check-nulls.mjs says how.`);
    if (update) {
        const next = { ...doc, files: Object.keys(files).filter((f) => bad.includes(f) || doc.files.includes(f)).sort() };
        if (bad.length) next.added = [...(doc.added || []), { date: new Date().toISOString().slice(0, 10), reason, files: bad.map((f) => `${f}: ${n(f)}`) }];
        writeFileSync(LIST, JSON.stringify(next, null, 2) + "\n");
        console.log(`check:nulls: ${next.files.length} files on the list (was ${doc.files.length})${bad.length ? ", added: " + bad.join(", ") : ""}.`);
        return;
    }
    if (ready.length) console.log(`check:nulls: ready, take off the list (node scripts/check-nulls.mjs --update): ${ready.join(", ")}`);
    const left = Object.values(files).reduce((a, list) => a + list.length, 0);
    console.log(`check:nulls: ok, ${doc.files.length - ready.length} files not ready yet, ${left} errors in them (${Date.now() - t0} ms).`);
}

main();
