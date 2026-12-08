// The parser of scripts/test-diff.mjs: pure, no Node module, so the unit test
// (test/unit/test-diff.unit.ts) can import it. What it flags is documented in test-diff.mjs.

/** A test or suite opener: `it("...")`, `describe('...')`, `context(`...`)`, also with `.skip`/`.only`
 *  or an `x` prefix (`xit`), so that `it` -> `xit` is one row (the skip), not a removed test as well. */
const BLOCK_RE = /\b(?:x(?=(?:it|describe|context|specify)\b))?(it|describe|context|specify|test)(?:\.(?:skip|only))?\s*\(\s*(["'`])((?:\\.|(?!\2).)*)\2/;
/** An assertion line: chai's assert/expect/should, node:assert, a bare `assert(`. */
const ASSERT_RE = /\bassert\s*[.(]|\bexpect\s*\(|\.should\b/;
/** Disabling or focusing a test. */
const SKIP_RE = /\b(?:it|describe|context|specify|test)\.(?:skip|only)\s*\(|\bx(?:it|describe|context|specify)\s*\(|\bthis\.skip\s*\(/;
/** A mocha timeout: `this.timeout(<arg>)`, `.timeout(<arg>)`, `timeout: N` (underscores allowed in N).
 *  The `.timeout(` argument is taken whole, so an expression (`10 * 90000`) is seen rather than missed. */
const TIMEOUT_RE = /\.timeout\s*\(\s*([^()]*?)\s*\)|\btimeout\s*:\s*([0-9][0-9_]*)\b/g;
/** An early exit: a bare `return;` (also `if (x) return;`), which ends a test as a pass. */
const RETURN_RE = /\breturn\s*(?:;|$)/;

const TEST_FILE_RE = /^test\/.*\.(?:[cm]?js|ts)$/;

/** Whether a repo-relative path is a test file the report covers. */
export function isTestFile(path) {
    return TEST_FILE_RE.test(path);
}

/** Code part of a line: a trailing `// ...` comment and surrounding blanks dropped (heuristic). */
function code(line) {
    const i = line.search(/(^|[^:"'`])\/\//);   // not `http://`, not inside a simple string start
    return (i < 0 ? line : line.slice(0, i + 1)).trim();
}

const norm = (line) => line.replace(/\s+/g, " ").trim();

/** Whether the code part of a line is only a comment (removed comments are not removed tests). */
const isComment = (line) => /^\s*(\/\/|\/\*|\*)/.test(line);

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
 * @returns {{ path: string, oldPath: string, status: "A"|"D"|"M", hunks: { removed: {line: number, text: string}[], added: {line: number, text: string}[] }[] }[]}
 */
export function parseDiff(text) {
    const files = [];
    let f = null, h = null, oldLn = 0, newLn = 0;
    for (const raw of text.split(/\r?\n/)) {
        if (raw.startsWith("diff --git ")) {
            const m = /^diff --git a\/(.*) b\/(.*)$/.exec(raw);
            f = { path: m ? m[2] : "", oldPath: m ? m[1] : "", status: "M", hunks: [] };
            files.push(f); h = null; continue;
        }
        if (!f) continue;
        if (raw.startsWith("new file mode")) { f.status = "A"; continue; }
        if (raw.startsWith("deleted file mode")) { f.status = "D"; continue; }
        if (raw.startsWith("--- ") || raw.startsWith("+++ ")) continue;
        const hm = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
        if (hm) {
            oldLn = Number(hm[1]); newLn = Number(hm[2]);
            h = { removed: [], added: [] }; f.hunks.push(h); continue;
        }
        if (!h) continue;
        if (raw.startsWith("-")) h.removed.push({ line: oldLn++, text: raw.slice(1) });
        else if (raw.startsWith("+")) h.added.push({ line: newLn++, text: raw.slice(1) });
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
    const isSkip = (t) => !isComment(t) && SKIP_RE.test(unquoted(t));
    const isReturn = (t) => !isComment(t) && RETURN_RE.test(unquoted(code(t)));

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
    const notInSameFile = removedBlocks.filter((x) => !addedTitles.take(key(x.b), [x.f.path]));
    const titleRemoved = new Set();
    for (const x of notInSameFile) {
        const other = addedTitles.take(key(x.b), addedTitles.filesWith(key(x.b)));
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
        f.hunks.forEach((h, hi) => {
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
                if (isSkip(a.text)) {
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
export const KIND_ORDER = ["file removed", "suite removed", "test removed", "skip/only added",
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
