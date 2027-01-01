// The rules of scripts/check-fixes.mjs: pure, no Node module, so the unit test
// (test/unit/check-fixes.unit.ts) can import them.

import { isTestFile } from "./test-diff-lib.mjs";

/** `fix: ...`, `fix(scope): ...`, `fix!: ...` */
const FIX_RE = /^fix(?:\([^)]*\))?!?:/i;
/** What names the guard, at the start of a line or of a sentence: "Guard: ...", "- Guards (unit): ...",
 *  "... again. Guard: ...", "Exempt from a guard: ...". */
const GUARD_RE = /(?:^[^\w\n]*|[.;)] +|\(|-- )(?:exempt(?:ed)? from (?:a|the|its) )?guards?\b[^:\n]{0,40}:[ \t]*(.*)$/gim;
/** "none" and its like with nothing after it: an exemption without its reason. */
const BARE_NONE_RE = /^(?:none|no|n\/a|exempt(?:ed)?|-+)?[\s.]*$/i;
/** The test files a message names, with their folder. */
const NAMED_RE = /\btest\/[\w./-]+?\.(?:[cm]?js|ts)\b/g;
/** A spec named without its folder or its ending: "(test: tabs.spec)", "people-map.unit.ts". */
const SPEC_NAME_RE = /[\w-]+\.(?:spec|unit)\b/;
/** How far from a fix its test may be committed apart: the guard often comes in the next `test:` commit. */
const NEAR = { after: 3, before: 2 };
/** Lines that explain nothing: trailers and the guard's own line. */
const NOT_TEXT_RE = /^(?:[\w-]+-by:|claude-session:|[^\w]*guards?\b[^:]{0,40}:).*$/gim;

/** Whether a changed file is code that a guard should cover (not a translation, a doc or a test). */
export function isCode(path) {
    return (/^src\//.test(path) && !/^src\/locale\//.test(path)) || /^scripts\/.*\.[cm]?js$/.test(path);
}

/**
 * Read the output of
 * `git log --no-merges -z --name-status --format=%x01%H%x02%P%x02%s%x02%b%x03`.
 * @returns {{ hash: string, parent: string, subject: string, body: string, files: { status: string, path: string }[] }[]}
 */
export function parseLog(out) {
    return out.split("\x01").slice(1).map((rec) => {
        const cut = rec.indexOf("\x03");
        const [hash, parents, subject, ...body] = rec.slice(0, cut).split("\x02");
        const names = rec.slice(cut + 1).split("\0").map((s) => s.replace(/^\n+/, "")).filter(Boolean);
        const files = [];
        for (let i = 0; i < names.length;) {
            const status = names[i++][0];
            if (/[RC]/.test(status)) i++;   // the old name
            files.push({ status, path: names[i++] });
        }
        return { hash, parent: parents.split(" ")[0], subject, body: body.join("\x02").trim(), files };
    });
}

/**
 * What a commit says about its guard; null when it is no fix.
 * `ok`: it changes no code, or a test is in it, or its message names a guard (an exemption: with its reason) or a spec.
 */
export function judge(c) {
    if (!FIX_RE.test(c.subject)) return null;
    const code = c.files.some((f) => isCode(f.path));
    const tests = c.files.filter((f) => f.status !== "D" && isTestFile(f.path)).map((f) => f.path);
    const guards = [...`${c.subject}\n${c.body}`.matchAll(GUARD_RE)].map((m) => m[1].trim());
    const guard = guards.find((g) => !BARE_NONE_RE.test(g)) ?? null;
    // "Guard:" with its text on the next line.
    const spec = SPEC_NAME_RE.test(c.subject + "\n" + c.body);
    const next = guard === null && /^[^\w\n]*guards?\b[^:\n]{0,40}:[ \t]*\n[ \t]*\S/im.test(c.body);
    return {
        hash: c.hash, subject: c.subject, code, tests,
        specOnly: code && !tests.length && guard === null && !next && spec,
        guard: guard ?? (next ? "(next line)" : null),
        bareNone: guard === null && !next && guards.length > 0,
        named: [...new Set(c.body.match(NAMED_RE) ?? [])],
        explained: c.body.replace(NOT_TEXT_RE, "").trim().length > 40,
        ok: !code || tests.length > 0 || guard !== null || next || spec,
    };
}

/**
 * The `test:` commits close to a commit, in the line of commits it is in (a merge ends the line).
 * @param {ReturnType<typeof parseLog>} commits  the commits of the range, merges left out
 * @returns {(hash: string) => string[]}  the hashes of those that change a test file, nearest first
 */
export function nearTests(commits) {
    const by = new Map(commits.map((c) => [c.hash, c]));
    // All the children: a branch may start on the fix, its test: commit on either side.
    const kids = new Map();
    for (const c of commits) kids.set(c.parent, [...(kids.get(c.parent) ?? []), c]);
    const isTest = (c) => /^test\b/i.test(c.subject) && c.files.some((f) => f.status !== "D" && isTestFile(f.path));
    return (hash) => {
        const out = [];
        for (let row = kids.get(hash) ?? [], n = 0; row.length && n < NEAR.after; row = row.flatMap((c) => kids.get(c.hash) ?? []), n++) {
            out.push(...row.filter(isTest).map((c) => c.hash));
        }
        for (let c = by.get(by.get(hash)?.parent), n = 0; c && n < NEAR.before; c = by.get(c.parent), n++) if (isTest(c)) out.push(c.hash);
        return out;
    };
}

/**
 * The report.
 * @param {string} range
 * @param {ReturnType<typeof judge>[]} fixes  the fixes of the range
 * @param {Set<string>} old      hashes from before the check existed: listed, they do not fail it
 * @param {(path: string) => boolean} exists  whether a file is in the range's last tree
 * @param {(hash: string) => string[]} near  nearTests() of the range
 * @returns {{ text: string, failed: number }}
 */
export function report(range, fixes, old, exists, near = () => []) {
    const row = (f) => `  ${f.hash.slice(0, 9)}  ${f.subject.slice(0, 110)}`;
    const open = fixes.filter((f) => !f.ok);
    const apart = open.filter((f) => near(f.hash).length), bad = open.filter((f) => !near(f.hash).length);
    const now = bad.filter((f) => !old.has(f.hash)), before = bad.filter((f) => old.has(f.hash));
    const count = (p) => `${fixes.filter(p).length}/${fixes.length}`;
    const out = [`[fixes] ${range}: ${fixes.length} fix commit(s)`];
    if (fixes.length) {
        out.push(`[fixes] with a test in the commit: ${count((f) => f.tests.length > 0)}; with a Guard: line: ${count((f) => f.guard !== null)}; `
            + `only a spec's name: ${fixes.filter((f) => f.specOnly).length}; `
            + `no explanation in the message: ${count((f) => !f.explained)}`);
    }
    const gone = fixes.flatMap((f) => f.named.filter((p) => !exists(p)).map((p) => `  ${f.hash.slice(0, 9)}  ${p}`));
    if (gone.length) out.push("[fixes] note: named test files that are not in this tree (renamed, or never committed):", ...gone);
    if (apart.length) {
        out.push(`[fixes] note: ${apart.length} fix(es) name no guard, with a test: commit close by (is it theirs?):`,
            ...apart.map((f) => `${row(f)}  <- ${near(f.hash).map((h) => h.slice(0, 9)).join(", ")}`));
    }
    if (before.length) out.push(`[fixes] note: ${before.length} older fix(es), from before this check, with neither a test nor a guard:`, ...before.map(row));
    if (now.length) {
        out.push(`[fixes] ERROR ${now.length} fix(es) change code, with no test in the commit or close by, and no "Guard: <spec or protocol>" line`
            + ' (or "Guard: none, <reason>"):', ...now.map((f) => row(f) + (f.bareNone ? "  (an exemption needs its reason)" : "")));
    }
    else out.push("[fixes] ok");
    return { text: out.join("\n"), failed: now.length };
}
