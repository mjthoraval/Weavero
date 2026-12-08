// The lint ratchet on src/ (and on test/'s fixed waits): a file's count for a rule may go down, never up.
//
//   npm run check:lint                     (node scripts/check-lint.mjs; prebuild runs it)
//   node scripts/check-lint.mjs --update   (write the current counts as the new baseline: only lowers it)
//   node scripts/check-lint.mjs --update --allow-move               (code moved between files, see below)
//   node scripts/check-lint.mjs --update --allow-raise "<reason>"   (the one way to RAISE it, see below)
//   npm run lint                           (the findings themselves, readable)
//
// Runs Oxlint with .oxlintrc.json (type-aware through oxlint-tsgolint, built on TypeScript 7) over src/,
// with --report-unused-disable-directives, counts its findings per file and rule, adds three pseudo-rules,
// and compares with scripts/lint-baseline.json ({ total, rules: { rule: n }, files: { "src/...": { rule: n } }, raises? }):
//   - "(disable directive)": each `oxlint-disable` / `eslint-disable` comment in a file. A directive hides
//     findings from the count, so adding one is an increase like a new finding;
//   - "(unused disable directive)": a directive Oxlint reports as hiding nothing;
//   - "(test fixed wait)", over test/ (2026-11-30): each `sleep(N)` / `delay(N)` / `new Promise(r =>
//     setTimeout(r, N))` of 100 ms or more with no `fixed-wait: <why>` comment on its line or the line above
//     (check-lint-lib.mjs countFixedWaits). The existing ones are the baseline; a new one fails until it
//     waits for a state instead (`wvT.waitFor`) or says why the time itself is the point.
// Then:
//   - FAILS (exit 1) when any file's count for any rule went UP (a file or rule absent from the baseline
//     counts from 0), naming each one; fix the new finding (`npm run lint` shows it with its location).
//     When no rule's total went up, the message says so: a move (or a rename) shows up this way;
//   - FAILS when the baseline holds type-aware findings and the run has none: the backend did not run
//     (missing oxlint-tsgolint binary, a tsconfig it cannot read), which would otherwise pass silently;
//   - when counts went DOWN: prints them and passes locally (lower the baseline with --update and commit
//     it), but FAILS in CI (env CI set, as on GitHub Actions) or with --strict: a stale baseline leaves
//     headroom that a later finding in the same file would use up silently.
//
// --update writes the current counts. It refuses:
//   - to RAISE a known rule's total (a rule new to the baseline, just switched on in .oxlintrc.json, records
//     its first count), unless --allow-raise "<reason>": for the cases where the count goes up without new
//     code on this side -- a merge that brings in another branch's findings, a tsconfig change (2026-11-29:
//     strict1's useUnknownInCatchVariables makes every `"..." + e` in a catch an `unknown` operand, about
//     +3049 findings in no-base-to-string and restrict-plus-operands), an Oxlint/tsgolint upgrade or a rule
//     option change. It prints every rise, records it (date, reason, rule totals) in the baseline's `raises`
//     list, and refuses while src/ has uncommitted changes: the raise is its own `build:` commit, holding
//     scripts/lint-baseline.json (and the config change, if that is the cause) only. A rule NEW to the
//     baseline records its first count without the flag; with it, that first count also goes into `raises`
//     with its reason (the (test fixed wait) rule's 2026-11-30 entry);
//   - to raise one FILE's count for a known rule while no total rises, unless --allow-move: code moved from
//     file A to file B lowers A and raises B by the same count. Without the flag, a finding fixed in A pays
//     for a new one in B, which is exactly what the ratchet must not allow.
// Never edit the JSON by hand.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync, execFileSync } from "node:child_process";
import { tally, compare, updateDecision, countDirectives, countFixedWaits } from "./check-lint-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts", "lint-baseline.json");
const OXLINT = join(ROOT, "node_modules", "oxlint", "bin", "oxlint");
const SRC_EXT = /\.(?:[cm]?[jt]s|tsx|jsx)$/;

/** The disable directives per file under src/ ({ "src/...": n }, files with none left out). */
function directives(dir = join(ROOT, "src"), out = {}) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) directives(p, out);
        else if (SRC_EXT.test(name)) {
            const n = countDirectives(readFileSync(p, "utf8"));
            if (n) out[relative(ROOT, p).split(sep).join("/")] = n;
        }
    }
    return out;
}

/** The unjustified fixed waits per file under test/ ({ "test/...": n }, files with none left out). Not
 *  test/unit/: the Node tier runs no Zotero, and its own cases spell waits out as strings. */
function fixedWaits(dir = join(ROOT, "test"), out = {}) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) { if (p !== join(ROOT, "test", "unit")) fixedWaits(p, out); }
        else if (SRC_EXT.test(name)) {
            const n = countFixedWaits(readFileSync(p, "utf8"));
            if (n) out[relative(ROOT, p).split(sep).join("/")] = n;
        }
    }
    return out;
}

function run() {
    const r = spawnSync(process.execPath, [OXLINT, "-f", "json", "--report-unused-disable-directives", "src/"], {
        cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
    });
    if (r.error) throw r.error;
    let doc;
    try { doc = JSON.parse(r.stdout); } catch {
        console.error("check:lint: oxlint gave no JSON (exit " + r.status + "):\n" + (r.stderr || r.stdout).slice(0, 2000));
        process.exit(1);
    }
    if (r.stderr.trim()) console.error(r.stderr.trim().slice(0, 2000));
    return { now: tally(doc.diagnostics || [], directives(), fixedWaits()), linted: doc.number_of_files };
}

/** Uncommitted changes under src/ (`git status --porcelain -- src`), or null when git cannot say. */
function srcDirty() {
    try {
        return execFileSync("git", ["status", "--porcelain", "--", "src"], { cwd: ROOT, encoding: "utf8" }).trim();
    } catch {
        return null;
    }
}

const withFindings = (t) => Object.keys(t.files).length;

function main() {
    const t0 = Date.now();
    const argv = process.argv.slice(2);
    const update = argv.includes("--update");
    const allowMove = argv.includes("--allow-move");
    const ar = argv.indexOf("--allow-raise");
    const allowRaise = ar >= 0;
    const reason = allowRaise ? (argv[ar + 1] || "").trim() : "";
    const ci = !!process.env.CI && !/^(?:false|0)$/i.test(process.env.CI);
    const strict = argv.includes("--strict") || ci;

    if ((allowRaise || allowMove) && !update) {
        console.error("check:lint: --allow-raise and --allow-move go with --update.");
        process.exit(1);
    }
    if (allowRaise && (!reason || reason.startsWith("--"))) {
        console.error('check:lint: --allow-raise needs a reason: --update --allow-raise "<why the count goes up>"');
        process.exit(1);
    }

    const { now, linted } = run();
    const ms = Date.now() - t0;
    const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;

    if (base && compare(base, now).backendMissing) {
        console.error("check:lint: no type-aware finding at all, against " +
            "a baseline that has them: the type-aware backend (oxlint-tsgolint) did not run. Reinstall the devDependencies (npm ci).");
        process.exit(1);
    }

    if (update) {
        const d = updateDecision(base, now, { allowMove, allowRaise });
        if (d.action === "refuse-raise") {
            console.error("check:lint: --update refuses to raise a rule's total. Fix the new findings instead:");
            for (const l of d.rules) console.error("  " + l);
            console.error('Only for a merge that brings in another branch\'s findings, a tsconfig/Oxlint/rule-option change: --update --allow-raise "<reason>", in its own build: commit.');
            process.exit(1);
        }
        if (d.action === "refuse-move") {
            console.error("check:lint: --update refuses to raise a file's count, even with every rule's total unchanged or lower:");
            for (const l of d.files) console.error(l);
            console.error("Fix the new finding. If code MOVED between files (the counts above are the moved findings): --update --allow-move.");
            process.exit(1);
        }
        const raises = base && Array.isArray(base.raises) ? base.raises.slice() : [];
        if (d.action === "raise") {
            const dirty = srcDirty();
            if (dirty === null) {
                console.error("check:lint: --allow-raise needs git, to check that src/ has no uncommitted change.");
                process.exit(1);
            }
            if (dirty) {
                console.error("check:lint: --allow-raise refuses while src/ has uncommitted changes: commit the code first, then raise the baseline in its own build: commit.");
                console.error(dirty);
                process.exit(1);
            }
            const rules = {};
            for (const l of d.rules) { const i = l.lastIndexOf(": "); rules[l.slice(0, i)] = l.slice(i + 2); }
            raises.push({ date: new Date().toISOString().slice(0, 10), reason, from: base.total, to: now.total, rules });
            console.log(`check:lint: RAISING the baseline ${base.total} -> ${now.total} (+${now.total - base.total}): ${reason}`);
            for (const l of d.rules) console.log("  " + l);
            console.log("Commit scripts/lint-baseline.json in its own build: commit naming the reason.");
        } else if (allowRaise) {
            console.log("check:lint: --allow-raise not needed: no rule's total goes up.");
        }
        if (d.files.length && d.action === "write") {
            console.log(`check:lint: ${d.files.length} file counts go up with the totals unchanged or lower (--allow-move):`);
            for (const l of d.files) console.log(l);
        }
        const doc = {
            _about: "Oxlint findings per file and rule in src/ (.oxlintrc.json), plus disable directives, plus test/'s unjustified fixed waits, held by scripts/check-lint.mjs (prebuild). Lower it with `node scripts/check-lint.mjs --update`. Raise it only with `--update --allow-raise \"<reason>\"` (a merge of another branch's findings, a tsconfig or tool change), in its own build: commit, never by hand.",
            total: now.total,
            rules: now.rules,
            files: now.files,
            ...(raises.length ? { raises } : {}),
        };
        writeFileSync(BASELINE, JSON.stringify(doc, null, 2) + "\n");
        console.log(`check:lint: baseline written: ${now.total} findings, ${linted} files linted, ${withFindings(now)} with findings` + (base ? ` (was ${base.total})` : ""));
        process.exit(0);
    }

    if (!base) {
        console.error("check:lint: no baseline (scripts/lint-baseline.json). Write it with: node scripts/check-lint.mjs --update");
        process.exit(1);
    }

    const { up, down } = compare(base, now);
    if (up.length) {
        const d = updateDecision(base, now);
        console.error(`check:lint: lint findings went UP (total ${base.total} -> ${now.total}). Per file and rule:`);
        for (const l of up) console.error(l);
        if (d.action === "refuse-raise") {
            console.error("See them with `npm run lint`; fix the new code (do not raise the baseline).");
        } else if (d.action === "write") {
            console.error("Only rules new to the baseline (just switched on in .oxlintrc.json): record their first counts with node scripts/check-lint.mjs --update.");
        } else {
            console.error("No rule's total went up. Moved or renamed code? Then: node scripts/check-lint.mjs --update --allow-move. " +
                "Otherwise a finding fixed elsewhere is paying for a new one here: fix it (`npm run lint`).");
        }
        process.exit(1);
    }
    if (down.length) {
        const say = strict ? console.error : console.log;
        say(`check:lint: findings went DOWN (total ${base.total} -> ${now.total}):`);
        for (const l of down) say(l);
        say("Lower the baseline: node scripts/check-lint.mjs --update (and commit scripts/lint-baseline.json).");
        if (strict) {
            console.error("check:lint: the baseline is stale" + (ci ? " (CI)" : " (--strict)") + ": run --update and commit it.");
            process.exit(1);
        }
    } else {
        console.log(`check:lint: ${now.total} findings, ${linted} files linted, ${withFindings(now)} with findings, at the baseline (${ms} ms).`);
    }
}

main();
