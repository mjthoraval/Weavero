// The ratchet on explicit `any` in src/: the count may go down, never up.
//
//   npm run check:any                    (node scripts/check-any.mjs)
//   node scripts/check-any.mjs --update  (write the current counts as the new baseline)
//   node scripts/check-any.mjs --update --allow-raise "<reason>"   (the one way to RAISE it, see below)
//
// Counts, per file under src/ (.ts, .js, .mjs), each `any` in a type position (ANY_RE in
// check-any-lib.mjs, which lists the cases and their limits): `x: any`, `as any`, `Array<any>`,
// `Map<any, any>`, `Record<string, any>`, `() => any`, `T | any`, `[any, string]`, `keyof any`, ... after
// blanking comments, string literals, template-literal text (the code inside `${...}` is kept) and
// regular-expression literals. The lexer is small and heuristic: a `/` starts a regex when the previous
// significant character cannot end an expression (or after `return`, `typeof`, ...). Good enough to keep
// prose and patterns out of the count; not a parser. It lives in check-any-lib.mjs (unit test:
// test/unit/check-any.unit.ts, `npm run test:unit`).
//
// Compares with scripts/any-baseline.json ({ total, files: { "src/...": n }, raises? }) and
//   - FAILS (exit 1) when the total or any file's count went UP (a file absent from the baseline
//     counts from 0), naming each file that went up;
//   - prints a note, and passes, when it went DOWN: lower the baseline with --update and commit it. With
//     --strict (npm run check:release) that fails: a stale baseline leaves room for a new `any`.
// --update refuses to RAISE the total (code moved between files may raise one file while the total
// stays or falls; that is fine). prebuild runs the check after the typecheck.
//
// Raising it: `--update --allow-raise "<reason>"`, for the cases where the count goes up without new
// untyped code being written on this side: a merge that brings in another branch's `any` (each branch
// is held against its own baseline, so the sum can exceed both), or a change to the counter itself.
// It prints every file that goes up, records the raise (date, reason, from, to, files) in the
// baseline's `raises` list, and refuses while src/ has uncommitted changes: the raise is its own
// `build:` commit, holding scripts/any-baseline.json (and, for a counter change, the counter) only,
// so the code that brought the `any` in is reviewed in its own commit. Never edit the JSON by hand.

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { countAny } from "./check-any-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");
const BASELINE = join(ROOT, "scripts", "any-baseline.json");
const EXT = /\.(ts|js|mjs)$/;

/** Every source file under `dir`, as a repo-relative posix path. */
function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p, out);
        else if (EXT.test(name)) out.push(relative(ROOT, p).split(sep).join("/"));
    }
    return out;
}

function current() {
    const files = {};
    let total = 0;
    for (const f of walk(SRC).sort()) {
        const k = countAny(readFileSync(join(ROOT, f), "utf8"));
        if (k) { files[f] = k; total += k; }
    }
    return { total, files };
}

/** The files whose count goes up from `base` to `now`: printable lines, and { file: "a -> b" }. */
function rises(base, now) {
    const lines = [], files = {};
    for (const f of new Set([...Object.keys(base.files), ...Object.keys(now.files)])) {
        const a = base.files[f] || 0, b = now.files[f] || 0;
        if (b > a) { lines.push(`  ${f}: ${a} -> ${b} (+${b - a})`); files[f] = `${a} -> ${b}`; }
    }
    return { lines, files };
}

/** Uncommitted changes under src/ (`git status --porcelain -- src`), or null when git cannot say. */
function srcDirty() {
    try {
        return execFileSync("git", ["status", "--porcelain", "--", "src"], { cwd: ROOT, encoding: "utf8" }).trim();
    } catch {
        return null;
    }
}

function main() {
    const t0 = Date.now();
    const now = current();
    const argv = process.argv.slice(2);
    const update = argv.includes("--update");
    const ar = argv.indexOf("--allow-raise");
    const allowRaise = ar >= 0;
    const reason = allowRaise ? (argv[ar + 1] || "").trim() : "";
    const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;

    if (allowRaise && (!update || !reason || reason.startsWith("--"))) {
        console.error('check:any: --allow-raise goes with --update and a reason: --update --allow-raise "<why the count goes up>"');
        process.exit(1);
    }

    if (update) {
        const raised = !!base && now.total > base.total;
        const up = base ? rises(base, now) : { lines: [], files: {} };
        if (raised && !allowRaise) {
            console.error(`check:any: --update refuses to raise the total (${base.total} -> ${now.total}). Type the new code instead.`);
            for (const l of up.lines) console.error(l);
            console.error('Only for a merge that brings in another branch\'s any, or a counter change: --update --allow-raise "<reason>", in its own build: commit.');
            process.exit(1);
        }
        const raises = base && Array.isArray(base.raises) ? base.raises.slice() : [];
        if (raised) {
            const dirty = srcDirty();
            if (dirty === null) {
                console.error("check:any: --allow-raise needs git, to check that src/ has no uncommitted change.");
                process.exit(1);
            }
            if (dirty) {
                console.error("check:any: --allow-raise refuses while src/ has uncommitted changes: commit the code first, then raise the baseline in its own build: commit.");
                console.error(dirty);
                process.exit(1);
            }
            raises.push({ date: new Date().toISOString().slice(0, 10), reason, from: base.total, to: now.total, files: up.files });
            console.log(`check:any: RAISING the baseline ${base.total} -> ${now.total} (+${now.total - base.total}): ${reason}`);
            for (const l of up.lines) console.log(l);
            console.log("Commit scripts/any-baseline.json in its own build: commit naming the reason.");
        } else if (allowRaise) {
            console.log("check:any: --allow-raise not needed: the total does not go up.");
        }
        const doc = {
            _about: "Explicit `any` per file in src/, held by scripts/check-any.mjs (prebuild). Lower it with `node scripts/check-any.mjs --update`. Raise it only with `--update --allow-raise \"<reason>\"` (a merge of another branch's any, a counter change), in its own build: commit, never by hand.",
            total: now.total,
            files: now.files,
            ...(raises.length ? { raises } : {}),
        };
        writeFileSync(BASELINE, JSON.stringify(doc, null, 2) + "\n");
        console.log(`check:any: baseline written: ${now.total} explicit any in ${Object.keys(now.files).length} files` + (base ? ` (was ${base.total})` : ""));
        process.exit(0);
    }

    if (!base) {
        console.error("check:any: no baseline (scripts/any-baseline.json). Write it with: node scripts/check-any.mjs --update");
        process.exit(1);
    }

    const up = rises(base, now).lines, down = [];
    for (const f of new Set([...Object.keys(base.files), ...Object.keys(now.files)])) {
        const a = base.files[f] || 0, b = now.files[f] || 0;
        if (b < a) down.push(`  ${f}: ${a} -> ${b} (-${a - b})`);
    }
    const ms = Date.now() - t0;
    if (up.length || now.total > base.total) {
        console.error(`check:any: explicit \`any\` went UP (total ${base.total} -> ${now.total}). Files that went up:`);
        for (const l of up) console.error(l);
        console.error("Type it -- see .claude/rules/src-ts-core.md (\"No new any\"): zotero-types for Zotero objects, a local interface for the rest.");
        console.error('Only when the any came in with a merge of another branch (or the counter changed): node scripts/check-any.mjs --update --allow-raise "<reason>", in its own build: commit.');
        process.exit(1);
    }
    if (down.length) {
        console.log(`check:any: explicit \`any\` went DOWN (total ${base.total} -> ${now.total}):`);
        for (const l of down) console.log(l);
        console.log("Lower the baseline: node scripts/check-any.mjs --update (and commit scripts/any-baseline.json).");
        if (argv.includes("--strict")) {
            console.error("check:any: the baseline is stale (--strict): run --update and commit it.");
            process.exit(1);
        }
    } else {
        console.log(`check:any: ${now.total} explicit any, at the baseline (${ms} ms).`);
    }
}

main();
