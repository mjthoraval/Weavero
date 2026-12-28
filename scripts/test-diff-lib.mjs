// The parser of scripts/test-diff.mjs: pure, no Node module, so the unit test
// (test/unit/test-diff.unit.ts) can import it. What it flags is documented in test-diff.mjs.

/** A test or suite opener: `it("...")`, `describe('...')`, `context(`...`)`, also with `.skip`/`.only`
 *  or an `x` prefix (`xit`), so that `it` -> `xit` is one row (the skip), not a removed test as well. */
const BLOCK_RE = /\b(?:x(?=(?:it|describe|context|specify)\b))?(it|describe|context|specify|test)(?:\.(?:skip|only))?\s*\(\s*(["'`])((?:\\.|(?!\2).)*)\2/;
/** An assertion line: chai's assert/expect/should, node:assert, a bare `assert(`. */
const ASSERT_RE = /\bassert\s*[.(]|\bexpect\s*\(|\.should\b/;
/** Disabling or focusing a test. */
const SKIP_RE = /\b(?:it|describe|context|specify|test)\s*\.\s*(?:skip|only)\b|\bx(?:it|describe|context|specify)\s*\(|\.skip\s*\(\s*\)|\bif\s*\(\s*(?:false|0|!1|!true|null|undefined)\s*\)/;
/** A test that ends the whole run: with exit code 0, mocha's run then counts as passed. */
const EXIT_RE = /\bprocess\s*(?:\.\s*|\[\s*["'`])(?:exit|exitCode|reallyExit|abort|kill)\b/;
/** SKIP_RE with the name in brackets (`it["skip"]`): read before the strings are emptied. */
const SKIP_KEY_RE = /\b(?:it|describe|context|specify|test)\s*\[\s*["'`](?:skip|only)["'`]\s*\]/;
/** A test or suite opener that is switched off or focused. */
const OFF_BLOCK_RE = /\b(?:x(?:it|describe|context|specify)|(?:it|describe|context|specify|test)\.(?:skip|only))\s*\(\s*["'`]/;
/** What follows the title when the opener opens the test's body and nothing else. */
const OPENS_BODY_RE = /^\s*,\s*(?:async\s*)?(?:function\b[^(]*\([^)]*\)|\([^)]*\)\s*=>|[\w$]+\s*=>)\s*\{\s*(?:\/\/.*|\/\*[^*]*\*\/\s*)?$/;
/** A mocha timeout: `this.timeout(<arg>)`, `.timeout(<arg>)`, `timeout: N` (underscores allowed in N).
 *  The `.timeout(` argument is taken whole, so an expression (`10 * 90000`) is seen rather than missed. */
const TIMEOUT_RE = /\.timeout\s*\(\s*([^()]*?)\s*\)|\btimeout\s*:\s*([0-9][0-9_]*)\b/g;
/** An early exit: a bare `return;` (also `if (x) return;`), which ends a test as a pass. */
const RETURN_RE = /\breturn\s*(?:undefined\s*|void 0\s*)?(?:;|$)/;

const JS_EOL_RE = /[\r\u2028\u2029]/;
const TEST_FILE_RE = /^test\/.*\.(?:[cm]?js|ts)$/;

/** Whether a repo-relative path is a test file the report covers. */
export function isTestFile(path) {
    return TEST_FILE_RE.test(path);
}

/** Whether a run picks the file up: `npm test` (the specs directly in test/) or `npm run test:unit`. */
export function isRun(path) {
    return /^test\/[^/]+\.spec\.js$/.test(path) || /^test\/unit\/.*\.unit\.ts$/.test(path);
}

/** The files under test/ whose content the diff does not show (scripts/git-changes.mjs), as findings. */
export function hiddenTests(paths) {
    return paths.filter((p) => p.startsWith("test/")).map((file) =>
        ({ kind: "content hidden", file, line: 0, detail: "git shows none of its content (a NUL byte in it?)" }));
}

/** Code part of a line: a trailing `// ...` comment and surrounding blanks dropped (heuristic). */
function code(line) {
    const i = line.search(/(^|[^:"'`])\/\//);   // not `http://`, not inside a simple string start
    return (i < 0 ? line : line.slice(0, i + 1)).trim();
}

const norm = (line) => line.replace(/\s+/g, " ").trim();

/** Whether the code part of a line is only a comment (removed comments are not removed tests). */
const isComment = (line) => /^\s*(\/\/|\/\*|\*)/.test(afterComments(line));

/** A line without the block comments that end on it before its code: "/* why *\/ it.skip(" runs the skip. */
function afterComments(line) {
    let s = line.trimStart();
    while (/^(?:\/\*|\*)/.test(s)) {
        const end = s.indexOf("*/", s.startsWith("/*") ? 2 : 0);
        if (end < 0) break;
        s = s.slice(end + 2).trimStart();
    }
    return s;
}

/** How lines leave a block comment they did not open or close themselves: "opened", "closed" or "". */
function commentLeft(lines) {
    let open = false, closed = false;
    for (const l of lines) {
        const s = unquoted(l);
        for (const m of s.matchAll(/\/\/.*|\/\*|\*\//g)) {
            if (open) { if (m[0] === "*/" || m[0].includes("*/")) open = false; }
            else if (m[0] === "/*") open = true;
            else if (m[0] === "*/") closed = true;
        }
    }
    return open ? "opened" : closed ? "closed" : "";
}

/** A line with the contents of its one-line string literals emptied: `"it.skip"` in a message or a
 *  fixture is not a skip. */
const unquoted = (line) => line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "$1$1");

/** The title of the test or suite a line opens, with its kind, or null. */
export function blockOf(line) {
    if (isComment(line)) return null;
    const m = BLOCK_RE.exec(line);
    return m ? { kind: m[1], title: m[3] } : null;
}

/**
 * The timeouts set on a line. `ms` is the value in ms, Infinity for 0 (in mocha, 0 switches the timeout
 * off), or null for a `.timeout(...)` argument that is not a plain number; `expr` is the argument as written.
 * @returns {{ ms: number | null, expr: string }[]}
 */
export function timeoutsOf(line) {
    if (isComment(line)) return [];
    const out = [];
    for (const m of unquoted(line).matchAll(TIMEOUT_RE)) {   // not a `.timeout(` inside a string or fixture
        const raw = (m[1] ?? m[2]).trim();
        if (m[1] !== undefined && raw === "") continue;   // `.timeout()` reads the value, sets nothing
        if (/^[0-9][0-9_]*$/.test(raw)) {
            const n = Number(raw.replace(/_/g, ""));
            out.push({ ms: n === 0 ? Infinity : n, expr: raw });
        } else {
            out.push({ ms: null, expr: raw });
        }
    }
    return out;
}

const fmtMs = (ms) => (ms === Infinity ? "0 (no timeout)" : `${ms} ms`);

/**
 * Parse `git diff --unified=0` output into files and hunks.
 * @param {string} text
 * @param {{ status: string, oldPath: string, path: string }[]} [entries]  git's own list of the files, one per
 *   section (scripts/git-changes.mjs): the names in the patch's headers may be quoted, or hold " b/"
 * @returns {{ path: string, oldPath: string, status: "A"|"D"|"M", hunks: { removed: {line: number, text: string}[], added: {line: number, text: string}[] }[] }[]}
 */
export function parseDiff(text, entries) {
    const files = [];
    let f = null, h = null, oldLn = 0, newLn = 0;
    for (const raw of text.split(/\r?\n/)) {
        if (raw.startsWith("diff --git ")) {
            const m = /^diff --git a\/(.*) b\/(.*)$/.exec(raw);
            const e = entries ? entries[files.length] : { oldPath: m ? m[1] : "", path: m ? m[2] : "" };
            f = { path: e.path, oldPath: e.oldPath, status: "M", hunks: [] };
            files.push(f); h = null; continue;
        }
        if (!f) continue;
        if (raw.startsWith("new file mode")) { f.status = "A"; continue; }
        if (raw.startsWith("deleted file mode")) { f.status = "D"; continue; }
        if (!h && (raw.startsWith("--- ") || raw.startsWith("+++ "))) continue;   // in a hunk: a line "++ x"
        const hm = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
        if (hm) {
            oldLn = Number(hm[1]); newLn = Number(hm[2]);
            h = { removed: [], added: [] }; f.hunks.push(h); continue;
        }
        if (!h) continue;
        // JavaScript also ends a line at a lone CR, U+2028 and U+2029; git does not.
        if (raw.startsWith("-")) { for (const t of raw.slice(1).split(JS_EOL_RE)) h.removed.push({ line: oldLn, text: t }); oldLn++; }
        else if (raw.startsWith("+")) { for (const t of raw.slice(1).split(JS_EOL_RE)) h.added.push({ line: newLn, text: t }); newLn++; }
        else if (raw.startsWith(" ")) { oldLn++; newLn++; }
    }
    return files;
}

/**
 * Line texts per file, taken one occurrence at a time: a removed line is matched by ONE added line of
 * the same text, so a text that occurs 9 times in the suite cannot hide a removal by being added once
 * somewhere else.
 */
class Pool {
    constructor() { this.m = new Map(); }
    add(text, file) {
        let byFile = this.m.get(text);
        if (!byFile) this.m.set(text, (byFile = new Map()));
        byFile.set(file, (byFile.get(file) || 0) + 1);
    }
    /** Take one occurrence of `text` from the first of `files` that has one; the file taken from, or null. */
    take(text, files) {
        const byFile = this.m.get(text);
        if (!byFile) return null;
        for (const f of files) {
            const n = byFile.get(f) || 0;
            if (n > 0) { byFile.set(f, n - 1); return f; }
        }
        return null;
    }
    /** The files that still hold an occurrence of `text`. */
    filesWith(text) {
        const byFile = this.m.get(text);
        return byFile ? [...byFile].filter(([, n]) => n > 0).map(([f]) => f) : [];
    }
}

/**
 * The findings of a diff restricted to test files.
 *
 * Moves are not findings. Every match is one occurrence for one occurrence (counted, not a set), taken
 * first in the same file (a renamed file is one file: its new path), then:
 *   - a removed test/suite title may be matched in any other file: that is a test moved between files,
 *     and it PAIRS the two files;
 *   - a removed assertion, or an added skip/only or early return, may be matched in another file only
 *     when the two files are paired (a test moved with its body). An assertion removed from one file and
 *     the same text added in an unrelated file is listed.
 *
 * @returns {{ kind: string, file: string, line: number, detail: string }[]}
 */
export function findings(files) {
    const tests = files.filter((f) => isTestFile(f.path) || isTestFile(f.oldPath));
    const key = (b) => b.kind + "\u0000" + b.title;
    const isAssert = (t) => !isComment(t) && !blockOf(t) && ASSERT_RE.test(unquoted(t));
    const isSkip = (t) => !isComment(t) && (SKIP_RE.test(unquoted(t)) || SKIP_KEY_RE.test(t));
    const isReturn = (t) => !isComment(t) && RETURN_RE.test(code(unquoted(t)));
    /** What follows the title on a test's opening line. */
    const rest = (t) => { const m = BLOCK_RE.exec(t); return m ? t.slice(m.index + m[0].length) : ""; };

    // What the other side holds, per file.
    const addedTitles = new Pool(), addedLines = new Pool(), removedLines = new Pool();
    for (const f of tests) for (const h of f.hunks) {
        for (const a of h.added) {
            addedLines.add(norm(code(a.text)), f.path);
            const b = blockOf(a.text);
            if (b) addedTitles.add(key(b), f.path);
        }
        for (const r of h.removed) removedLines.add(norm(code(r.text)), f.path);
    }

    // Titles: every same-file match first, then cross-file matches, which pair the files.
    const pairs = new Set();
    const removedBlocks = [];
    tests.forEach((f, fi) => f.hunks.forEach((h, hi) => h.removed.forEach((r, ri) => {
        const b = blockOf(r.text);
        if (b) removedBlocks.push({ f, b, id: `${fi}.${hi}.${ri}` });
    })));
    // The titles whose removed line was a running test that opens its body.
    const ran = new Set(), opened = new Set();
    for (const f of tests) for (const h of f.hunks) for (const r of h.removed) {
        const b = blockOf(r.text);
        if (b && !OFF_BLOCK_RE.test(r.text)) { ran.add(key(b)); if (OPENS_BODY_RE.test(rest(r.text))) opened.add(key(b)); }
    }
    const notInSameFile = removedBlocks.filter((x) => !addedTitles.take(key(x.b), [x.f.path]));
    const titleRemoved = new Set();
    for (const x of notInSameFile) {
        // A test that ran is moved only to a file that runs: elsewhere, it is removed.
        const other = addedTitles.take(key(x.b), addedTitles.filesWith(key(x.b)).filter((g) => !isRun(x.f.oldPath) || isRun(g)));
        if (other) { pairs.add(x.f.path + "\u0000" + other); pairs.add(other + "\u0000" + x.f.path); }
        else titleRemoved.add(x.id);
    }
    /** Take one occurrence of `text` from `pool`: in `file` first, then in a file paired with it. */
    const match = (pool, text, file) => pool.take(text, [file]) ||
        pool.take(text, pool.filesWith(text).filter((g) => g !== file && pairs.has(file + "\u0000" + g)));

    const out = [];
    tests.forEach((f, fi) => {
        if (f.status === "D") {
            let its = 0, asserts = 0;
            for (const h of f.hunks) for (const r of h.removed) {
                const b = blockOf(r.text);
                if (b && (b.kind === "it" || b.kind === "specify" || b.kind === "test")) its++;
                if (isAssert(r.text)) asserts++;
            }
            out.push({ kind: "file removed", file: f.oldPath, line: 0, detail: `${its} tests, ${asserts} assertion lines` });
            return;
        }
        if (f.path !== f.oldPath && ((isRun(f.oldPath) && !isRun(f.path)) || (isTestFile(f.oldPath) && !isTestFile(f.path)))) {
            out.push({ kind: "no longer runs", file: f.oldPath, line: 0, detail: `renamed to ${f.path}` });
        }
        f.hunks.forEach((h, hi) => {
            const left0 = commentLeft(h.removed.map((r) => r.text)), left = commentLeft(h.added.map((a) => a.text));
            if (f.status !== "A" && left0 !== left) {
                const x = left ? h.added[0] : h.removed[0];
                out.push({ kind: "comment opened/closed", file: f.path, line: x.line, detail: norm(x.text).slice(0, 90) });
            }
            h.removed.forEach((r, ri) => {
                const b = blockOf(r.text);
                if (b) {
                    if (titleRemoved.has(`${fi}.${hi}.${ri}`)) {
                        out.push({ kind: b.kind === "describe" || b.kind === "context" ? "suite removed" : "test removed",
                            file: f.oldPath, line: r.line, detail: `${b.kind}("${b.title}")` });
                    }
                } else if (isAssert(r.text) && !match(addedLines, norm(code(r.text)), f.path)) {
                    out.push({ kind: "assert removed/changed", file: f.oldPath, line: r.line, detail: norm(r.text).slice(0, 90) });
                }
            });
            for (const a of h.added) {
                const b = blockOf(a.text);
                if (b && opened.has(key(b)) && !OPENS_BODY_RE.test(rest(a.text))) {
                    out.push({ kind: "test opener changed", file: f.path, line: a.line, detail: norm(a.text).slice(0, 90) });
                }
                if (isRun(f.path) && !isComment(a.text) && EXIT_RE.test(a.text)) {
                    out.push({ kind: "ends the run", file: f.path, line: a.line, detail: norm(a.text).slice(0, 90) });
                }
                if (isSkip(a.text) || (b && ran.has(key(b)) && OFF_BLOCK_RE.test(a.text))) {
                    if (!match(removedLines, norm(code(a.text)), f.path)) {
                        out.push({ kind: "skip/only added", file: f.path, line: a.line, detail: norm(a.text).slice(0, 90) });
                    }
                } else if (f.status !== "A" && isReturn(a.text) && !match(removedLines, norm(code(a.text)), f.path)) {
                    out.push({ kind: "early return added", file: f.path, line: a.line, detail: norm(a.text).slice(0, 90) });
                }
            }
            if (f.status === "A") return;   // a new file's timeouts belong to new tests
            const before = h.removed.flatMap((r) => timeoutsOf(r.text));
            const after = h.added.flatMap((a) => timeoutsOf(a.text).map((t) => ({ ...t, line: a.line })));
            const nums = before.filter((t) => t.ms !== null).map((t) => t.ms);
            const was = nums.length ? Math.max(...nums) : null;
            const sameExpr = new Set(before.map((t) => t.expr.replace(/\s+/g, "")));
            const wasText = before.map((t) => (t.ms === null ? t.expr : fmtMs(t.ms))).join(", ");
            for (const t of after) {
                if (t.ms === null) {
                    if (!sameExpr.has(t.expr.replace(/\s+/g, ""))) {
                        out.push({ kind: "timeout changed (expression)", file: f.path, line: t.line,
                            detail: (wasText ? `${wasText} -> ` : "") + `.timeout(${t.expr})` });
                    }
                } else if (!before.length) {
                    out.push({ kind: "timeout added", file: f.path, line: t.line, detail: fmtMs(t.ms) });
                } else if (was === null) {
                    out.push({ kind: "timeout changed (expression)", file: f.path, line: t.line, detail: `${wasText} -> ${fmtMs(t.ms)}` });
                } else if (t.ms > was) {
                    out.push({ kind: "timeout raised", file: f.path, line: t.line, detail: `${fmtMs(was)} -> ${fmtMs(t.ms)}` });
                }
            }
        });
    });
    return out;
}

/** Report order: the heaviest losses first. */
export const KIND_ORDER = ["content hidden", "ends the run", "file removed", "no longer runs", "suite removed", "test removed", "skip/only added",
    "test opener changed", "comment opened/closed",
    "early return added", "timeout raised", "timeout changed (expression)", "timeout added", "assert removed/changed"];

/**
 * The compact Markdown report of `findings()` for a merge report: a summary line, then a table of at
 * most `max` rows, heaviest kinds first (Infinity: every row).
 */
export function report(range, list, filesTouched, max = Infinity) {
    const head = `test-diff ${range}: ${filesTouched} test files touched`;
    if (!list.length) return `${head}; no removed or weakened tests.`;
    const rank = (k) => { const i = KIND_ORDER.indexOf(k); return i < 0 ? KIND_ORDER.length : i; };
    const sorted = [...list].sort((a, b) => rank(a.kind) - rank(b.kind) || a.file.localeCompare(b.file) || a.line - b.line);
    const counts = {};
    for (const x of sorted) counts[x.kind] = (counts[x.kind] || 0) + 1;
    const summary = Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(", ");
    const cell = (s) => String(s).replace(/\|/g, "\\|");
    const shown = sorted.slice(0, max);
    const rows = shown.map((x) => `| ${x.kind} | ${cell(x.file)}${x.line ? ":" + x.line : ""} | ${cell(x.detail)} |`);
    const more = sorted.length - shown.length;
    return [`${head}; ${summary}.`, "", "| Kind | Where | Detail |", "|---|---|---|", ...rows,
        ...(more > 0 ? ["", `(${sorted.length} - ${shown.length} = ${more} more rows: --all lists them)`] : [])].join("\n");
}
