// The ratchet on circular imports in src/: per file, the number of its imports that lie inside a circle may go
// down, never up (2026-12-31).
//
//   npm run check:circles                          (node scripts/check-circles.mjs; prebuild and CI run it)
//   node scripts/check-circles.mjs --list          (each circle, and its imports)
//   node scripts/check-circles.mjs --update        (write the current counts as the new baseline: only lowers it)
//   node scripts/check-circles.mjs --update --allow-move               (code moved between files)
//   node scripts/check-circles.mjs --update --allow-raise "<reason>"   (the one way to RAISE it, see below)
//
// Why: of two files that import each other, one runs before the other is there. What it takes from the other while
// it loads is missing: "Cannot access 'WV_WORKS_CHART_CSS' before initialization", which came or not with the
// file that was loaded first (31 Dec 2026). Each new import in a circle can move that order for all of its files.
//
// Counted (check-circles-lib.mjs; unit test: test/unit/check-circles.unit.ts), in the graph esbuild makes of
// the add-on's four bundles (ENTRIES, as zotero-plugin.config.ts): only what is left once the types are gone, so `import type`, and an
// import used as a type alone, are not counted. Nor is an `import()`, which runs later. A file that none
// of the four leads to is not seen.
//
// To take an import out of a circle: move what both need to a file of its own that imports neither (src/lib/),
// as src/lib/people-cut-say.ts.
//
// Compares with scripts/circles-baseline.json ({ total, files: { "src/...": n }, raises? }), by the rules of
// check-ignored.mjs: a file's count that went UP fails; one that went DOWN is a note, and fails in CI (env CI) or with
// --strict. --update refuses to raise the total without --allow-raise "<reason>" (recorded in `raises`, refused
// while src/ has uncommitted changes, in its own `build:` commit), and one file's without --allow-move. Never
// edit the JSON by hand.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { judge } from "./check-ignored-lib.mjs";
import { circles, ENTRIES } from "./check-circles-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts", "circles-baseline.json");
async function current() {
    const { metafile } = await build({ absWorkingDir: ROOT, entryPoints: ENTRIES, outdir: "none", bundle: true, metafile: true, write: false, logLevel: "error", platform: "neutral" });
    const graph = {};
    for (const [f, x] of Object.entries(metafile.inputs)) graph[f] = x.imports.filter((i) => i.kind === "import-statement" && !i.external).map((i) => i.path);
    return circles(graph);
}

/** Uncommitted changes under src/, or null when git cannot say. */
function srcDirty() {
    try { return execFileSync("git", ["status", "--porcelain", "--", "src"], { cwd: ROOT, encoding: "utf8" }).trim(); }
    catch { return null; }
}

function fail(...lines) {
    for (const l of lines) console.error(l);
    process.exit(1);
}

async function main() {
    const argv = process.argv.slice(2);
    const update = argv.includes("--update"), allowMove = argv.includes("--allow-move");
    const ar = argv.indexOf("--allow-raise"), allowRaise = ar >= 0, reason = allowRaise ? (argv[ar + 1] || "").trim() : "";
    const ci = !!process.env.CI && !/^(?:false|0)$/i.test(process.env.CI);
    const now = await current();

    if (argv.includes("--list")) {
        for (const c of now.circles) {
            console.log(`a circle of ${c.length} files:`);
            for (const f of c) for (const t of now.places[f] || []) console.log(`  ${f} -> ${t}`);
        }
        return;
    }
    if ((allowRaise || allowMove) && !update) fail("check:circles: --allow-raise and --allow-move go with --update.");
    if (allowRaise && (!reason || reason.startsWith("--"))) fail('check:circles: --allow-raise needs a reason: --update --allow-raise "<why the count goes up>"');

    const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;
    if (!base && !update) fail("check:circles: no baseline (scripts/circles-baseline.json). Write it with: node scripts/check-circles.mjs --update");
    const { up, down, raised, moved } = judge(base, now);
    const said = (n) => `${n} imports inside ${now.circles.length} circle(s)`;

    if (update) {
        if (raised && !allowRaise) fail(`check:circles: --update refuses to raise the total (${base.total} -> ${now.total}). Take the new imports out of the circle instead:`, ...up,
            'Only for a merge that brings in another branch\'s, or a change of the counter: --update --allow-raise "<reason>", in its own build: commit.');
        if (moved && !allowMove) fail("check:circles: --update refuses to raise a file's count, even with the total unchanged or lower:", ...up,
            "Take the new import out of the circle. If code MOVED between files: --update --allow-move.");
        const raises = base && Array.isArray(base.raises) ? base.raises.slice() : [];
        if (raised) {
            const dirty = srcDirty();
            if (dirty === null) fail("check:circles: --allow-raise needs git, to check that src/ has no uncommitted change.");
            if (dirty) fail("check:circles: --allow-raise refuses while src/ has uncommitted changes: commit the code first, then raise the baseline in its own build: commit.", dirty);
            raises.push({ date: new Date().toISOString().slice(0, 10), reason, from: base.total, to: now.total, files: up.map((s) => s.trim()) });
            console.log(`check:circles: RAISING the baseline ${base.total} -> ${now.total}: ${reason}`);
            for (const l of up) console.log(l);
        } else if (allowRaise) console.log("check:circles: --allow-raise not needed: the total does not go up.");
        writeFileSync(BASELINE, JSON.stringify({
            _about: "Imports inside a circle, per file in src/, held by scripts/check-circles.mjs (prebuild, CI). Lower it with `node scripts/check-circles.mjs --update`. Raise it only with `--update --allow-raise \"<reason>\"` (a merge of another branch's, a change of the counter), in its own build: commit, never by hand.",
            total: now.total,
            files: now.files,
            ...(raises.length ? { raises } : {}),
        }, null, 2) + "\n");
        console.log(`check:circles: baseline written: ${said(now.total)}, in ${Object.keys(now.files).length} files` + (base ? ` (was ${base.total})` : ""));
        return;
    }

    if (up.length) fail(`check:circles: imports inside a circle went UP (total ${base.total} -> ${now.total}):`, ...up,
        "See them with `node scripts/check-circles.mjs --list`. Move what both files need to one that imports neither (src/lib/).",
        "Code moved between files: --update --allow-move. A merge of another branch's: --update --allow-raise \"<reason>\", in its own build: commit.");
    if (down.length) {
        const text = [`check:circles: imports inside a circle went DOWN (total ${base.total} -> ${now.total}):`, ...down,
            "Lower the baseline: node scripts/check-circles.mjs --update (and commit scripts/circles-baseline.json)."];
        if (ci || argv.includes("--strict")) fail(...text, `check:circles: the baseline is stale (${ci ? "CI" : "--strict"}): run --update and commit it.`);
        for (const l of text) console.log(l);
    } else console.log(`check:circles: ${said(now.total)}, at the baseline.`);
}

main().catch((e) => fail("check:circles: " + ((e && e.message) || e)));
