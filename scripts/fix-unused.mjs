// Removes what `tsc --noUnusedLocals --noUnusedParameters` reports (TS6133, "declared but its value is
// never read"), the mechanical cases only, and lists the rest for a person. Written for the "Yes to all"
// tidy-up of 2026-11-29 (work/TODO.md, "Remove unused locals and parameters"), to be run again after
// other branches merge: tsconfig.json has both flags on since then, so a branch that brings an unused
// name in fails the typecheck, and this tool does the mechanical part of the fix.
//
//   node scripts/fix-unused.mjs                       list every finding by kind (nothing written)
//   node scripts/fix-unused.mjs --apply               apply the mechanical kinds
//   node scripts/fix-unused.mjs --apply --only src/lib --only src/index.ts
//                                                     only files under these paths (repeatable)
//   node scripts/fix-unused.mjs --apply --kinds import,param
//                                                     only these kinds (default: import,param,pure,call)
//   node scripts/fix-unused.mjs --diag <file>         read tsc's output from a file instead of running tsc
//
// Run it until it applies nothing: a removal can leave another name unused. Then `npm run typecheck`.
//
// The kinds, and what --apply does with each (behaviour stays the same; nothing a caller passes moves):
//   import   an unused import specifier: removed (the whole statement when it named nothing else).
//   param    an unused parameter: renamed `_name`, never removed -- its position and the function's
//            `length` stay as they are (a hook, an event, a Zotero override or Mocha's `function (done)`
//            still passes and reads the same arguments); a property of a destructured parameter
//            (`({ id, version }) =>`) is dropped from the pattern, an array element becomes a hole.
//   pure     `const x = <literal | identifier | function | object/array of these>;`: the statement
//            removed.
//   call     `const x = f(...)` / `new X(...)` / `await ...`: the declaration dropped, the expression
//            kept as a statement (it may append an element, start work, throw on purpose).
//   manual   anything else -- a call that only reads (`getAttribute`, `querySelector`, `String()`, ...), a property read (`const w = row.offsetWidth` forces a reflow, `const _ =
//            r.tabID` throws for a dead reader: both on purpose), a name assigned again later, several
//            declarators, a function or class member, a trailing comment that would lose its line:
//            listed only.
// Never: a catch binding (tsc does not report them), anything outside the reported names.
//
// Parses with oxc-parser (the copy knip brings, already in package-lock.json); its offsets are UTF-16, as
// tsc's columns. The decisions are in fix-unused-lib.mjs (unit test: test/unit/fix-unused.unit.ts).

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseSync } from "oxc-parser";
import { parseDiagnostics, decide, applyEdits } from "./fix-unused-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function runTsc() {
    const tsc = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "tsc.cmd" : "tsc");
    try {
        execFileSync(tsc, ["--noEmit", "--noUnusedLocals", "--noUnusedParameters", "--pretty", "false"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20, shell: process.platform === "win32" });
        return "";
    } catch (e) {
        return String(e.stdout || "");
    }
}

function main(argv) {
    const only = [], kinds = new Set(["import", "param", "pure", "call"]);
    let apply = false, diagFile = null;
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--apply") apply = true;
        else if (a === "--only") only.push(argv[++i].replace(/\\/g, "/").replace(/\/$/, ""));
        else if (a === "--kinds") { kinds.clear(); for (const k of argv[++i].split(",")) kinds.add(k.trim()); }
        else if (a === "--diag") diagFile = argv[++i];
        else { console.error("unknown argument: " + a); process.exit(2); }
    }
    const text = diagFile ? readFileSync(diagFile, "utf8") : runTsc();
    const diags = parseDiagnostics(text).filter((d) => !only.length || only.some((o) => d.file === o || d.file.startsWith(o + "/")));
    const byFile = new Map();
    for (const d of diags) { if (!byFile.has(d.file)) byFile.set(d.file, []); byFile.get(d.file).push(d); }
    const tally = {}, listed = [];
    let written = 0;
    for (const [file, ds] of byFile) {
        const path = join(ROOT, file);
        const src = readFileSync(path, "utf8");
        const res = parseSync(file, src);
        if (res.errors && res.errors.length) { for (const d of ds) listed.push(["manual", d, "the file does not parse"]); continue; }
        const edits = [];
        for (const d of ds) {
            const r = decide(src, res.program, d);
            const k = r.edit ? r.kind : "manual";
            tally[k] = (tally[k] || 0) + 1;
            listed.push([k, d, r.why]);
            if (r.edit && kinds.has(k)) edits.push(r.edit);
        }
        if (apply && edits.length) {
            const { text: out, applied } = applyEdits(src, edits);
            if (out !== src) { writeFileSync(path, out); written += applied; }
        }
    }
    listed.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1].file < b[1].file ? -1 : a[1].file > b[1].file ? 1 : a[1].line - b[1].line));
    for (const [k, d, why] of listed) console.log(k.padEnd(7) + d.file + ":" + d.line + ":" + d.col + "  " + d.name + "  -- " + why);
    console.log("[fix-unused] " + diags.length + " finding(s): " + Object.entries(tally).map(([k, n]) => k + " " + n).join(", ") + (apply ? "; " + written + " edit(s) written (kinds " + [...kinds].join(",") + ")" : "; nothing written (--apply to write)"));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main(process.argv.slice(2));
