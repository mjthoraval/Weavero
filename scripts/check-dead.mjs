// Dead code report (Knip, knip.json): unused files, exports, types and dependencies, against a baseline.
//
//   npm run check:dead                     (node scripts/check-dead.mjs: the report; always exits 0 for now)
//   node scripts/check-dead.mjs --update   (write the current findings as the new baseline)
//   node scripts/check-dead.mjs --strict   (exit 1 when a kind's count went UP: for when this becomes a gate)
//
// REPORT-ONLY for now (2026-11-29, coding-practices proposal 8): removals go with the unused-locals cleanup
// later, not here. It prints the counts per kind against scripts/dead-baseline.json, the findings that are
// new since the baseline, and the files holding the most unused exports.
//
// What Knip does NOT see in this repo: class members (dropped in Knip v6), the method bundles reached through
// `Object.assign(WeaveroPlugin.prototype, ...)` and `this._wv*` calls (an exported bundle is "used" once
// index.ts imports it, whatever methods inside it are dead), and anything a spec reaches through
// `Zotero.Weavero` at run time. An "unused export" is often a constant only its own file uses: dropping
// the `export` is the fix, not deleting the code.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts", "dead-baseline.json");
const KNIP = join(ROOT, "node_modules", "knip", "bin", "knip.js");
const KINDS = ["files", "dependencies", "devDependencies", "unlisted", "unresolved", "binaries",
    "exports", "nsExports", "types", "nsTypes", "enumMembers", "namespaceMembers", "duplicates"];

/** Knip's JSON report as { kind: ["file:name", ...] }, each list sorted. */
function current() {
    const r = spawnSync(process.execPath, [KNIP, "--no-progress", "--no-exit-code", "--no-config-hints", "--reporter", "json"], {
        cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
    });
    if (r.error) throw r.error;
    let doc;
    try { doc = JSON.parse(r.stdout); } catch {
        console.error("check:dead: knip gave no JSON (exit " + r.status + "):\n" + (r.stderr || r.stdout).slice(0, 2000));
        process.exit(1);
    }
    const out = Object.fromEntries(KINDS.map((k) => [k, []]));
    for (const f of doc.issues || []) {
        const file = String(f.file).replace(/\\/g, "/");
        for (const k of KINDS) {
            const v = f[k];
            const list = Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v).flat() : [];
            for (const x of list) out[k].push(k === "files" ? file : `${file}:${x.name}`);
        }
    }
    for (const k of KINDS) out[k] = [...new Set(out[k])].sort();
    return out;
}

function main() {
    const t0 = Date.now();
    const now = current();
    const ms = Date.now() - t0;
    const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;

    if (process.argv.includes("--update")) {
        const counts = Object.fromEntries(KINDS.filter((k) => now[k].length).map((k) => [k, now[k].length]));
        const items = Object.fromEntries(KINDS.filter((k) => now[k].length).map((k) => [k, now[k]]));
        writeFileSync(BASELINE, JSON.stringify({
            _about: "Knip findings (knip.json) at the baseline, written by `node scripts/check-dead.mjs --update`. Report-only for now: lower it as dead code is removed.",
            counts, items,
        }, null, 2) + "\n");
        console.log("check:dead: baseline written: " + Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(", "));
        return;
    }

    const lines = [], newItems = [];
    let up = false;
    for (const k of KINDS) {
        const was = base ? (base.items?.[k] || []) : [];
        const n = now[k].length;
        if (!n && !was.length) continue;
        const diff = n - was.length;
        if (diff > 0) up = true;
        lines.push(`  ${k}: ${n}` + (base ? ` (baseline ${was.length}, ${n} - ${was.length} = ${diff >= 0 ? "+" : ""}${diff})` : ""));
        const old = new Set(was);
        for (const x of now[k]) if (base && !old.has(x)) newItems.push(`  new ${k}: ${x}`);
    }
    console.log(`check:dead (Knip, ${ms} ms, report-only):` + (lines.length ? "" : " nothing unused."));
    for (const l of lines) console.log(l);
    if (newItems.length) { console.log("Since the baseline:"); for (const l of newItems) console.log(l); }
    const perFile = {};
    for (const x of [...now.exports, ...now.types]) { const f = x.slice(0, x.lastIndexOf(":")); perFile[f] = (perFile[f] || 0) + 1; }
    const top = Object.entries(perFile).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (top.length) console.log("Most unused exports + types: " + top.map(([f, n]) => `${f} ${n}`).join(", "));
    if (!base) console.log("No baseline yet: node scripts/check-dead.mjs --update");
    if (process.argv.includes("--strict") && up) process.exit(1);
}

main();
