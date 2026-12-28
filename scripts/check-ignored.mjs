// The ratchet on ignored errors in src/: per file, the number of errors ignored completely may go down,
// never up (MJT, 2026-12-24).
//
//   npm run check:ignored                          (node scripts/check-ignored.mjs; prebuild and CI run it)
//   node scripts/check-ignored.mjs --list src/x.ts (the places in a file, or under a folder, with their lines)
//   node scripts/check-ignored.mjs --update        (write the current counts as the new baseline: only lowers it)
//   node scripts/check-ignored.mjs --update --allow-move               (code moved between files)
//   node scripts/check-ignored.mjs --update --allow-raise "<reason>"   (the one way to RAISE it, see below)
//
// Why: an error nobody sees. A save that fails inside `try { ... } catch (e) {}` leaves the user with a
// change they believe is kept, and nobody with a trace of it.
//
// Counted (check-ignored-lib.mjs, over the code without its comments and strings; unit test:
// test/unit/check-ignored.unit.ts), per file under src/ (.ts, .js, .mjs):
//   - "catch":   a try's `catch` whose block does nothing: empty, only a comment, `;`, `void e;`, `e;`, a bare
//                `return` / `continue` / `break`;
//   - "promise": `.catch(() => {})` and the like: a function that does nothing or only answers a written value
//                (`() => null`, `() => undefined`, `() => ({})`), `function () {}`, a `noop`; the second function
//                of `.then(ok, () => {})` too;
//   - "void":    `void f()`: a promise nobody waits for, and whose error nobody handles. Not `void p.catch(h)`
//                nor `void p.then(ok, h)` (what h does is counted above), nor a read for the layout
//                (`void el.offsetWidth`, `void el.getBoundingClientRect()`).
// Not counted: a `catch` that logs, tells the user, or returns a value from its function.
// Limits: a promise dropped WITHOUT `void` is Oxlint's no-floating-promises (check:lint); `void` with its call
// on the next line; a handler that is a name (`.catch(h)`), unless it is called noop, ignore or nothing.
//
// A place that must ignore says why, in a few words, in a comment the check reads, and is not counted:
//     try { panel.hidePopup(); } catch (e) {}   // ignored: the window is closing
//     // ignored: the file may be gone already
//     try { await IOUtils.remove(tmp); } catch (e) {}
//     p.catch(() => { /* ignored: the caller has shown it */ });
// `ignored:` and two words at least, on a line of the place itself or in the comment just above it. Say why
// the error does not matter, not that it is ignored. Around the user's data (a save, the database, a file, a
// preference that holds data) it seldom does not: tell the user, or `Zotero.logError(e)`.
//
// Compares with scripts/ignored-baseline.json ({ total, files: { "src/...": n }, raises? }):
//   - FAILS (exit 1) when a file's count went UP (absent = 0);
//   - when counts went DOWN: a note, and passes locally; FAILS in CI (env CI) or with --strict, as check:lint
//     does: a stale baseline leaves room for a new one.
// --update refuses to raise the total, except with --allow-raise "<reason>" (a merge that brings in another
// branch's, or a change of the counter), recorded in `raises`, refused while src/ has uncommitted changes, in
// its own `build:` commit; and to raise one file while the total stays or falls, except with --allow-move
// (code moved): one repaired here must not pay for a new one there. Never edit the JSON by hand.

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ignoredErrors, judge } from "./check-ignored-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts", "ignored-baseline.json");
const EXT = /\.(ts|js|mjs)$/;

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p, out);
        else if (EXT.test(name)) out.push(relative(ROOT, p).split(sep).join("/"));
    }
    return out;
}

function current() {
    const files = {}, kinds = {}, places = {};
    let total = 0;
    for (const f of walk(join(ROOT, "src")).sort()) {
        const list = ignoredErrors(readFileSync(join(ROOT, f), "utf8"));
        if (!list.length) continue;
        places[f] = list;
        files[f] = list.length;
        total += list.length;
        for (const { kind } of list) kinds[kind] = (kinds[kind] || 0) + 1;
    }
    return { total, files, kinds, places };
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

function main() {
    const argv = process.argv.slice(2);
    const update = argv.includes("--update"), allowMove = argv.includes("--allow-move");
    const ar = argv.indexOf("--allow-raise"), allowRaise = ar >= 0, reason = allowRaise ? (argv[ar + 1] || "").trim() : "";
    const ci = !!process.env.CI && !/^(?:false|0)$/i.test(process.env.CI);
    const now = current();

    const li = argv.indexOf("--list");
    if (li >= 0) {
        const under = (argv[li + 1] || "src").split(sep).join("/").replace(/\/+$/, "");
        for (const [f, list] of Object.entries(now.places)) {
            if (f !== under && !f.startsWith(under + "/")) continue;
            const lines = readFileSync(join(ROOT, f), "utf8").split("\n");
            for (const { kind, line } of list) console.log(`${f}:${line}  ${kind}  ${lines[line - 1].trim().slice(0, 140)}`);
        }
        return;
    }
    if ((allowRaise || allowMove) && !update) fail("check:ignored: --allow-raise and --allow-move go with --update.");
    if (allowRaise && (!reason || reason.startsWith("--"))) fail('check:ignored: --allow-raise needs a reason: --update --allow-raise "<why the count goes up>"');

    const base = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;
    if (!base && !update) fail("check:ignored: no baseline (scripts/ignored-baseline.json). Write it with: node scripts/check-ignored.mjs --update");
    const { up, down, raised, moved } = judge(base, now);
    const kinds = Object.entries(now.kinds).sort().map(([k, n]) => `${k} ${n}`).join(", ");

    if (update) {
        if (raised && !allowRaise) fail(`check:ignored: --update refuses to raise the total (${base.total} -> ${now.total}). Handle the new errors instead:`, ...up,
            'Only for a merge that brings in another branch\'s, or a change of the counter: --update --allow-raise "<reason>", in its own build: commit.');
        if (moved && !allowMove) fail("check:ignored: --update refuses to raise a file's count, even with the total unchanged or lower:", ...up,
            "Handle the new error. If code MOVED between files: --update --allow-move.");
        const raises = base && Array.isArray(base.raises) ? base.raises.slice() : [];
        if (raised) {
            const dirty = srcDirty();
            if (dirty === null) fail("check:ignored: --allow-raise needs git, to check that src/ has no uncommitted change.");
            if (dirty) fail("check:ignored: --allow-raise refuses while src/ has uncommitted changes: commit the code first, then raise the baseline in its own build: commit.", dirty);
            raises.push({ date: new Date().toISOString().slice(0, 10), reason, from: base.total, to: now.total, files: up.map((s) => s.trim()) });
            console.log(`check:ignored: RAISING the baseline ${base.total} -> ${now.total}: ${reason}`);
            for (const l of up) console.log(l);
        } else if (allowRaise) console.log("check:ignored: --allow-raise not needed: the total does not go up.");
        writeFileSync(BASELINE, JSON.stringify({
            _about: "Errors ignored completely per file in src/, held by scripts/check-ignored.mjs (prebuild, CI). Lower it with `node scripts/check-ignored.mjs --update`. Raise it only with `--update --allow-raise \"<reason>\"` (a merge of another branch's, a change of the counter), in its own build: commit, never by hand.",
            total: now.total,
            files: now.files,
            ...(raises.length ? { raises } : {}),
        }, null, 2) + "\n");
        console.log(`check:ignored: baseline written: ${now.total} ignored errors (${kinds}) in ${Object.keys(now.files).length} files` + (base ? ` (was ${base.total})` : ""));
        return;
    }

    if (up.length) fail(`check:ignored: errors ignored completely went UP (total ${base.total} -> ${now.total}):`, ...up,
        "See them with `node scripts/check-ignored.mjs --list <file>`. Tell the user (around their data), or Zotero.logError(e);",
        "one that must be ignored says why on its line: // ignored: <why, in a few words>.",
        "Code moved between files: --update --allow-move. A merge of another branch's: --update --allow-raise \"<reason>\", in its own build: commit.");
    if (down.length) {
        const text = [`check:ignored: ignored errors went DOWN (total ${base.total} -> ${now.total}):`, ...down,
            "Lower the baseline: node scripts/check-ignored.mjs --update (and commit scripts/ignored-baseline.json)."];
        if (ci || argv.includes("--strict")) fail(...text, `check:ignored: the baseline is stale (${ci ? "CI" : "--strict"}): run --update and commit it.`);
        for (const l of text) console.log(l);
    } else console.log(`check:ignored: ${now.total} ignored errors (${kinds}), at the baseline.`);
}

main();
